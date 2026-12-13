import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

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
  taskStatuses: { done: "done", running: "running", failed: "failed", waiting: "waiting" },
  taskDescription: (lane, status) => `${lane}, ${status}`,
  taskName: (lane, task, status, minutes, needsYou) => {
    const m = Math.round(minutes);
    const state = { done: `Done, took ${m}m`, running: `Running, ${m}m`, failed: `Failed, ${m}m`, waiting: `${needsYou}, ${m}m` }[status];
    return `${lane}: ${task} – ${state}`;
  },
};

const ROW = 50.4;
const BAR = 29.4;

const barTone: Record<AgentLaneTaskStatus, string> = {
  done: "bg-white/6 text-fg-soft hover:bg-white/8",
  running: "bg-[#0077ff]/23 text-[#4fb0fe] shadow-[inset_-2px_0_0_0_rgb(79_176_254/0.6)]",
  failed: "bg-[#ff3523]/17 text-[#ff8a7a]",
  waiting: "bg-[#fb6a00]/14 text-[#ffb35c]",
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
  onRangeClick,
  labels: labelOverrides,
  className,
  ...props
}: AgentLanesProps) {
  const text = { ...defaultLabels, ...labelOverrides, taskStatuses: { ...defaultLabels.taskStatuses, ...labelOverrides?.taskStatuses } };
  const reduced = useReducedMotion();
  const elapsed = useClock(autoPlay && !reduced, minutesPerSecond);
  const trackRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(566);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const ppm = width / windowMinutes;
  const x = (minutesAgo: number) => width - minutesAgo * ppm;
  const running = lanes.filter((l) => l.tasks.some((t) => t.status === "running")).length;
  const needs = lanes.filter((l) => l.status === "needs-you" || l.tasks.some((t) => t.status === "waiting")).length;
  const ticks: number[] = [];
  for (let m = windowMinutes - tickMinutes; m > 0; m -= tickMinutes) ticks.push(m);

  const geom = new Map<string, { x0: number; x1: number; row: number }>();
  lanes.forEach((lane, row) =>
    lane.tasks.forEach((t) => {
      const open = t.end === undefined;
      geom.set(t.id, { x0: x(t.start + elapsed), x1: open ? width : x((t.end ?? 0) + elapsed), row });
    }),
  );

  return (
    <section
      {...props}
      aria-label={title}
      className={cn("@container w-[47.5rem] max-w-full overflow-x-auto rounded-[10.5px] bg-card ring-card", className)}
    >
      <header className="flex h-[3.125rem] items-center gap-[12.5px] @max-[47.3rem]:min-w-[47.375rem] border-b border-line pl-[18px] pr-[17px]">
        {icon && <span className="-mr-[2px] flex size-[14.5px] items-center justify-center [&_svg]:size-[14.5px]">{icon}</span>}
        <h3 className="text-[13.65px] font-medium text-white">{title}</h3>
        {running > 0 && (
          <span className="flex items-center gap-[5.5px] text-[12.6px] text-subtle before:size-1.5 before:rounded-full before:bg-[#4ea1f3]">
            {text.running(running)}
          </span>
        )}
        {needs > 0 && (
          <span className="flex items-center gap-[7px] text-[12.6px] text-[#ffb35c] before:size-1.5 before:rounded-full before:bg-[#ffb35c]">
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

      <div className="grid pb-3 pl-[17px] pr-4 @max-[47.3rem]:min-w-[47.375rem]" style={{ gridTemplateColumns: `${labelWidth}px 1fr` }}>
        <div />
        <div className="relative h-[1.6875rem]" aria-hidden>
          {ticks.map((m) => (
            <span
              key={m}
              className="absolute top-[0.4375rem] -translate-x-1/2 text-[11.55px] leading-[14px] tabular-nums text-white/28"
              style={{ left: x(m) }}
            >
              {text.tick(m)}
            </span>
          ))}
          <span className="absolute right-0 top-[0.4375rem] rounded-[4px] bg-[#0077ff]/23 px-1.5 text-[10.5px] font-medium leading-[13px] text-[#4fb0fe]">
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
                      <span className="whitespace-nowrap rounded-[4px] bg-[#fb6a00]/14 px-[5px] text-[11.55px] leading-[14px] font-medium text-[#ffb35c]">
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

        {/* Track overlay: grid lines, bars and hand-off connectors share one coordinate space. */}
        <div
          ref={trackRef}
          className="relative col-start-2 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10px)]"
          style={{ height: lanes.length * ROW, marginTop: -lanes.length * ROW }}
        >
          <svg aria-hidden className="pointer-events-none absolute top-0 -left-[25.5px] h-full overflow-visible" style={{ width }}>
            <path d={ticks.map((m) => `M${x(m) + 25.5} 0V${lanes.length * ROW}`).join("")} stroke="rgb(255 255 255 / 0.06)" strokeDasharray="2 2" fill="none" />
          </svg>
          <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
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
                      d={`M${ax} ${ay}C${mx} ${ay} ${mx} ${ay} ${mx} ${ay + 10}L${mx} ${by - 10}C${mx} ${by} ${mx} ${by} ${bx} ${by}`}
                      fill="none"
                      stroke="#4fb0fe"
                      strokeOpacity=".6"
                      strokeWidth="1"
                      strokeDasharray="2 3"
                      className="animate-[ui-agent-lanes-flow_0.9s_linear_infinite]"
                    />
                  );
                }),
            )}
          </svg>
          {lanes.map((lane) =>
            lane.tasks.map((t) => {
              const g = geom.get(t.id)!;
              if (g.x1 < 0) return null;
              const open = t.end === undefined;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onTaskSelect?.(t, lane)}
                  aria-label={text.taskName(lane.name, t.label, t.status, open ? t.start + elapsed : t.start - (t.end as number), needsYouLabel)}
                  aria-description={text.taskDescription(lane.name, text.taskStatuses[t.status])}
                  className={cn(
                    "absolute flex items-center gap-1 overflow-hidden whitespace-nowrap rounded-[6.5px] pl-[8.5px] pr-1 text-left text-[12.6px] font-medium outline-offset-1 transition-[background-color,filter] duration-300 active:brightness-[.97]",
                    barTone[t.status],
                  )}
                  style={{ left: g.x0, width: Math.max(g.x1 - g.x0, 0), top: g.row * ROW + (ROW - BAR) / 2, height: BAR }}
                >
                  {t.icons?.map((ic, i) => (
                    <span key={i} className="relative flex size-[12.5px] shrink-0 items-center justify-center [&_svg]:size-[12.5px]">
                      {ic}
                    </span>
                  ))}
                  <span className="relative ml-[2.5px] min-w-0 flex-1 truncate [text-overflow:clip]">{t.label}</span>
                  {t.status === "waiting" && open && (
                    <span className="relative flex h-[19px] shrink-0 animate-[ui-pulse_1.6s_ease-in-out_infinite] items-center gap-1 rounded-[4px] bg-card px-[6.5px] text-[11.55px] leading-[14px] font-medium text-[#ffb35c] ring-card [--pulse-min:0.55]">
                      <TriangleAlert className="size-[12.5px] fill-current" strokeWidth={0} aria-hidden />
                      {needsYouLabel}
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>
      <style href="ui-agent-lanes-flow" precedence="default">{"@keyframes ui-agent-lanes-flow{to{stroke-dashoffset:-5}}"}</style>
    </section>
  );
}
