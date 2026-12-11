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
  /** Accessible name of an agent card; `status` is already translated. */
  card: (name: string, status: string) => string;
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
  /** Accessible name of the sub-agent toggle. */
  toggle: (open: boolean, count: number, name: string) => string;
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
  card: (name, status) => `${name}, ${status}`,
  agents: (n) => `${n} ${n === 1 ? "agent" : "agents"}`,
  running: (n) => `${n} running`,
  needYou: (n) => `${n} ${n === 1 ? "needs" : "need"} you`,
  seconds: (s) => `${s}s`,
  lessThan: (formatted) => `<${formatted}`,
  toggle: (open, count, name) => `${open ? "Hide" : "Show"} ${count} sub-agents of ${name}`,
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
const GAP = 40;

const statusCls: Record<AgentTreeStatus, string> = {
  running: "bg-[#152a47] text-[#7ec2ff]",
  done: "bg-[#163525] text-[#6cca96]",
  "needs-you": "bg-[#4f2608] text-[#feb662]",
  failed: "bg-[#3d2a26] text-[#ff8f81]",
  queued: "bg-[#262628] text-[#9b9ba0]",
};

function StatusBadge({ status, label }: { status: AgentTreeStatus; label: string }) {
  const m = { label, cls: statusCls[status] };
  return (
    <span key={status} className={cn("inline-flex h-[1.1875rem] shrink-0 animate-fade-in items-center gap-[0.375rem] rounded-[0.3125rem] px-[0.375rem] text-[0.6875rem] font-medium", m.cls)}>
      {status === "running" && (
        <svg viewBox="0 0 10 10" className="size-[0.5625rem] animate-spin-slow" aria-hidden>
          <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="1.4" />
          <path d="M5 1a4 4 0 0 1 4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}
      {status === "done" && <Check className="size-[0.625rem]" strokeWidth={2.5} aria-hidden />}
      {status === "needs-you" && <Clock className="size-[0.625rem]" strokeWidth={2.25} aria-hidden />}
      {status === "failed" && <X className="size-[0.625rem]" strokeWidth={2.5} aria-hidden />}
      {m.label}
    </span>
  );
}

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
  const fit = useFitScale<HTMLDivElement>(728);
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

  const card = (n: Flat) => {
    const open = !collapsed.includes(n.id);
    return (
      <article
        aria-label={text.card(n.name, text.status[n.status])}
        className="relative flex h-[7rem] w-[13.5rem] shrink-0 flex-col rounded-[0.625rem] border border-line bg-[#1c1c1e] p-[0.625rem] pb-[0.5625rem] shadow-card transition-colors duration-200 ease-out-quint hover:border-line-strong"
      >
        <div className="flex items-start gap-2">
          <span aria-hidden className="mt-[0.1875rem] flex size-[1.375rem] shrink-0 items-center justify-center rounded-[0.375rem] border border-line text-[0.8125rem] text-fg [&_svg]:size-[0.8125rem]">
            {n.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8125rem] font-medium leading-[1.0625rem] text-fg">{n.name}</p>
            <p className="truncate text-[0.6875rem] leading-[0.875rem] text-[#8f8f91]">{n.model}</p>
          </div>
          <StatusBadge status={n.status} label={text.status[n.status]} />
        </div>
        <p className="mt-[0.375rem] line-clamp-2 text-[0.75rem] leading-4 text-[#b4b4b6]">
          {n.tools && n.tools.length > 0 && (
            <span aria-hidden className="mr-[0.375rem] inline-flex h-[0.9375rem] translate-y-[0.125rem] items-center gap-[0.125rem] rounded-[0.25rem] border border-line px-[0.125rem] text-[0.65625rem] text-fg [&_svg]:size-[0.65625rem]">
              {n.tools.map((t, i) => (
                <span key={i} className="flex">{t}</span>
              ))}
            </span>
          )}
          {n.task}
        </p>
        <div className="mt-auto flex h-[1.125rem] items-center justify-between text-[0.71875rem]">
          <p className="tabular-nums text-[#8b8b8d]">
            <span className="font-medium text-[#f3f3f5]">{money(totals[n.id] ?? 0)}</span> · {text.seconds(n.seconds ?? 0)}
          </p>
          {n.childIds.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`${uid}-${n.id}`}
              aria-label={text.toggle(open, n.childIds.length, n.name)}
              onClick={() => toggle(n.id)}
              className="-mr-1 inline-flex h-5 items-center gap-1 rounded-sm px-1 tabular-nums text-[#8b8b8d] transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg"
            >
              {n.childIds.length}
              <ChevronDown className={cn("size-[0.6875rem] transition-transform duration-200 ease-out-quint", !open && "-rotate-90")} strokeWidth={1.75} />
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
      <ul id={`${uid}-${n.id}`} className="relative ml-8 mt-3 flex flex-col gap-3">
        {n.childIds.map((cid, i) => {
          const c = nodes[cid]!;
          const last = i === n.childIds.length - 1;
          return (
            <li key={cid} className="relative animate-slide-up" style={{ animationDuration: "0.35s" }}>
              <span aria-hidden className="absolute -left-[0.734375rem] -top-3 h-8 w-[0.734375rem] rounded-bl-[0.5rem] border-b-[1.5px] border-l-[1.5px]" style={{ borderColor: BLUE }} />
              {!last && <span aria-hidden className="absolute -bottom-3 -left-[0.734375rem] top-3 w-[1.5px]" style={{ background: BLUE }} />}
              <div className="relative w-fit">
                {card(c)}
                {c.childIds.length > 0 && !collapsed.includes(c.id) && <Port className="-bottom-[0.21875rem] left-[1.09375rem]" />}
              </div>
              {branch(c)}
            </li>
          );
        })}
      </ul>
    );
  };

  const kids = collapsed.includes(rootNode.id) ? [] : rootNode.childIds;
  const rowW = kids.length * CARD_W + Math.max(0, kids.length - 1) * GAP;
  const cx = (i: number) => i * (CARD_W + GAP) + CARD_W / 2;
  const busPath = (i: number) => {
    const from = rowW / 2;
    const to = cx(i);
    const d = to - from;
    const r = Math.min(8, Math.abs(d) / 2);
    const s = Math.sign(d);
    // Same command structure for every case so the browser can tween `d` when the row re-centres.
    return `M${from} 0L${from} ${20 - r}Q${from} 20 ${from + s * r} 20L${to - s * r} 20Q${to} 20 ${to} ${20 + r}L${to} 40`;
  };

  return (
    <section {...props} aria-labelledby={`${uid}-title`} className={cn("w-[47.5rem] max-w-full", className)}>
      <header className="flex h-6 items-center gap-[0.625rem] pl-1 pr-[0.125rem]">
        {icon && <span aria-hidden className="flex text-[#47b1ff] [&_svg]:size-[0.8125rem]">{icon}</span>}
        <h3 id={`${uid}-title`} className="text-[0.8125rem] font-medium text-fg">{title}</h3>
        <p className="ml-auto flex items-center gap-[0.6875rem] text-[0.75rem] tabular-nums text-[#909092]" aria-live="off">
          <span>{text.agents(all.length)}</span>
          {running > 0 && <span className="text-[#7fb2f3]">{text.running(running)}</span>}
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
          <span className="ml-[0.5rem] text-[0.78125rem] text-[#f3f3f5]">{money(totals[root.id] ?? 0)}</span>
        </p>
      </header>

      <div ref={fit.ref} className="mt-[0.875rem] flex w-[45.5rem] max-w-full flex-col items-center" style={fit.style}>
        <div className="relative">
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
                  className="animate-fade-in"
                  style={{ d: `path("${busPath(i)}")`, transition: "d 350ms cubic-bezier(0.22,1,0.36,1)" } as React.CSSProperties}
                />
              ))}
            </svg>
            <ul className="flex items-start" style={{ gap: GAP }}>
              {kids.map((cid) => {
                const c = nodes[cid]!;
                return (
                  <li key={cid} className="w-[13.5rem] shrink-0 animate-slide-up" style={{ animationDuration: "0.35s" }}>
                    <div className="relative">
                      {card(c)}
                      {c.childIds.length > 0 && !collapsed.includes(c.id) && <Port className="-bottom-[0.21875rem] left-[1.09375rem]" />}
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
