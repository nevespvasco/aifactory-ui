import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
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
  /** Accessible description of the metric ("63 files changed"). */
  label?: string;
  /** Row title in the details popover ("Files changed"). Metrics without one are left out of the popover. */
  name?: string;
}

export interface ScheduledTask {
  /** Stable id; also used as the shared-layout id while the card moves. */
  id: string;
  /** Task title. */
  title: string;
  /** Agent that runs the task ("Claude Code"). */
  agent: string;
  /** Id of the agent in `agents`, for the agent filter. Falls back to matching `agent` with an agent's `label`. */
  agentId?: string;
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
  /** Accessible name, also shown next to the mark while the agent filter is on it. */
  label: string;
}

export type ScheduleMode = "auto" | "manual";

/** Every UI text of the calendar that is not a prop of its own (`title`, `queueLabel`, `emptyLabel`, `formatTaskCount` have props). */
export interface ScheduledRunsLabels {
  /** Accessible name of the agent filter. */
  agents: string;
  /** Accessible name of the Auto/Manual switch. */
  mode: string;
  auto: string;
  manual: string;
  /** Accessible name of the queue panel when `queueLabel` is not a string. */
  queue: string;
  /** Accessible name of the queue count, e.g. "6 to schedule". */
  queueCount: (count: number) => string;
  /** Accessible description of a queued card in Manual mode, e.g. "Schedule Upgrade to React 19". */
  schedule: (task: ScheduledTask) => string;
  /** Accessible name of one session cell (read before its cards), e.g. "Tue 27 07:00 (past)". */
  slot: (day: ScheduleDay, time: string, past: boolean) => string;
  /** Details popover: row titles. */
  agent: string;
  session: string;
  needs: string;
  /** Details popover: session of a task still in the queue. */
  notScheduled: string;
  /** Details popover: session of a placed task, e.g. "Tue 27 · 07:00". */
  sessionName: (day: ScheduleDay, time: string) => string;
  /** Details popover: share of a session a queued task needs, e.g. "45% of a session" or "140% · split over 2 sessions". */
  needsQueued: (percent: number, sessions: number) => string;
  /** Details popover: share of its session a placed task uses, e.g. "30% of the session". */
  needsPlaced: (percent: number) => string;
  /** Details popover: hint under a queued task. */
  dragHint: string;
  /** Details popover: hint under a task whose session is over. */
  sessionOver: string;
}

export interface ScheduledRunsProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Heading. */
  title?: ReactNode;
  /** Muted text after the heading. */
  subtitle?: ReactNode;
  /** Agent marks in the toolbar; clicking one shows only that agent's tasks. */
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
  /** Called when the Auto/Manual switch changes. */
  onModeChange?: (mode: ScheduleMode) => void;
  /** Controlled agent filter (an agent id, or `null` for every agent). */
  agentFilter?: string | null;
  /** Initial agent filter when uncontrolled. */
  defaultAgentFilter?: string | null;
  /** Called when an agent mark is clicked. */
  onAgentFilterChange?: (agentId: string | null) => void;
  /** Controlled task whose details popover is open (a task id, or `null`). */
  openTask?: string | null;
  /** Initial open task when uncontrolled. */
  defaultOpenTask?: string | null;
  /** Called when a card is clicked or its popover closes. */
  onOpenTaskChange?: (taskId: string | null) => void;
  /** In Auto mode, schedule queued tasks one after another on their own. Pauses while a filter or a popover is open.
   * In Manual mode a queued card is scheduled when it is clicked (or activated with Enter/Space) or dragged into a session. */
  autoPlay?: boolean;
  /** Delay before the first task is scheduled, in ms. */
  startDelay?: number;
  /** Time from one task lifting off to the next, in ms (the flight itself takes 640 ms). */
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
  agents: "Show one agent's tasks",
  mode: "Scheduling",
  auto: "Auto",
  manual: "Manual",
  queue: "To schedule",
  queueCount: (n) => `${n} to schedule`,
  schedule: (task) => `Schedule ${task.title}`,
  slot: (d, time, past) => `${d.weekday} ${d.date} ${time}${past ? " (past)" : ""}`,
  agent: "Agent",
  session: "Session",
  needs: "Needs",
  notScheduled: "Not scheduled yet",
  sessionName: (d, time) => `${d.weekday} ${d.date} · ${time}`,
  needsQueued: (p, n) => (n > 1 ? `${p}% · split over ${n} sessions` : `${p}% of a session`),
  needsPlaced: (p) => `${p}% of the session`,
  dragHint: "Drag it into a session to book it",
  sessionOver: "This session is over",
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
  /** Waiting for its flight to land. */
  hidden?: boolean;
  /** Drops in when it is revealed (the later parts of a split task). */
  drop?: boolean;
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

