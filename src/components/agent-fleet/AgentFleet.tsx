import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, Clock, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type FleetStatus = "running" | "done" | "needs-you" | "queued" | "failed";

export interface FleetTool {
  /** Stable id. */
  id: string;
  /** Accessible name of the tool, e.g. "Slack". */
  label: string;
  /** Brand mark, drawn at 10px inside a 16px tile. */
  icon: ReactNode;
}

export interface FleetAgent {
  /** Stable id. */
  id: string;
  /** Display name, e.g. "Launch lead". */
  name: string;
  /** Model name shown under the name, e.g. "Opus 5.5". */
  model: string;
  /** Model vendor mark, drawn at 14px inside the avatar tile. */
  icon?: ReactNode;
  /** Current state; drives the badge, the ticking clock and the connector colour. */
  status: FleetStatus;
  /** Tools the agent has access to, shown as overlapping tiles before the task. */
  tools?: FleetTool[];
  /** What the agent is working on (single line, truncated). */
  task: string;
  /** Money spent so far, in dollars. */
  cost: number;
  /** Dollars per second added to `cost` while the agent is running and the fleet is `live`. */
  costPerSecond?: number;
  /** Time spent so far, in seconds. Ticks while running or waiting on you. Hidden when queued. */
  elapsedSeconds?: number;
  /** Number of tasks in the agent's own queue (shown on sub-agent cards). */
  tasks?: number;
  /** Agents this one delegated to. On a lead they fill the right column; deeper levels are indented. */
  subAgents?: FleetAgent[];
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
  /** Steps through the leads that have sub-agents. Pauses on hover/focus and stops once the user picks a lead. */
  autoPlay?: boolean;
  /** Time each lead stays selected during `autoPlay`, in ms. */
  cycleMs?: number;
  /** Ticks clocks and costs of running agents in real time. */
  live?: boolean;
  /** Label of the button on a sub-agent that needs you. */
  answerLabel?: string;
  /** Called when that button is pressed. */
  onAnswer?: (agent: FleetAgent) => void;
  /** Disables selection and the answer buttons. */
  disabled?: boolean;
  /**
   * Card density. `"compact"` draws smaller cards (241px lead / 210px sub-agent columns, 75px tall, ~9-10px text),
   * as used inside dense dashboards. Defaults to `"default"` (288px / 240px, 96px tall).
   */
  size?: "default" | "compact";
}

const METRICS = {
  default: { LEAD_W: 288, SUB_W: 240, GUTTER: 56, INDENT: 32, CARD_H: 96, LEAD_GAP: 8, SUB_GAP: 10, R: 8, ATTACH: 21 },
  compact: { LEAD_W: 241, SUB_W: 210, GUTTER: 35.5, INDENT: 24, CARD_H: 75, LEAD_GAP: 6, SUB_GAP: 6.75, R: 7, ATTACH: 17.5 },
} as const;
const BLUE = "#5baef2";
const GREY = "#3e3e40";
const EASE = [0.22, 1, 0.36, 1] as const;

const money = (n: number) => `$${n.toFixed(2)}`;
const clock = (s: number) => `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, "0")}s`;
const ticks = (s: FleetStatus) => s === "running" || s === "needs-you";

function liveCost(a: FleetAgent, t: number) {
  return a.cost + (a.status === "running" ? (a.costPerSecond ?? 0) * t : 0);
}

function flatten(list: FleetAgent[] | undefined, depth = 0, parent = -1, out: FlatSub[] = []) {
  for (const a of list ?? []) {
    const index = out.length;
    out.push({ agent: a, depth, parent });
    flatten(a.subAgents, depth + 1, index, out);
  }
  return out;
}
interface FlatSub {
  agent: FleetAgent;
  depth: number;
  parent: number;
}

function Spinner({ compact }: { compact?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 10 10" className={cn("shrink-0", compact ? "size-2" : "size-2.5")}>
      <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.3" />
      <path d="M5 1a4 4 0 0 1 4 4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
        <animateTransform attributeName="transform" type="rotate" from="0 5 5" to="360 5 5" dur="0.9s" repeatCount="indefinite" />
      </path>
    </svg>
  );
}

