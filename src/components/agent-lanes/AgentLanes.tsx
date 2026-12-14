import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type AgentLaneStatus = "running" | "idle" | "needs-you";
export type AgentLaneTaskStatus = "done" | "running" | "failed" | "waiting";

export interface AgentLaneTask {
  id: string;
  /** Task title shown inside the bar. */
  label: string;
  /** Start, in minutes before now (e.g. 27 = started 27 minutes ago). */
  start: number;
  /** End, in minutes before now. Omit for tasks that are still open (running / waiting). */
  end?: number;
  status: AgentLaneTaskStatus;
  /** Tool / integration marks shown before the label. */
  icons?: ReactNode[];
  /** Id of a task (any lane) whose output this task consumes; draws a dotted hand-off connector. */
  dependsOn?: string;
  /** What the task did, listed in the detail popover a click on the bar opens. */
  steps?: string[];
  /** Question the agent waits on; the detail popover shows it with Reject / Approve. */
  question?: string;
}

export interface AgentLane {
  id: string;
  /** Agent name. */
  name: string;
  /** Model label under the name. */
  model: string;
  /** Model vendor mark for the avatar tile. */
  icon?: ReactNode;
  /** Adds a status badge next to the name ("Idle", "Needs you"). */
  status?: AgentLaneStatus;
  tasks: AgentLaneTask[];
}

/** UI text the timeline builds itself (title, range, needs-you and idle copy have their own props). */
export interface AgentLanesLabels {
  /** Header count of lanes with a running task, e.g. "2 running". */
  running: (count: number) => string;
  /** Default range chip text when `rangeLabel` is not set, e.g. "Last 30m". */
  range: (minutes: number) => string;
  /** Axis tick text, e.g. "−5m". `minutes` is how long before now. */
  tick: (minutes: number) => string;
  /** Marker at the right edge of the axis. */
  now: string;
  /** Words for task statuses, used in the task bar description. */
  taskStatuses: Record<AgentLaneTaskStatus, string>;
  /** Accessible description of a task bar; `status` is already translated. */
  taskDescription: (laneName: string, status: string) => string;
  /** Accessible name of a task bar, e.g. "Researcher: Competitor pricing – Done, took 11m"; `minutes` is the time it ran. */
  taskName: (laneName: string, task: string, status: AgentLaneTaskStatus, minutes: number, needsYou: string) => string;
  /** Status and duration after the agent name in the detail popover, e.g. "· Done · 11m". */
  taskMeta: (status: AgentLaneTaskStatus, minutes: number, needsYou: string) => string;
  /** Screen-reader announcement of how many tasks wait on the user, e.g. "1 task need you". */
  pending: (count: number) => string;
  /** Detail popover buttons for a task that waits on the user. */
  approve: string;
  reject: string;
}

export interface AgentLanesProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card title. */
  title?: string;
  /** Icon before the title. */
  icon?: ReactNode;
  lanes: AgentLane[];
  /** Visible window in minutes. */
  windowMinutes?: number;
  /** Minutes between axis ticks. */
  tickMinutes?: number;
  /** Label of the range chip in the header. */
  rangeLabel?: string;
  /** Advance the clock: finished work drifts left while open tasks keep growing. */
  autoPlay?: boolean;
  /** Timeline minutes that pass per real second while `autoPlay` is on. */
  minutesPerSecond?: number;
  /** Badge / chip copy for lanes and tasks that wait on the user. */
  needsYouLabel?: string;
  /** Text after the count in the header's attention chip ("1 <needsLabel>"), e.g. "needs you" or "need you". Defaults to "needs you". */
  needsLabel?: string;
  /** Width in px of the agent label column at native size. Defaults to 160. */
  labelWidth?: number;
  /** Badge copy for idle lanes. */
  idleLabel?: string;
  /** Called when a task bar is activated. */
  onTaskSelect?: (task: AgentLaneTask, lane: AgentLane) => void;
  /** Id of the task whose detail popover is open (controlled); `null` for none. */
  openTaskId?: string | null;
  /** Initially open detail popover (uncontrolled). */
  defaultOpenTaskId?: string | null;
  /** Called when a click opens or closes a task's detail popover. */
  onOpenTaskIdChange?: (id: string | null) => void;
  /** Called from the Reject / Approve buttons of a waiting task's popover. */
  onTaskDecision?: (task: AgentLaneTask, lane: AgentLane, decision: "approve" | "reject") => void;
  /** Called when the range chip is pressed. */
  onRangeClick?: () => void;
  /** Override any UI text. */
  labels?: Partial<AgentLanesLabels>;
}

