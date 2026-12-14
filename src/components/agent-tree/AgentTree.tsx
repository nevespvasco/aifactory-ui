import { useEffect, useId, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { Check, ChevronDown, Clock, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export type AgentTreeStatus = "running" | "done" | "needs-you" | "failed" | "queued";

export interface AgentTreeNode {
  /** Stable id. */
  id: string;
  /** Agent name. */
  name: string;
  /** Model it runs on. */
  model?: string;
  /** Model or vendor mark. */
  icon?: ReactNode;
  /** Current state. */
  status: AgentTreeStatus;
  /** What the agent was asked to do. */
  task: string;
  /** Marks of the tools it uses. */
  tools?: ReactNode[];
  /** Money spent by this agent itself (excluding sub-agents), in dollars. */
  cost?: number;
  /** Dollars this agent itself spends per second while running (live mode). */
  costPerSecond?: number;
  /** Seconds this agent has been running. */
  seconds?: number;
  /** Sub-agents it spawned. */
  children?: AgentTreeNode[];
}

export type AgentTreeEvent =
  | { afterMs: number; type: "spawn"; parentId: string; node: AgentTreeNode }
  | { afterMs: number; type: "update"; id: string; patch: Partial<Omit<AgentTreeNode, "id" | "children">> };

/** Every UI text of the tree, so it can be translated. Entries with values are functions. */
export interface AgentTreeLabels {
  /** Status badge words. */
  status: Record<AgentTreeStatus, string>;
  /**
   * Accessible name of an agent card, e.g. "Orchestrator, Opus 5.5, Running, Launch the pricing page, $1.20 · 14s"; `status` is
   * already translated. Keep the visible words in the order shown (name, model, status, task, cost and time) so the name contains
   * the card's visible text (WCAG 2.5.3); `details` holds the other visible texts.
   */
  card: (name: string, status: string, details?: { model?: string; task?: string; cost?: string; time?: string }) => string;
  /** Header agent count, e.g. "3 agents". */
  agents: (count: number) => string;
  /** Header count of running agents, e.g. "2 running". */
  running: (count: number) => string;
  /** Header needs-you button, e.g. "1 needs you". */
  needYou: (count: number) => string;
  /** Run time on a card, e.g. "41s". */
  seconds: (seconds: number) => string;
  /** Cost shown for a tiny amount; `formatted` is the formatted minimum amount, e.g. "<$0.01". */
  lessThan: (formatted: string) => string;
  /** Accessible name of the sub-agent toggle; `count` is the number of direct sub-agents while open and of all hidden descendants while folded. */
  toggle: (open: boolean, count: number, name: string) => string;
  /** Accessible name of the tree. Defaults to the title. */
  tree?: string;
}

export interface AgentTreeProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Panel title. */
  title?: string;
  /** Icon next to the title. */
  icon?: ReactNode;
  /** The orchestrating agent and its sub-agents. */
  root: AgentTreeNode;
  /** Keeps clocks and costs of running agents ticking. */
  live?: boolean;
  /** Agent-seconds that pass per real second in live mode (1 = real time). */
  clockSpeed?: number;
  /** Scripted changes replayed after mount: agents spawning, finishing or asking for input. */
  events?: AgentTreeEvent[];
  /** Controlled ids of agents whose sub-agents are collapsed. */
  collapsedIds?: string[];
  /** Ids of agents whose sub-agents start collapsed. */
  defaultCollapsedIds?: string[];
  /** Called with the next collapsed ids when a sub-agent list is shown or hidden. */
  onCollapsedIdsChange?: (ids: string[]) => void;
  /** Called when the "needs you" badge in the header is activated, with the agents that wait. */
  onNeedsYouClick?: (ids: string[]) => void;
  /** ISO 4217 currency code of every cost. */
  currency?: string;
  /** BCP 47 locale for money. Without it money uses `en-US` (the original look). */
  locale?: string;
  /** Formats every amount of money. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatMoney?: (amount: number) => string;
  /** Override any UI text. */
  labels?: Partial<AgentTreeLabels>;
}

const defaultLabels: AgentTreeLabels = {
  status: { running: "Running", done: "Done", "needs-you": "Needs you", failed: "Failed", queued: "Queued" },
  card: (name, status, d) => (d ? [name, d.model, status, d.task, [d.cost, d.time].filter(Boolean).join(" · ")].filter(Boolean).join(", ") : `${name}: ${status}`),
  agents: (n) => `${n} ${n === 1 ? "agent" : "agents"}`,
  running: (n) => `${n} running`,
  needYou: (n) => `${n} ${n === 1 ? "needs" : "need"} you`,
  seconds: (s) => `${s}s`,
  lessThan: (formatted) => `<${formatted}`,
  toggle: (open, count, name) => (open ? `Fold ${count} sub-agents of ${name}` : `Show ${count} sub-agents of ${name}`),
  };

interface Flat extends Omit<AgentTreeNode, "children"> {
  parentId: string | null;
  childIds: string[];
}

function flatten(root: AgentTreeNode) {
  const map: Record<string, Flat> = {};
  const walk = (n: AgentTreeNode, parentId: string | null) => {
    const { children, ...rest } = n;
    map[n.id] = { ...rest, parentId, childIds: (children ?? []).map((c) => c.id) };
    children?.forEach((c) => walk(c, n.id));
  };
  walk(root, null);
  return map;
}

const BLUE = "#59a8e3";
const CARD_W = 216;
const COL_W = 248;
const GAP = 8;

const statusCls: Record<AgentTreeStatus, string> = {
  running: "bg-[#0077ff]/23 text-[#70b8ff]",
  done: "bg-[#00f04a]/12 text-[#5fc88a]",
  "needs-you": "bg-[#fb6a00]/14 text-[#ffb35c]",
  failed: "bg-[#ff3523]/17 text-[#ff8a7a]",
  queued: "bg-white/8 text-fg-soft",
};

function StatusBadge({ status, label }: { status: AgentTreeStatus; label: string }) {
  return (
    <span key={status} className={cn("inline-flex h-[18px] shrink-0 items-center gap-[3.5px] rounded-[4px] pl-1 pr-1.5 text-[11px] font-medium", statusCls[status])}>
      {status === "running" && (
        <svg viewBox="0 0 10 10" className="size-[13.5px] animate-[spin_0.9s_linear_infinite]" aria-hidden>
          <circle cx="5" cy="5" r="3.2" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="1.1" />
          <path d="M5 1.8a3.2 3.2 0 0 1 3.2 3.2" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      )}
      {status === "done" && <Check className="size-[13.5px]" strokeWidth={2.5} aria-hidden />}
      {status === "needs-you" && <Clock className="size-[13.5px]" strokeWidth={2.25} aria-hidden />}
      {status === "failed" && <X className="size-[13.5px]" strokeWidth={2.5} aria-hidden />}
      {label}
    </span>
  );
}

const shine =
  "bg-[linear-gradient(90deg,rgb(255_255_255/0.9)_0%,rgb(255_255_255/0.9)_40%,#fff_50%,rgb(255_255_255/0.9)_60%,rgb(255_255_255/0.9)_100%)] bg-[length:250%_100%] bg-clip-text [-webkit-text-fill-color:transparent]";
const shineOn = "animate-[ui-shine_1.1s_linear_infinite]";

const Port = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn("absolute z-10 size-[0.4375rem] rounded-full border-[1.5px] bg-canvas", className)} style={{ borderColor: BLUE }} />
);