const BADGE: Record<FleetStatus, { label: string; className: string }> = {
  running: { label: "Running", className: "bg-[#172f50] text-[#78b4f2]" },
  done: { label: "Done", className: "bg-[#193524] text-[#62cb87]" },
  "needs-you": { label: "Needs you", className: "bg-[#3b2114] text-[#f39a4c]" },
  queued: { label: "Queued", className: "bg-[#272729] text-muted" },
  failed: { label: "Failed", className: "bg-danger-bg text-danger" },
};

function StatusBadge({ status, compact }: { status: FleetStatus; compact?: boolean }) {
  const b = BADGE[status];
  const ic = compact ? "size-2" : "size-2.5";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center font-medium leading-none",
        compact ? "h-[0.875rem] gap-[0.1875rem] rounded-[0.25rem] px-[0.3125rem] text-[0.53125rem]" : "h-[1.125rem] gap-[0.3125rem] rounded-[0.3125rem] pl-[0.34375rem] pr-1.5 text-[0.6875rem]",
        b.className,
      )}
    >
      {status === "running" && <Spinner compact={compact} />}
      {status === "done" && <Check aria-hidden className={ic} strokeWidth={2.5} />}
      {status === "needs-you" && <Clock aria-hidden className={compact ? "size-2" : "size-[0.6875rem]"} strokeWidth={2.25} />}
      {status === "failed" && <X aria-hidden className={ic} strokeWidth={2.5} />}
      {status === "queued" && <span aria-hidden className="mx-0.5 size-[0.1875rem] rounded-full bg-current" />}
      {b.label}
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
    <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0 text-[#4aaaf6]">
      <path d="M5 .8c.3 2.6 1.4 3.7 4 4-2.6.3-3.7 1.4-4 4-.3-2.6-1.4-3.7-4-4 2.6-.3 3.7-1.4 4-4Z" fill="currentColor" />
      <circle cx="9.6" cy="9.6" r="1" fill="currentColor" />
    </svg>
  );
}

function CardHead({ agent, compact }: { agent: FleetAgent; compact?: boolean }) {
  return (
    <>
      <span className={cn("flex items-center", compact ? "h-6 items-start gap-[0.375rem]" : "h-[1.875rem] gap-2")}>
        <span
          aria-hidden
          className={cn(
            "grid shrink-0 place-items-center border border-line bg-[#1b1b1d] shadow-card",
            compact ? "mt-[0.1875rem] size-[1.125rem] rounded-[0.3125rem] [&>svg]:size-[0.6875rem]" : "size-[1.375rem] rounded-sm [&>svg]:size-3.5",
          )}
        >
          {agent.icon}
        </span>
        <span className={cn("min-w-0 flex-1", compact && "pt-[1px]")}>
          <span className={cn("block truncate font-medium text-fg", compact ? "text-[0.63125rem] leading-[0.8125rem]" : "text-[0.8125rem] leading-4")}>{agent.name}</span>
          <span className={cn("block truncate text-[#8a8a8f]", compact ? "text-[0.525rem] leading-[0.6875rem]" : "text-[0.71875rem] leading-[0.875rem]")}>{agent.model}</span>
        </span>
        <span className={compact ? "-mt-[1px]" : "self-start"}>
          <StatusBadge status={agent.status} compact={compact} />
        </span>
      </span>
      <span className={cn("flex items-center", compact ? "mt-[0.21875rem] h-[0.875rem]" : "mt-[0.3125rem] h-[1.125rem]")}>
        {agent.tools && agent.tools.length > 0 && (
          <span className="mr-[0.3125rem] flex shrink-0 items-center">
            {agent.tools.map((t, i) => (
              <span
                key={t.id}
                role="img"
                aria-label={t.label}
                title={t.label}
                className={cn(
                  "relative grid place-items-center border border-line bg-[#1c1c1e]",
                  compact ? "size-[0.6875rem] rounded-[0.1875rem] [&>svg]:size-[0.4375rem]" : "size-4 rounded-[0.3125rem] [&>svg]:size-2.5",
                  i > 0 && (compact ? "-ml-[0.15625rem]" : "-ml-[0.21875rem]"),
                )}
                style={{ zIndex: i }}
              >
                {t.icon}
              </span>
            ))}
          </span>
        )}
        <span className={cn("min-w-0 truncate text-[#b4b4b9]", compact ? "text-[0.58125rem] leading-[0.875rem]" : "text-[0.75rem] leading-[1.125rem]")}>{agent.task}</span>
      </span>
    </>
  );
}

