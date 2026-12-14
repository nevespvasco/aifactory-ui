import {
  useEffect,
  useMemo,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import { Check, Clock, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export type FleetStatus = "running" | "done" | "needs-you" | "queued" | "failed";

export interface FleetTool {
  /** Stable id. */
  id: string;
  /** Accessible name of the tool, e.g. "Slack". */
  label: string;
  /** Brand mark, drawn at 10px inside a 16px tile. */
  icon: ReactNode;
}

export interface FleetTask {
  /** Stable id. */
  id: string;
  /** What the step does. */
  label: string;
  /** State of the step. Done steps show their duration, the others their status. */
  status: FleetStatus;
  /** Time the step took, in seconds (shown when done). */
  seconds?: number;
  /** Tool used by the step, drawn in the row's tile. */
  tool?: FleetTool;
}

export interface FleetAgent {
  /** Stable id. */
  id: string;
  /** Display name, e.g. "Launch lead". */
  name: string;
  /** Model name shown under the name, e.g. "Opus 5.5". */
  model: string;
  /** Model vendor mark, drawn at 13px inside the avatar tile. */
  icon?: ReactNode;
  /** Current state; drives the badge, the ticking clock and the connector colour. */
  status: FleetStatus;
  /** Tools the agent has access to, shown as overlapping tiles before the task. */
  tools?: FleetTool[];
  /** What the agent is working on (single line, truncated). */
  task: string;
  /** Money spent so far, in `currency` units. */
  cost: number;
  /** Money per second added to `cost` while the agent is running and the fleet is `live`. */
  costPerSecond?: number;
  /** Time spent so far, in seconds. Ticks while running or waiting on you. Hidden when queued. */
  elapsedSeconds?: number;
  /** Number of tasks in the agent's own queue (shown on sub-agent cards). Defaults to the length of `steps`. */
  tasks?: number;
  /** The sub-agent's task list, shown in a popover when its card is clicked. */
  steps?: FleetTask[];
  /** Question the sub-agent asks you (status `needs-you`), shown above its task list with Approve / Reject. */
  question?: string;
  /** Agents this one delegated to. On a lead they fill the right column; deeper levels are indented. */
  subAgents?: FleetAgent[];
}

/** Every UI text of the fleet, so it can be translated. */
export interface AgentFleetLabels {
  /** Accessible name of the lead agents list. */
  leadAgents: string;
  /** Accessible name of the sub-agents tree of a lead. */
  subAgentsOf: (leadName: string) => string;
  /** Status badge text. */
  status: Record<FleetStatus, string>;
  /** Accessible name of an agent's details dialog ("Writer: Needs you"); the sub-agent cards are named by their visible text. */
  agentStatus: (name: string, status: string) => string;
  /** Lead summary when it has no sub-agents. */
  noSubAgents: string;
  /** "2 need you" / "1 needs you" (lead summary and header). */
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
  /** Accessible name of the total spend; `amount` is already formatted. */
  totalSpend: (amount: string) => string;
  /** Sub-agent task count ("1 task" / "3 tasks"). */
  tasks: (count: number) => string;
  /** Default label of the answer button (when `answerLabel` is not set). */
  answer: string;
  /** Button on a failed sub-agent. */
  resolve: string;
  /** Accessible name of a task popover. */
  tasksOf: (name: string) => string;
  /** Heading of the task list. */
  tasksTitle: string;
  /** Progress of the task list ("2/3 done"). */
  tasksDone: (done: number, total: number) => string;
  /** Read before the duration of a done step, for screen readers. */
  stepDone: string;
  /** Heading of a sub-agent's question. */
  needsAnswer: string;
  /** Approve button of a question. */
  approve: string;
  /** Reject button of a question. */
  reject: string;
}

export interface AgentFleetProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Heading. */
  title?: string;
  /** Icon before the heading. Defaults to a blue sparkle. */
  icon?: ReactNode;
  /** Lead agents, top to bottom. */
  agents: FleetAgent[];
  /** Selected lead (controlled). Its sub-agents are shown on the right. */
  selectedId?: string;
  /** Initially selected lead (uncontrolled). Defaults to the first lead. */
  defaultSelectedId?: string;
  /** Called when the selection changes, by the user or by `autoPlay`. */
  onSelectedChange?: (id: string) => void;
  /** Whether the selected lead's team is shown (controlled). Clicking the selected lead again toggles it. */
  expanded?: boolean;
  /** Whether the team starts shown (uncontrolled). */
  defaultExpanded?: boolean;
  /** Called when the team is folded away or shown again. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Sub-agent whose task popover is open (controlled); `null` for none. */
  openId?: string | null;
  /** Sub-agent whose task popover starts open (uncontrolled). */
  defaultOpenId?: string | null;
  /** Called when a task popover opens or closes. */
  onOpenChange?: (id: string | null) => void;
  /** Steps through the leads that have sub-agents. Pauses on hover/focus and stops once the user picks a lead. */
  autoPlay?: boolean;
  /** Time each lead stays selected during `autoPlay`, in ms. */
  cycleMs?: number;
  /** Ticks clocks and costs of running agents in real time. */
  live?: boolean;
  /** Label of the button on a sub-agent that needs you (default `labels.answer`). */
  answerLabel?: string;
  /** Called when that button is pressed (it also opens the sub-agent's popover). */
  onAnswer?: (agent: FleetAgent) => void;
  /** Called when the question of a sub-agent is approved. */
  onApprove?: (agent: FleetAgent) => void;
  /** Called when the question of a sub-agent is rejected. */
  onReject?: (agent: FleetAgent) => void;
  /** Called when the Resolve button of a failed sub-agent is pressed. */
  onResolve?: (agent: FleetAgent) => void;
  /** Disables selection and the buttons. */
  disabled?: boolean;
  /**
   * Card density. `"compact"` draws smaller cards (241px lead / 210px sub-agent columns, 75px tall, ~9-10px text),
   * as used inside dense dashboards. Defaults to `"default"` (288px / 240px, 96px tall).
   */
  size?: "default" | "compact";
  /** ISO 4217 currency code of every cost. */
  currency?: string;
  /** BCP 47 locale for money. Without it money uses `en-US` (the original look). */
  locale?: string;
  /** Formats every amount of money. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatMoney?: (amount: number) => string;
  /** Formats every elapsed time given in seconds. Defaults to "3m 05s". */
  formatClock?: (seconds: number) => string;
  /** Override any UI text. */
  labels?: Partial<AgentFleetLabels>;
}

const METRICS = {
  default: { LEAD_W: 288, SUB_W: 240, GUTTER: 56, INDENT: 32, CARD_H: 96, LEAD_GAP: 8, SUB_GAP: 10, R: 8, ATTACH: 21, DOT: 3.25 },
  compact: { LEAD_W: 241, SUB_W: 210, GUTTER: 35.5, INDENT: 24, CARD_H: 75, LEAD_GAP: 6, SUB_GAP: 6.75, R: 7, ATTACH: 17.5, DOT: 3 },
} as const;
const BLUE = "#5baef2";
const GREY = "#3e3e40";
const TICK_MS = 200;
const LEAVE_MS = 220;
const STAGGER_MS = 50;
const SWAP_SLACK_MS = 0;

const defaultLabels: AgentFleetLabels = {
  leadAgents: "Lead agents",
  subAgentsOf: (name) => `Sub-agents of ${name}`,
  status: { running: "Running", done: "Done", "needs-you": "Needs you", queued: "Queued", failed: "Failed" },
  agentStatus: (name, status) => `${name}: ${status}`,
  noSubAgents: "No sub-agents",
  needYou: (n) => `${n} ${n === 1 ? "needs" : "need"} you`,
  failed: (n) => `${n} failed`,
  allDone: (n) => `All ${n} done`,
  runningOf: (running, total) => `${running}/${total} running`,
  fleetSize: (agents, subAgents) => `${agents} ${agents === 1 ? "agent" : "agents"} / ${subAgents} sub-agents`,
  running: (n) => `${n} running`,
  totalSpend: (amount) => `Total spend ${amount}`,
  tasks: (n) => `${n} ${n === 1 ? "task" : "tasks"}`,
  answer: "Answer",
  resolve: "Resolve",
  tasksOf: (name) => `Tasks of ${name}`,
  tasksTitle: "Tasks",
  tasksDone: (done, total) => `${done}/${total} done`,
  stepDone: "Done,",
  needsAnswer: "Needs your answer",
  approve: "Approve",
  reject: "Reject",
};

const KEYFRAMES =
  "@keyframes ui-agent-fleet-spin{to{transform:rotate(360deg)}}" +
  "@keyframes ui-agent-fleet-retract{from{stroke-dashoffset:0}to{stroke-dashoffset:1}}" +
  "@keyframes ui-agent-fleet-drop{from{opacity:0;transform:translateY(-4px) scale(0.97)}}" +
  "@keyframes ui-agent-fleet-step{from{opacity:0;transform:translateY(-3px)}}" +
  "@keyframes ui-agent-fleet-leave{to{opacity:0;transform:translateX(-8px) scale(0.97)}}" +
  "@keyframes ui-agent-fleet-fade-out{to{opacity:0}}" +
  "@keyframes ui-agent-fleet-rise{from{opacity:0;transform:translateX(-8px) scale(0.98)}}";

const SHINE =
  "bg-[linear-gradient(90deg,rgb(255_255_255/0)_0%,rgb(255_255_255/0.9)_50%,rgb(255_255_255/0)_100%)] bg-[length:200%_100%] bg-clip-text animate-[ui-shine_1.1s_linear_infinite] motion-reduce:animate-none";
const RAISED = "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_2px_6px_-2px_rgb(0_0_0/0.5)]";
const RAISED_HOVER = "hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_2px_6px_-2px_rgb(0_0_0/0.5)]";
const SMALL_BUTTON =
  "shrink-0 rounded-[5px] bg-card font-medium text-white/90 ring-card outline-none [transition:background-color_0.16s_ease] hover:bg-white/8 aria-expanded:bg-white/8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d8dff] disabled:cursor-not-allowed disabled:opacity-50";

const defaultClock = (s: number) => `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, "0")}s`;
const ticks = (s: FleetStatus) => s === "running" || s === "needs-you";

function liveCost(a: FleetAgent, t: number) {
  return a.cost + (a.status === "running" ? (a.costPerSecond ?? 0) * t : 0);
}

interface FlatSub {
  agent: FleetAgent;
  depth: number;
  parent: number;
}
function flatten(list: FleetAgent[] | undefined, depth = 0, parent = -1, out: FlatSub[] = []) {
  for (const a of list ?? []) {
    const index = out.length;
    out.push({ agent: a, depth, parent });
    flatten(a.subAgents, depth + 1, index, out);
  }
  return out;
}

function Spinner({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className={cn("shrink-0 animate-[ui-agent-fleet-spin_0.9s_linear_infinite] motion-reduce:animate-none", className)}>
      <circle cx="6" cy="6" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
      <path d="M6 1.25a4.75 4.75 0 0 1 4.75 4.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

const BADGE: Record<FleetStatus, string> = {
  running: "bg-[#0077ff]/23 text-[#70b8ff] light:bg-[#e6f4fe] light:text-[#0a62ad]",
  done: "bg-[#00f04a]/12 text-[#5fc88a] light:bg-[#e6f6eb] light:text-[#1f8d47]",
  "needs-you": "bg-[#fb6a00]/14 text-[#ffb35c] light:bg-[#ffefd6] light:text-[#9a5200]",
  queued: "bg-white/8 text-white/62",
  failed: "bg-[#ff3523]/17 text-[#ff8a7a] light:bg-[#feebe7] light:text-[#ce2c31]",
};

function StatusBadge({ status, label, compact }: { status: FleetStatus; label: string; compact?: boolean }) {
  const ic = compact ? "size-2" : "size-3";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center font-medium",
        compact ? "h-[0.875rem] gap-[0.1875rem] rounded-[0.25rem] px-[0.3125rem] text-[0.53125rem] leading-none" : "h-[18px] gap-1 rounded-[4px] px-1.5 text-[11px] leading-[14px]",
        BADGE[status],
      )}
    >
      {status === "running" && <Spinner className={ic} />}
      {status === "done" && <Check aria-hidden className={ic} strokeWidth={2} />}
      {status === "needs-you" && <Clock aria-hidden className={ic} strokeWidth={2} />}
      {status === "failed" && <TriangleAlert aria-hidden className={ic} strokeWidth={2} />}
      {status === "queued" && (
        <svg aria-hidden viewBox="0 0 12 12" className={ic}>
          <circle cx="6" cy="6" r="1.75" fill="currentColor" />
        </svg>
      )}
      {label}
    </span>
  );
}

