import { useEffect, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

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
  /** Spend so far. */
  cost?: number;
  /** Next task waiting for this agent. Without it the footer reads `readyLabel`. */
  upNext?: HandoffTask;
  /** How many more tasks wait behind `upNext` (shown as "+3"). */
  upNextMore?: number;
}

export interface HandoffItem extends HandoffTask {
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
  /** Spend added over the run, counted up in cents while working. */
  costDelta?: number;
  /** Tasks taken off the agent's "+N" backlog when the run ends. */
  backlogDelta?: number;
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
  /** Phase shown when not auto-playing (and the phase auto-play starts from). */
  defaultPhase?: HandoffPhase;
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
  /** Label before the next task. */
  upNextLabel?: string;
  /** Footer text of an agent with nothing queued. */
  readyLabel?: string;
  /** Status badge texts. */
  statusLabels?: Partial<Record<HandoffAgentStatus, string>>;
  /** Formats `cost`. Defaults to "$1.24". */
  formatCost?: (cost: number) => string;
  /** Called when the run's task lands in its queue. */
  onHandoff?: (run: HandoffRun) => void;
  /** Called when a queue item is activated. */
  onItemSelect?: (item: HandoffItem, queue: HandoffQueue) => void;
  /** Disables the queue items. */
  disabled?: boolean;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const LINE = "#3f97e6";
const PORT_OFFSET = 14;
const CONNECTOR_H = 71.5;
const SWAP = {
  initial: { opacity: 0, filter: "blur(4px)", y: 4 },
  animate: { opacity: 1, filter: "blur(0px)", y: 0 },
  exit: { opacity: 0, filter: "blur(4px)", y: -4 },
};

/** Passing `onUpdate` keeps motion on the main thread, so opacity / blur stay in step with the height animations. */
const MAIN_THREAD = () => {};

const defaultFormatCost = (cost: number) => `$${cost.toFixed(2)}`;

function Spinner({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 12 12" fill="none" className={cn("size-[11px] shrink-0 animate-spin-slow", className)}>
      <circle cx="6" cy="6" r="4.4" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.6" />
      <path d="M6 1.6a4.4 4.4 0 0 1 4.4 4.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function Tile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center border border-line bg-[#252527] text-fg", className)}
    >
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
  defaultPhase = "idle",
  startDelayMs = 1200,
  workMs = 3000,
  sendMs = 750,
  loopDelayMs = 2600,
  flow = true,
  queueHeight = 228,
  upNextLabel = "Up next",
  readyLabel = "Ready for a task",
  statusLabels,
  formatCost = defaultFormatCost,
  onHandoff,
  onItemSelect,
  disabled = false,
  className,
  ...props
}: AgentHandoffProps) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<HandoffPhase>(run ? defaultPhase : "idle");
  const [cents, setCents] = useState(0);
  const totalCents = Math.max(Math.round((run?.costDelta ?? 0) * 100), 0);

  useEffect(() => {
    setPhase(run ? defaultPhase : "idle");
  }, [defaultPhase, run]);

  const onHandoffRef = useRef(onHandoff);
  onHandoffRef.current = onHandoff;

  // Script: idle -> working -> sending -> handed (-> idle when looping).
  useEffect(() => {
    if (!autoPlay || !run) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    if (phase === "idle") t = setTimeout(() => setPhase("working"), startDelayMs);
    else if (phase === "working") t = setTimeout(() => setPhase("sending"), workMs);
    else if (phase === "sending")
      t = setTimeout(() => {
        setPhase("handed");
        onHandoffRef.current?.(run);
      }, reduced ? 0 : sendMs);
    else if (loop) t = setTimeout(() => setPhase("idle"), loopDelayMs);
    return () => clearTimeout(t);
  }, [autoPlay, run, phase, loop, startDelayMs, workMs, sendMs, loopDelayMs, reduced]);

  // Spend counts up a cent at a time while the agent works.
  useEffect(() => {
    if (phase === "idle") return setCents(0);
    if (phase !== "working" || !autoPlay) return setCents(totalCents);
    if (totalCents === 0) return;
    setCents(0);
    const step = workMs / (totalCents + 1);
    const t = setInterval(() => setCents((c) => Math.min(c + 1, totalCents)), step);
    return () => clearInterval(t);
  }, [phase, autoPlay, totalCents, workMs]);

  // Connector geometry, measured from the laid-out cards.
  const rootRef = useRef<HTMLDivElement>(null);
  const agentEls = useRef(new Map<string, HTMLElement>());
  const queueEls = useRef(new Map<string, HTMLElement>());
  const [geo, setGeo] = useState<{ width: number; links: Link[] }>({ width: 0, links: [] });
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
      for (const q of queues) {
        const qEl = queueEls.current.get(q.id);
        if (!qEl) continue;
        const qx = centre(qEl);
        const from = agentEls.current.get(q.fromAgentId);
        const to = agentEls.current.get(q.toAgentId);
        if (from) links.push({ key: `${q.id}:from`, agentId: q.fromAgentId, queueId: q.id, x1: centre(from), x2: qx - PORT_OFFSET });
        if (to) links.push({ key: `${q.id}:to`, agentId: q.toAgentId, queueId: q.id, x1: centre(to), x2: qx + PORT_OFFSET });
      }
      setGeo((prev) => {
        const same =
          prev.width === base.width &&
          prev.links.length === links.length &&
          prev.links.every((l, i) => l.key === links[i].key && l.x1 === links[i].x1 && l.x2 === links[i].x2);
        return same ? prev : { width: base.width, links };
      });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, [agents, queues]);

  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const mid = CONNECTOR_H / 2 - 0.25;
  const ports = useMemo(() => {
    const top = new Set<number>();
    const bottom = new Set<number>();
    geo.links.forEach((l) => {
      top.add(l.x1);
      bottom.add(l.x2);
    });
    return { top: [...top], bottom: [...bottom] };
  }, [geo.links]);

  const labels = { idle: "Idle", working: "Working", ...statusLabels };

  const renderAgent = (agent: HandoffAgent) => {
    const active = run?.agentId === agent.id;
    const working = active && phase === "working";
    const finished = active && (phase === "sending" || phase === "handed");
    const status: HandoffAgentStatus = working ? "working" : "idle";
    const cost = agent.cost === undefined ? undefined : agent.cost + (active ? cents / 100 : 0);
    const more = Math.max((agent.upNextMore ?? 0) - (finished ? (run?.backlogDelta ?? 0) : 0), 0);
    const footerKey = working ? "working" : `idle-${more}`;
    return (
      <article
        key={agent.id}
        ref={(el) => {
          if (el) agentEls.current.set(agent.id, el);
          else agentEls.current.delete(agent.id);
        }}
        aria-label={`${agent.name}, ${labels[status]}`}
        className="min-w-0 rounded-[14px] border border-line bg-[#202022] px-3.5 pt-[16.5px] pb-[11.5px] shadow-[0_8px_24px_-12px_rgb(0_0_0/0.5)]"
      >
        <header className="flex h-[26px] items-center">
          {agent.icon && <Tile className="mr-2 size-[26px] rounded-[7px] [&_svg]:size-[15px]">{agent.icon}</Tile>}
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[13px] leading-[15px] font-medium text-fg">{agent.name}</h3>
            {agent.model && <p className="truncate text-[11px] leading-[15px] text-[#77777d]">{agent.model}</p>}
          </div>
          {cost !== undefined && (
            <span
              className={cn(
                "ml-2 text-[11px] tabular-nums transition-colors duration-300",
                working ? "text-fg" : "text-[#85858b]",
              )}
            >
              {formatCost(cost)}
            </span>
          )}
          <span className="ml-2 flex justify-end">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={status}
                {...(reduced ? {} : SWAP)}
                transition={{ duration: 0.25, ease: EASE }}
                onUpdate={MAIN_THREAD}
                className={cn(
                  "flex h-[17px] items-center gap-1.5 rounded-[4px] px-1.5 text-[10.5px] leading-none font-medium",
                  working ? "bg-[#1b3350] text-[#4aa8f7]" : "bg-[#29292b] text-[#85858b]",
                )}
              >
                {working && <Spinner className="size-[9px]" />}
                {labels[status]}
              </motion.span>
            </AnimatePresence>
          </span>
        </header>
        {agent.description && (
          <p className="mt-[11.5px] line-clamp-2 min-h-9 text-[12.5px] leading-[18px] text-[#a3a3a8]">{agent.description}</p>
        )}
        <div className="relative mt-[9.5px] h-8 overflow-hidden rounded-lg bg-[#19191b]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={footerKey}
              {...(reduced ? {} : SWAP)}
              transition={{ duration: 0.28, ease: EASE }}
                onUpdate={MAIN_THREAD}
              className="absolute inset-0 flex items-center px-[9px] text-[12px]"
            >
              {working && run ? (
                <>
                  {run.task.icon && <Tile className="mr-[7px] size-4 rounded-[4px] [&_svg]:size-[11px]">{run.task.icon}</Tile>}
                  <span className="max-w-[114px] shrink-0 truncate text-[12.5px] font-medium text-fg">{run.task.title}</span>
                  {run.activity && <span className="ml-2 min-w-0 flex-1 truncate text-[#77777d]">{run.activity}</span>}
                </>
              ) : agent.upNext ? (
                <>
                  <span className="mr-1.5 shrink-0 text-[#55555a]">{upNextLabel}</span>
                  {agent.upNext.icon && (
                    <Tile className="mr-1.5 size-4 rounded-[4px] [&_svg]:size-[11px]">{agent.upNext.icon}</Tile>
                  )}
                  <span className="min-w-0 truncate text-[12.5px] font-medium text-fg">{agent.upNext.title}</span>
                  {more > 0 && (
                    <span className="ml-[7px] shrink-0 text-[#85858b] tabular-nums" aria-label={`${more} more queued`}>
                      +{more}
                    </span>
                  )}
                </>
              ) : (
                <span className="truncate text-[#5f5f64]">{readyLabel}</span>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </article>
    );
  };

  const renderQueue = (queue: HandoffQueue) => {
    const from = agentById.get(queue.fromAgentId);
    const to = agentById.get(queue.toAgentId);
    const receiving = run?.queueId === queue.id && phase === "handed";
    const items = receiving && run ? [run.task, ...queue.items] : queue.items;
    const fresh = items.some((it) => it.status === "handing");
    return (
      <section
        key={queue.id}
        ref={(el) => {
          if (el) queueEls.current.set(queue.id, el);
          else queueEls.current.delete(queue.id);
        }}
        aria-label={`${from?.name ?? queue.fromAgentId} to ${to?.name ?? queue.toAgentId}, ${items.length} handoffs`}
        className="w-[251px] max-w-full min-w-0 overflow-hidden rounded-xl bg-[#19191b] p-[3px]"
        style={{
          height: queueHeight,
          maskImage: "linear-gradient(to bottom, #000 calc(100% - 52px), transparent calc(100% - 4px))",
          WebkitMaskImage: "linear-gradient(to bottom, #000 calc(100% - 52px), transparent calc(100% - 4px))",
        }}
      >
        <header className="flex h-[30px] items-center pt-0.5 pr-[7px] pl-[9px] text-[12px] font-medium text-[#85858b]">
          {from?.icon && <Tile className="mr-1 size-4 rounded-[4px] [&_svg]:size-[10px]">{from.icon}</Tile>}
          <span className="truncate">{from?.name}</span>
          <ArrowRight aria-hidden className="mx-[7px] size-3 shrink-0 text-[#5f5f64]" strokeWidth={1.75} />
          {to?.icon && <Tile className="mr-1 size-4 rounded-[4px] [&_svg]:size-[10px]">{to.icon}</Tile>}
          <span className="truncate">{to?.name}</span>
          <span
            className={cn(
              "ml-auto grid h-[18px] min-w-5 shrink-0 place-items-center rounded-[5px] px-1 text-[11px] tabular-nums transition-colors duration-500",
              fresh ? "bg-[#27252f] text-[#b0aec6]" : "bg-[#252527] text-[#a3a3a8]",
            )}
          >
            {items.length}
          </span>
        </header>
        <ul className="flex flex-col">
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <motion.li
                key={item.id}
                initial={reduced ? false : { height: 0 }}
                animate={{ height: "auto" }}
                exit={reduced ? undefined : { height: 0 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="overflow-hidden"
              >
                <motion.button
                  initial={reduced ? false : { opacity: 0, filter: "blur(4px)" }}
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  transition={{ duration: 0.45, ease: EASE }}
                  onUpdate={MAIN_THREAD}
                  type="button"
                  disabled={disabled}
                  onClick={() => onItemSelect?.(item, queue)}
                  className={cn(
                    "mb-[3px] block h-[82.5px] w-full rounded-[10px] border border-line bg-[#202022] pt-[3.5px] pr-3 pl-[11px] text-left",
                    "transition-[background-color,border-color] duration-150 ease-out-quint hover:border-line-strong hover:bg-[#242426]",
                    "focus-visible:outline-offset-[-2px] disabled:pointer-events-none disabled:opacity-50",
                  )}
                >
                  <span className="flex h-[18px] items-center">
                    <span aria-hidden className="grid size-[14px] shrink-0 place-items-center text-fg [&_svg]:size-[14px]">
                      {item.icon}
                    </span>
                    <span className="ml-[7px] min-w-0 truncate text-[13px] font-medium text-fg">{item.title}</span>
                  </span>
                  <span className="mt-[2.5px] block h-[18px] truncate pl-[21px] text-[12px] leading-[18px] text-[#a3a3a8]">
                    {item.context}
                  </span>
                  <span className="mt-[6.5px] flex h-[18px] items-center pl-[21px] text-[12px] text-[#9b9ba0]">
                    <span className="mr-[7px] grid size-[11px] place-items-center">
                      {item.status === "handing" ? (
                        <Spinner className="text-[#4aa8f7]" />
                      ) : (
                        <span
                          aria-hidden
                          className={cn("size-1.5 rounded-full", item.status === "issue" ? "bg-[#f2645c]" : "bg-[#52cf90]")}
                        />
                      )}
                    </span>
                    {item.statusLabel}
                  </span>
                </motion.button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </section>
    );
  };

  return (
    <div
      {...props}
      ref={rootRef}
      className={cn("w-[789px] max-w-full", className)}
      style={{ ...props.style }}
    >
      <div className="grid gap-[15px]" style={{ gridTemplateColumns: `repeat(${agents.length || 1}, minmax(0, 1fr))` }}>
        {agents.map(renderAgent)}
      </div>

      <svg
        aria-hidden
        className="pointer-events-none relative z-10 block w-full overflow-visible"
        style={{ height: CONNECTOR_H }}
        fill="none"
      >
        {geo.links.map((l, i) => {
          const d = elbow(l.x1, l.x2, CONNECTOR_H, mid);
          const sending = phase === "sending" && run?.agentId === l.agentId && run.queueId === l.queueId;
          return (
            <g key={l.key}>
              <path d={d} stroke={LINE} strokeWidth="1.5" />
              {flow && !reduced && (
                <motion.path
                  d={d}
                  pathLength={100}
                  stroke="#a9d6ff"
                  strokeOpacity="0.55"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeDasharray="7 200"
                  initial={{ strokeDashoffset: 7 }}
                  animate={{ strokeDashoffset: -100 }}
                  transition={{ duration: 2.2, ease: "linear", repeat: Infinity, repeatDelay: 1.3, delay: 0.3 + i * 0.45 }}
                />
              )}
              {sending && !reduced && (
                <motion.path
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
        {ports.top.map((x) => (
          <circle key={`t${x}`} cx={x} cy={0} r="3.25" fill="#1f1f21" stroke={LINE} strokeWidth="1.5" />
        ))}
        {ports.bottom.map((x) => (
          <circle key={`b${x}`} cx={x} cy={CONNECTOR_H} r="3.25" fill="#1f1f21" stroke={LINE} strokeWidth="1.5" />
        ))}
      </svg>

      <div className="flex justify-center gap-[17px]">{queues.map(renderQueue)}</div>
    </div>
  );
}
