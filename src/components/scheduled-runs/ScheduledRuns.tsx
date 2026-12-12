import { useCallback, useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------------------------------------
 * Types
 * ---------------------------------------------------------------------------------------------- */

export interface ScheduledTaskMetric {
  /** Small glyph before the value (e.g. a lucide icon). */
  icon: ReactNode;
  /** Value shown next to the glyph. */
  value: ReactNode;
  /** Accessible description of the metric ("63 files"). */
  label?: string;
}

export interface ScheduledTask {
  /** Stable id; also used as the shared-layout id while the card moves. */
  id: string;
  /** Task title. */
  title: string;
  /** Agent that runs the task ("Claude Code"). */
  agent: string;
  /** One-line description shown after the agent. */
  description: string;
  /** Source glyph shown in the tile (GitHub, Notion, ...). */
  icon: ReactNode;
  /** Small metrics row (files, PRs, checks...). */
  metrics?: ScheduledTaskMetric[];
  /** Share of one session the task needs, in percent. Over 100 splits the task across sessions. */
  percent: number;
}

export interface ScheduleDay {
  /** Stable id. */
  id: string;
  /** Short weekday ("Tue"); rendered uppercase. */
  weekday: string;
  /** Day of month. */
  date: ReactNode;
}

export interface ScheduledPlacement {
  /** The task occupying (part of) the session. */
  task: ScheduledTask;
  /** Day column id. */
  dayId: string;
  /** Session row index (into `sessions`). */
  session: number;
  /** Share of the session used; defaults to `task.percent`. */
  percent?: number;
  /** For split tasks: `[part, total]`, rendered as "1/2". */
  part?: [number, number];
}

export interface ScheduleAgent {
  /** Stable id. */
  id: string;
  /** Agent mark. */
  icon: ReactNode;
  /** Accessible name. */
  label: string;
}

export type ScheduleMode = "auto" | "manual";

/** Every UI text of the calendar that is not a prop of its own (`title`, `queueLabel`, `emptyLabel`, `formatTaskCount` have props). */
export interface ScheduledRunsLabels {
  /** Accessible name of the stacked agent marks. */
  agents: string;
  /** Accessible name of the Auto/Manual toggle. */
  mode: string;
  auto: string;
  manual: string;
  /** Accessible name of the queue panel when `queueLabel` is not a string. */
  queue: string;
  /** Accessible name of the queue count, e.g. "6 to schedule". */
  queueCount: (count: number) => string;
  /** Accessible name of a queued card in Manual mode, e.g. "Schedule Upgrade to React 19". */
  schedule: (task: ScheduledTask) => string;
  /** Accessible name of one session cell, e.g. "Tue 27 07:00 (past)". */
  slot: (day: ScheduleDay, time: string, past: boolean) => string;
}

export interface ScheduledRunsProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Heading. */
  title?: ReactNode;
  /** Muted text after the heading. */
  subtitle?: ReactNode;
  /** Agent marks stacked in the toolbar. */
  agents?: ScheduleAgent[];
  /** Day columns, left to right. */
  days: ScheduleDay[];
  /** Session start times, top to bottom ("07:00"). */
  sessions: string[];
  /** Tasks already on the calendar. */
  scheduled?: ScheduledPlacement[];
  /** Tasks waiting in the "To schedule" list, in scheduling order. */
  queue: ScheduledTask[];
  /** Current time: the red line sits at the top of this session. Earlier sessions are dimmed and never receive tasks. */
  now?: { dayId: string; session: number };
  /** Capacity of one session, in percent. */
  capacity?: number;
  /** Most cards a session holds. */
  maxPerSession?: number;
  /** Controlled scheduling mode. */
  mode?: ScheduleMode;
  /** Initial mode when uncontrolled. */
  defaultMode?: ScheduleMode;
  /** Called when the Auto/Manual toggle changes. */
  onModeChange?: (mode: ScheduleMode) => void;
  /** In Auto mode, schedule queued tasks one after another on their own. */
  autoPlay?: boolean;
  /** Delay before the first task is scheduled, in ms. */
  startDelay?: number;
  /** Time from one task lifting off to the next, in ms (longer when a task has to be split). */
  interval?: number;
  /** Called each time a task lands, with the sessions it was placed in. */
  onSchedule?: (task: ScheduledTask, placements: ScheduledPlacement[]) => void;
  /** Title of the queue panel. */
  queueLabel?: ReactNode;
  /** Shown in the queue panel once it is empty. */
  emptyLabel?: ReactNode;
  /** Formats the task total in the toolbar. */
  formatTaskCount?: (count: number) => ReactNode;
  /** Override any UI text. */
  labels?: Partial<ScheduledRunsLabels>;
}