const FLIGHT = 640;
const LAND_GRACE = 260;
const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";
const LIFT_SHADOW = "0 12px 28px -10px rgba(166, 81, 240, 0.28), 0 0 0 0.5px rgba(166, 81, 240, 0.06)";
const LAND_SHADOW = "0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 2px 0 rgba(0, 0, 0, 0.05)";
/** The glow stays until 60 % of the flight while the hairline already settles. */
const HOLD_SHADOW = "0 12px 28px -10px rgba(166, 81, 240, 0.28), 0 0.6px 1.2px 0.2px rgba(74, 36, 107, 0.054)";

const KEYFRAMES =
  "@keyframes ui-scheduled-runs-drop{from{opacity:0;transform:translateY(-6px) scale(.96)}to{opacity:1;transform:none}}" +
  "@keyframes ui-scheduled-runs-pop{from{opacity:0;transform:translateY(-4px) scale(.98)}to{opacity:1;transform:none}}";

const matches = (task: ScheduledTask, agent: ScheduleAgent | undefined) =>
  !agent || task.agentId === agent.id || (!task.agentId && task.agent === agent.label);

/* ------------------------------------------------------------------------------------------------
 * Card
 * ---------------------------------------------------------------------------------------------- */

const tile = "grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-card ring-card [&_svg]:size-3";
const cardBase = "flex flex-col gap-[3px] rounded-[7px] bg-card pb-[5px] pl-1.5 pr-2 pt-[5px] text-left outline-none";
const selectedRing = "[box-shadow:0_0_0_1.5px_rgb(79_176_254/0.5),var(--ring-card)] light:[box-shadow:0_0_0_1.5px_rgb(0_112_214/0.5),var(--ring-card)]";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4fb0fe]";