const defaultLabels: AgentLanesLabels = {
  running: (n) => `${n} running`,
  range: (m) => `Last ${m}m`,
  tick: (m) => `−${m}m`,
  now: "now",
  taskStatuses: {
    done: "done",
    running: "running",
    failed: "failed",
    waiting: "waiting",
  },
  taskDescription: (lane, status) => `${lane}, ${status}`,
  taskName: (lane, task, status, minutes, needsYou) => {
    const m = Math.round(minutes);
    const state = {
      done: `Done, took ${m}m`,
      running: `Running, ${m}m`,
      failed: `Failed, ${m}m`,
      waiting: `${needsYou}, ${m}m`,
    }[status];
    return `${lane}: ${task} – ${state}`;
  },
  taskMeta: (status, minutes, needsYou) => {
    const word = {
      done: "Done",
      running: "Running",
      failed: "Failed",
      waiting: needsYou,
    }[status];
    return `· ${word} · ${Math.round(minutes)}m`;
  },
  pending: (n) => `${n} task${n === 1 ? "" : "s"} need you`,
  approve: "Approve",
  reject: "Reject",
};

const ROW = 50.4;
const BAR = 29.4;

const barTone: Record<AgentLaneTaskStatus, string> = {
  done: "bg-white/6 text-fg-soft",
  running:
    "bg-[#0077ff]/23 text-[#4fb0fe] [box-shadow:inset_-2px_0_0_0_color-mix(in_srgb,#4fb0fe_60%,transparent)] light:bg-[#008ff5]/10 light:text-[#006dcb]/95 light:[box-shadow:inset_-2px_0_0_0_rgb(0_96_226/0.5)]",
  failed: "bg-[#ff3523]/17 text-[#ff8a7a] light:bg-[#f52b00]/9 light:text-[#d72400]/86",
  waiting: "bg-[#fb6a00]/14 text-[#ffb35c] light:bg-[#ff9c00]/16 light:text-[#9a5200]",
};

function useClock(active: boolean, rate: number) {
  const [elapsed, setElapsed] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    if (!active) return;
    // Interval rather than rAF so the clock also advances in throttled / background tabs.
    const tick = () => {
      const t = performance.now();
      if (start.current === null) start.current = t;
      setElapsed(((t - start.current) / 1000) * rate);
    };
    const id = window.setInterval(tick, 1000 / 60);
    return () => window.clearInterval(id);
  }, [active, rate]);
  return elapsed;
}