const defaultLabels: ScheduledRunsLabels = {
  agents: "Agents",
  mode: "Scheduling mode",
  auto: "Auto",
  manual: "Manual",
  queue: "To schedule",
  queueCount: (n) => `${n} to schedule`,
  schedule: (task) => `Schedule ${task.title}`,
  slot: (d, time, past) => `${d.weekday} ${d.date} ${time}${past ? " (past)" : ""}`,
};

/* ------------------------------------------------------------------------------------------------
 * Scheduling
 * ---------------------------------------------------------------------------------------------- */

interface Placed {
  key: string;
  task: ScheduledTask;
  slot: string;
  percent: number;
  part?: [number, number];
}

const slotId = (dayId: string, session: number) => `${dayId}:${session}`;

/**
 * First-fit scheduler. Sessions are tried in calendar order (day by day, top to bottom). A task that fits in
 * a session's free capacity goes there whole; a task bigger than one session fills free capacity session by
 * session until it is fully placed. Returns an empty list when it cannot be placed.
 */
export function planTask(
  task: ScheduledTask,
  order: string[],
  placed: { slot: string; percent: number }[],
  closed: Set<string>,
  capacity = 100,
  maxPerSession = 2,
): { slot: string; percent: number }[] {
  const load = new Map<string, { sum: number; count: number }>();
  for (const p of placed) {
    const u = load.get(p.slot) ?? { sum: 0, count: 0 };
    load.set(p.slot, { sum: u.sum + p.percent, count: u.count + 1 });
  }
  let remaining = task.percent;
  const out: { slot: string; percent: number }[] = [];
  for (const slot of order) {
    if (closed.has(slot)) continue;
    const u = load.get(slot) ?? { sum: 0, count: 0 };
    const free = capacity - u.sum;
    if (u.count >= maxPerSession || free <= 0) continue;
    if (remaining <= free) {
      out.push({ slot, percent: remaining });
      return out;
    }
    if (task.percent > capacity) {
      out.push({ slot, percent: free });
      remaining -= free;
    }
  }
  return [];
}

/* ------------------------------------------------------------------------------------------------
 * Card
 * ---------------------------------------------------------------------------------------------- */

const layoutTransition = { duration: 0.5, ease: [0.22, 1, 0.36, 1] } as const;

interface TaskCardProps {
  layoutId: string;
  task: ScheduledTask;
  percent: number;
  part?: [number, number];
  past?: boolean;
  lifted?: boolean;
  appear?: boolean;
  reduced: boolean;
  onActivate?: () => void;
  scheduleLabel: (task: ScheduledTask) => string;
}

