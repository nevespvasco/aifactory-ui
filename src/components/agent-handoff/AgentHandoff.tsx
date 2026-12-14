import { useEffect, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type HandoffAgentStatus = "idle" | "working";
export type HandoffItemStatus = "good" | "handing" | "issue";
export type HandoffPhase = "idle" | "working" | "sending" | "handed";

export interface HandoffTask {
  /** Stable id. */
  id: string;
  /** Source mark of the task (Slack, GitHub, ...), any small SVG. */
  icon?: ReactNode;
  /** Task title, e.g. "Changelog v2". */
  title: string;
}

export interface HandoffAgent {
  /** Stable id, referenced by queues and the run. */
  id: string;
  /** Agent role, e.g. "Researcher". */
  name: string;
  /** Model name under the role, e.g. "Opus 5.5". */
  model?: string;
  /** Model vendor mark, any small SVG. */
  icon?: ReactNode;
  /** One or two lines on what the agent does. */
  description?: string;
  /** Spend so far, in `currency` units. */
  cost?: number;
  /** Next task waiting for this agent. Without it the footer reads `readyLabel`. */
  upNext?: HandoffTask;
  /** How many more tasks wait behind `upNext` (shown as "+3"). */
  upNextMore?: number;
}

export interface HandoffTool {
  /** Stable id. */
  id: string;
  /** Tool mark, any small SVG. */
  icon?: ReactNode;
  /** What the tool did, e.g. "Read the postmortem". */
  title: string;
  /** Count shown at the end of the row, e.g. 46 calls. */
  count?: number;
}

export interface HandoffChip {
  /** Stable id. */
  id: string;
  /** Label of the chip, e.g. "refund-policy.md". */
  label: string;
  /** Small mark before the label. */
  icon?: ReactNode;
  /** `warning` draws the chip red; pressing it reveals `note`. */
  tone?: "default" | "warning";
  /** Explanation revealed when a warning chip is pressed. */
  note?: string;
  /** Label of the action under the note, e.g. "Add back". */
  actionLabel?: string;
}

export interface HandoffItem extends HandoffTask {
  /** The agent's brief while it works on the task; shown in the panel that opens from the agent card. */
  brief?: string;
  /** What the agent did with its tools; shown in the panel that opens from the agent card. */
  tools?: HandoffTool[];
  /** What the handoff is made of; the item expands to show them when pressed. */
  chips?: HandoffChip[];
  /** What travels with the handoff, e.g. "Macro draft, Tone: warm". */
  context?: string;
  /** Receiving agent's verdict on the handoff. */
  status?: HandoffItemStatus;
  /** Text next to the status mark, e.g. "Looks good". */
  statusLabel?: string;
}

export interface HandoffQueue {
  /** Stable id. */
  id: string;
  /** Agent handing work over. */
  fromAgentId: string;
  /** Agent receiving it. */
  toAgentId: string;
  /** Handoffs, newest first. */
  items: HandoffItem[];
}

export interface HandoffRun {
  /** Agent that picks the task up. */
  agentId: string;
  /** Queue the finished work is handed to. */
  queueId: string;
  /** The task: shown in the agent's footer while working, then added on top of the queue. */
  task: HandoffItem;
  /** What the agent is doing while working, e.g. "Reading 12 sources". */
  activity?: string;
  /** Spend added over the run, counted up in hundredths while working. */
  costDelta?: number;
  /** Tasks taken off the agent's "+N" backlog when the run ends. */
  backlogDelta?: number;
}

/** The visible texts of an agent card besides its name, status and task, for its accessible name. */
export interface HandoffAgentLabelDetails {
  model?: string;
  /** Formatted cost, as shown. */
  cost?: string;
  description?: string;
  /** Text of the card's footer strip, as shown ("Up next Reply to churned team +2"). */
  footer?: string;
}

/** Every UI text of the handoff board, so it can be translated. */
export interface AgentHandoffLabels {
  /** Status badge texts. */
  status: Record<HandoffAgentStatus, string>;
  /** Default label before the next task (when `upNextLabel` is not set). */
  upNext: string;
  /** Default footer text of an agent with nothing queued (when `readyLabel` is not set). */
  ready: string;
  /**
   * Accessible name of an agent card, e.g. "Researcher, Claude Opus, $0.57, Idle, Turns the brief into a draft, Up next, Reply to churned team".
   * `status` is the translated status, `task` the running or next task, `details` the other visible texts of the card.
   * Keep the visible words in the order shown (name, model, cost, status, description, footer) so the name contains the
   * card's visible text (WCAG 2.5.3).
   */
  agent: (name: string, status: string, task?: string, details?: HandoffAgentLabelDetails) => string;
  /** Accessible name of the panel's close button. */
  close: string;
  /** Heading of the tool list in the agent panel. */
  tools: string;
  /** Accessible name of the "+3" backlog count. */
  moreQueued: (count: number) => string;
  /** Accessible name of a queue ("Handed from Researcher to Writer"). */
  queue: (from: string, to: string, count: number) => string;
}

export interface AgentHandoffProps extends Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> {
  /** Agents, left to right. */
  agents: HandoffAgent[];
  /** Handoff queues between agents, left to right. */
  queues: HandoffQueue[];
  /** A scripted run: one agent works on a task, then hands it to a queue. */
  run?: HandoffRun;
  /** Plays `run` once after mount: idle, working, sending, handed. */
  autoPlay?: boolean;
  /** Restarts the run after `loopDelayMs` once it has been handed over. */
  loop?: boolean;
  /** Phase of the run (controlled). While set, `autoPlay` does not run. */
  phase?: HandoffPhase;
  /** Phase shown when not auto-playing (and the phase auto-play starts from); it resyncs when it or `run` changes. */
  defaultPhase?: HandoffPhase;
  /** Called when the phase changes, by the script or by the app. */
  onPhaseChange?: (phase: HandoffPhase) => void;
  /** Delay before the agent starts working, in ms. */
  startDelayMs?: number;
  /** How long the agent works, in ms. */
  workMs?: number;
  /** Time the handoff takes to travel down the connector, in ms. */
  sendMs?: number;
  /** Pause before a looped run restarts, in ms. */
  loopDelayMs?: number;
  /** Faint light pulses running along the connectors. */
  flow?: boolean;
  /** Visible height of each queue in px; the rest fades out. */
  queueHeight?: number;
  /** Label before the next task (default `labels.upNext`). */
  upNextLabel?: string;
  /** Footer text of an agent with nothing queued (default `labels.ready`). */
  readyLabel?: string;
  /** Status badge texts. */
  statusLabels?: Partial<Record<HandoffAgentStatus, string>>;
  /** Formats `cost`. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatCost?: (cost: number) => string;
  /** ISO 4217 currency code of every cost. */
  currency?: string;
  /** BCP 47 locale for money. Without it money uses `en-US` (the original look). */
  locale?: string;
  /** Called when the run's task lands in its queue. */
  onHandoff?: (run: HandoffRun) => void;
  /** Called when a queue item is activated. */
  onItemSelect?: (item: HandoffItem, queue: HandoffQueue) => void;
  /** Agent whose panel is open (controlled); `null` closes it. */
  openAgentId?: string | null;
  /** Agent whose panel is open at first when uncontrolled. */
  defaultOpenAgentId?: string | null;
  /** Called when the agent panel opens or closes. */
  onOpenAgentChange?: (agentId: string | null) => void;
  /** Id of the expanded queue item (controlled); `null` collapses it. */
  expandedItemId?: string | null;
  /** Expanded queue item at first when uncontrolled. */
  defaultExpandedItemId?: string | null;
  /** Called when a queue item expands or collapses. */
  onExpandedItemChange?: (itemId: string | null) => void;
  /** Called when the action of a revealed chip note is pressed. */
  onChipAction?: (chip: HandoffChip, item: HandoffItem, queue: HandoffQueue) => void;
  /** Plays the entrance: queue items drop in and a light streak runs down the connectors. */
  intro?: boolean;
  /** Disables the queue items. */
  disabled?: boolean;
  /** Override any UI text. */
  labels?: Partial<AgentHandoffLabels>;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const POP = "cubic-bezier(0.32,0.72,0.24,1)";
const LINE = "#3f97e6";
const PORT_OFFSET = 14;
const STREAK_STEPS = Array.from({ length: 16 }, (_, i) => i);

/** Passing `onUpdate` keeps motion on the main thread, so opacity / blur stay in step with the height animations. */
const MAIN_THREAD = () => {};

const defaultLabels: AgentHandoffLabels = {
  status: { idle: "Idle", working: "Working" },
  upNext: "Up next",
  ready: "Ready for a task",
  agent: (name, status, task, d) =>
    d ? [name, d.model, d.cost, status, d.description, d.footer].filter(Boolean).join(", ") : task ? `${name} – ${task}` : name,
  close: "Close",
  tools: "Tools",
  moreQueued: (count) => `${count} more queued`,
  queue: (from, to) => `Handed from ${from} to ${to}`,
};

const keyframes = [
  "@keyframes ui-ahc-drop{from{opacity:0;transform:translateY(-6px) scale(0.97)}}",
  "@keyframes ui-ahc-streak{from{stroke-dashoffset:var(--o);opacity:0}50%{opacity:var(--p)}to{stroke-dashoffset:calc(var(--o) - 240px);opacity:0}}",
  "@keyframes ui-ahc-in{from{opacity:0;transform:translateY(3px)}}",
  "@keyframes ui-ahc-peek{from{opacity:0;transform:translateY(-4px) scale(0.97)}}",
  "@keyframes ui-ahc-swap-in{from{opacity:0;transform:translateY(14px);filter:blur(2px)}to{opacity:1;transform:none;filter:none}}",
  "@keyframes ui-ahc-swap-out{from{opacity:1;transform:none;filter:none}to{opacity:0;transform:translateY(-14px);filter:blur(2px)}}",
].join("");

const shine =
  "animate-[ui-shine_1.5s_linear_infinite] bg-[length:200%_100%] bg-clip-text text-transparent [background-image:linear-gradient(90deg,rgb(255_255_255/0.45)_0%,rgb(255_255_255/0.95)_50%,rgb(255_255_255/0.45)_100%)]";

/** Content that changes with `id`: the old content leaves upward while the new one comes in from below. */
function Swap({ id, children, className, outClassName }: { id: string; children: ReactNode; className?: string; outClassName?: string }) {
  const last = useRef<{ id: string; children: ReactNode }>({ id, children });
  const first = useRef(true);
  const [out, setOut] = useState<ReactNode>(null);
  const [changed, setChanged] = useState(false);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setOut(last.current.children);
    setChanged(true);
    const timer = setTimeout(() => setOut(null), 380);
    return () => clearTimeout(timer);
  }, [id]);
  useEffect(() => {
    last.current = { id, children };
  });
  return (
    <>
      {out !== null && (
        <span key="out" aria-hidden className={cn("pointer-events-none absolute animate-[ui-ahc-swap-out_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both]", outClassName)}>
          {out}
        </span>
      )}
      <span key={id} className={cn(changed && "animate-[ui-ahc-swap-in_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both]", className)}>
        {children}
      </span>
    </>
  );
}

