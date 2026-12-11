/**
 * Shared pieces of the mission-control / mission-timeline blocks.
 * Reuses: SegmentedControl (filter tabs), FleetAgent / FleetStatus types from agent-fleet,
 * brand glyphs from agent-lanes/story-icons. Everything else is block-specific markup.
 */
import { useEffect, useId, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { CircleCheck, TriangleAlert, User } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { SegmentedControl } from "@/components/segmented-control";
import type { FleetAgent, FleetStatus } from "@/components/agent-fleet";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

// api-audit-ignore format "en-US" is the fallback locale of the default money formatter when `locale` is not passed (keeps the original
// "$2.15" output); apps pass `currency` / `locale` or `formatMoney`.

/* ---------------------------------------------------------------- clock */

/** Seconds elapsed since mount, multiplied by `speed`. */
export function useSimClock(speed = 1, active = true) {
  const [t, setT] = useState(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!active || reduced) return;
    const start = performance.now();
    const h = setInterval(() => setT(((performance.now() - start) / 1000) * speed), 100);
    return () => clearInterval(h);
  }, [speed, active, reduced]);
  return t;
}

export const formatClock = (minutesOfDay: number) => {
  const m = Math.floor(((minutesOfDay % 1440) + 1440) % 1440);
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
export const mss = (s: number) => `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, "0")}s`;

/* ------------------------------------------------------------- header */

export interface MissionFilter {
  value: string;
  label: string;
  count: number;
}

export function MissionHeader({
  title,
  filters,
  value,
  onValueChange,
  filterLabel,
}: {
  title: string;
  filters: MissionFilter[];
  value?: string;
  onValueChange?: (value: string) => void;
  /** Accessible name of the filter tabs. Defaults to "<title> filter". */
  filterLabel?: string;
}) {
  return (
    <header className="flex h-6 items-center justify-between">
      <h2 className="text-[0.71875rem] font-medium leading-none text-fg">{title}</h2>
      <SegmentedControl
        variant="track"
        aria-label={filterLabel ?? `${title} filter`}
        value={value}
        defaultValue={filters[0]?.value}
        onValueChange={onValueChange}
        className="[&>button]:h-5 [&>button]:px-2 [&>button]:text-[0.625rem] !p-0.5 !rounded-[0.4375rem] !bg-[#252527]"
        options={filters.map((f) => ({
          value: f.value,
          label: (
            <>
              {f.label} <span className="ml-0.5 font-normal text-subtle">{f.count}</span>
            </>
          ),
        }))}
      />
    </header>
  );
}

/* ------------------------------------------------------ since you looked */

export type PulseKind = "done" | "needs-you" | "failed";
export interface PulseEvent {
  id: string;
  kind: PulseKind;
  /** Minutes after the start of the window at mount. */
  at: number;
  /** Peak height, 0..1. */
  weight: number;
}

const kindColor: Record<PulseKind, string> = { done: "#d4d4d8", "needs-you": "#f0a04a", failed: "#f0625f" };
const W = 821;
const H = 72;
const SIGMA = 17.5;
const PEAK = 60;

/** UI text of the activity chart. */
export interface SinceYouLookedLabels {
  /** "Since 10:54 AM"; `time` is already formatted. */
  since: (time: string) => string;
  /** Window chip ("45m"). */
  windowShort: (minutes: number) => string;
  /** Word after the done count. */
  done: string;
  /** Words after the needs-you count. */
  needYou: string;
  /** Word after the failed count. */
  failed: string;
  /** Accessible name of the chart. */
  chart: string;
}

const defaultSinceLabels: SinceYouLookedLabels = {
  since: (time) => `Since ${time}`,
  windowShort: (m) => `${m}m`,
  done: "done",
  needYou: "need you",
  failed: "failed",
  chart: "Agent activity while you were away",
};

export interface SinceYouLookedProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: string;
  /** Start of the window at mount, minutes since midnight. */
  startMinutes: number;
  /** Window length in minutes. */
  windowMinutes: number;
  events: PulseEvent[];
  /** Simulated seconds per real second (the window slides along). 0 freezes it. */
  speed?: number;
  /** Formats a clock time given in minutes since midnight. Defaults to "10:54 AM". */
  formatTime?: (minutesOfDay: number) => string;
  /** Override any UI text. */
  labels?: Partial<SinceYouLookedLabels>;
}

