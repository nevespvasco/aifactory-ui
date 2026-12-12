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
  /** Width in px of the agent label column at native size. Defaults to 162. */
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
};

const ROW = 51;
const BAR = 29;

const barTone: Record<AgentLaneTaskStatus, string> = {
  done: "bg-[#29292c] text-muted hover:bg-[#303034] hover:text-fg-soft",
  running: "bg-[#1b2f4d] text-[#5aa2f2] hover:bg-[#203759]",
  failed: "bg-[#4a2224] text-[#f4796d] hover:bg-[#572729]",
  waiting: "bg-[#3a2819] text-[#f0a955] hover:bg-[#45301e]",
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
  minutesPerSecond = 0.44,
  needsYouLabel = "Needs you",
  idleLabel = "Idle",
  needsLabel = "needs you",
  labelWidth = 162,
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
      className={cn("@container w-[47.5rem] max-w-full overflow-x-auto rounded-xl border border-line bg-[#1c1c1e] shadow-card", className)}
    >
      <header className="flex h-[3.125rem] items-center gap-[0.625rem] @max-[47.3rem]:min-w-[47.375rem] border-b border-line pl-[1.1875rem] pr-[1.0625rem]">
        {icon && <span className="mr-[0.125rem] flex size-3 items-center justify-center">{icon}</span>}
        <h3 className="text-[0.875rem] font-medium text-fg">{title}</h3>
        {running > 0 && (
          <span className="flex items-center gap-1.5 text-[0.8125rem] text-muted">
            <span className="size-[0.375rem] rounded-full bg-[#4ea1f3]" />
            {text.running(running)}
          </span>
        )}
        {needs > 0 && (
          <span className="flex items-center gap-1.5 text-[0.8125rem] text-[#f0a955]">
            <span className="size-[0.375rem] rounded-full bg-[#b8824a]" />
            {needs} {needsLabel}
          </span>
        )}
        <button
          type="button"
          onClick={onRangeClick}
          className="ml-auto h-5 rounded-sm bg-[#2a2a2d] px-2 text-[0.8125rem] leading-5 text-fg-soft transition-colors hover:bg-[#333337] hover:text-fg"
        >
          {rangeLabel ?? text.range(windowMinutes)}
        </button>
      </header>

      <div className="grid pb-3 pl-[0.9375rem] pr-[1.0625rem] @max-[47.3rem]:min-w-[47.375rem]" style={{ gridTemplateColumns: `${labelWidth}px 1fr` }}>
        <div />
        <div className="relative h-[1.6875rem]" aria-hidden>
          {ticks.map((m) => (
            <span
              key={m}
              className="absolute top-[0.4375rem] -translate-x-1/2 text-[0.75rem] leading-[0.875rem] tracking-[0.02em] text-subtle"
              style={{ left: x(m) }}
            >
              {text.tick(m)}
            </span>
          ))}
          <span className="absolute right-0 top-[0.4375rem] rounded-[0.25rem] bg-[#1b2f4d] px-[0.375rem] text-[0.6875rem] font-medium leading-[0.875rem] text-[#5aa2f2]">
            {text.now}
          </span>
        </div>

        <ul className="contents">
          {lanes.map((lane) => (
            <li key={lane.id} className="contents">
              <div className="flex items-center gap-[0.625rem]" style={{ height: ROW }}>
                <span className="flex size-[1.625rem] shrink-0 items-center justify-center rounded-md border border-line bg-[#18181a] shadow-card">
                  {lane.icon}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-[0.4375rem]">
                    <span className="truncate text-[0.875rem] font-medium leading-[1.1875rem] text-fg">{lane.name}</span>
                    {lane.status === "idle" && (
                      <span className="rounded-[0.25rem] bg-[#2a2a2d] px-[0.3125rem] text-[0.75rem] leading-[1.0625rem] text-muted">
                        {idleLabel}
                      </span>
                    )}
                    {lane.status === "needs-you" && (
                      <span className="whitespace-nowrap rounded-[0.25rem] bg-[#3a2819] px-[0.3125rem] text-[0.75rem] leading-[1.0625rem] text-[#f0a955]">
                        {needsYouLabel}
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-[0.8125rem] leading-[1.1875rem] text-subtle">{lane.model}</span>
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
          {ticks.map((m) => (
            <span
              key={m}
              aria-hidden
              className="absolute inset-y-0 w-px bg-[repeating-linear-gradient(180deg,rgb(255_255_255/0.05)_0_2px,transparent_2px_4px)]"
              style={{ left: x(m) }}
            />
          ))}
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
                      stroke="#3f74b8"
                      strokeWidth="1"
                      strokeDasharray="2 3"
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
                  aria-description={text.taskDescription(lane.name, text.taskStatuses[t.status])}
                  className={cn(
                    "absolute flex items-center gap-[0.25rem] overflow-hidden whitespace-nowrap rounded-md pl-2 pr-1 text-left text-[0.78125rem] font-medium outline-offset-1 transition-colors duration-150",
                    barTone[t.status],
                    t.status === "running" && "rounded-r-[0.3125rem] border-r-2 border-[#4ea1f3]",
                  )}
                  style={{ left: g.x0, width: Math.max(g.x1 - g.x0, 0), top: g.row * ROW + (ROW - BAR) / 2, height: BAR }}
                >
                  {t.status === "running" && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 animate-shimmer bg-[linear-gradient(90deg,transparent_30%,rgb(110_170_255/0.16)_50%,transparent_70%)] bg-[length:200%_100%] [animation-duration:2.4s]"
                    />
                  )}
                  {t.icons?.map((ic, i) => (
                    <span key={i} className="relative flex size-[0.8125rem] shrink-0 items-center justify-center">
                      {ic}
                    </span>
                  ))}
                  <span className="relative ml-[0.1875rem] min-w-0 flex-1 truncate [text-overflow:clip]">{t.label}</span>
                  {t.status === "waiting" && open && (
                    <span className="relative flex h-[1.3125rem] shrink-0 items-center gap-[0.3125rem] rounded-[0.3125rem] px-[0.375rem] text-[0.71875rem] text-[#f0a955]">
                      {/* the pulse sits on the fill and icon only, so the label keeps its contrast at every phase */}
                      <span aria-hidden className="absolute inset-0 rounded-[0.3125rem] bg-[#2a2019] animate-pulse-soft" />
                      <TriangleAlert className="relative size-[0.6875rem] fill-current animate-pulse-soft" strokeWidth={0} />
                      <span className="relative">{needsYouLabel}</span>
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>
    </section>
  );
}