function Spinner({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 12 12" fill="none" className={cn("size-[0.6875rem] shrink-0 animate-[spin_0.9s_linear_infinite]", className)}>
      <circle cx="6" cy="6" r="4.4" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.6" />
      <path d="M6 1.6a4.4 4.4 0 0 1 4.4 4.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function Tile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center bg-card text-white ring-card", className)}>
      {children}
    </span>
  );
}

/** Rounded elbow from (x1, 0) down, across at `mid`, then down to (x2, h). */
function elbow(x1: number, x2: number, h: number, mid: number, r = 8) {
  if (Math.abs(x1 - x2) < 1) return `M${x1} 0V${h}`;
  const d = x2 > x1 ? 1 : -1;
  const rr = Math.min(r, Math.abs(x2 - x1) / 2);
  return `M${x1} 0V${mid - rr}Q${x1} ${mid} ${x1 + d * rr} ${mid}H${x2 - d * rr}Q${x2} ${mid} ${x2} ${mid + rr}V${h}`;
}

interface Link {
  key: string;
  agentId: string;
  queueId: string;
  side: "from" | "to";
  x1: number;
  x2: number;
}

/**
 * Agents on top, the handoff queues between them below, wired together. A scripted `run` shows
 * one agent picking a task up, working (spend ticking), then sending it down the wire into a queue.
 */