function Pie({ value, compact }: { value: number; compact?: boolean }) {
  const v = Math.min(Math.max(value, 0), 1);
  const a = v * Math.PI * 2;
  const r = 4;
  return (
    <svg aria-hidden viewBox="0 0 10 10" className={cn("shrink-0", compact ? "size-2" : "size-2.5")}>
      <circle cx="5" cy="5" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.2" />
      {v >= 1 ? (
        <circle cx="5" cy="5" r="2.6" fill="currentColor" />
      ) : v > 0 ? (
        <path d={`M5 5V${5 - r}A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${5 + r * Math.sin(a)} ${5 - r * Math.cos(a)}Z`} fill="currentColor" />
      ) : null}
    </svg>
  );
}

function FleetMark() {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="ml-px size-3.5 shrink-0 text-[#4fb0fe]">
      <path d="M5.8 1c.35 3 1.65 4.3 4.65 4.65-3 .35-4.3 1.65-4.65 4.65C5.45 7.3 4.15 6 1.15 5.65 4.15 5.3 5.45 4 5.8 1Z" fill="currentColor" />
      <circle cx="11.2" cy="11.2" r="1.15" fill="currentColor" />
    </svg>
  );
}

function ToolTile({ tool, compact, className, style }: { tool: FleetTool; compact?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <span
      aria-hidden
      title={tool.label}
      className={cn(
        "relative grid shrink-0 place-items-center bg-card ring-card",
        compact ? "size-[0.6875rem] rounded-[0.1875rem] [&>svg]:size-[0.4375rem]" : "size-4 rounded-[4px] [&>svg]:size-2.5",
        className,
      )}
      style={style}
    >
      {tool.icon}
    </span>
  );
}

