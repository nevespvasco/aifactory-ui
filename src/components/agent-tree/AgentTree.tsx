import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Check, ChevronDown, Clock, X } from "lucide-react";
import { cn } from "@/lib/cn";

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

export interface AgentTreeProps {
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
  /** Ids of agents whose sub-agents start collapsed. */
  defaultCollapsedIds?: string[];
  /** Called when the "needs you" badge in the header is activated, with the agents that wait. */
  onNeedsYouClick?: (ids: string[]) => void;
  className?: string;
}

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
const money = (n: number) => (n > 0 && n < 0.005 ? "<$0.01" : `$${n.toFixed(2)}`);

const statusMeta: Record<AgentTreeStatus, { label: string; cls: string }> = {
  running: { label: "Running", cls: "bg-[#152a47] text-[#7ec2ff]" },
  done: { label: "Done", cls: "bg-[#163525] text-[#6cca96]" },
  "needs-you": { label: "Needs you", cls: "bg-[#4f2608] text-[#feb662]" },
  failed: { label: "Failed", cls: "bg-[#3d2a26] text-[#ff8f81]" },
  queued: { label: "Queued", cls: "bg-[#262628] text-[#9b9ba0]" },
};

function StatusBadge({ status }: { status: AgentTreeStatus }) {
  const m = statusMeta[status];
  return (
    <span key={status} className={cn("inline-flex h-[19px] shrink-0 animate-fade-in items-center gap-[6px] rounded-[5px] px-[6px] text-[11px] font-medium", m.cls)}>
      {status === "running" && (
        <svg viewBox="0 0 10 10" className="size-[9px] animate-spin-slow" aria-hidden>
          <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="1.4" />
          <path d="M5 1a4 4 0 0 1 4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}
      {status === "done" && <Check className="size-[10px]" strokeWidth={2.5} aria-hidden />}
      {status === "needs-you" && <Clock className="size-[10px]" strokeWidth={2.25} aria-hidden />}
      {status === "failed" && <X className="size-[10px]" strokeWidth={2.5} aria-hidden />}
      {m.label}
    </span>
  );
}

const Port = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn("absolute z-10 size-[7px] rounded-full border-[1.5px] bg-canvas", className)} style={{ borderColor: BLUE }} />
);

/** Live tree of an orchestrating agent and the sub-agents it spawns, with status, cost and run time per agent. */
export function AgentTree({
  title = "Agents",
  icon,
  root,
  live = false,
  clockSpeed = 1,
  events,
  defaultCollapsedIds = [],
  onNeedsYouClick,
  className,
}: AgentTreeProps) {
  const uid = useId();
  const [nodes, setNodes] = useState(() => flatten(root));
  const [collapsed, setCollapsed] = useState<string[]>(defaultCollapsedIds);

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
        aria-label={`${n.name}, ${statusMeta[n.status].label}`}
        className="relative flex h-[112px] w-[216px] shrink-0 flex-col rounded-[10px] border border-line bg-[#1c1c1e] p-[10px] pb-[9px] shadow-card transition-colors duration-200 ease-out-quint hover:border-line-strong"
      >
        <div className="flex items-start gap-2">
          <span aria-hidden className="mt-[3px] flex size-[22px] shrink-0 items-center justify-center rounded-[6px] border border-line text-[13px] text-fg [&_svg]:size-[13px]">
            {n.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium leading-[17px] text-fg">{n.name}</p>
            <p className="truncate text-[11px] leading-[14px] text-[#8f8f91]">{n.model}</p>
          </div>
          <StatusBadge status={n.status} />
        </div>
        <p className="mt-[6px] line-clamp-2 text-[12px] leading-4 text-[#b4b4b6]">
          {n.tools && n.tools.length > 0 && (
            <span aria-hidden className="mr-[6px] inline-flex h-[15px] translate-y-[2px] items-center gap-[2px] rounded-[4px] border border-line px-[2px] text-[10.5px] text-fg [&_svg]:size-[10.5px]">
              {n.tools.map((t, i) => (
                <span key={i} className="flex">{t}</span>
              ))}
            </span>
          )}
          {n.task}
        </p>
        <div className="mt-auto flex h-[18px] items-center justify-between text-[11.5px]">
          <p className="tabular-nums text-[#8b8b8d]">
            <span className="font-medium text-[#f3f3f5]">{money(totals[n.id] ?? 0)}</span> · {n.seconds ?? 0}s
          </p>
          {n.childIds.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`${uid}-${n.id}`}
              aria-label={`${open ? "Hide" : "Show"} ${n.childIds.length} sub-agents of ${n.name}`}
              onClick={() => toggle(n.id)}
              className="-mr-1 inline-flex h-5 items-center gap-1 rounded-sm px-1 tabular-nums text-[#8b8b8d] transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg"
            >
              {n.childIds.length}
              <ChevronDown className={cn("size-[11px] transition-transform duration-200 ease-out-quint", !open && "-rotate-90")} strokeWidth={1.75} />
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
              <span aria-hidden className="absolute -left-[11.75px] -top-3 h-8 w-[11.75px] rounded-bl-[8px] border-b-[1.5px] border-l-[1.5px]" style={{ borderColor: BLUE }} />
              {!last && <span aria-hidden className="absolute -bottom-3 -left-[11.75px] top-3 w-[1.5px]" style={{ background: BLUE }} />}
              <div className="relative w-fit">
                {card(c)}
                {c.childIds.length > 0 && !collapsed.includes(c.id) && <Port className="-bottom-[3.5px] left-[17.5px]" />}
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
    <section aria-labelledby={`${uid}-title`} className={cn("w-[760px] max-w-full", className)}>
      <header className="flex h-6 items-center gap-[10px] pl-1 pr-[2px]">
        {icon && <span aria-hidden className="flex text-[#47b1ff] [&_svg]:size-[13px]">{icon}</span>}
        <h3 id={`${uid}-title`} className="text-[13px] font-medium text-fg">{title}</h3>
        <p className="ml-auto flex items-center gap-[11px] text-[12px] tabular-nums text-[#909092]" aria-live="off">
          <span>{all.length} {all.length === 1 ? "agent" : "agents"}</span>
          {running > 0 && <span className="text-[#7fb2f3]">{running} running</span>}
          {waiting.length > 0 && (
            <button
              type="button"
              onClick={() => onNeedsYouClick?.(waiting.map((w) => w.id))}
              className="inline-flex h-[22px] animate-pop-in items-center gap-1 rounded-[6px] bg-[#3f2518] pl-[7px] pr-[5px] font-medium text-[#ffb864] transition-colors duration-150 ease-out-quint hover:bg-[#50301f]"
            >
              {waiting.length} {waiting.length === 1 ? "needs" : "need"} you
              <ChevronDown className="size-[11px]" strokeWidth={2} aria-hidden />
            </button>
          )}
          <span className="ml-[8px] text-[12.5px] text-[#f3f3f5]">{money(totals[root.id] ?? 0)}</span>
        </p>
      </header>

      <div className="mt-[14px] flex w-[728px] max-w-full flex-col items-center">
        <div className="relative">
          {card(rootNode)}
          {kids.length > 0 && <Port className="-bottom-[3.5px] left-1/2 -translate-x-1/2" />}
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
                  <li key={cid} className="w-[216px] shrink-0 animate-slide-up" style={{ animationDuration: "0.35s" }}>
                    <div className="relative">
                      {card(c)}
                      {c.childIds.length > 0 && !collapsed.includes(c.id) && <Port className="-bottom-[3.5px] left-[17.5px]" />}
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