function CardBody({ task, percent, part }: { task: ScheduledTask; percent: number; part?: [number, number] }) {
  return (
    <>
      <span className="flex h-[18px] items-center gap-1.5">
        <span className={tile}>{task.icon}</span>
        <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium leading-[15px] text-white/90">{task.title}</span>
        {part && (
          <span className="shrink-0 text-[10px] leading-[15px] tabular-nums text-white/50 light:text-black/60">
            {`${part[0]}/${part[1]}`}
          </span>
        )}
      </span>
      <span className="block truncate pl-6 text-[10.5px] leading-[14px] tabular-nums text-white/50 light:text-black/60">{`${task.agent} · ${task.description}`}</span>
      <span className="flex h-4 items-center gap-2.5 pl-6 text-[10.5px] leading-4 tabular-nums text-white/50 light:text-black/60">
        {task.metrics?.map((m, i) => (
          <span key={i} aria-label={m.label} className="flex items-center gap-[3px] [&_svg]:size-3 [&_svg]:shrink-0">
            {m.icon}
            {m.value}
          </span>
        ))}
        <span className="ml-auto shrink-0 rounded-[4px] bg-white/7 px-[5px] text-[10px] leading-[15px] text-white/62">
          {`${Math.round(percent)}%`}
        </span>
      </span>
    </>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Component
 * ---------------------------------------------------------------------------------------------- */

interface Flight {
  task: ScheduledTask;
  key: string;
}

interface PopBox {
  key: string;
  left: number;
  top: number;
}

/**
 * Week calendar of fixed-length agent sessions with a "To schedule" queue. In Auto mode queued tasks are
 * lifted out of the list one by one and flown into the first session with room; tasks larger than a session
 * are split across sessions. Agent marks filter the view; a card opens its details.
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
  agentFilter: agentFilterProp,
  defaultAgentFilter = null,
  onAgentFilterChange,
  openTask: openTaskProp,
  defaultOpenTask = null,
  onOpenTaskChange,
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
  const [mode, setMode] = useControllableState<ScheduleMode>({ value: modeProp, defaultValue: defaultMode, onChange: onModeChange });
  const [filter, setFilter] = useControllableState<string | null>({ value: agentFilterProp, defaultValue: defaultAgentFilter, onChange: onAgentFilterChange });
  const [openKey, setOpenKey] = useControllableState<string | null>({ value: openTaskProp, defaultValue: defaultOpenTask, onChange: onOpenTaskChange });
  const filterAgent = agents.find((a) => a.id === filter);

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

  const [leaving, setLeaving] = useState<ReadonlySet<string>>(() => new Set());
  const [placed, setPlaced] = useState<Placed[]>(seedPlaced);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(() => new Set());
  const [pop, setPop] = useState<PopBox | null>(null);
  const started = useRef(false);
  const placedRef = useRef(placed);
  placedRef.current = placed;
  const onScheduleRef = useRef(onSchedule);
  onScheduleRef.current = onSchedule;

  const rootRef = useRef<HTMLElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLeaving(new Set());
    setSkipped(new Set());
    setPlaced(seedPlaced);
    setFlight(null);
    started.current = false;
  }, [queueProp, seedPlaced]);

  const toPlacement = useCallback((p: Placed): ScheduledPlacement => {
    const [dayId, s] = p.slot.split(":");
    return { task: p.task, dayId: dayId!, session: Number(s), percent: p.percent, part: p.part };
  }, []);

  const buildParts = useCallback(
    (task: ScheduledTask, from?: string): Placed[] | null => {
      const slots = from ? order.slice(Math.max(0, order.indexOf(from))) : order;
      const plan = planTask(task, slots, placedRef.current, closed, capacity, maxPerSession);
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

  /** Lifts a queued task out of the list and starts its flight to the first session with room. */
  const lift = useCallback(
    (task: ScheduledTask) => {
      const parts = buildParts(task);
      if (!parts) {
        setSkipped((s) => new Set(s).add(task.id));
        return;
      }
      setLeaving((s) => new Set(s).add(task.id));
      if (reduced) {
        setPlaced((p) => [...p, ...parts]);
        onScheduleRef.current?.(task, parts.map(toPlacement));
        return;
      }
      setPlaced((p) => [...p, ...parts.map((x, i) => ({ ...x, hidden: true, drop: i > 0 }))]);
      setFlight({ task, key: parts[0]!.key });
    },
    [buildParts, reduced, toPlacement],
  );

  const land = useCallback(
    (f: Flight) => {
      setFlight(null);
      const parts = placedRef.current.filter((p) => p.task.id === f.task.id);
      setPlaced((all) => all.map((p) => (p.task.id === f.task.id && p.hidden ? { ...p, hidden: false } : p)));
      onScheduleRef.current?.(f.task, parts.map(toPlacement));
    },
    [toPlacement],
  );

  // The flight: a copy of the card animates from the queue to its session, then the placed card shows.
  useLayoutEffect(() => {
    const root = rootRef.current, ghost = ghostRef.current;
    if (!flight || !root || !ghost) return;
    const r = root.getBoundingClientRect();
    const from = root.querySelector(`[data-srn-queue="${CSS.escape(flight.task.id)}"]`)?.getBoundingClientRect();
    const to = root.querySelector(`[data-srn-slot-card="${CSS.escape(flight.key)}"]`)?.getBoundingClientRect();
    if (!from || !to) {
      land(flight);
      return;
    }
    const box = (b: DOMRect) => ({ left: `${b.left - r.left}px`, top: `${b.top - r.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    Object.assign(ghost.style, box(to));
    const anim = ghost.animate(
      [
        { ...box(from), borderRadius: "7px", boxShadow: LIFT_SHADOW },
        { offset: 0.6, boxShadow: HOLD_SHADOW },
        { ...box(to), borderRadius: "7px", boxShadow: LAND_SHADOW },
      ],
      { duration: FLIGHT, easing: EASE },
    );
    // Lands when the flight ends, or after a grace period where animations are throttled (a hidden tab).
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(grace);
      land(flight);
    };
    const grace = window.setTimeout(finish, FLIGHT + LAND_GRACE);
    anim.finished.then(finish, () => {});
    return () => {
      done = true;
      window.clearTimeout(grace);
      anim.cancel();
    };
  }, [flight, land]);

  const paused = filter !== null || openKey !== null;
  const running = mode === "auto" && autoPlay && !paused;
  const queueRest = queueProp.filter((t) => !leaving.has(t.id));
  const next = queueRest.find((t) => !skipped.has(t.id));

  // Self-playing Auto mode: first lift after `startDelay`, then one every `interval`.
  useEffect(() => {
    if (!running || flight || !next) return;
    const wait = reduced ? 0 : started.current ? Math.max(0, interval - FLIGHT) : startDelay;
    const id = window.setTimeout(() => {
      started.current = true;
      lift(next);
    }, wait);
    return () => window.clearTimeout(id);
  }, [running, flight, next, reduced, interval, startDelay, lift]);

  /** Manual booking: a queued card dropped on a session goes there (split onward when it is too big). */
  const book = (taskId: string, slot: string) => {
    const task = queueRest.find((t) => t.id === taskId);
    if (!task || flight) return;
    const parts = buildParts(task, slot);
    if (!parts || parts[0]!.slot !== slot) return;
    setLeaving((s) => new Set(s).add(task.id));
    setPlaced((p) => [...p, ...parts]);
    onScheduleRef.current?.(task, parts.map(toPlacement));
  };

  // Details popover: anchored under the card, closed by Escape or a press outside.
  const openCard = useCallback(
    (key: string, el: HTMLElement) => {
      const root = rootRef.current;
      if (!root) return;
      if (openKey === key) {
        setOpenKey(null);
        return;
      }
      const r = root.getBoundingClientRect(), b = el.getBoundingClientRect();
      setPop({ key, left: Math.max(0, Math.min(b.left - r.left, r.width - 264)), top: b.bottom - r.top + 6 });
      setOpenKey(key);
    },
    [openKey, setOpenKey],
  );

  useEffect(() => {
    if (openKey === null) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (popRef.current?.contains(t) || t?.closest?.("[data-srn-card]")) return;
      setOpenKey(null);
    };
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const card = rootRef.current?.querySelector<HTMLElement>(`[data-srn-card="${CSS.escape(openKey)}"]`);
      setOpenKey(null);
      card?.focus();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [openKey, setOpenKey]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (openKey === null || pop?.key === openKey || !root) return;
    const el = root.querySelector<HTMLElement>(`[data-srn-card="${CSS.escape(openKey)}"]`);
    if (!el) return;
    const r = root.getBoundingClientRect(), b = el.getBoundingClientRect();
    setPop({ key: openKey, left: Math.max(0, Math.min(b.left - r.left, r.width - 264)), top: b.bottom - r.top + 6 });
  }, [openKey, pop]);

  const activate = (key: string) => (e: { currentTarget: HTMLElement }) => openCard(key, e.currentTarget);
  const onCardKey = (key: string) => (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    openCard(key, e.currentTarget);
  };

  const total = queueProp.length + new Set(scheduled.map((p) => p.task.id)).size;
  const shown = filterAgent
    ? queueProp.filter((t) => matches(t, filterAgent)).length +
      new Set(scheduled.filter((p) => matches(p.task, filterAgent)).map((p) => p.task.id)).size
    : total;
  const nowDayIndex = now ? days.findIndex((d) => d.id === now.dayId) : -1;
  const gridCols = `34px repeat(${days.length}, minmax(var(--day-min, 0px), 1fr))`;

  // What the open popover shows.
  const openPlaced = openKey !== null ? placed.find((p) => p.key === openKey) : undefined;
  const openQueued = openKey !== null && !openPlaced ? queueProp.find((t) => t.id === openKey) : undefined;
  const openTask = openPlaced?.task ?? openQueued;
  const openSlot = openPlaced ? openPlaced.slot.split(":") : null;
  const openDay = openSlot ? days.find((d) => d.id === openSlot[0]) : undefined;

  return (
    <section
      {...props}
      ref={rootRef}
      className={cn("@container relative w-[804px] max-w-full select-none font-sans", className)}
    >
      <style href="ui-scheduled-runs-keyframes" precedence="default">
        {KEYFRAMES}
      </style>

      {/* Toolbar */}
      <header className="flex h-7 items-center gap-3 @max-[49rem]:h-auto @max-[49rem]:flex-wrap @max-[49rem]:gap-y-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="text-[15px] font-medium leading-6 text-white">{title}</h2>
          {subtitle && <span className="text-[12px] leading-5 text-white/50 light:text-black/60">{subtitle}</span>}
        </div>
        <div className="ml-auto flex items-center gap-3 @max-[49rem]:flex-wrap">
          {agents.length > 0 && (
            <div role="group" aria-label={text.agents} className="flex items-center pl-[9px]">
              {agents.map((a, i) => {
                const on = filter === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    aria-label={a.label}
                    aria-pressed={on}
                    onClick={() => setFilter(on ? null : a.id)}
                    style={{ marginLeft: filter !== null ? 4 : -9, zIndex: agents.length - i }}
                    className={cn(
                      "relative flex h-[26px] items-center rounded-[7px] bg-card px-1.5 text-white/90 ring-card [&_svg]:size-3.5 [&_svg]:shrink-0",
                      "[transition:transform_0.16s_ease,margin-left_0.38s_cubic-bezier(0.32,0.72,0.24,1),opacity_0.2s_ease] hover:[transform:translateY(-1px)]",
                      focusRing,
                      filter !== null && !on && "opacity-60",
                    )}
                  >
                    {a.icon}
                    <span
                      aria-hidden
                      className="overflow-hidden whitespace-nowrap text-[12px] font-medium leading-4 text-white/90 [transition:max-width_0.38s_cubic-bezier(0.32,0.72,0.24,1),margin_0.38s_cubic-bezier(0.32,0.72,0.24,1),opacity_0.24s_ease]"
                      style={{ maxWidth: on ? 160 : 0, marginLeft: on ? 7 : 0, marginRight: on ? 2 : 0, opacity: on ? 1 : 0 }}
                    >
                      {a.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <span className="text-[12px] leading-5 tabular-nums text-white/50 light:text-black/60">{formatTaskCount(shown)}</span>
          <div
            role="radiogroup"
            aria-label={text.mode}
            className="flex h-7 items-center rounded-[8px] bg-white/7 p-0.5"
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
              e.preventDefault();
              const nextMode = mode === "auto" ? "manual" : "auto";
              setMode(nextMode);
              e.currentTarget.querySelector<HTMLElement>(`[data-mode="${nextMode}"]`)?.focus();
            }}
          >
            {(["auto", "manual"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                data-mode={m}
                aria-checked={mode === m}
                tabIndex={mode === m ? 0 : -1}
                onClick={() => setMode(m)}
                className={cn(
                  "flex h-6 items-center gap-[5px] rounded-[6px] px-2.5 text-[12.5px] font-medium leading-[15px]",
                  "[transition:color_0.16s_ease,background-color_0.16s_ease,box-shadow_0.16s_ease]",
                  focusRing,
                  mode === m ? "bg-card text-white ring-card" : "text-white/62",
                )}
              >
                {m === "auto" && (
                  <svg viewBox="0 0 12 12" className="size-3 shrink-0" fill="currentColor" aria-hidden>
                    <path d="M6 1.4c.3 2.1.9 2.7 3 3-2.1.3-2.7.9-3 3-.3-2.1-.9-2.7-3-3 2.1-.3 2.7-.9 3-3Z" />
                    <path d="M9.3 7.3c.1.8.4 1.1 1.2 1.2-.8.1-1.1.4-1.2 1.2-.1-.8-.4-1.1-1.2-1.2.8-.1 1.1-.4 1.2-1.2Z" />
                  </svg>
                )}
                {m === "auto" ? text.auto : text.manual}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mt-3 flex gap-3 @max-[49rem]:flex-col">
        {/* Queue */}
        <section
          aria-label={typeof queueLabel === "string" ? queueLabel : text.queue}
          className="relative flex w-[220px] shrink-0 flex-col rounded-[14px] bg-[#161618] px-1 pb-[14.5px] light:bg-[#f4f4f5] @max-[49rem]:w-auto"
        >
          <div className="mb-[8.5px] mt-[9px] flex h-5 shrink-0 items-center justify-between pl-2 pr-1.5">
            <span className="text-[11.5px] font-medium leading-5 text-white/50 light:text-black/60">{queueLabel}</span>
            <span
              aria-label={text.queueCount(queueRest.length)}
              className="grid h-[18px] min-w-5 place-items-center rounded-[6px] bg-white/8 px-1 pt-[2px] light:bg-[#a651f0]/6 text-[11px] font-medium leading-[14px] tabular-nums text-white/62"
            >
              {queueRest.length}
            </span>
          </div>
          <ul className="flex min-h-0 flex-1 flex-col gap-[10px] @max-[49rem]:min-h-24">
            {queueProp.map((t) => {
              const gone = leaving.has(t.id);
              const dim = !matches(t, filterAgent);
              return (
                <li
                  key={t.id}
                  className={cn(
                    "shrink-0",
                    "grow",
                    gone ? "h-0 [transition:height_0.42s_cubic-bezier(0.32,0.72,0.24,1)_0.14s]" : "h-[68px]",
                  )}
                >
                  <div
                    role="button"
                    tabIndex={gone ? -1 : 0}
                    data-srn-card={t.id}
                    data-srn-queue={t.id}
                    draggable={!gone}
                    aria-description={mode === "manual" ? text.schedule(t) : undefined}
                    onClick={mode === "manual" ? () => !flight && lift(t) : activate(t.id)}
                    onKeyDown={
                      mode === "manual"
                        ? (e) => {
                            if (e.key !== "Enter" && e.key !== " ") return;
                            e.preventDefault();
                            if (!flight) lift(t);
                          }
                        : onCardKey(t.id)
                    }
                    onDragStart={(e: DragEvent<HTMLDivElement>) => {
                      e.dataTransfer.setData("text/plain", t.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className={cn(
                      cardBase,
                      focusRing,
                      openKey === t.id ? selectedRing : "ring-card",
                      gone
                        ? "invisible opacity-0 [transition:opacity_0.16s_ease,visibility_0s_linear_0.16s]"
                        : "[transition:opacity_0.24s_ease]",
                      !gone && dim && "opacity-35",
                    )}
                  >
                    <CardBody task={t} percent={t.percent} />
                  </div>
                </li>
              );
            })}
          </ul>
          {queueRest.length === 0 && (
            <p className="pointer-events-none absolute inset-0 grid animate-[ui-fade_0.4s_ease_0.15s_both] place-items-center text-[11.5px] text-white/50 light:text-black/60">
              {emptyLabel}
            </p>
          )}
        </section>

        {/* Calendar */}
        <div
          role="grid"
          aria-label={typeof title === "string" ? title : undefined}
          className="flex min-w-0 flex-1 flex-col gap-1 @max-[49rem]:overflow-x-auto @max-[49rem]:[--day-min:11rem]"
        >
          <div role="row" className="grid h-[30px] shrink-0 gap-x-1" style={{ gridTemplateColumns: gridCols }}>
            <span />
            {days.map((d) => (
              <span
                key={d.id}
                role="columnheader"
                className="mt-0.5 flex h-[26px] items-center gap-1 rounded-[8px] bg-white/3 pl-2 text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-white/50 light:text-black/60 ring-inset-soft"
              >
                {d.weekday}
                <b className="text-[12px] font-medium normal-case leading-4 tracking-normal tabular-nums text-white/62">{d.date}</b>
              </span>
            ))}
          </div>
          {sessions.map((time, si) => (
            <div key={time} role="row" className="grid h-[156px] shrink-0 gap-x-1" style={{ gridTemplateColumns: gridCols }}>
              <span role="rowheader" className="pt-1.5 text-[11px] leading-4 tabular-nums text-white/50 light:text-black/60">
                {time}
              </span>
              {days.map((d, di) => {
                const id = slotId(d.id, si);
                const past = closed.has(id);
                const cards = placed.filter((p) => p.slot === id);
                const load = Math.min(1, cards.reduce((s, p) => s + (p.hidden ? 0 : p.percent), 0) / capacity);
                return (
                  <div
                    key={id}
                    role="gridcell"
                    onDragOver={(e) => {
                      if (past) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      book(e.dataTransfer.getData("text/plain"), id);
                    }}
                    className={cn("relative rounded-[10px] p-1 ring-inset-soft", !past && "bg-white/3")}
                  >
                    {/* names the cell (day, session, past) ahead of its cards; an aria-label would hide the cards' text from the name */}
                    <span className="sr-only">{text.slot(d, time, past)}</span>
                    {/* past: icons greyed and dimmed, text kept at AA contrast */}
                    <ul className={cn("flex flex-col gap-[3px]", past && "grayscale [&_svg]:opacity-45")}>
                      {cards.map((p) => (
                        <li key={p.key}>
                          <div
                            role="button"
                            tabIndex={p.hidden ? -1 : 0}
                            data-srn-card={p.key}
                            data-srn-slot-card={p.key}
                            onClick={activate(p.key)}
                            onKeyDown={onCardKey(p.key)}
                            onAnimationEnd={(e) => {
                              if (e.target === e.currentTarget && p.drop) setPlaced((all) => all.map((x) => (x.key === p.key ? { ...x, drop: false } : x)));
                            }}
                            className={cn(
                              cardBase,
                              focusRing,
                              openKey === p.key ? selectedRing : "ring-card",
                              "[transition:opacity_0.24s_ease]",
                              p.hidden && "invisible",
                              p.hidden && p.drop && "[transform:translateY(-6px)_scale(.96)] opacity-0",
                              !p.hidden && p.drop && !reduced && "animate-[ui-scheduled-runs-drop_0.46s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                            )}
                            style={p.hidden && p.drop ? undefined : { opacity: matches(p.task, filterAgent) ? 1 : 0.35 }}
                          >
                            <CardBody task={p.task} percent={p.percent} part={p.part} />
                          </div>
                        </li>
                      ))}
                    </ul>
                    {di === nowDayIndex && si === now?.session && (
                      <span
                        aria-hidden
                        className="absolute inset-x-0 -top-[2.5px] h-[1.5px] bg-[#ff6b5f] before:absolute before:-left-1 before:top-1/2 before:size-2 before:-translate-y-1/2 before:rounded-full before:bg-[#ff6b5f] light:bg-[#f04438] light:before:bg-[#f04438]"
                      />
                    )}
                    <span aria-hidden className="absolute inset-x-2 bottom-[9px] h-1 rounded-[2px] bg-white/6">
                      <i
                        className={cn(
                          "block h-full rounded-[2px] bg-[#55555c] light:bg-[#c8c8ce] [transition:width_0.52s_cubic-bezier(0.32,0.72,0.24,1)]",
                          past && "opacity-50",
                        )}
                        style={{ width: `${load * 100}%` }}
                      />
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {flight && (
        <div
          ref={ghostRef}
          aria-hidden
          className="pointer-events-none absolute z-20 flex flex-col gap-[3px] overflow-hidden rounded-[7px] bg-card pb-[5px] pl-1.5 pr-2 pt-[5px]"
          style={{ boxShadow: LAND_SHADOW } as CSSProperties}
        >
          <CardBody task={flight.task} percent={placed.find((p) => p.key === flight.key)?.percent ?? flight.task.percent} part={placed.find((p) => p.key === flight.key)?.part} />
        </div>
      )}

      {openTask && pop?.key === openKey && (
        <div
          ref={popRef}
          role="dialog"
          aria-label={openTask.title}
          className="absolute z-30 w-[264px] origin-top-left rounded-[10px] bg-card p-3 [box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_14px_32px_-10px_rgb(166_81_240/0.24),0_2px_6px_0_rgb(166_81_240/0.05)] animate-[ui-scheduled-runs-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both]"
          style={{ left: pop.left, top: pop.top }}
        >
          <div className="flex h-[18px] items-center gap-2">
            <span className={tile}>{openTask.icon}</span>
            <span className="min-w-0 truncate text-[13px] font-medium leading-[18px] text-white">{openTask.title}</span>
          </div>
          <p className="mt-2 text-[12px] leading-[17px] text-white/62">{openTask.description}</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-white/8 pt-2 text-[12px] leading-4">
            <dt className="text-white/50 light:text-black/60">{text.agent}</dt>
            <dd className="tabular-nums text-white/90">{openTask.agent}</dd>
            <dt className="text-white/50 light:text-black/60">{text.session}</dt>
            <dd className="tabular-nums text-white/90">
              {openDay && openSlot ? text.sessionName(openDay, sessions[Number(openSlot[1])] ?? "") : text.notScheduled}
            </dd>
            {openTask.metrics
              ?.filter((m) => m.name)
              .map((m, i) => (
                <div key={i} className="contents">
                  <dt className="text-white/50 light:text-black/60">{m.name}</dt>
                  <dd className="tabular-nums text-white/90">{m.value}</dd>
                </div>
              ))}
            <dt className="text-white/50 light:text-black/60">{text.needs}</dt>
            <dd className="tabular-nums text-white/90">
              {openPlaced
                ? text.needsPlaced(Math.round(openPlaced.percent))
                : text.needsQueued(openTask.percent, Math.max(1, Math.ceil(openTask.percent / capacity)))}
            </dd>
          </dl>
          {(!openPlaced || closed.has(openPlaced.slot)) && (
            <p className="mt-2 text-[11px] leading-[15px] text-white/50 light:text-black/60">{openPlaced ? text.sessionOver : text.dragHint}</p>
          )}
        </div>
      )}
    </section>
  );
}