/** Activity chart for the time the user was away, with per-outcome counts. */
export function SinceYouLooked({
  title = "Since you looked",
  startMinutes,
  windowMinutes,
  events,
  speed = 0,
  formatTime = formatClock,
  labels,
  className,
  ...rest
}: SinceYouLookedProps) {
  const l = { ...defaultSinceLabels, ...labels };
  const gradientId = useId();
  const t = useSimClock(speed, speed > 0);
  const shift = t / 60; // minutes
  const px = W / windowMinutes;
  const start = startMinutes + shift;
  const xs = events.map((e) => (e.at - shift) * px);
  const level = (x: number) => events.reduce((a, e, i) => a + e.weight * PEAK * Math.exp(-0.5 * ((x - xs[i]) / SIGMA) ** 2), 0);
  const N = 164;
  const pts = useMemo(
    () => Array.from({ length: N + 1 }, (_, i) => [(i / N) * W, H - Math.min(PEAK + 4, level((i / N) * W))] as const),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shift, events],
  );
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const counts = (k: PulseKind) => events.filter((e) => e.kind === k).length;
  return (
    <section {...rest} aria-label={title} className={cn("rounded-[0.875rem] border border-line bg-[#1c1c1e] px-3 pb-[0.4375rem] pt-3", className)}>
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-[0.625rem] font-medium leading-[0.875rem] text-fg">{title}</h3>
          <p className="mt-[0.1875rem] flex items-center gap-[0.3125rem] text-[0.60625rem] leading-[0.875rem] text-muted">
            {l.since(formatTime(start))}
            <span className="rounded-[0.25rem] bg-[#29292c] px-[0.25rem] text-[0.59375rem] leading-[0.8125rem] text-fg-soft">{l.windowShort(windowMinutes)}</span>
          </p>
        </div>
        <ul className="mt-[0.1875rem] flex items-center gap-[0.625rem] text-[0.59375rem] text-muted" aria-live="polite">
          <li className="flex items-center gap-[0.25rem]">
            <CircleCheck className="size-[0.625rem]" strokeWidth={1.75} />
            <span className="font-semibold text-fg-soft">{counts("done")}</span> {l.done}
          </li>
          <li className="flex items-center gap-[0.25rem]">
            <User className="size-[0.625rem]" strokeWidth={1.75} />
            <span className="font-semibold text-fg-soft">{counts("needs-you")}</span> {l.needYou}
          </li>
          <li className="flex items-center gap-[0.25rem]">
            <TriangleAlert className="size-[0.625rem]" strokeWidth={1.75} />
            <span className="font-semibold text-fg-soft">{counts("failed")}</span> {l.failed}
          </li>
        </ul>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="mt-[0.625rem] block h-[4.5rem] w-full overflow-visible" preserveAspectRatio="none" role="img" aria-label={l.chart}>
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <g stroke="rgb(255 255 255 / 0.055)">
          {[0, 18, 36, 54, 72].map((y) => (
            <line key={y} x1="0" x2={W} y1={y + 0.5} y2={y + 0.5} />
          ))}
        </g>
        {xs[0] > 0 && xs[0] < W && <line x1={xs[0]} x2={xs[0]} y1="0" y2={H} stroke="rgb(255 255 255 / 0.07)" />}
        <path d={`${line}L${W} ${H}L0 ${H}Z`} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="#a9a9ae" strokeWidth="1.25" strokeLinejoin="round" />
        {events.map((e, i) =>
          xs[i] > 0 && xs[i] < W ? <circle key={e.id} cx={xs[i]} cy={H - Math.min(PEAK + 4, level(xs[i]))} r="2.1" fill={kindColor[e.kind]} stroke="#1c1c1e" strokeWidth="0.6" /> : null,
        )}
      </svg>
      <div className="mt-[0.25rem] flex justify-between text-[0.53125rem] leading-3 text-subtle">
        <span>{formatTime(start)}</span>
        <span>{formatTime(start + windowMinutes)}</span>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ needs you */

export interface NeedsYouItem {
  id: string;
  title: string;
  detail: string;
  /** `waiting`: ticking timer; `failed`: static. */
  state: "waiting" | "failed";
  /** Seconds the item has waited at mount. */
  waitingSeconds?: number;
  /** Status copy override, e.g. "Failed". */
  statusLabel?: string;
}

const Sparkle = ({ color }: { color: string }) => (
  <svg aria-hidden viewBox="0 0 12 12" className="size-[0.6875rem] shrink-0" fill={color}>
    <path d="M5 .8c.3 2.6 1.4 3.7 4 4-2.6.3-3.7 1.4-4 4-.3-2.6-1.4-3.7-4-4 2.6-.3 3.7-1.4 4-4Z" />
    <circle cx="9.6" cy="9.6" r="1" />
  </svg>
);

/** UI text of the needs-you queue (the heading is the `title` prop). */
export interface NeedsYouLabels {
  /** Status of a failed item without its own `statusLabel`. */
  failed: string;
  /** Status of a waiting item; `time` is already formatted. */
  waiting: (time: string) => string;
}

const defaultNeedsYouLabels: NeedsYouLabels = { failed: "Failed", waiting: (time) => `Waiting for you · ${time}` };

export interface NeedsYouPanelProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: string;
  items: NeedsYouItem[];
  /** Called with the item that was pressed. */
  onOpen?: (item: NeedsYouItem) => void;
  /** Detail and status lines start at the card's left padding instead of lining up with the title. */
  flush?: boolean;
  /** Formats the waiting time given in seconds. Defaults to "14m 00s". */
  formatDuration?: (seconds: number) => string;
  /** Override any UI text. */
  labels?: Partial<NeedsYouLabels>;
}