function CardHead({ agent, statusLabel, compact }: { agent: FleetAgent; statusLabel: string; compact?: boolean }) {
  return (
    <>
      <span className={cn("flex items-center", compact ? "h-6 items-start gap-[0.375rem]" : "h-[30px] gap-2")}>
        <span
          aria-hidden
          className={cn(
            "grid shrink-0 place-items-center bg-card ring-card",
            compact ? "mt-[0.1875rem] size-[1.125rem] rounded-[0.3125rem] [&>svg]:size-[0.6875rem]" : "size-[22px] rounded-[6px] [&>svg]:size-[13px]",
          )}
        >
          {agent.icon}
        </span>
        <span className={cn("min-w-0 flex-1", compact && "pt-[1px]")}>
          <span className={cn("block truncate font-medium text-white", compact ? "text-[0.63125rem] leading-[0.8125rem]" : "text-[13px] leading-4")}>{agent.name}</span>{" "}
          <span className={cn("block truncate text-white/50 light:text-black/60", compact ? "text-[0.525rem] leading-[0.6875rem]" : "text-[11px] leading-[14px]")}>{agent.model}</span>
        </span>{" "}
        <span className={compact ? "-mt-[1px]" : "self-start"}>
          <StatusBadge status={agent.status} label={statusLabel} compact={compact} />
        </span>
      </span>{" "}
      <span className={cn("flex items-center", compact ? "mt-[0.21875rem] h-[0.875rem]" : "mt-1.5 h-4")}>
        {agent.tools && agent.tools.length > 0 && (
          <span className={cn("flex shrink-0 items-center", compact ? "mr-[0.3125rem]" : "mr-1.5")}>
            {agent.tools.map((t, i) => (
              <ToolTile key={t.id} tool={t} compact={compact} className={cn(i > 0 && (compact ? "-ml-[0.15625rem]" : "-ml-1"))} style={{ zIndex: i }} />
            ))}
          </span>
        )}
        <span className={cn("min-w-0 truncate text-white/62", compact ? "text-[0.58125rem] leading-[0.875rem]" : "text-[12px] leading-4")}>{agent.task}</span>
      </span>
    </>
  );
}