/** Live tree of an orchestrating agent and the sub-agents it spawns, with status, cost and run time per agent. */
export function AgentTree({
  title = "Agents",
  icon,
  root,
  live = false,
  clockSpeed = 1,
  events,
  collapsedIds,
  defaultCollapsedIds = [],
  onCollapsedIdsChange,
  onNeedsYouClick,
  currency = "USD",
  locale,
  formatMoney,
  labels: labelOverrides,
  className,
  ...props
}: AgentTreeProps) {
  const text = { ...defaultLabels, ...labelOverrides, status: { ...defaultLabels.status, ...labelOverrides?.status } };
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original output);
  // grouping stays off in that case because the original `toFixed(2)` never grouped.
  const fmtMoney =
    formatMoney ??
    ((n: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: locale !== undefined,
      }).format(n));
  const money = (n: number) => (n > 0 && n < 0.005 ? text.lessThan(fmtMoney(0.01)) : fmtMoney(n));
  const uid = useId();
  const fit = useFitScale<HTMLDivElement>(760);
  const [nodes, setNodes] = useState(() => flatten(root));
  const [collapsed, setCollapsed] = useControllableState<string[]>({ value: collapsedIds, defaultValue: defaultCollapsedIds, onChange: onCollapsedIdsChange });

  useEffect(() => {
    setNodes(flatten(root));
    if (!events?.length) return;
    const timers = events.map((e) =>
      setTimeout(() => {
        setNodes((prev) => {
          if (e.type === "update") return prev[e.id] ? { ...prev, [e.id]: { ...prev[e.id]!, ...e.patch } } : prev;
          const parent = prev[e.parentId];
          if (!parent || prev[e.node.id]) return prev;
          const added = flatten(e.node);
          added[e.node.id]!.parentId = e.parentId;
          return { ...prev, ...added, [e.parentId]: { ...parent, childIds: [...parent.childIds, e.node.id] } };
        });
      }, e.afterMs),
    );
    return () => timers.forEach(clearTimeout);
  }, [root, events]);

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      setNodes((prev) => {
        const next: Record<string, Flat> = {};
        for (const [k, n] of Object.entries(prev)) {
          next[k] = n.status === "running" ? { ...n, seconds: (n.seconds ?? 0) + 1, cost: (n.cost ?? 0) + (n.costPerSecond ?? 0) } : n;
        }
        return next;
      });
    }, 1000 / clockSpeed);
    return () => clearInterval(t);
  }, [live, clockSpeed]);

  const totals = useMemo(() => {
    const memo: Record<string, number> = {};
    const sum = (id: string): number => (memo[id] ??= (nodes[id]!.cost ?? 0) + nodes[id]!.childIds.reduce((a, c) => a + sum(c), 0));
    Object.keys(nodes).forEach(sum);
    return memo;
  }, [nodes]);

  const all = Object.values(nodes);
  const running = all.filter((n) => n.status === "running").length;
  const waiting = all.filter((n) => n.status === "needs-you");
  const rootNode = nodes[root.id]!;
  const toggle = (id: string) => setCollapsed((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  const cardName = (n: Flat) =>
    text.card(n.name, text.status[n.status], {
      model: n.model,
      task: n.task,
      cost: money(totals[n.id] ?? 0),
      time: text.seconds(n.seconds ?? 0),
    });

  const card = (n: Flat) => {
    const open = !collapsed.includes(n.id);
    const descendants = (id: string): number => nodes[id]!.childIds.reduce((a, c) => a + 1 + descendants(c), 0);
    return (
      <article
        className="relative h-28 w-[216px] shrink-0 rounded-md bg-card p-2.5 ring-card"
      >
        <div className="flex items-start gap-2">
          <span aria-hidden className="mt-1 flex size-[22px] shrink-0 items-center justify-center rounded-sm bg-card text-[13px] text-white/62 ring-card [&_svg]:size-[13px]">
            {n.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium leading-4 text-white">{n.name}</p>{" "}
            <p className="truncate text-[11px] leading-[14px] text-subtle">{n.model}</p>
          </div>{" "}
          <StatusBadge status={n.status} label={text.status[n.status]} />
        </div>{" "}
        <p className="mt-1.5 line-clamp-2 text-[12px] leading-[15.6px] text-fg-soft">
          {n.tools && n.tools.length > 0 && (
            <span aria-hidden className="mr-1.5 inline-flex -space-x-1 align-top">
              {n.tools.map((t, i) => (
                <span key={i} className="relative flex size-4 items-center justify-center rounded-[4px] bg-card text-white ring-card [&_svg]:size-2.5">{t}</span>
              ))}
            </span>
          )}
          {n.task}
        </p>{" "}
        <div className="absolute inset-x-2.5 bottom-2 flex h-5 items-center justify-between text-[11px] tabular-nums">
          <p className="text-subtle">
            <span className={cn("font-medium text-fg", shine, n.status === "running" && shineOn)}>{money(totals[n.id] ?? 0)}</span>
            <span> · {text.seconds(n.seconds ?? 0)}</span>
          </p>
          {n.childIds.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`${uid}-${n.id}`}
              aria-label={text.toggle(open, open ? n.childIds.length : descendants(n.id), n.name)}
              onClick={() => toggle(n.id)}
              className={cn("inline-flex h-5 items-center gap-0.5 rounded-[5px] pl-1.5 pr-1 font-medium transition-colors duration-[160ms] hover:bg-white/8 hover:text-fg", open ? "text-subtle" : "bg-white/8 text-fg")}
            >
              {/* Generated content: the count is in the button's name and not part of the card's visible text. */}
              <span aria-hidden data-count={open ? n.childIds.length : `+${descendants(n.id)}`} className="after:content-[attr(data-count)]" />
              <ChevronDown className={cn("size-3 transition-transform duration-[220ms] ease-grow", !open && "-rotate-90")} strokeWidth={1.75} aria-hidden />
            </button>
          )}
        </div>
      </article>
    );
  };

  /** Sub-agents below the first row: an indented vertical list hanging off the parent's bottom-left port. */
  const branch = (n: Flat): ReactNode => {
    if (n.childIds.length === 0 || collapsed.includes(n.id)) return null;
    return (
      <ul id={`${uid}-${n.id}`} role="group" className="relative mt-3 flex flex-col gap-3 pl-8">
        {n.childIds.map((cid, i) => {
          const c = nodes[cid]!;
          const last = i === n.childIds.length - 1;
          return (
            <li key={cid} role="none" className="relative">
              <span aria-hidden className="absolute -left-[0.734375rem] -top-3 h-8 w-[0.734375rem] rounded-bl-[0.5rem] border-b-[1.5px] border-l-[1.5px]" style={{ borderColor: BLUE }} />
              {!last && <span aria-hidden className="absolute -bottom-3 -left-[0.734375rem] top-3 w-[1.5px]" style={{ background: BLUE }} />}
              <div
                role="treeitem"
                aria-label={cardName(c)}
                aria-expanded={c.childIds.length ? !collapsed.includes(c.id) : undefined}
                aria-owns={c.childIds.length && !collapsed.includes(c.id) ? `${uid}-${c.id}` : undefined}
              >
                <div className="relative w-fit animate-[ui-agent-tree-rise_0.36s_cubic-bezier(0.32,0.72,0.24,1)_0.16s_both]">
                  {card(c)}
                  {c.childIds.length > 0 && !collapsed.includes(c.id) && <Port className="-bottom-[0.21875rem] left-[1.09375rem]" />}
                </div>
              </div>
              {branch(c)}
            </li>
          );
        })}
      </ul>
    );
  };

  const kids = collapsed.includes(rootNode.id) ? [] : rootNode.childIds;
  const rowW = kids.length * COL_W + Math.max(0, kids.length - 1) * GAP;
  const cx = (i: number) => i * (COL_W + GAP) + CARD_W / 2;
  const mid = kids.length ? (cx(0) + cx(kids.length - 1)) / 2 : rowW / 2;
  const busPath = (i: number) => {
    const from = mid;
    const to = cx(i);
    const d = to - from;
    const r = Math.min(8, Math.abs(d) / 2);
    const s = Math.sign(d);
    // Same command structure for every case so the browser can tween `d` when the row re-centres.
    return `M${from} 0L${from} ${20 - r}Q${from} 20 ${from + s * r} 20L${to - s * r} 20Q${to} 20 ${to} ${20 + r}L${to} 40`;
  };

  return (
    <section {...props} aria-labelledby={`${uid}-title`} className={cn("w-[760px] max-w-full", className)}>
      <header className="flex h-6 items-center gap-[9px] pl-px">
        {icon && <span aria-hidden className="flex text-[#4fb0fe] [&_svg]:size-3.5">{icon}</span>}
        <h3 id={`${uid}-title`} className="text-[13px] font-medium text-white">{title}</h3>
        <p className="ml-auto flex items-center gap-2.5 text-[12px] tabular-nums text-subtle" aria-live="off">
          <span>{text.agents(all.length)}</span>
          {running > 0 && <span className="text-[#70b8ff]">{text.running(running)}</span>}
          {waiting.length > 0 && (
            <button
              type="button"
              onClick={() => onNeedsYouClick?.(waiting.map((w) => w.id))}
              className="inline-flex h-[1.375rem] animate-pop-in items-center gap-1 rounded-[0.375rem] bg-[#3f2518] pl-[0.4375rem] pr-[0.3125rem] font-medium text-[#ffb864] transition-colors duration-150 ease-out-quint hover:bg-[#50301f]"
            >
              {text.needYou(waiting.length)}
              <ChevronDown className="size-[0.6875rem]" strokeWidth={2} aria-hidden />
            </button>
          )}
          <span className={cn("ml-[9.5px] font-medium text-fg", shine, running > 0 && shineOn)}>{money(totals[root.id] ?? 0)}</span>
        </p>
      </header>

      <div ref={fit.ref} role="tree" aria-label={text.tree ?? title} className="mt-3.5 flex w-[760px] max-w-full flex-col" style={fit.style}>
        <style href="ui-agent-tree-keys" precedence="default">
          {"@keyframes ui-agent-tree-rise{from{opacity:0;transform:translateY(6px) scale(.98)}}"}
        </style>
        <div
          role="treeitem"
          aria-label={cardName(rootNode)}
          aria-expanded={kids.length ? true : undefined}
          className="relative self-start animate-[ui-agent-tree-rise_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both] transition-[margin-left] duration-[350ms] ease-out-quint"
          style={{ marginLeft: `calc(50% - ${rowW / 2}px + ${mid - CARD_W / 2}px)` }}
        >
          {card(rootNode)}
          {kids.length > 0 && <Port className="-bottom-[0.21875rem] left-1/2 -translate-x-1/2" />}
        </div>

        {kids.length > 0 && (
          <div
            id={`${uid}-${rootNode.id}`}
            className="self-start transition-[margin-left,width] duration-[350ms] ease-out-quint"
            style={{ marginLeft: `calc(50% - ${rowW / 2}px)`, width: rowW }}
          >
            <svg aria-hidden width="100%" height="40" className="block overflow-visible" fill="none">
              {kids.map((cid, i) => (
                <path
                  key={cid}
                  d={busPath(i)}
                  stroke={BLUE}
                  strokeWidth="1.5"
                  pathLength={1}
                  strokeDasharray={1}
                  className="animate-[ui-draw_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]"
                  style={{ d: `path("${busPath(i)}")`, transition: "d 350ms cubic-bezier(0.22,1,0.36,1)" } as React.CSSProperties}
                />
              ))}
            </svg>
            <ul role="group" className="flex items-start" style={{ gap: GAP }}>
              {kids.map((cid) => {
                const c = nodes[cid]!;
                return (
                  <li key={cid} role="none" className="w-[248px] shrink-0">
                    <div
                      role="treeitem"
                      aria-label={cardName(c)}
                      aria-expanded={c.childIds.length ? !collapsed.includes(c.id) : undefined}
                      aria-owns={c.childIds.length && !collapsed.includes(c.id) ? `${uid}-${c.id}` : undefined}
                    >
                      <div className="relative w-fit animate-[ui-agent-tree-rise_0.36s_cubic-bezier(0.32,0.72,0.24,1)_0.16s_both]">
                        {card(c)}
                        {c.childIds.length > 0 && !collapsed.includes(c.id) && <Port className="-bottom-[0.21875rem] left-[1.09375rem]" />}
                      </div>
                    </div>
                    {branch(c)}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