function TaskCard({ layoutId, task, percent, part, past, lifted, appear, reduced, onActivate, scheduleLabel }: TaskCardProps) {
  const desc = `${task.agent} · ${task.description}`;
  const body = (
    <>
      <div className="flex h-[1.125rem] items-center gap-1.5">
        <span className={cn("grid size-[1.125rem] shrink-0 place-items-center rounded-[0.3125rem] border border-line bg-[#151517] [&_svg]:size-[0.8125rem]", past && "opacity-50")}>
          {task.icon}
        </span>
        <span className={cn("min-w-0 flex-1 truncate text-[0.734375rem] font-medium leading-[1.125rem]", past ? "text-subtle" : "text-fg")}>{task.title}</span>
        {part && (
          <span className="shrink-0 text-[0.65625rem] tabular-nums text-subtle">
            {part[0]}/{part[1]}
          </span>
        )}
      </div>
      <p className={cn("truncate pl-6 text-[0.671875rem] leading-[1.125rem]", past ? "text-subtle" : "text-[#8a8a8c]")}>{desc}</p>
      <div className={cn("flex h-[1.125rem] items-center pl-6 text-[0.6875rem] tabular-nums", past ? "text-subtle" : "text-[#b4b4b8]")}>
        <span className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden">
          {task.metrics?.map((m, i) => (
            <span key={i} className={cn("flex items-center gap-1 [&_svg]:size-[0.6875rem] [&_svg]:text-[#a4a4a8]", past && "[&_svg]:opacity-50")} aria-label={m.label}>
              {m.icon}
              {m.value}
            </span>
          ))}
        </span>
        <span className={cn("ml-2 shrink-0 rounded-[0.25rem] px-1 text-[0.65625rem] leading-[0.84375rem]", past ? "bg-white/[0.035] text-subtle" : "bg-white/[0.07] text-[#b4b4b8]")}>
          {Math.round(percent)}%
        </span>
      </div>
    </>
  );

  return (
    <motion.div
      layoutId={layoutId}
      layout
      transition={reduced ? { duration: 0 } : { layout: layoutTransition }}
      className={cn(
        "relative w-full rounded-md border border-line bg-[#1c1c1e] text-left",
        "transition-[box-shadow,background-color] duration-200",
        lifted && "z-30 border-line-strong bg-[#19191b]",
        appear && !reduced && "animate-fade-in [animation-duration:0.35s]",
      )}
      style={{ zIndex: lifted ? 30 : undefined }}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute -inset-px rounded-md opacity-0 transition-opacity duration-200",
          "shadow-[0_16px_34px_-10px_rgb(140_90_255/0.55),0_4px_14px_rgb(0_0_0/0.45)]",
          lifted && "opacity-100",
        )}
      />
      {onActivate ? (
        <button
          type="button"
          onClick={onActivate}
          aria-label={scheduleLabel(task)}
          className="block w-full rounded-md px-1.5 pb-1 pt-[0.3125rem] text-left outline-none transition-colors hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-accent"
        >
          <motion.div layout="position" className="relative flex flex-col">
            {body}
          </motion.div>
        </button>
      ) : (
        <motion.div
          layout="position"
          className="relative flex flex-col px-1.5 pb-1 pt-[0.3125rem]"
        >
          {body}
        </motion.div>
      )}
    </motion.div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Component
 * ---------------------------------------------------------------------------------------------- */

/**
 * Week calendar of fixed-length agent sessions with a "To schedule" queue. In Auto mode queued tasks are
 * lifted out of the list one by one and flown into the first session with room; tasks larger than a session
 * are split across sessions.
 */