export function NeedsYouPanel({
  title = "Needs you",
  items,
  onOpen,
  flush = false,
  formatDuration = mss,
  labels,
  className,
  ...rest
}: NeedsYouPanelProps) {
  const l = { ...defaultNeedsYouLabels, ...labels };
  const t = useSimClock(1);
  return (
    <section {...rest} aria-label={title} className={cn("rounded-[0.875rem] bg-[#171719] px-[0.125rem] pb-[0.625rem] pt-[0.5rem]", className)}>
      <h3 className="flex h-[0.875rem] items-center gap-[0.25rem] pl-[0.6875rem] text-[0.53125rem] font-medium uppercase leading-none tracking-[0.1em] text-subtle">
        <svg aria-hidden viewBox="0 0 12 12" className="size-[0.6875rem] text-[#3f93e0]" fill="currentColor">
          <path d="M5 .8c.3 2.6 1.4 3.7 4 4-2.6.3-3.7 1.4-4 4-.3-2.6-1.4-3.7-4-4 2.6-.3 3.7-1.4 4-4Z" />
        </svg>
        <span className="ml-[1px]">{title}</span>
        <span className="ml-[0.125rem] rounded-[0.25rem] bg-[#27272a] px-[0.25rem] text-[0.5625rem] font-medium leading-[0.8125rem] tracking-normal text-fg-soft">{items.length}</span>
      </h3>
      <ul className="mt-[0.40625rem] flex flex-col gap-[0.21875rem] px-[1.5px]">
        {items.map((it) => {
          const failed = it.state === "failed";
          return (
            <li key={it.id}>
              <button
                type="button"
                onClick={() => onOpen?.(it)}
                className="relative block h-[4.03125rem] w-full rounded-[0.625rem] border border-line bg-[#1c1c1e] pr-3 text-left transition-colors hover:bg-[#202023] focus-visible:bg-[#202023]"
              >
                <span className={cn("absolute top-[0.71875rem]", flush ? "left-[0.53125rem]" : "left-[0.625rem]")}>
                  <Sparkle color={failed ? "#ef6a5b" : "#e8c24e"} />
                </span>
                <span className={cn("absolute inset-x-0 top-0 block pr-3", flush ? "pl-[0.625rem]" : "pl-[1.875rem]")}>
                  <span className={cn("mt-[0.5625rem] block truncate text-[0.625rem] font-medium leading-[0.8125rem] text-fg", flush && "pl-[1.25rem]")}>{it.title}</span>
                  <span className="mt-[0.1875rem] block truncate text-[0.58125rem] leading-[0.8125rem] text-[#a3a3a8]">{it.detail}</span>
                  <span className="mt-[0.4375rem] flex items-center gap-[0.3125rem] text-[0.625rem] leading-[0.8125rem] text-[#a3a3a8]">
                    {failed ? (
                      <svg aria-hidden viewBox="0 0 10 10" className="size-[0.5rem]">
                        <circle cx="5" cy="5" r="5" fill="#ef5f55" />
                        <path d="M5 2.4v3" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
                        <circle cx="5" cy="7.4" r=".7" fill="#fff" />
                      </svg>
                    ) : (
                      <svg aria-hidden viewBox="0 0 10 10" className="size-[0.5rem]">
                        <path d="M5 .8 9.6 9H.4Z" fill="#e8c24e" />
                      </svg>
                    )}
                    {failed ? (it.statusLabel ?? l.failed) : l.waiting(formatDuration((it.waitingSeconds ?? 0) + t))}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------- fleet card */

const badgeTone: Record<FleetStatus, { label: string; cls: string }> = {
  running: { label: "Running", cls: "bg-[#172f50] text-[#78b4f2]" },
  done: { label: "Done", cls: "bg-[#193524] text-[#62cb87]" },
  "needs-you": { label: "Needs you", cls: "bg-[#3b2114] text-[#f39a4c]" },
  queued: { label: "Queued", cls: "bg-[#272729] text-muted" },
  failed: { label: "Failed", cls: "bg-danger-bg text-danger" },
};

export function MissionBadge({ status, label, className }: { status: FleetStatus; /** Text of the badge. Defaults to the English status word. */ label?: string; className?: string }) {
  const b = badgeTone[status];
  return (
    <span className={cn("inline-flex h-[0.875rem] shrink-0 items-center gap-[0.1875rem] rounded-[0.25rem] px-[0.3125rem] text-[0.53125rem] font-medium leading-none", b.cls, className)}>
      {status === "running" && (
        <svg aria-hidden viewBox="0 0 10 10" className="size-[0.5rem]">
          <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.3" />
          <path d="M5 1a4 4 0 0 1 4 4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" from="0 5 5" to="360 5 5" dur="0.9s" repeatCount="indefinite" />
          </path>
        </svg>
      )}
      {status === "done" && (
        <svg aria-hidden viewBox="0 0 10 10" className="size-[0.5rem]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m2 5.2 2 2L8 3" />
        </svg>
      )}
      {status === "needs-you" && (
        <svg aria-hidden viewBox="0 0 10 10" className="size-[0.5rem]" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
          <circle cx="5" cy="5" r="4" />
          <path d="M5 2.8V5l1.4.9" />
        </svg>
      )}
      {label ?? badgeTone[status].label}
    </span>
  );
}

function AgentTile({ agent }: { agent: FleetAgent }) {
  return (
    <span aria-hidden className="grid size-[1.125rem] shrink-0 place-items-center rounded-[0.3125rem] border border-line bg-[#1b1b1d] shadow-card [&>svg]:size-[0.6875rem]">
      {agent.icon}
    </span>
  );
}

function ToolStack({ agent }: { agent: FleetAgent }) {
  const tools = agent.tools ?? [];
  if (!tools.length) return null;
  return (
    <span className="mr-[0.3125rem] flex shrink-0 items-center">
      {tools.map((tl, i) => (
        <span
          key={tl.id}
          role="img"
          aria-label={tl.label}
          className={cn("relative grid size-[0.6875rem] place-items-center rounded-[0.1875rem] border border-line bg-[#1c1c1e] [&>svg]:size-[0.4375rem]", i > 0 && "-ml-[0.15625rem]")}
          style={{ zIndex: i }}
        >
          {tl.icon}
        </span>
      ))}
    </span>
  );
}

function Pie() {
  return (
    <svg aria-hidden viewBox="0 0 10 10" className="size-[0.5rem] shrink-0">
      <circle cx="5" cy="5" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5 5V1.2A3.8 3.8 0 0 1 8.8 5Z" fill="currentColor" />
    </svg>
  );
}

const ticks = (s: FleetStatus) => s === "running" || s === "needs-you";

function Spend({ agent, t, money, formatDuration }: { agent: FleetAgent; t: number; money: (n: number) => string; formatDuration: (seconds: number) => string }) {
  return (
    <span className="shrink-0 whitespace-nowrap text-[0.58125rem] leading-3 text-[#85858a]">
      <span className="font-medium text-fg">{money(agent.cost)}</span>
      {agent.elapsedSeconds != null && <> · {formatDuration(agent.elapsedSeconds + (ticks(agent.status) ? t : 0))}</>}
    </span>
  );
}

function flat(a: FleetAgent): FleetAgent[] {
  return (a.subAgents ?? []).flatMap((s) => [s, ...flat(s)]);
}

/** UI text of the agents card (the heading is the `title` prop). */
export interface MissionAgentsLabels {
  /** Accessible name of the lead agents list. */
  leadAgents: string;
  /** Accessible name of the sub-agents list of a lead. */
  subAgentsOf: (leadName: string) => string;
  /** Status badge text. */
  status: Record<FleetStatus, string>;
  /** Lead summary when it has no sub-agents. */
  noSubAgents: string;
  /** Lead summary when sub-agents wait on you ("2 need you" / "1 needs you"). */
  needYou: (count: number) => string;
  /** Lead summary when sub-agents failed. */
  failed: (count: number) => string;
  /** Lead summary when every sub-agent is done. */
  allDone: (count: number) => string;
  /** Lead summary while sub-agents run ("2/4 running"). */
  runningOf: (running: number, total: number) => string;
  /** Header count of agents and sub-agents. */
  fleetSize: (agents: number, subAgents: number) => string;
  /** Header count of running agents. */
  running: (count: number) => string;
  /** Header count of agents waiting on you. */
  needYouCount: (count: number) => string;
  /** Default label of the answer button (when `answerLabel` is not set). */
  answer: string;
}

const defaultAgentsLabels: MissionAgentsLabels = {
  leadAgents: "Lead agents",
  subAgentsOf: (name) => `${name} sub-agents`,
  status: Object.fromEntries(Object.entries(badgeTone).map(([k, v]) => [k, v.label])) as Record<FleetStatus, string>,
  noSubAgents: "No sub-agents",
  needYou: (n) => `${n} ${n === 1 ? "needs" : "need"} you`,
  failed: (n) => `${n} failed`,
  allDone: (n) => `All ${n} done`,
  runningOf: (running, total) => `${running}/${total} running`,
  fleetSize: (agents, subAgents) => `${agents} agents / ${subAgents} sub-agents`,
  running: (n) => `${n} running`,
  needYouCount: (n) => `${n} need you`,
  answer: "Answer",
};

function summarize(a: FleetAgent, l: MissionAgentsLabels) {
  const subs = flat(a);
  if (!subs.length) return l.noSubAgents;
  const c = (s: FleetStatus) => subs.filter((x) => x.status === s).length;
  if (c("needs-you")) return l.needYou(c("needs-you"));
  if (c("failed")) return l.failed(c("failed"));
  if (c("done") === subs.length) return l.allDone(subs.length);
  return l.runningOf(c("running"), subs.length);
}

export interface MissionAgentsProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: string;
  agents: FleetAgent[];
  /** Simulated seconds per real second for clocks. */
  speed?: number;
  /** Selected lead id (controlled). */
  selectedId?: string;
  /** Initially selected lead id; defaults to the first agent. */
  defaultSelectedId?: string;
  /** Called with the id of the lead that was selected. */
  onSelectedChange?: (id: string) => void;
  /** Label of the answer button. Defaults to `labels.answer`. */
  answerLabel?: string;
  /** Called with the sub-agent whose answer button was pressed. */
  onAnswer?: (agent: FleetAgent) => void;
  /** ISO 4217 currency code of every cost. */
  currency?: string;
  /** BCP 47 locale for money. Without it money uses `en-US` (the original look). */
  locale?: string;
  /** Formats every amount of money. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatMoney?: (amount: number) => string;
  /** Formats every elapsed time given in seconds. Defaults to "3m 05s". */
  formatDuration?: (seconds: number) => string;
  /** Override any UI text. */
  labels?: Partial<MissionAgentsLabels>;
}

const LEAD_W = 241;
const SUB_W = 210;
const LEAD_H = 74.5;
const LEAD_GAP = 6;
const SUB_H = 75;
const SUB_GAP = 6.75;
const GUT = 35.5;
const BLUE = "#5baef2";

function CardBody({ agent, statusLabel, footerLeft, footerRight }: { agent: FleetAgent; statusLabel: string; footerLeft?: ReactNode; footerRight: ReactNode }) {
  return (
    <>
      <span className="flex h-6 items-start gap-[0.375rem]">
        <span className="mt-[0.1875rem]">
          <AgentTile agent={agent} />
        </span>
        <span className="min-w-0 flex-1 pt-[1px]">
          <span className="block truncate text-[0.63125rem] font-medium leading-[0.8125rem] text-fg">{agent.name}</span>
          <span className="block truncate text-[0.525rem] leading-[0.6875rem] text-[#8a8a8f]">{agent.model}</span>
        </span>
        <MissionBadge status={agent.status} label={statusLabel} className="-mt-[1px]" />
      </span>
      <span className="mt-[0.21875rem] flex h-[0.875rem] items-center">
        <ToolStack agent={agent} />
        <span className="min-w-0 truncate text-[0.58125rem] leading-[0.875rem] text-[#b4b4b9]">{agent.task}</span>
      </span>
      <span className="mt-[0.375rem] flex h-3 items-center justify-between">
        <span className="flex items-center gap-[0.25rem] text-[0.58125rem] text-[#85858a]">{footerLeft}</span>
        {footerRight}
      </span>
    </>
  );
}

/** Lead agents on the left, the selected lead's sub-agents branching off on the right. */
export function MissionAgents({
  title = "Agents",
  agents,
  speed = 1,
  selectedId,
  defaultSelectedId,
  onSelectedChange,
  answerLabel: answerLabelProp,
  onAnswer,
  currency = "USD",
  locale,
  formatMoney,
  formatDuration = mss,
  labels,
  className,
  ...rest
}: MissionAgentsProps) {
  const l: MissionAgentsLabels = { ...defaultAgentsLabels, ...labels, status: { ...defaultAgentsLabels.status, ...labels?.status } };
  const answerLabel = answerLabelProp ?? l.answer;
  // "en-US" is the fallback locale when `locale` is not passed (keeps the original output); grouping stays off in that case
  // because the original `toFixed(2)` never grouped.
  const money =
    formatMoney ??
    ((n: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: locale !== undefined,
      }).format(n));
  const reduced = useReducedMotion();
  const [selected, setSelected] = useControllableState<string | undefined>({
    value: selectedId,
    defaultValue: defaultSelectedId ?? agents[0]?.id,
    onChange: onSelectedChange ? (id) => id !== undefined && onSelectedChange(id) : undefined,
  });
  const t = useSimClock(speed, speed > 0);
  const idx = Math.max(0, agents.findIndex((a) => a.id === selected));
  const lead = agents[idx];
  const subs = lead?.subAgents ?? [];
  const all = agents.flatMap((a) => [a, ...flat(a)]);
  const subCount = agents.reduce((n, a) => n + flat(a).length, 0);
  const running = all.filter((a) => a.status === "running").length;
  const needs = all.filter((a) => a.status === "needs-you").length;
  const total = agents.reduce((s, a) => s + a.cost, 0);
  const bodyH = Math.max(0, agents.length * LEAD_H + (agents.length - 1) * LEAD_GAP, subs.length * SUB_H + (subs.length - 1) * SUB_GAP - 3);
  const ys = idx * (LEAD_H + LEAD_GAP) + LEAD_H / 2;
  const trunk = LEAD_W + GUT / 2;
  const subX = LEAD_W + GUT;

  return (
    <section {...rest} aria-label={title} className={cn("rounded-[0.875rem] border border-line bg-[#1a1a1c]", className)}>
      <header className="flex h-[2.3125rem] items-center border-b border-line px-[0.75rem] text-[0.58125rem] text-[#85858a] @max-[44rem]:min-w-[31.875rem]">
        <svg aria-hidden viewBox="0 0 12 12" className="size-[0.5625rem] text-[#4aaaf6]" fill="currentColor">
          <path d="M5 .8c.3 2.6 1.4 3.7 4 4-2.6.3-3.7 1.4-4 4-.3-2.6-1.4-3.7-4-4 2.6-.3 3.7-1.4 4-4Z" />
          <circle cx="9.6" cy="9.6" r="1" />
        </svg>
        <h3 className="ml-[0.5rem] text-[0.65625rem] font-medium text-fg">{title}</h3>
        <p className="ml-auto flex items-center gap-[0.5rem] whitespace-nowrap" role="status">
          <span>{l.fleetSize(agents.length, subCount)}</span>
          <span>{l.running(running)}</span>
          <span>{l.needYouCount(needs)}</span>
          <span className="ml-[0.3125rem] text-[0.625rem] font-medium text-fg">{money(total)}</span>
        </p>
      </header>
      <div className="relative mx-[0.78125rem] mb-[0.8125rem] mt-[0.75rem]" style={{ height: bodyH }}>
        <ul aria-label={l.leadAgents} className="absolute left-0 top-0 flex flex-col" style={{ width: LEAD_W, gap: LEAD_GAP }}>
          {agents.map((a) => {
            const on = a.id === selected;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelected(a.id)}
                  className={cn(
                    "block w-full rounded-[0.625rem] border border-line bg-[#1c1c1e] px-2 pb-2 pt-[0.4375rem] text-left transition-[opacity] duration-300 ease-out-quint",
                    on ? "opacity-100 shadow-card" : "opacity-[0.4] hover:opacity-80 focus-visible:opacity-80",
                  )}
                  style={{ height: LEAD_H }}
                >
                  <CardBody agent={a} statusLabel={l.status[a.status]} footerLeft={<><Pie />{summarize(a, l)}</>} footerRight={<Spend agent={a} t={t} money={money} formatDuration={formatDuration} />} />
                </button>
              </li>
            );
          })}
        </ul>
        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={subX + SUB_W} height={bodyH} fill="none" strokeWidth={1.5} strokeLinecap="round">
          {subs.map((s, i) => {
            const yb = i * (SUB_H + SUB_GAP) + 17.5;
            const dy = yb - ys;
            const r = Math.min(7, Math.abs(dy) / 2);
            const sg = Math.sign(dy);
            const d =
              r < 0.5
                ? `M${LEAD_W} ${ys}H${subX}`
                : `M${LEAD_W} ${ys}H${trunk - r}Q${trunk} ${ys} ${trunk} ${ys + sg * r}V${yb - sg * r}Q${trunk} ${yb} ${trunk + r} ${yb}H${subX}`;
            return (
              <motion.path
                key={`${lead.id}-${s.id}`}
                d={d}
                stroke={s.status === "queued" ? "#3e3e40" : BLUE}
                initial={reduced ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ pathLength: { duration: 0.45, ease: "easeInOut", delay: 0.05 + i * 0.03 }, opacity: { duration: 0.01, delay: 0.05 + i * 0.03 } }}
              />
            );
          })}
          {subs.length > 0 && (
            <motion.circle
              key={lead.id}
              cx={LEAD_W}
              cy={ys}
              r="2.8"
              fill="#1c1c1e"
              stroke={BLUE}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            />
          )}
        </svg>
        <ul aria-label={lead ? l.subAgentsOf(lead.name) : undefined} className="absolute top-0" style={{ left: subX }}>
          {subs.map((s, i) => (
            <motion.li
              key={`${lead.id}-${s.id}`}
              initial={reduced ? false : { opacity: 0, y: 4, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.05 + i * 0.07 }}
              className="absolute rounded-[0.625rem] border border-line bg-[#1c1c1e] px-2 pb-2 pt-[0.4375rem] shadow-card"
              style={{ top: i * (SUB_H + SUB_GAP), width: SUB_W, height: SUB_H }}
            >
              <CardBody
                agent={s}
                statusLabel={l.status[s.status]}
                footerRight={
                  s.status === "needs-you" ? (
                    <button
                      type="button"
                      onClick={() => onAnswer?.(s)}
                      className="-mr-[1px] -mt-[1px] h-[1.0625rem] rounded-[0.3125rem] border border-line bg-[#1c1c1e] px-[0.4375rem] text-[0.58125rem] font-medium leading-none text-fg shadow-button transition-colors hover:bg-hover active:bg-raised"
                    >
                      {answerLabel}
                    </button>
                  ) : null
                }
                footerLeft={<Spend agent={s} t={t} money={money} formatDuration={formatDuration} />}
              />
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