export function AgentHandoff({
  agents,
  queues,
  run,
  autoPlay = false,
  loop = false,
  phase: phaseProp,
  defaultPhase = "idle",
  onPhaseChange,
  startDelayMs = 1200,
  workMs = 3000,
  sendMs = 750,
  loopDelayMs = 2600,
  flow = true,
  queueHeight = 228,
  upNextLabel: upNextLabelProp,
  readyLabel: readyLabelProp,
  statusLabels,
  formatCost: formatCostProp,
  currency = "USD",
  locale,
  onHandoff,
  onItemSelect,
  openAgentId: openAgentProp,
  defaultOpenAgentId = null,
  onOpenAgentChange,
  expandedItemId: expandedProp,
  defaultExpandedItemId = null,
  onExpandedItemChange,
  onChipAction,
  intro = false,
  disabled = false,
  labels: labelOverrides,
  className,
  ...props
}: AgentHandoffProps) {
  const reduced = useReducedMotion();
  const t: AgentHandoffLabels = { ...defaultLabels, ...labelOverrides };
  const upNextLabel = upNextLabelProp ?? t.upNext;
  const readyLabel = readyLabelProp ?? t.ready;
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original output);
  // grouping stays off in that case because the original `toFixed(2)` never grouped.
  const formatCost =
    formatCostProp ??
    ((n: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: locale !== undefined,
      }).format(n));
  const [phase, setPhase] = useControllableState<HandoffPhase>({
    value: phaseProp,
    defaultValue: run ? defaultPhase : "idle",
    onChange: onPhaseChange,
  });
  const [openAgent, setOpenAgent] = useControllableState<string | null>({
    value: openAgentProp,
    defaultValue: defaultOpenAgentId,
    onChange: onOpenAgentChange,
  });
  const [expandedItem, setExpandedItem] = useControllableState<string | null>({
    value: expandedProp,
    defaultValue: defaultExpandedItemId,
    onChange: onExpandedItemChange,
  });
  const [openChip, setOpenChip] = useState<string | null>(null);
  const controlled = phaseProp !== undefined;
  const [cents, setCents] = useState(0);
  const totalCents = Math.max(Math.round((run?.costDelta ?? 0) * 100), 0);

  useEffect(() => {
    if (!controlled) setPhase(run ? defaultPhase : "idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultPhase, run]);

  const onHandoffRef = useRef(onHandoff);
  onHandoffRef.current = onHandoff;

  // Script: idle -> working -> sending -> handed (-> idle when looping).
  useEffect(() => {
    if (!autoPlay || !run || controlled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (phase === "idle") timer = setTimeout(() => setPhase("working"), startDelayMs);
    else if (phase === "working") timer = setTimeout(() => setPhase("sending"), workMs);
    else if (phase === "sending")
      timer = setTimeout(() => {
        setPhase("handed");
        onHandoffRef.current?.(run);
      }, reduced ? 0 : sendMs);
    else if (loop) timer = setTimeout(() => setPhase("idle"), loopDelayMs);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, run, phase, loop, startDelayMs, workMs, sendMs, loopDelayMs, reduced, controlled]);

  // Spend counts up a cent at a time while the agent works.
  useEffect(() => {
    if (phase === "idle") return setCents(0);
    if (phase !== "working" || !autoPlay) return setCents(totalCents);
    if (totalCents === 0) return;
    setCents(0);
    const step = workMs / (totalCents + 1);
    const timer = setInterval(() => setCents((c) => Math.min(c + 1, totalCents)), step);
    return () => clearInterval(timer);
  }, [phase, autoPlay, totalCents, workMs]);

  // Connector geometry, measured from the laid-out cards.
  const rootRef = useRef<HTMLDivElement>(null);
  const agentEls = useRef(new Map<string, HTMLElement>());
  const queueEls = useRef(new Map<string, HTMLElement>());
  const [geo, setGeo] = useState<{ width: number; top: number; height: number; links: Link[] }>({ width: 0, top: 0, height: 72, links: [] });
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const base = root.getBoundingClientRect();
      const centre = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        return r.left - base.left + r.width / 2;
      };
      const links: Link[] = [];
      let top = 0;
      let bottom = 0;
      for (const q of queues) {
        const qEl = queueEls.current.get(q.id);
        if (!qEl) continue;
        bottom = qEl.getBoundingClientRect().top - base.top;
        const qx = centre(qEl);
        const from = agentEls.current.get(q.fromAgentId);
        const to = agentEls.current.get(q.toAgentId);
        if (from) links.push({ key: `${q.id}:from`, agentId: q.fromAgentId, queueId: q.id, side: "from", x1: centre(from), x2: qx - PORT_OFFSET });
        if (to) links.push({ key: `${q.id}:to`, agentId: q.toAgentId, queueId: q.id, side: "to", x1: centre(to), x2: qx + PORT_OFFSET });
      }
      for (const el of agentEls.current.values()) top = Math.max(top, el.getBoundingClientRect().bottom - base.top);
      const height = Math.max(bottom - top, 0);
      setGeo((prev) => {
        const same =
          prev.width === base.width &&
          prev.top === top &&
          prev.height === height &&
          prev.links.length === links.length &&
          prev.links.every((l, i) => l.key === links[i].key && l.x1 === links[i].x1 && l.x2 === links[i].x2);
        return same ? prev : { width: base.width, top, height, links };
      });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, [agents, queues]);

  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const mid = geo.height / 2 - 0.25;
  const ports = useMemo(() => {
    const top = new Set<number>();
    const bottom = new Set<number>();
    geo.links.forEach((l) => {
      top.add(l.x1);
      bottom.add(l.x2);
    });
    return { top: [...top], bottom: [...bottom] };
  }, [geo.links]);

  const statusText = { ...t.status, ...statusLabels };

  useEffect(() => {
    if (openAgent === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenAgent(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openAgent, setOpenAgent]);

  const renderAgent = (agent: HandoffAgent) => {
    const active = run?.agentId === agent.id;
    const working = active && phase === "working";
    const finished = active && (phase === "sending" || phase === "handed");
    const status: HandoffAgentStatus = working ? "working" : "idle";
    const cost = agent.cost === undefined ? undefined : agent.cost + (active ? cents / 100 : 0);
    const more = Math.max((agent.upNextMore ?? 0) - (finished ? (run?.backlogDelta ?? 0) : 0), 0);
    const footerKey = working ? "working" : `idle-${more}`;
    const task = active && run ? run.task : undefined;
    const canPanel = !!task && !!(task.brief || task.tools?.length);
    const panelOpen = canPanel && openAgent === agent.id;
    const toggle = () => {
      if (canPanel) setOpenAgent(openAgent === agent.id ? null : agent.id);
    };
    return (
      <div key={agent.id} className="relative min-w-0">
        <div
          ref={(el) => {
            if (el) agentEls.current.set(agent.id, el);
            else agentEls.current.delete(agent.id);
          }}
          role="button"
          tabIndex={0}
          aria-expanded={canPanel ? panelOpen : undefined}
          aria-label={t.agent(agent.name, statusText[status], working ? run?.task.title : agent.upNext?.title, {
            model: agent.model,
            cost: cost === undefined ? undefined : formatCost(cost),
            description: agent.description,
            footer:
              working && run
                ? [run.task.title, run.activity].filter(Boolean).join(" ")
                : agent.upNext
                  ? [upNextLabel, agent.upNext.title, more > 0 ? `+${more}` : undefined].filter(Boolean).join(" ")
                  : readyLabel,
          })}
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              toggle();
            }
          }}
          className="rounded-[14px] bg-card px-3.5 pt-4 pb-3 text-left [box-shadow:0_0_0_1px_rgb(255_255_255/0.08),0_10px_16px_-6px_rgb(0_0_0/0.5)]"
        >
          <header role="none" className="flex h-[26px] items-center @max-[40rem]:h-auto @max-[40rem]:flex-col @max-[40rem]:items-start @max-[40rem]:gap-1 @max-[40rem]:[&>*]:ml-0 @max-[40rem]:[&>*]:mr-0 @max-[40rem]:[&>div]:w-full">
            {agent.icon && <Tile className="mr-2 size-[26px] rounded-[7px] [&_svg]:size-3.5">{agent.icon}</Tile>}
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[13px] leading-4 font-medium text-white">{agent.name}</h3>{" "}
              {agent.model && <p className="truncate text-[11px] leading-3.5 text-subtle">{agent.model}</p>}
            </div>{" "}
            {cost !== undefined && (
              <span className={cn("ml-2 text-[11px] leading-3.5 tabular-nums", working ? shine : "text-subtle")}>{formatCost(cost)}</span>
            )}{" "}
            <span
              className={cn(
                "relative ml-2 flex h-[18px] items-center rounded-[4px] text-[11px] leading-none font-medium [transition:background-color_0.3s_ease,color_0.3s_ease]",
                working ? "bg-[#4fb0fe]/16 text-[#4fb0fe]" : "bg-fill-faint text-subtle",
              )}
            >
              <Swap id={status} className={cn("flex items-center", working ? "gap-0.5 pr-1.5 pl-1" : "px-1.5")} outClassName="inset-y-0 left-0 flex items-center px-1.5">
                {working && (
                  <span className="grid size-3.5 place-items-center">
                    <Spinner className="size-2.5" />
                  </span>
                )}
                <span>{statusText[status]}</span>
              </Swap>
            </span>
          </header>{" "}
          {agent.description && (
            <p className="mt-3 line-clamp-2 min-h-[33px] text-[12.5px] leading-[17px] text-fg-soft">{agent.description}</p>
          )}{" "}
          <div className="relative mt-3 h-8 overflow-hidden rounded-[8px] bg-[#161618]">
            <Swap id={footerKey} className="absolute inset-0 flex items-center px-[9px] text-[12px]" outClassName="inset-0 flex items-center px-[9px] text-[12px]">
                {working && run ? (
                  <>
                    {run.task.icon && <Tile className="mr-1.5 size-4 rounded-[4px] [&_svg]:size-2.5">{run.task.icon}</Tile>}
                    <span className="max-w-[119.5px] shrink-0 truncate font-medium text-fg">{run.task.title}</span>{" "}
                    {run.activity && <span className={cn("min-w-0 truncate", shine)}>{run.activity}</span>}
                  </>
                ) : agent.upNext ? (
                  <>
                    <span className="mr-1.5 shrink-0 text-subtle">{upNextLabel}</span>{" "}
                    {agent.upNext.icon && (
                      <Tile className="mr-1.5 size-4 rounded-[4px] [&_svg]:size-2.5">{agent.upNext.icon}</Tile>
                    )}
                    <span className="min-w-0 truncate font-medium text-fg">{agent.upNext.title}</span>{" "}
                    {more > 0 && (
                      <span className="ml-[7px] shrink-0 text-muted tabular-nums" aria-label={t.moreQueued(more)}>
                        +{more}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="truncate text-white/50 light:text-black/60">{readyLabel}</span>
                )}
            </Swap>
          </div>
        </div>
        {panelOpen && task && (
          <div
            role="dialog"
            aria-label={task.title}
            className="absolute inset-x-0 top-[calc(100%+8px)] z-20 animate-[ui-ahc-peek_0.24s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-2xl bg-card px-3 pt-[13px] pb-3 [box-shadow:0_0_0_1px_rgb(255_255_255/0.08),0_18px_40px_-14px_color(srgb_0.65098_0.317647_0.941176/0.28),0_4px_14px_-6px_color(srgb_0.65098_0.317647_0.941176/0.08)]"
          >
            <div className="flex items-start gap-2 px-0.5">
              {task.icon && <Tile className="mt-px size-4 rounded-[4px] [&_svg]:size-2.5">{task.icon}</Tile>}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] leading-4 font-medium text-white">{task.title}</p>
                {run?.activity && <p className={cn("mt-[3px] w-fit text-[12px] leading-[15px]", shine)}>{run.activity}</p>}
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setOpenAgent(null)}
                className="-mt-0.5 -mr-0.5 grid size-[22px] shrink-0 place-items-center rounded-md text-white/28 transition-colors hover:bg-fill-soft hover:text-fg [&_svg]:size-3"
              >
                <X />
              </button>
            </div>
            <div className="mt-[11px] rounded-[10px] bg-[#161618] px-2.5 pt-[11px] pb-2.5">
              {task.brief && <p className="text-[12.5px] leading-[17px] text-fg-soft">{task.brief}</p>}
              {task.tools && task.tools.length > 0 && (
                <>
                  <p className="mt-3 text-[11px] leading-3.5 font-medium text-white/50 light:text-black/60">{t.tools}</p>
                  <ul className="mt-1.5 flex flex-col gap-0.5">
                    {task.tools.map((tool, i) => (
                      <li key={tool.id} className="flex animate-[ui-ahc-in_0.26s_cubic-bezier(0.32,0.72,0.24,1)_both] items-center gap-2 py-[5px] text-[12px] leading-4" style={{ animationDelay: `${i * 0.04}s` }}>
                        {tool.icon && <Tile className="size-4 rounded-[4px] [&_svg]:size-2.5">{tool.icon}</Tile>}
                        <span className="min-w-0 flex-1 truncate text-fg">{tool.title}</span>
                        {tool.count !== undefined && <span className="tabular-nums text-subtle">{tool.count}</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderQueue = (queue: HandoffQueue) => {
    const from = agentById.get(queue.fromAgentId);
    const to = agentById.get(queue.toAgentId);
    const receiving = run?.queueId === queue.id && phase === "handed";
    const items = receiving && run ? [run.task, ...queue.items] : queue.items;
    return (
      <section
        key={queue.id}
        ref={(el) => {
          if (el) queueEls.current.set(queue.id, el);
          else queueEls.current.delete(queue.id);
        }}
        aria-label={t.queue(from?.name ?? queue.fromAgentId, to?.name ?? queue.toAgentId, items.length)}
        className="w-[15.75rem] max-w-full min-w-0 overflow-hidden rounded-[14px] bg-[#161618] p-1"
        style={{
          height: queueHeight,
          maskImage: "linear-gradient(to bottom, #000 calc(100% - 52px), transparent calc(100% - 4px))",
          WebkitMaskImage: "linear-gradient(to bottom, #000 calc(100% - 52px), transparent calc(100% - 4px))",
        }}
      >
        <header role="none" className="flex h-[30px] items-center px-2 text-[11.5px] font-medium text-subtle">
          {from?.icon && <Tile className="mr-[5px] size-4 rounded-[4px] [&_svg]:size-2.5">{from.icon}</Tile>}
          <span className="truncate">{from?.name}</span>
          <ArrowRight aria-hidden className="mx-[7px] size-3 shrink-0 text-white/28" strokeWidth={1.5} />
          {to?.icon && <Tile className="mr-[5px] size-4 rounded-[4px] [&_svg]:size-2.5">{to.icon}</Tile>}
          <span className="truncate">{to?.name}</span>
          <span className="ml-auto grid h-[18px] min-w-4 shrink-0 place-items-center rounded-[6px] bg-[#a651f0]/6 text-[11px] tabular-nums text-fg-soft">
            {items.length}
          </span>
        </header>
        <ul className="-mt-0.5 flex flex-col">
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const itemKey = `${queue.id}:${item.id}`;
              const expanded = expandedItem === itemKey && !!item.chips?.length;
              return (
                <motion.li
                  key={item.id}
                  initial={reduced ? false : { height: 0 }}
                  animate={{ height: "auto" }}
                  exit={reduced ? undefined : { height: 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                  className="-mx-px overflow-hidden px-px py-0.5"
                >
                  <div
                    className={cn(
                      "rounded-[10px] bg-card transition-shadow duration-200",
                      intro && "animate-[ui-ahc-drop_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                      expanded
                        ? "[box-shadow:0_0_0_1px_#dcdce1,0_4px_14px_-6px_color(srgb_0.65098_0.317647_0.941176/0.12)]"
                        : "[box-shadow:0_0_0_1px_#2c2c31,0_1px_2px_color(srgb_0.65098_0.317647_0.941176/0.04)] hover:[box-shadow:0_0_0_1px_#4a4a52,0_1px_2px_color(srgb_0.65098_0.317647_0.941176/0.04)]",
                    )}
                  >
                    <motion.button
                      initial={reduced ? false : { opacity: 0, filter: "blur(4px)" }}
                      animate={{ opacity: 1, filter: "blur(0px)" }}
                      transition={{ duration: 0.45, ease: EASE }}
                      onUpdate={MAIN_THREAD}
                      type="button"
                      disabled={disabled}
                      aria-expanded={item.chips?.length ? expanded : undefined}
                      onClick={() => {
                        onItemSelect?.(item, queue);
                        if (item.chips?.length) setExpandedItem(expanded ? null : itemKey);
                      }}
                      className="flex h-[82px] w-full flex-col items-stretch justify-start rounded-[10px] px-[11px] pt-2.5 text-left focus-visible:outline-offset-[-0.125rem] disabled:pointer-events-none disabled:opacity-50"
                    >
                      <span className="flex h-4 items-center">
                        <span aria-hidden className="grid size-3 shrink-0 place-items-center text-white [&_svg]:size-3">
                          {item.icon}
                        </span>
                        <span className="ml-[9px] min-w-0 truncate text-[13px] font-medium text-[#ededed]">{item.title}</span>
                      </span>
                      {item.context && (
                        <span className="mt-[5px] block h-[15px] truncate pl-[21px] text-[12px] leading-[15px] text-[#b6b6bd]">{item.context}</span>
                      )}
                      {item.statusLabel && (
                        <span className="mt-[9px] flex h-[15px] items-center pl-[21px] text-[12px] leading-[15px] text-[#b6b6bd]">
                          <span className="mr-1.5 grid size-[11px] place-items-center">
                            {item.status === "handing" ? (
                              <Spinner className="text-[#4aa8f7]" />
                            ) : item.status === "issue" ? (
                              <X aria-hidden className="size-[11px] text-[#f2645c]" strokeWidth={2.5} />
                            ) : (
                              <svg aria-hidden viewBox="0 0 11 11" className="size-[11px] text-[#5fc88a]">
                                <circle cx="5.5" cy="5.5" r="3" fill="currentColor" />
                              </svg>
                            )}
                          </span>
                          {item.statusLabel}
                        </span>
                      )}
                    </motion.button>
                    {!!item.chips?.length && (
                        <motion.div
                          initial={false}
                          animate={{ height: expanded ? "auto" : 0 }}
                          transition={{ duration: 0.36, ease: [0.32, 0.72, 0.24, 1] }}
                          className="overflow-hidden"
                          inert={!expanded}
                        >
                          <div className="pb-2">
                          <ul className="mx-2.5 flex flex-col gap-1 border-t border-[#2c2c31] pt-2">
                            {item.chips?.map((chip) => {
                              const warn = chip.tone === "warning";
                              const chipKey = `${itemKey}:${chip.id}`;
                              const noteOpen = warn && openChip === chipKey;
                              return (
                                <li key={chip.id}>
                                  <button
                                    type="button"
                                    aria-expanded={chip.note ? noteOpen : undefined}
                                    onClick={() => chip.note && setOpenChip(noteOpen ? null : chipKey)}
                                    className={cn(
                                      "flex h-6 w-full items-center gap-1.5 rounded-[6px] px-2 text-[12px] font-medium",
                                      warn ? "bg-[#ff6b5f]/8 text-fg-soft [box-shadow:inset_0_0_0_0.5px_rgb(255_107_95/0.4)]" : "bg-fill-faint text-fg",
                                    )}
                                  >
                                    <span aria-hidden className={cn("grid size-3 shrink-0 place-items-center [&_svg]:size-3", warn ? "text-[#ff6b5f]" : "text-subtle")}>
                                      {chip.icon}
                                    </span>
                                    <span className="truncate">{chip.label}</span>
                                  </button>
                                  {noteOpen && chip.note && (
                                    <div className="mt-1 flex items-center gap-2 px-2 text-[12px] leading-4 text-fg-soft">
                                      <span className="min-w-0 flex-1">{chip.note}</span>
                                      {chip.actionLabel && (
                                        <button
                                          type="button"
                                          onClick={() => onChipAction?.(chip, item, queue)}
                                          className="shrink-0 rounded-md px-1.5 py-0.5 font-medium text-fg transition-colors hover:bg-fill"
                                        >
                                          {chip.actionLabel}
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                          </div>
                        </motion.div>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </section>
    );
  };

  return (
    <div {...props} ref={rootRef} className={cn("@container relative w-[50.25rem] max-w-full px-2 pt-2", className)} style={{ ...props.style }}>
      <style href="ui-agent-handoff" precedence="default">
        {keyframes}
      </style>
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${agents.length || 1}, minmax(0, 1fr))` }}>
        {agents.map(renderAgent)}
      </div>

      <div aria-hidden style={{ height: geo.height }} />

      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none">
        <g transform={`translate(0 ${geo.top})`}>
          {geo.links.map((l, i) => {
            const d = elbow(l.x1, l.x2, geo.height, mid);
            const sending = phase === "sending" && run?.agentId === l.agentId && run.queueId === l.queueId;
            const streakDelay = l.side === "from" ? 0 : 0.85;
            return (
              <g key={l.key}>
                <path d={d} stroke={LINE} strokeWidth="1.5" />
                {intro && flow && !reduced &&
                  STREAK_STEPS.map((k) => (
                    <path
                      key={k}
                      d={d}
                      pathLength={240}
                      stroke="#a9d6ff"
                                            strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeDasharray="3 237"
                      style={{
                        ["--o" as string]: `${48 - k * 3}px`,
                        ["--p" as string]: 0.04 + k * 0.036,
                        animation: `ui-ahc-streak 1s cubic-bezier(0.45,0,0.55,1) ${streakDelay}s both`,
                      }}
                    />
                  ))}
                {sending && !reduced && (
                  <motion.path
                    key={`${l.key}-${i}`}
                    d={d}
                    pathLength={100}
                    stroke="#d6ecff"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray="16 200"
                    initial={{ strokeDashoffset: 16 }}
                    animate={{ strokeDashoffset: -100 }}
                    transition={{ duration: sendMs / 1000, ease: "easeInOut" }}
                    style={{ filter: "drop-shadow(0 0 3px #4aa8f7)" }}
                  />
                )}
              </g>
            );
          })}
        </g>
      </svg>
      <svg aria-hidden className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible" fill="none">
        <g transform={`translate(0 ${geo.top})`}>
          {ports.top.map((x) => (
            <circle key={`t${x}`} cx={x} cy={0} r="3.25" fill="#1f1f21" stroke={LINE} strokeWidth="1.5" />
          ))}
          {ports.bottom.map((x) => (
            <circle key={`b${x}`} cx={x} cy={geo.height} r="3.25" fill="#1f1f21" stroke={LINE} strokeWidth="1.5" />
          ))}
        </g>
      </svg>

      <div className="flex justify-center gap-4">{queues.map(renderQueue)}</div>
    </div>
  );
}