export function ScheduledRuns({
  title = "This week",
  subtitle,
  agents = [],
  days,
  sessions,
  scheduled = [],
  queue: queueProp,
  now,
  capacity = 100,
  maxPerSession = 2,
  mode: modeProp,
  defaultMode = "auto",
  onModeChange,
  autoPlay = true,
  startDelay = 750,
  interval = 840,
  onSchedule,
  queueLabel = "To schedule",
  emptyLabel = "Everything's scheduled",
  formatTaskCount = (n) => `${n} tasks`,
  labels: labelOverrides,
  className,
  ...props
}: ScheduledRunsProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const reduced = !!useReducedMotion();
  const groupId = useId();
  const [mode, setMode] = useControllableState<ScheduleMode>({ value: modeProp, defaultValue: defaultMode, onChange: onModeChange });

  const order = useMemo(() => days.flatMap((d) => sessions.map((_, i) => slotId(d.id, i))), [days, sessions]);
  const closed = useMemo(() => {
    const set = new Set<string>();
    if (!now) return set;
    const nowDay = days.findIndex((d) => d.id === now.dayId);
    days.forEach((d, di) =>
      sessions.forEach((_, si) => {
        if (di < nowDay || (di === nowDay && si < now.session)) set.add(slotId(d.id, si));
      }),
    );
    return set;
  }, [days, sessions, now]);

  const seedPlaced = useMemo<Placed[]>(
    () =>
      scheduled.map((p, i) => ({
        key: p.part && p.part[0] > 1 ? `${p.task.id}#${p.part[0]}` : p.task.id || `s${i}`,
        task: p.task,
        slot: slotId(p.dayId, p.session),
        percent: p.percent ?? p.task.percent,
        part: p.part,
      })),
    [scheduled],
  );

  const [queue, setQueue] = useState<ScheduledTask[]>(queueProp);
  const [placed, setPlaced] = useState<Placed[]>(seedPlaced);
  const [lifting, setLifting] = useState<string | null>(null);
  const [flying, setFlying] = useState<string | null>(null);
  const [merging, setMerging] = useState<string | null>(null);

  const queueRef = useRef(queue);
  const placedRef = useRef(placed);
  queueRef.current = queue;
  placedRef.current = placed;
  const busy = useRef(false);

  // Reset when the data changes.
  useEffect(() => {
    setQueue(queueProp);
    setPlaced(seedPlaced);
  }, [queueProp, seedPlaced]);

  const toPlacement = useCallback(
    (p: Placed): ScheduledPlacement => {
      const [dayId, s] = p.slot.split(":");
      return { task: p.task, dayId: dayId!, session: Number(s), percent: p.percent, part: p.part };
    },
    [],
  );

  const buildParts = useCallback(
    (task: ScheduledTask): Placed[] | null => {
      const plan = planTask(task, order, placedRef.current, closed, capacity, maxPerSession);
      if (!plan.length) return null;
      return plan.map((p, i) => ({
        key: i === 0 ? task.id : `${task.id}#${i + 1}`,
        task,
        slot: p.slot,
        percent: p.percent,
        part: plan.length > 1 ? ([i + 1, plan.length] as [number, number]) : undefined,
      }));
    },
    [order, closed, capacity, maxPerSession],
  );

  /** Runs the lift → fly → (split) sequence for one task. */
  const runOne = useCallback(
    async (task: ScheduledTask, wait: (ms: number) => Promise<void>, cancelled: () => boolean) => {
      const parts = buildParts(task);
      if (!parts) return false;
      busy.current = true;
      const commit = () => {
        queueRef.current = queueRef.current.filter((t) => t.id !== task.id);
        placedRef.current = [...placedRef.current, ...parts];
        setQueue(queueRef.current);
        setPlaced(placedRef.current);
      };
      if (reduced) {
        commit();
        onSchedule?.(task, parts.map(toPlacement));
        busy.current = false;
        return true;
      }
      setLifting(task.id);
      await wait(220);
      if (cancelled()) return false;
      if (parts.length > 1) setMerging(task.id);
      commit();
      setLifting(null);
      setFlying(task.id);
      await wait(520);
      setFlying(null);
      if (parts.length > 1) {
        await wait(200);
        setMerging(null);
      }
      onSchedule?.(task, parts.map(toPlacement));
      busy.current = false;
      return true;
    },
    [buildParts, reduced, onSchedule, toPlacement],
  );

  // Self-playing Auto mode.
  useEffect(() => {
    if (mode !== "auto" || !autoPlay) return;
    let stop = false;
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    (async () => {
      if (!reduced) await wait(startDelay);
      let skipped = 0;
      while (!stop && queueRef.current.length > skipped) {
        const next = queueRef.current[skipped]!;
        const started = performance.now();
        const ok = await runOne(next, wait, () => stop);
        if (stop) break;
        if (!ok) skipped++;
        else if (!reduced) await wait(Math.max(120, interval - (performance.now() - started)));
      }
    })();
    return () => {
      stop = true;
      timers.forEach(clearTimeout);
      busy.current = false;
      setLifting(null);
      setFlying(null);
      setMerging(null);
    };
  }, [mode, autoPlay, reduced, startDelay, interval, runOne]);

  const scheduleNow = (task: ScheduledTask) => {
    if (busy.current) return;
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    void runOne(task, wait, () => false);
  };

  const onToggle = (v: string) => {
    if (v !== "auto" && v !== "manual") return;
    setMode(v);
  };

  const total = queueProp.length + new Set(scheduled.map((p) => p.task.id)).size;
  const nowDayIndex = now ? days.findIndex((d) => d.id === now.dayId) : -1;

  return (
    <LayoutGroup id={groupId}>
      <section {...props} className={cn("@container w-[50.25rem] max-w-full select-none font-sans", className)}>
        {/* Toolbar */}
        <header className="flex h-7 items-center gap-3 @max-[49rem]:h-auto @max-[49rem]:flex-wrap @max-[49rem]:gap-y-2">
          <h2 className="text-[0.9375rem] font-medium tracking-[-0.01em] text-fg">{title}</h2>
          {subtitle && <span className="text-[0.71875rem] text-[#8a8a8c]">{subtitle}</span>}
          <div className="ml-auto flex items-center @max-[49rem]:flex-wrap @max-[49rem]:gap-y-2">
            {agents.length > 0 && (
              <ul className="mr-[0.8125rem] flex items-center" aria-label={text.agents}>
                {agents.map((a, i) => (
                  <li
                    key={a.id}
                    title={a.label}
                    aria-label={a.label}
                    className={cn(
                      "grid size-[1.625rem] place-items-center rounded-md border border-line bg-[#1c1c1e] [&_svg]:size-[0.9375rem]",
                      i > 0 && "-ml-[0.5625rem]",
                    )}
                  >
                    {a.icon}
                  </li>
                ))}
              </ul>
            )}
            <span className="mr-[0.8125rem] text-[0.75rem] tabular-nums text-[#8a8a8c]">{formatTaskCount(total)}</span>
            <ToggleGroup.Root
              type="single"
              value={mode}
              onValueChange={onToggle}
              aria-label={text.mode}
              className="flex h-7 items-center rounded-lg border border-line bg-[#2b2b2d] p-[0.125rem]"
            >
              <ToggleGroup.Item
                value="auto"
                className="flex h-full items-center gap-1.5 rounded-md border border-transparent px-2.5 text-[0.78125rem] text-[#b5b5b7] transition-colors hover:text-fg data-[state=on]:border-line data-[state=on]:bg-[#1c1c1e] data-[state=on]:text-fg"
              >
                <Sparkles className="size-[0.6875rem]" strokeWidth={1.75} aria-hidden />
                {text.auto}
              </ToggleGroup.Item>
              <ToggleGroup.Item
                value="manual"
                className="flex h-full items-center rounded-md border border-transparent px-2.5 text-[0.78125rem] text-[#b5b5b7] transition-colors hover:text-fg data-[state=on]:border-line data-[state=on]:bg-[#1c1c1e] data-[state=on]:text-fg"
              >
                {text.manual}
              </ToggleGroup.Item>
            </ToggleGroup.Root>
          </div>
        </header>

        <div className="mt-[0.8125rem] flex @max-[49rem]:flex-col @max-[49rem]:gap-3">
          {/* Queue */}
          <aside
            aria-label={typeof queueLabel === "string" ? queueLabel : text.queue}
            className="relative ml-px flex h-[31.8125rem] w-[13.625rem] shrink-0 flex-col rounded-xl bg-[#121214] px-[0.1875rem] @max-[49rem]:h-auto @max-[49rem]:min-h-24 @max-[49rem]:w-auto @max-[49rem]:pb-[0.1875rem]"
          >
            <div className="flex h-[2.3125rem] shrink-0 items-center justify-between pl-[0.5625rem] pr-[0.3125rem] pt-px">
              <span className="text-[0.71875rem] text-[#8a8a8c]">{queueLabel}</span>
              <span
                className="grid h-[1.125rem] min-w-5 place-items-center rounded-[0.3125rem] bg-white/[0.07] px-1 text-[0.6875rem] tabular-nums text-[#b1b1b3]"
                aria-label={text.queueCount(queue.length)}
              >
                {queue.length}
              </span>
            </div>
            <ul className="flex flex-col gap-[0.8125rem]">
              {queue.map((t) => (
                <li key={t.id} className="relative">
                  <TaskCard
                    layoutId={t.id}
                    task={t}
                    percent={t.percent}
                    lifted={lifting === t.id}
                    reduced={reduced}
                    onActivate={mode === "manual" ? () => scheduleNow(t) : undefined}
                    scheduleLabel={text.schedule}
                  />
                </li>
              ))}
            </ul>
            <AnimatePresence>
              {queue.length === 0 && (
                <motion.p
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-0 grid animate-fade-in place-items-center text-[0.71875rem] text-[#5e5e62] [animation-delay:0.15s] [animation-duration:0.4s]"
                >
                  {emptyLabel}
                </motion.p>
              )}
            </AnimatePresence>
          </aside>

          {/* Calendar */}
          <div
            className="grid flex-1 gap-x-1 gap-y-1 @max-[49rem]:flex-none @max-[49rem]:overflow-x-auto @max-[49rem]:[--day-min:11rem]"
            style={{
              gridTemplateColumns: `47px repeat(${days.length}, minmax(var(--day-min, 0px), 1fr))`,
              gridTemplateRows: `28px repeat(${sessions.length}, 156px)`,
            }}
          >
            <div />
            {days.map((d) => (
              <div
                key={d.id}
                className="mt-0.5 flex h-[1.625rem] items-center gap-1 rounded-lg border border-line bg-[#252527] px-[0.4375rem]"
              >
                <span className="text-[0.625rem] font-medium uppercase tracking-[0.08em] text-[#8d8d8f]">{d.weekday}</span>
                <span className="text-[0.78125rem] font-medium text-[#b1b1b3]">{d.date}</span>
              </div>
            ))}
            {sessions.map((time, si) => (
              <Row
                key={time}
                time={time}
                si={si}
                days={days}
                placed={placed}
                merging={merging}
                flying={flying}
                closed={closed}
                capacity={capacity}
                nowDayIndex={nowDayIndex}
                nowSession={now?.session}
                reduced={reduced}
                slotLabel={text.slot}
                scheduleLabel={text.schedule}
              />
            ))}
          </div>
        </div>
      </section>
    </LayoutGroup>
  );
}

interface RowProps {
  time: string;
  si: number;
  days: ScheduleDay[];
  placed: Placed[];
  merging: string | null;
  flying: string | null;
  closed: Set<string>;
  capacity: number;
  nowDayIndex: number;
  nowSession?: number;
  reduced: boolean;
  slotLabel: ScheduledRunsLabels["slot"];
  scheduleLabel: ScheduledRunsLabels["schedule"];
}

function Row({ time, si, days, placed, merging, flying, closed, capacity, nowDayIndex, nowSession, reduced, slotLabel, scheduleLabel }: RowProps) {
  return (
    <>
      <div className="pr-[0.1875rem] pt-[0.375rem] text-right text-[0.6875rem] tabular-nums leading-4 text-subtle">{time}</div>
      {days.map((d, di) => {
        const id = slotId(d.id, si);
        const past = closed.has(id);
        const cards = placed.filter((p) => p.slot === id && !(merging === p.task.id && p.part && p.part[0] > 1));
        const load = Math.min(
          1,
          cards.reduce((s, p) => s + (merging === p.task.id ? p.task.percent : p.percent), 0) / capacity,
        );
        return (
          <div
            key={id}
            role="group"
            aria-label={slotLabel(d, time, past)}
            className="relative rounded-[0.625rem] border border-line bg-[#252527]"
          >
            {di === nowDayIndex && si === nowSession && (
              <div aria-hidden className="pointer-events-none absolute -left-px -right-px -top-[0.21875rem] z-10 h-[0.125rem] bg-[#e8706a]">
                <span className="absolute -left-[0.3125rem] -top-[0.21875rem] size-[0.5625rem] rounded-full bg-[#ef6e68]" />
              </div>
            )}
            <div className="flex flex-col gap-[0.1875rem] p-[0.1875rem]">
              {cards.map((p) => {
                const isMerging = merging === p.task.id;
                return (
                  <TaskCard
                    key={p.key}
                    layoutId={p.key}
                    task={p.task}
                    percent={isMerging ? p.task.percent : p.percent}
                    part={isMerging ? undefined : p.part}
                    past={past}
                    lifted={flying === p.task.id}
                    appear={!!p.part && p.part[0] > 1}
                    reduced={reduced}
                    scheduleLabel={scheduleLabel}
                  />
                );
              })}
            </div>
            <div className="absolute inset-x-[0.4375rem] bottom-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                className="h-full rounded-full bg-white/[0.24]"
                initial={false}
                animate={{ width: `${load * 100}%` }}
                transition={reduced ? { duration: 0 } : { duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </div>
        );
      })}
    </>
  );
}