function Spend({ agent, t, compact }: { agent: FleetAgent; t: number; compact?: boolean }) {
  return (
    <span className={cn("shrink-0 whitespace-nowrap text-[#85858a]", compact ? "text-[0.58125rem] leading-3" : "text-[0.71875rem] leading-4")}>
      <span className="font-medium text-fg">{money(liveCost(agent, t))}</span>
      {agent.status !== "queued" && agent.elapsedSeconds != null && (
        <> · {clock(agent.elapsedSeconds + (ticks(agent.status) ? Math.floor(t) : 0))}</>
      )}
    </span>
  );
}

function summarize(agent: FleetAgent) {
  const subs = flatten(agent.subAgents).map((s) => s.agent);
  const n = subs.length;
  const count = (s: FleetStatus) => subs.filter((a) => a.status === s).length;
  const settled = count("done") + count("failed");
  let label = "No sub-agents";
  if (n > 0) {
    if (count("needs-you")) label = `${count("needs-you")} ${count("needs-you") === 1 ? "needs" : "need"} you`;
    else if (count("failed")) label = `${count("failed")} failed`;
    else if (count("done") === n) label = `All ${n} done`;
    else label = `${count("running")}/${n} running`;
  }
  return { label, progress: n ? settled / n : 0 };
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
  autoPlay = false,
  cycleMs = 4500,
  live = true,
  answerLabel = "Answer",
  onAnswer,
  disabled = false,
  size = "default",
  className,
  ...props
}: AgentFleetProps) {
  const compact = size === "compact";
  const { LEAD_W, SUB_W, GUTTER, INDENT, CARD_H, LEAD_GAP, SUB_GAP, R, ATTACH } = METRICS[size];
  const reduced = useReducedMotion();
  const [inner, setInner] = useState(defaultSelectedId ?? agents[0]?.id);
  const selected = selectedId ?? inner;
  const [shown, setShown] = useState(selected);
  const [paused, setPaused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [t, setT] = useState(0);
  const leadRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const select = (id: string) => {
    if (id === selected) return;
    setInner(id);
    onSelectedChange?.(id);
  };

  useEffect(() => {
    if (shown === selected) return;
    const h = setTimeout(() => setShown(selected), reduced ? 0 : 150);
    return () => clearTimeout(h);
  }, [shown, selected, reduced]);

  useEffect(() => {
    if (!live) return;
    const start = performance.now();
    const h = setInterval(() => setT((performance.now() - start) / 1000), 200);
    return () => clearInterval(h);
  }, [live]);

  useEffect(() => {
    if (!autoPlay || reduced || paused || stopped || disabled) return;
    const ring = agents.filter((a) => a.subAgents?.length);
    if (ring.length < 2) return;
    const h = setTimeout(() => {
      const i = ring.findIndex((a) => a.id === selected);
      select(ring[(i + 1) % ring.length].id);
    }, cycleMs);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, reduced, paused, stopped, disabled, selected, cycleMs, agents]);

  const all = useMemo(() => agents.flatMap((a) => flatten(a.subAgents).map((s) => s.agent)), [agents]);
  const running = [...agents, ...all].filter((a) => a.status === "running").length;
  const needs = [...agents, ...all].filter((a) => a.status === "needs-you").length;
  const total = agents.reduce((s, a) => s + liveCost(a, t), 0);

  const selIndex = Math.max(agents.findIndex((a) => a.id === selected), 0);
  const leaving = shown !== selected;
  const shownIndex = Math.max(agents.findIndex((a) => a.id === shown), 0);
  const lead = agents[shownIndex];
  const subs = useMemo(() => flatten(lead?.subAgents), [lead]);

  const colH = (n: number, gap: number) => (n ? n * CARD_H + (n - 1) * gap : 0);
  const bodyH = Math.max(colH(agents.length, LEAD_GAP), ...agents.map((a) => colH(flatten(a.subAgents).length, SUB_GAP)));
  const maxDepth = Math.max(0, ...agents.flatMap((a) => flatten(a.subAgents).map((s) => s.depth)));
  const width = LEAD_W + GUTTER + SUB_W + maxDepth * INDENT;

  const ys = shownIndex * (CARD_H + LEAD_GAP) + CARD_H / 2;
  const trunk = LEAD_W + GUTTER / 2;
  const subX = LEAD_W + GUTTER;
  const subTop = (i: number) => i * (CARD_H + SUB_GAP);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    const j = e.key === "Home" ? 0 : e.key === "End" ? agents.length - 1 : i + d;
    if (j === i || j < 0 || j >= agents.length) return;
    e.preventDefault();
    leadRefs.current[j]?.focus();
  };

  const draw = (delay: number, duration = 0.45) =>
    reduced
      ? { initial: false as const }
      : {
          initial: { pathLength: 0, opacity: 0 },
          animate: { pathLength: 1, opacity: 1 },
          transition: { pathLength: { duration, ease: "easeInOut" as const, delay }, opacity: { duration: 0.01, delay } },
        };

  return (
    <div {...props} className={cn("max-w-full", className)} style={{ width, ...props.style }}>
      <div className="flex h-6 items-center pl-1 text-[0.75rem] text-[#85858a]">
        {icon ?? <FleetMark />}
        <h3 className="ml-2 text-[0.8125rem] font-medium text-fg">{title}</h3>
        <p className="ml-auto flex items-center gap-[0.6875rem] whitespace-nowrap" role="status">
          <span>
            {agents.length} {agents.length === 1 ? "agent" : "agents"} / {all.length} sub-agents
          </span>
          <span>{running} running</span>
          {needs > 0 && (
            <span>
              {needs} {needs === 1 ? "needs" : "need"} you
            </span>
          )}
          <span className="ml-2 text-[0.78125rem] font-medium text-fg" aria-label={`Total spend ${money(total)}`}>
            {money(total)}
          </span>
        </p>
      </div>

      <div
        className="relative mt-3.5"
        style={{ height: bodyH }}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <ul aria-label="Lead agents" className="absolute left-0 top-0 flex flex-col" style={{ width: LEAD_W, gap: LEAD_GAP }}>
          {agents.map((a, i) => {
            const on = i === selIndex;
            const sum = summarize(a);
            return (
              <li key={a.id}>
                <button
                  ref={(el) => {
                    leadRefs.current[i] = el;
                  }}
                  type="button"
                  disabled={disabled}
                  aria-pressed={on}
                  onClick={() => {
                    setStopped(true);
                    select(a.id);
                  }}
                  onKeyDown={(e) => onKey(e, i)}
                  className={cn(
                    "block w-full border bg-[#1c1c1e] text-left transition-[opacity,border-color,box-shadow] duration-300 ease-out-quint disabled:cursor-not-allowed",
                    compact ? "rounded-[0.625rem] px-2 pb-2 pt-[0.4375rem]" : "rounded-xl p-[0.5625rem]",
                    on ? "border-line opacity-100 shadow-card" : "border-line opacity-50 hover:opacity-80 focus-visible:opacity-80 disabled:hover:opacity-50",
                  )}
                  style={{ height: CARD_H }}
                >
                  <CardHead agent={a} compact={compact} />
                  <span className={cn("flex items-center gap-[0.3125rem] text-[#85858a]", compact ? "mt-[0.375rem] h-3 text-[0.58125rem] leading-3" : "mt-[0.4375rem] h-4 text-[0.71875rem] leading-4")}>
                    <Pie value={sum.progress} compact={compact} />
                    <span className="min-w-0 flex-1 truncate">{sum.label}</span>
                    <Spend agent={a} t={t} compact={compact} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* The outgoing team fades out before the incoming one is mounted and animates in. */}
        <div key={lead?.id} className="pointer-events-none absolute inset-0 transition-opacity duration-150" style={{ opacity: leaving ? 0 : 1 }}>
            <svg aria-hidden className="absolute inset-0 overflow-visible" width={width} height={bodyH} fill="none" strokeWidth={1.5} strokeLinecap="round">
              {/* Queued branches first, so live ones paint over the shared trunk. */}
              {[true, false].flatMap((queuedPass) =>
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
                  return <motion.path key={s.agent.id} d={d} stroke={queuedPass ? GREY : BLUE} {...draw(0.05 + i * 0.03)} />;
                }),
              )}
              {subs.map((s, i) => {
                if (s.parent < 0) return null;
                const x = subX + (s.depth - 1) * INDENT + ATTACH;
                const y0 = subTop(s.parent) + CARD_H;
                const yc = subTop(i) + ATTACH - 1;
                const end = subX + s.depth * INDENT;
                const stroke = s.agent.status === "queued" ? GREY : BLUE;
                return (
                  <g key={s.agent.id}>
                    <motion.path d={`M${x} ${y0 + 3.5}V${yc - 6}Q${x} ${yc} ${x + 6} ${yc}H${end}`} stroke={stroke} {...draw(0.3 + i * 0.05, 0.3)} />
                    <motion.circle
                      cx={x}
                      cy={y0}
                      r={3}
                      fill="#1c1c1e"
                      stroke={stroke}
                      initial={reduced ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.2, delay: 0.2 + i * 0.05 }}
                    />
                  </g>
                );
              })}
              {subs.length > 0 && (
                <motion.circle
                  cx={LEAD_W}
                  cy={ys}
                  r={3}
                  fill="#1c1c1e"
                  stroke={BLUE}
                  initial={reduced ? false : { opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.2, ease: EASE }}
                />
              )}
            </svg>

            <ul aria-label={lead ? `${lead.name} sub-agents` : undefined} className="pointer-events-auto absolute top-0" style={{ left: subX }}>
              {subs.map((s, i) => {
                const a = s.agent;
                return (
                  <motion.li
                    key={a.id}
                    initial={reduced ? false : { opacity: 0, y: 4, filter: "blur(4px)" }}
                    animate={{ opacity: a.status === "queued" ? 0.6 : 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.35, ease: EASE, delay: 0.05 + i * 0.07 }}
                    className={cn("absolute border border-line bg-[#1c1c1e] shadow-card", compact ? "rounded-[0.625rem] px-2 pb-2 pt-[0.4375rem]" : "rounded-xl p-[0.5625rem]")}
                    style={{ top: subTop(i), left: s.depth * INDENT, width: SUB_W, height: CARD_H }}
                  >
                    <CardHead agent={a} compact={compact} />
                    <span className={cn("flex items-center justify-between gap-2", compact ? "mt-[0.375rem] h-3" : "mt-[0.4375rem] h-4")}>
                      <Spend agent={a} t={t} compact={compact} />
                      {a.status === "needs-you" ? (
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => onAnswer?.(a)}
                          className={cn("shrink-0 border border-line bg-[#1c1c1e] px-[0.4375rem] font-medium leading-none text-fg shadow-button transition-colors duration-150 hover:bg-hover active:bg-raised disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#1c1c1e]",
                            compact ? "-mr-[1px] -mt-[1px] h-[1.0625rem] rounded-[0.3125rem] text-[0.58125rem]" : "-mr-0.5 h-5 rounded-sm text-[0.71875rem]",
                          )}
                        >
                          {answerLabel}
                        </button>
                      ) : (
                        a.tasks != null && (
                          <span className={cn("shrink-0 text-[#85858a]", compact ? "text-[0.58125rem] leading-3" : "text-[0.71875rem] leading-4")}>
                            {a.tasks} {a.tasks === 1 ? "task" : "tasks"}
                          </span>
                        )
                      )}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
        </div>
      </div>
    </div>
  );
}