function Spend({
  agent,
  t,
  money,
  clock,
  compact,
}: {
  agent: FleetAgent;
  t: number;
  money: (amount: number) => string;
  clock: (seconds: number) => string;
  compact?: boolean;
}) {
  return (
    <span className={cn("shrink-0 whitespace-nowrap tabular-nums", compact ? "text-[0.58125rem] leading-3" : "text-[11px] leading-[14px]")}>
      <span className={cn("font-medium text-white/90", agent.status === "running" && SHINE)}>{money(liveCost(agent, t))}</span>
      {agent.status !== "queued" && agent.elapsedSeconds != null && (
        <span className="text-white/50 light:text-black/60"> · {clock(agent.elapsedSeconds + (ticks(agent.status) ? Math.floor(t) : 0))}</span>
      )}
    </span>
  );
}

function summarize(agent: FleetAgent, l: AgentFleetLabels) {
  const subs = flatten(agent.subAgents).map((s) => s.agent);
  const n = subs.length;
  const count = (s: FleetStatus) => subs.filter((a) => a.status === s).length;
  const settled = count("done") + count("failed");
  let label = l.noSubAgents;
  if (n > 0) {
    if (count("needs-you")) label = l.needYou(count("needs-you"));
    else if (count("failed")) label = l.failed(count("failed"));
    else if (count("done") === n) label = l.allDone(n);
    else label = l.runningOf(count("running"), n);
  }
  return { label, progress: n ? settled / n : 0 };
}