/** Swim-lane timeline of what each agent did in the last N minutes, ending at a live "now" edge. */
export function AgentLanes({
  title = "Agents",
  icon,
  lanes,
  windowMinutes = 30,
  tickMinutes = 5,
  rangeLabel,
  autoPlay = true,
  minutesPerSecond = 0.485,
  needsYouLabel = "Needs you",
  idleLabel = "Idle",
  needsLabel = "needs you",
  labelWidth = 160,
  onTaskSelect,
  openTaskId,
  defaultOpenTaskId = null,
  onOpenTaskIdChange,
  onTaskDecision,
  onRangeClick,
  labels: labelOverrides,
  className,
  ...props
}: AgentLanesProps) {
  const text = {
    ...defaultLabels,
    ...labelOverrides,
    taskStatuses: {
      ...defaultLabels.taskStatuses,
      ...labelOverrides?.taskStatuses,
    },
  };
  const reduced = useReducedMotion();
  const elapsed = useClock(autoPlay && !reduced, minutesPerSecond);
  const titleId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const [openId, setOpenId] = useControllableState<string | null>({
    value: openTaskId,
    defaultValue: defaultOpenTaskId,
    onChange: onOpenTaskIdChange,
  });
  const [width, setWidth] = useState(566);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (openId === null) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !trackRef.current?.contains(e.target as Node)) setOpenId(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [openId, setOpenId]);

  const ppm = width / windowMinutes;
  const shift = elapsed * ppm;
  const x = (minutesAgo: number) => width - minutesAgo * ppm;
  const running = lanes.filter((l) => l.tasks.some((t) => t.status === "running")).length;
  const needs = lanes.filter((l) => l.status === "needs-you" || l.tasks.some((t) => t.status === "waiting")).length;
  const waiting = lanes.reduce((n, l) => n + l.tasks.filter((t) => t.status === "waiting").length, 0);
  const ticks: number[] = [];
  for (let m = windowMinutes - tickMinutes; m > 0; m -= tickMinutes) ticks.push(m);

  /** Bar geometry in the moving layer's coordinates: the layer slides left by `shift`, open bars grow to the now edge. */
  const geom = new Map<string, { x0: number; x1: number; row: number }>();
  lanes.forEach((lane, row) =>
    lane.tasks.forEach((t) => {
      geom.set(t.id, {
        x0: x(t.start),
        x1: t.end === undefined ? width + shift - 0.5 : x(t.end),
        row,
      });
    }),
  );
  const minutesOf = (t: AgentLaneTask) => (t.end === undefined ? t.start + elapsed : t.start - t.end);

  const openLane = openId === null ? undefined : lanes.find((l) => l.tasks.some((t) => t.id === openId));
  const openTask = openLane?.tasks.find((t) => t.id === openId);
  const openGeom = openTask && geom.get(openTask.id);
  const hasDetail = (t: AgentLaneTask) => Boolean(t.steps?.length || t.question);
  const below = openGeom ? openGeom.row < lanes.length / 2 : true;

  return (
    <>
      <section
        {...props}
        aria-labelledby={titleId}
        className={cn("@container relative w-[47.5rem] max-w-full overflow-x-auto rounded-[10.5px] bg-card ring-card", className)}
      >
        <header className="flex h-[3.1875rem] items-center gap-3 @max-[47.3rem]:min-w-[47.375rem] border-b border-line pl-[18px] pr-[17px]">
          {icon && <span className="-mr-[0.5px] flex size-[14.5px] items-center justify-center [&_svg]:size-[14.5px]">{icon}</span>}
          <h3 id={titleId} className="text-[13.65px] font-medium text-white">
            {title}
          </h3>
          {running > 0 && (
            <span className="flex items-center gap-[5.5px] text-[12.6px] text-subtle before:size-1.5 before:rounded-full before:bg-[#4ea1f3]">
              {text.running(running)}
            </span>
          )}
          {needs > 0 && (
            <span className="flex items-center gap-[7px] text-[12.6px] text-[#ffb35c] before:size-1.5 before:rounded-full before:bg-[#ffb35c] light:text-[#9a5200] light:before:bg-[#b25e00]">
              {needs} {needsLabel}
            </span>
          )}
          <button
            type="button"
            onClick={onRangeClick}
            className="ml-auto h-5 rounded-[6.5px] bg-fill px-2 text-[12.6px] leading-5 font-medium text-fg-soft"
          >
            {rangeLabel ?? text.range(windowMinutes)}
          </button>
        </header>

        <div
          className="grid pb-[13px] pl-[17px] pr-4 @max-[47.3rem]:min-w-[47.375rem]"
          style={{ gridTemplateColumns: `${labelWidth}px 1fr` }}
        >
          <div />
          <div className="relative h-[1.71875rem]" aria-hidden>
            {ticks.map((m) => (
              <span
                key={m}
                className="absolute top-[0.40625rem] -translate-x-1/2 text-[11.55px] leading-[14px] tabular-nums text-white/50 light:text-black/60"
                style={{ left: x(m) }}
              >
                {text.tick(m)}
              </span>
            ))}
            <span className="absolute right-0 top-[0.40625rem] rounded-[4px] bg-[#0077ff]/23 px-1.5 text-[10.5px] font-medium leading-[13px] text-[#4fb0fe] light:bg-[#008ff5]/10 light:text-[#006dcb]/95">
              {text.now}
            </span>
          </div>

          <ul className="contents">
            {lanes.map((lane) => (
              <li key={lane.id} className="contents">
                <div className="flex items-center gap-[0.625rem]" style={{ height: ROW }}>
                  <span className="flex size-[25px] shrink-0 items-center justify-center rounded-[6.5px] bg-card ring-card">
                    {lane.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-[0.4375rem]">
                      <span className="truncate text-[13.65px] font-medium leading-4 text-fg">{lane.name}</span>
                      {lane.status === "idle" && (
                        <span className="rounded-[4px] bg-fill px-[5px] text-[11.55px] leading-[14px] font-medium text-fg-soft">
                          {idleLabel}
                        </span>
                      )}
                      {lane.status === "needs-you" && (
                        <span className="whitespace-nowrap rounded-[4px] bg-[#fb6a00]/14 px-[5px] text-[11.55px] leading-[14px] font-medium text-[#ffb35c] light:bg-[#ff9c00]/16 light:text-[#9a5200]">
                          {needsYouLabel}
                        </span>
                      )}
                    </span>
                    <span className="mt-[3px] block truncate text-[12.6px] leading-[15px] text-subtle">{lane.model}</span>
                  </span>
                </div>
                <div className="border-b border-line" style={{ height: ROW }} />
              </li>
            ))}
          </ul>

          {/* Track: fixed grid lines; a layer that slides left as time passes holds the bars and hand-off connectors. */}
          <div
            ref={trackRef}
            className="relative col-start-2 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10px)]"
            style={{
              height: lanes.length * ROW,
              marginTop: -lanes.length * ROW,
            }}
          >
            <div className="absolute inset-y-0 left-0" style={{ width, transform: `translateX(${-shift}px)` }}>
              <svg aria-hidden className="pointer-events-none absolute inset-y-0 -left-[3px] h-full overflow-visible" style={{ width }}>
                <path
                  d={ticks.map((m) => `M${x(m) + shift + 3} 0V${lanes.length * ROW}`).join("")}
                  stroke="rgb(255 255 255 / 0.06)"
                  strokeDasharray="2 2"
                  fill="none"
                />
                {lanes.flatMap((lane) =>
                  lane.tasks
                    .filter((t) => t.dependsOn && geom.has(t.dependsOn))
                    .map((t) => {
                      const a = geom.get(t.dependsOn!)!;
                      const b = geom.get(t.id)!;
                      const ax = a.x1 + 3;
                      const ay = a.row * ROW + ROW / 2;
                      const bx = b.x0 - 1;
                      const by = b.row * ROW + ROW / 2;
                      const mx = Math.min(ax + 6, bx - 6);
                      return (
                        <path
                          key={t.id}
                          transform="translate(3 0)"
                          d={`M${ax} ${ay}C${mx} ${ay} ${mx} ${ay} ${mx} ${ay + 10}L${mx} ${by - 10}C${mx} ${by} ${mx} ${by} ${bx} ${by}`}
                          fill="none"
                          stroke="#4fb0fe"
                          strokeOpacity=".6"
                          strokeWidth="1"
                          strokeDasharray="2 4"
                          className="animate-[ui-agent-lanes-flow_0.9s_linear_-0.35s_infinite]"
                        />
                      );
                    }),
                )}
              </svg>
              <ul>
                {lanes.map((lane) =>
                  lane.tasks.map((t) => {
                    const g = geom.get(t.id)!;
                    if (g.x1 - shift < 0) return null;
                    const open = t.end === undefined;
                    const detail = hasDetail(t);
                    return (
                      <li
                        key={t.id}
                        className="absolute"
                        style={{
                          left: g.x0,
                          width: Math.max(g.x1 - g.x0, 0),
                          top: g.row * ROW + (ROW - BAR) / 2,
                          height: BAR,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onTaskSelect?.(t, lane);
                            if (detail) setOpenId((cur) => (cur === t.id ? null : t.id));
                          }}
                          aria-label={text.taskName(lane.name, t.label, t.status, minutesOf(t), needsYouLabel)}
                          aria-description={text.taskDescription(lane.name, text.taskStatuses[t.status])}
                          aria-expanded={detail ? openId === t.id : undefined}
                          className={cn(
                            "flex size-full items-center gap-1 overflow-hidden whitespace-nowrap rounded-[6.5px] pl-[8.5px] pr-1 text-left text-[12.6px] font-medium outline-offset-1 transition-[filter] duration-300 active:brightness-[.97]",
                            barTone[t.status],
                          )}
                        >
                          {t.icons?.map((ic, i) => (
                            <span
                              key={i}
                              className="relative flex size-[12.5px] shrink-0 items-center justify-center [&_svg]:size-[12.5px]"
                            >
                              {ic}
                            </span>
                          ))}
                          <span className="relative ml-[2.5px] min-w-0 flex-1 truncate [text-overflow:clip]">{t.label}</span>{" "}
                          {t.status === "waiting" && open && (
                            <span className="relative flex h-[19px] shrink-0 animate-[ui-pulse_1.6s_ease-in-out_infinite] items-center gap-1 rounded-[4px] bg-card px-[6.5px] text-[11.55px] leading-[14px] font-medium text-[#ffb35c] ring-card [--pulse-min:0.55] light:text-[#9a5200]">
                              <TriangleAlert className="size-[12.5px] fill-current" strokeWidth={0} aria-hidden />
                              {needsYouLabel}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  }),
                )}
              </ul>
            </div>
            {openTask && openLane && openGeom && hasDetail(openTask) && (
              <div
                role={openTask.question ? "dialog" : "tooltip"}
                aria-label={openTask.question ? `${openLane.name}: ${openTask.label}` : undefined}
                className="absolute z-10 w-max max-w-[17rem] -translate-x-1/2 animate-[ui-in_0.18s_ease_both] rounded-[8.5px] bg-[#fafafa]/94 px-[10.5px] pt-[7.5px] pb-[8px] text-black/82 shadow-[0_8px_24px_-8px_rgb(0_0_0/0.6)] [--in-y:0px] light:bg-[#1c1c1f]/94 light:text-[#ffffff]/82"
                style={{
                  left: (Math.max(openGeom.x0 - shift, 0) + Math.min(openGeom.x1 - shift, width)) / 2,
                  ...(below
                    ? { top: openGeom.row * ROW + (ROW - BAR) / 2 + BAR + 4 }
                    : {
                        bottom: lanes.length * ROW - (openGeom.row * ROW + (ROW - BAR) / 2) + 4,
                      }),
                }}
              >
                <p className="flex gap-[4.5px] text-[11.55px] leading-4 text-black/50 light:text-[#ffffff]/50">
                  <span>{openLane.name}</span>
                  <span>{text.taskMeta(openTask.status, minutesOf(openTask), needsYouLabel)}</span>
                </p>
                {openTask.question && <p className="mt-[3px] text-[12.6px] leading-[19px]">{openTask.question}</p>}
                {openTask.steps && openTask.steps.length > 0 && (
                  <ul className="mt-[2px]">
                    {openTask.steps.map((s, i) => (
                      <li
                        key={i}
                        className="relative pl-[10.5px] text-[12.6px] leading-[19px] whitespace-nowrap before:absolute before:top-[8px] before:left-[1px] before:size-[3px] before:rounded-full before:bg-black/30 light:before:bg-[#ffffff]/30"
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                )}
                {openTask.question && (
                  <div className="mt-2 flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onTaskDecision?.(openTask, openLane, "reject");
                        setOpenId(null);
                      }}
                      className="h-6 rounded-[6.5px] bg-black/6 px-2.5 text-[12.6px] font-medium text-black/82 outline-offset-1 light:bg-[#ffffff]/8 light:text-[#ffffff]/82"
                    >
                      {text.reject}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTaskDecision?.(openTask, openLane, "approve");
                        setOpenId(null);
                      }}
                      className="h-6 rounded-[6.5px] bg-black/88 px-2.5 text-[12.6px] font-medium text-[#ffffff] outline-offset-1 light:bg-[#ffffff] light:text-black"
                    >
                      {text.approve}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {waiting > 0 && (
          <span role="status" className="sr-only bottom-0 left-0 !m-0 h-px pt-px text-[13.65px] text-fg-soft">
            {text.pending(waiting)}
          </span>
        )}
        <style href="ui-agent-lanes-flow" precedence="default">
          {"@keyframes ui-agent-lanes-flow{to{stroke-dashoffset:-6}}"}
        </style>
      </section>
    </>
  );
}