function TaskPopover({
  agent,
  l,
  clock,
  disabled,
  onApprove,
  onReject,
}: {
  agent: FleetAgent;
  l: AgentFleetLabels;
  clock: (seconds: number) => string;
  disabled?: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const steps = agent.steps ?? [];
  const done = steps.filter((s) => s.status === "done").length;
  const ask = agent.status === "needs-you" && agent.question;
  return (
    <div
      role="dialog"
      aria-label={ask ? l.agentStatus(agent.name, l.status[agent.status]) : l.tasksOf(agent.name)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className="absolute left-0 top-[calc(100%+6px)] z-20 w-[312px] origin-top cursor-default rounded-[10px] bg-card px-1.5 pb-1.5 text-left [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] animate-[ui-agent-fleet-drop_0.22s_var(--ease-grow)_both] motion-reduce:animate-none"
    >
      {ask && (
        <div className="px-1.5 pb-3 pt-2.5">
          <span className="block text-[12px] font-medium leading-4 text-white/90">{l.needsAnswer}</span>
          <p className="mt-1 text-[12px] leading-4 text-white/62">{agent.question}</p>
          <div className="mt-2.5 flex justify-end gap-1.5">
            <button type="button" disabled={disabled} onClick={onReject} className={cn(SMALL_BUTTON, "h-5 px-2 text-[11px] leading-[14px]")}>
              {l.reject}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={onApprove}
              className="h-5 shrink-0 rounded-[5px] bg-white/92 px-2 text-[11px] font-medium leading-[14px] text-[#141416] light:text-[#fff] outline-none [transition:background-color_0.16s_ease] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d8dff] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {l.approve}
            </button>
          </div>
        </div>
      )}
      <div className={cn("flex items-center justify-between px-1.5", ask ? "h-[31px] border-t border-white/8" : "h-[30px]")}>
        <span className="text-[12px] font-medium leading-4 tabular-nums text-white/90">{l.tasksTitle}</span>
        <span className="text-[11px] leading-[14px] tabular-nums text-white/50 light:text-black/60">{l.tasksDone(done, steps.length)}</span>
      </div>
      <ol className="mt-0.5 rounded-[7px] bg-white/4 p-0.5">
        {steps.map((s, i) => {
          const active = s.status === "needs-you";
          return (
            <li
              key={s.id}
              className="flex h-7 items-center gap-2 px-1.5 animate-[ui-agent-fleet-step_0.26s_var(--ease-grow)_both] motion-reduce:animate-none"
              style={{ animationDelay: `${0.06 + i * 0.03}s` }}
            >
              {s.tool ? <ToolTile tool={s.tool} /> : <span aria-hidden className="size-4 shrink-0" />}
              <span className={cn("min-w-0 flex-1 truncate text-[12px] leading-4", active ? "font-medium text-white" : "text-white/62")}>{s.label}</span>
              <span className={cn("shrink-0 text-[11px] leading-[14px] tabular-nums", active ? "font-medium text-white/90" : "text-white/50 light:text-black/60")}>
                {s.status === "done" ? (
                  <>
                    <span className="sr-only">{l.stepDone} </span>
                    {s.seconds != null ? clock(s.seconds) : l.status.done}
                  </>
                ) : (
                  l.status[s.status]
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Fleet overview: lead agents on the left, the selected lead's sub-agents branching off on the right,
 * with live cost and time per agent.
 */
export function AgentFleet({
  title = "Fleet",
  icon,
  agents,
  selectedId,
  defaultSelectedId,
  onSelectedChange,
  expanded: expandedProp,
  defaultExpanded = true,
  onExpandedChange,
  openId,
  defaultOpenId = null,
  onOpenChange,
  autoPlay = false,
  cycleMs = 4500,
  live = true,
  answerLabel: answerLabelProp,
  onAnswer,
  onApprove,
  onReject,
  onResolve,
  disabled = false,
  size = "default",
  currency = "USD",
  locale,
  formatMoney,
  formatClock = defaultClock,
  labels: labelOverrides,
  className,
  ...props
}: AgentFleetProps) {
  const l: AgentFleetLabels = { ...defaultLabels, ...labelOverrides };
  const answerLabel = answerLabelProp ?? l.answer;
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original output);
  // grouping stays off in that case because the original `toFixed(2)` never grouped.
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
  const compact = size === "compact";
  const { LEAD_W, SUB_W, GUTTER, INDENT, CARD_H, LEAD_GAP, SUB_GAP, R, ATTACH, DOT } = METRICS[size];
  const reduced = useReducedMotion();
  const [selected, setSelected] = useControllableState<string | undefined>({
    value: selectedId,
    defaultValue: defaultSelectedId ?? agents[0]?.id,
    onChange: (id) => {
      if (id !== undefined) onSelectedChange?.(id);
    },
  });
  const [expanded, setExpanded] = useControllableState<boolean>({ value: expandedProp, defaultValue: defaultExpanded, onChange: onExpandedChange });
  const team = expanded ? selected : undefined;
  const [open, setOpen] = useControllableState<string | null>({ value: openId, defaultValue: defaultOpenId, onChange: onOpenChange });
  const [shown, setShown] = useState(team);
  const [paused, setPaused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [tick, setTick] = useState(0);
  const leadRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const itemRefs = useRef(new Map<string, HTMLDivElement>());
  const t = (tick * TICK_MS) / 1000;

  const outgoing = flatten(agents.find((a) => a.id === shown)?.subAgents).length;
  useEffect(() => {
    if (shown === team) return;
    const h = setTimeout(() => setShown(team), reduced ? 0 : SWAP_SLACK_MS + LEAVE_MS + Math.max(outgoing - 1, 0) * STAGGER_MS);
    return () => clearTimeout(h);
  }, [shown, team, reduced, outgoing]);

  useEffect(() => {
    if (!live) return;
    const h = setInterval(() => setTick((n) => n + 1), TICK_MS);
    return () => clearInterval(h);
  }, [live]);

  useEffect(() => {
    if (!autoPlay || reduced || paused || stopped || disabled) return;
    const ring = agents.filter((a) => a.subAgents?.length);
    if (ring.length < 2) return;
    const h = setTimeout(() => {
      const i = ring.findIndex((a) => a.id === selected);
      setSelected(ring[(i + 1) % ring.length].id);
    }, cycleMs);
    return () => clearTimeout(h);
  }, [autoPlay, reduced, paused, stopped, disabled, selected, cycleMs, agents, setSelected]);

  useEffect(() => {
    if (open == null) return;
    const onDown = (e: PointerEvent) => {
      const item = itemRefs.current.get(open);
      if (item && !item.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      itemRefs.current.get(open)?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  const all = useMemo(() => agents.flatMap((a) => flatten(a.subAgents).map((s) => s.agent)), [agents]);
  const running = [...agents, ...all].filter((a) => a.status === "running").length;
  const needs = [...agents, ...all].filter((a) => a.status === "needs-you").length;
  const total = agents.reduce((s, a) => s + liveCost(a, t), 0);

  const selIndex = agents.findIndex((a) => a.id === selected);
  const leaving = shown !== team;
  const shownIndex = agents.findIndex((a) => a.id === shown);
  const lead = shownIndex < 0 ? undefined : agents[shownIndex];
  const subs = useMemo(() => flatten(lead?.subAgents), [lead]);

  const colH = (n: number, gap: number) => (n ? n * CARD_H + (n - 1) * gap : 0);
  const leadH = colH(agents.length, LEAD_GAP);
  const teamH = colH(subs.length, SUB_GAP);
  const bodyH = Math.max(leadH, teamH);
  const maxDepth = Math.max(0, ...agents.flatMap((a) => flatten(a.subAgents).map((s) => s.depth)));
  const width = LEAD_W + GUTTER + SUB_W + maxDepth * INDENT;
  const fit = useFitScale<HTMLDivElement>(width);

  const ys = shownIndex * (CARD_H + LEAD_GAP) + CARD_H / 2;
  const colTop = Math.min(Math.max(ys - teamH / 2, 0), bodyH - teamH);
  const trunk = LEAD_W + GUTTER / 2;
  const subX = LEAD_W + GUTTER;
  const subTop = (i: number) => colTop + i * (CARD_H + SUB_GAP);

  const pickLead = (id: string) => {
    setStopped(true);
    setOpen(null);
    if (id === selected) setExpanded((e) => !e);
    else {
      setSelected(id);
      setExpanded(true);
    }
  };

  const onLeadKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    const j = e.key === "Home" ? 0 : e.key === "End" ? agents.length - 1 : i + d;
    if (j === i || j < 0 || j >= agents.length) return;
    e.preventDefault();
    leadRefs.current[j]?.focus();
  };

  const toggle = (a: FleetAgent) => {
    if (disabled || !a.steps?.length) return;
    setOpen((cur) => (cur === a.id ? null : a.id));
  };

  const onItemKey = (e: KeyboardEvent<HTMLDivElement>, i: number, a: FleetAgent) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle(a);
      return;
    }
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!d && e.key !== "Home" && e.key !== "End") return;
    const order = subs.map((s) => itemRefs.current.get(s.agent.id)).filter((el): el is HTMLDivElement => !!el && el.tabIndex >= 0);
    const at = order.indexOf(e.currentTarget);
    const j = e.key === "Home" ? 0 : e.key === "End" ? order.length - 1 : at + d;
    if (j === at || j < 0 || j >= order.length) return;
    e.preventDefault();
    order[j].focus();
  };

  const leave = !reduced && leaving;
  const cardOut = "animate-[ui-agent-fleet-leave_0.22s_var(--ease-grow)_both]";
  const lastOut = (i: number) => `${((subs.length - 1 - i) * STAGGER_MS) / 1000}s`;
  const cardIn = "animate-[ui-agent-fleet-rise_0.36s_var(--ease-grow)_both] motion-reduce:animate-none";

  const groupPrefix = useId();
  const renderItems = (startDepth: number, parent: number): ReactNode =>
    subs.map((s, i) => {
      if (s.depth !== startDepth || s.parent !== parent) return null;
      const a = s.agent;
      const kids = subs.some((c) => c.parent === i);
      const isOpen = open === a.id;
      const statusLabel = l.status[a.status];
      const count = a.steps?.length ?? a.tasks;
      const action = a.status === "needs-you" ? "answer" : a.status === "failed" ? "resolve" : null;
      return (
        <div key={a.id} role="none" className={cn("relative flex flex-col items-start", isOpen && "z-10")} style={{ gap: SUB_GAP }}>
          <div
            role="treeitem"
            aria-selected={isOpen}
            aria-expanded={kids ? true : undefined}
            aria-owns={kids ? `${groupPrefix}-${a.id}` : undefined}
            ref={(el) => {
              if (el) itemRefs.current.set(a.id, el);
              else itemRefs.current.delete(a.id);
            }}
            tabIndex={a.steps?.length && !disabled ? 0 : undefined}
            aria-haspopup={a.steps?.length ? "dialog" : undefined}
            data-open={a.steps?.length ? isOpen : undefined}
            onClick={() => toggle(a)}
            onKeyDown={(e) => onItemKey(e, i, a)}
            className={cn(
              "relative bg-card outline-none [transition:box-shadow_0.2s_ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d8dff]",
              a.steps?.length && !disabled && "cursor-pointer",
              compact ? "rounded-[0.625rem] px-2 pb-2 pt-[0.4375rem]" : "rounded-[8px] p-2.5",
              RAISED_HOVER,
              isOpen ? RAISED : "ring-card",
              leave ? cardOut : cardIn,
              a.status === "queued" && "opacity-60",
            )}
            style={{ width: SUB_W, height: CARD_H, animationDelay: leave ? lastOut(i) : `${0.09 + i * 0.05}s` }}
          >
            <CardHead agent={a} statusLabel={statusLabel} compact={compact} />{" "}
            <span className={cn("flex items-center justify-between gap-2", compact ? "mt-[0.375rem] h-3" : "mt-2 h-4")}>
              <Spend agent={a} t={t} money={money} clock={formatClock} compact={compact} />
              {action ? (
                <button
                  type="button"
                  disabled={disabled}
                  aria-expanded={action === "answer" && a.steps?.length ? isOpen : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (action === "answer") {
                      onAnswer?.(a);
                      if (a.steps?.length) setOpen(a.id);
                    } else onResolve?.(a);
                  }}
                  className={cn(
                    SMALL_BUTTON,
                    compact ? "-mr-[1px] -mt-[1px] h-[1.0625rem] px-[0.4375rem] text-[0.58125rem] leading-none" : "-mr-0.5 h-5 px-2 text-[11px] leading-[14px]",
                  )}
                >
                  {action === "answer" ? answerLabel : l.resolve}
                </button>
              ) : (
                count != null && (
                  <span className={cn("shrink-0 tabular-nums text-white/50 light:text-black/60", compact ? "text-[0.58125rem] leading-3" : "text-[11px] leading-[14px]")}>
                    {l.tasks(count)}
                  </span>
                )
              )}
            </span>
            {isOpen && !leaving && (
              <TaskPopover
                agent={a}
                l={l}
                clock={formatClock}
                disabled={disabled}
                onApprove={() => {
                  onApprove?.(a);
                  setOpen(null);
                }}
                onReject={() => {
                  onReject?.(a);
                  setOpen(null);
                }}
              />
            )}
          </div>
          {kids && (
            <div id={`${groupPrefix}-${a.id}`} role="group" className="flex flex-col items-start" style={{ gap: SUB_GAP, paddingLeft: INDENT }}>
              {renderItems(startDepth + 1, i)}
            </div>
          )}
        </div>
      );
    });

  const draw = (stroke: string, index: number) => {
    return {
      stroke,
      pathLength: 1,
      strokeDasharray: 1,
      className: leave
        ? "animate-[ui-agent-fleet-retract_0.22s_var(--ease-grow)_both]"
        : "animate-[ui-draw_0.42s_var(--ease-grow)_both] motion-reduce:animate-none",
      style: { animationDelay: leave ? lastOut(index) : `${index * 0.05}s` },
    };
  };
  const circleOut = `${((subs.length - 1) * STAGGER_MS) / 1000}s`;
  const fade = leave ? "animate-[ui-agent-fleet-fade-out_0.22s_ease_both]" : "animate-[ui-fade_0.2s_ease_both] motion-reduce:animate-none";

  const branches = [true, false].flatMap((queuedPass) =>
    subs.map((s, i) => {
      if (s.depth !== 0 || (s.agent.status === "queued") !== queuedPass) return null;
      const yb = subTop(i) + ATTACH;
      const dy = yb - ys;
      const r = Math.min(R, Math.abs(dy) / 2);
      const sg = Math.sign(dy);
      const d =
        r < 0.5
          ? `M${LEAD_W} ${ys}H${subX}`
          : `M${LEAD_W} ${ys}H${trunk - r}Q${trunk} ${ys} ${trunk} ${ys + sg * r}V${yb - sg * r}Q${trunk} ${yb} ${trunk + r} ${yb}H${subX}`;
      return <path key={s.agent.id} d={d} {...draw(queuedPass ? GREY : BLUE, i)} />;
    }),
  );
  const nested = subs.map((s, i) => {
    if (s.parent < 0) return null;
    const x = subX + (s.depth - 1) * INDENT + ATTACH;
    const y0 = subTop(s.parent) + CARD_H;
    const yc = subTop(i) + ATTACH;
    const end = subX + s.depth * INDENT;
    return <path key={s.agent.id} d={`M${x} ${y0}V${yc - 6}Q${x} ${yc} ${x + 6} ${yc}H${end}`} {...draw(s.agent.status === "queued" ? GREY : BLUE, i)} />;
  });

  return (
    <div
      {...props}
      ref={fit.ref}
      className={className}
      style={{ width, ...props.style, ...fit.style }}
    >
      <style href="ui-agent-fleet" precedence="default">
        {KEYFRAMES}
      </style>
      <div className={cn("flex items-center", compact ? "h-6 pl-1 text-[0.75rem]" : "h-5 text-[12px]")}>
        {icon ?? <FleetMark />}
        <h3 className={cn("font-medium text-white", compact ? "ml-2 text-[0.8125rem]" : "ml-[9px] text-[13px] leading-4")}>{title}</h3>
        <p className="ml-auto flex items-center gap-2.5 whitespace-nowrap leading-4 tabular-nums text-white/50 light:text-black/60">
          <span>{l.fleetSize(agents.length, all.length)}</span>
          <span>{l.running(running)}</span>
          {needs > 0 && <span>{l.needYou(needs)}</span>}
          <span className={cn("ml-2.5 font-medium text-white/90", running > 0 && SHINE)} aria-label={l.totalSpend(money(total))}>
            {money(total)}
          </span>
        </p>
      </div>

      <div
        className={cn("relative", compact ? "mt-3.5" : "mt-4")}
        style={{ height: bodyH }}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <svg
          key={`lines-${lead?.id}`}
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-visible text-white/62"
          width={width}
          height={bodyH}
          fill="none"
          strokeWidth={1.5}
          strokeLinecap="round"
        >
          {branches}
          {nested}
        </svg>

        <ul aria-label={l.leadAgents} className="absolute left-0 top-0 flex flex-col" style={{ width: LEAD_W, gap: LEAD_GAP }}>
          {agents.map((a, i) => {
            const on = !expanded || i === selIndex;
            const sum = summarize(a, l);
            return (
              <li key={a.id}>
                <button
                  ref={(el) => {
                    leadRefs.current[i] = el;
                  }}
                  type="button"
                  disabled={disabled}
                  aria-pressed={on}
                  onClick={() => pickLead(a.id)}
                  onKeyDown={(e) => onLeadKey(e, i)}
                  className={cn(
                    "block w-full bg-card text-left ring-card outline-none [transition:opacity_0.32s_var(--ease-grow),box-shadow_0.2s_ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d8dff] disabled:cursor-not-allowed",
                    RAISED_HOVER,
                    compact ? "rounded-[0.625rem] px-2 pb-2 pt-[0.4375rem]" : "rounded-[10px] p-2.5",
                    on ? "opacity-100" : "opacity-45 hover:opacity-85 focus-visible:opacity-85 disabled:hover:opacity-45 light:opacity-50 light:hover:opacity-85 light:focus-visible:opacity-85 light:disabled:hover:opacity-50",
                  )}
                  style={{ height: CARD_H }}
                >
                  <CardHead agent={a} statusLabel={l.status[a.status]} compact={compact} />
                  <span
                    className={cn(
                      "flex items-center gap-[5px] text-white/50 light:text-black/60",
                      compact ? "mt-[0.375rem] h-3 text-[0.58125rem] leading-3" : "mt-2 h-4 text-[11px] leading-[14px]",
                    )}
                  >
                    <Pie value={sum.progress} compact={compact} />
                    <span className="min-w-0 flex-1 truncate font-medium tabular-nums">{sum.label}</span>
                    <Spend agent={a} t={t} money={money} clock={formatClock} compact={compact} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {lead && subs.length > 0 && (
          <div
            key={`tree-${lead.id}`}
            role="tree"
            aria-label={l.subAgentsOf(lead.name)}
            className={cn("absolute flex flex-col items-start", leave && "pointer-events-none")}
            style={{ left: subX, top: colTop, width: width - subX, gap: SUB_GAP }}
          >
            {renderItems(0, -1)}
          </div>
        )}
        <svg
          key={`dots-${lead?.id}`}
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-visible text-white/62"
          width={width}
          height={bodyH}
          fill="none"
          strokeWidth={1.5}
        >
          {subs.map((s, i) =>
            subs.some((c) => c.parent === i) ? (
              <circle
                key={s.agent.id}
                cx={subX + s.depth * INDENT + ATTACH}
                cy={subTop(i) + CARD_H}
                r={DOT}
                fill="var(--color-card)"
                stroke={BLUE}
                className={fade}
                style={leave ? { animationDelay: circleOut } : undefined}
              />
            ) : null,
          )}
          {subs.length > 0 && (
            <circle cx={LEAD_W} cy={ys} r={DOT} fill="var(--color-card)" stroke={BLUE} className={fade} style={leave ? { animationDelay: circleOut } : undefined} />
          )}
        </svg>
      </div>
    </div>
  );
}
