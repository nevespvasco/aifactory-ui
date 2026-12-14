import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export type AgentGraphNodeKind = "orchestrator" | "agent" | "tool" | "user";
export type AgentGraphSide = "top" | "right" | "bottom" | "left";
export type AgentGraphSignal = "call" | "answer" | "needs-you" | "failed";

export interface AgentGraphNode {
  /** Unique id, referenced by edges. */
  id: string;
  /** Visual role: the orchestrator is the largest tile and glows, agents are medium, tools and the user are small. */
  kind: AgentGraphNodeKind;
  /** Name shown next to the tile. */
  label: string;
  /** Secondary line (model name) under the label. */
  sublabel?: string;
  /** Glyph inside the tile (brand marks are supplied by the consumer). */
  icon: ReactNode;
  /** Centre x in canvas px. */
  x: number;
  /** Centre y in canvas px. */
  y: number;
  /** Where the label sits relative to the tile. Default `bottom`. */
  labelPosition?: "top" | "bottom";
  /** Whether an agent is busy (it gets a pulsing ring). Default `idle` for agents, none for tools and the user. */
  status?: "working" | "idle";
  /** What the node is doing, read out in its accessible name. Idle agents default to `labels.idleActivity`. */
  activity?: string;
  /** Line under the name in the node's detail popover (what a tool is: "Search API"). Defaults to `sublabel`. */
  detail?: string;
  /** Spend already booked on this node before any pulse fired, shown in its detail popover. Default 0. */
  cost?: number;
}

export interface AgentGraphEdge {
  /** Unique id, referenced by activity pulses. */
  id: string;
  /** Source node id. */
  from: string;
  /** Target node id. */
  to: string;
  /** Side of the source the wire leaves from. Wires are orthogonal with a single rounded elbow. */
  fromSide?: AgentGraphSide;
  /** Side of the target the wire enters. */
  toSide?: AgentGraphSide;
  /** Shift of the attach point along the source side, in px (to separate parallel wires). */
  fromOffset?: number;
  /** Shift of the attach point along the target side, in px. */
  toOffset?: number;
}

export interface AgentGraphPulse {
  /** Edge the signal travels along. */
  edge: string;
  /** Signal type, sets the colour. Default `call`. */
  kind?: AgentGraphSignal;
  /** Travel from the edge's target back to its source (answers usually do). Defaults to true for `answer`. */
  reverse?: boolean;
  /** Cost added to the running total when this pulse fires. Defaults to `costPerCall`. */
  cost?: number;
  /** Milliseconds to wait before this pulse fires (the first one counts from mount). Defaults to `interval` (`startDelay` for the first). */
  delay?: number;
  /** What the call is about, listed after the other node's name under "Latest calls" in the detail popovers. */
  label?: string;
  /** When the pulse arrives, the agent it reaches starts working on this activity. */
  starts?: string;
  /** Milliseconds between the pulse's arrival and the agent starting on `starts` (picking the job up); negative starts it before the pulse lands. Default 0. */
  startsDelay?: number;
}

export interface AgentGraphLegendItem {
  /** Signal the swatch represents. */
  kind: AgentGraphSignal;
  /** Legend text. */
  label: string;
}

/** Every UI text of the graph, so it can be translated. */
export interface AgentGraphLabels {
  /** Default heading (when `title` is not set). */
  title: string;
  /** Unit after the agent count. */
  agents: string;
  /** Unit after the tool count. */
  tools: string;
  /** Unit after the calls-per-minute count. */
  callsPerMinute: string;
  /** Accessible name of the cost stat. */
  cost: string;
  /** Default legend text per signal (when `legend` is not set). */
  legend: Record<AgentGraphSignal, string>;
  /** Role word in a node's accessible name. */
  kind: Record<AgentGraphNodeKind, string>;
  /** Status word in an agent's accessible name. */
  status: Record<"working" | "idle", string>;
  /** Activity of an idle agent without its own `activity`. */
  idleActivity: string;
  /** Call count in a node's accessible name. */
  calls: (count: number) => string;
  /** Accessible name of the graph. */
  group: (title: string, agents: number, tools: number) => string;
  /** Text of the live region: the busiest node, the calls of the others and the cost. */
  live: (subject: string, others: string, cost: string) => string;
  /** Status badge in the detail popover. */
  badge: Record<"working" | "idle", string>;
  /** Accessible name of the detail popover's close button. */
  close: string;
  /** Accessible name of the call list in the detail popover. */
  latestCalls: string;
  /** Direction of a call in the detail popover (read out before the other node's name). */
  direction: Record<"to" | "from", string>;
  /** Line of a tool's detail popover: the agents wired to it. */
  usedBy: (names: string[]) => string;
}

export interface AgentGraphProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Heading text (default `labels.title`). */
  title?: string;
  /** Glyph before the heading. */
  icon?: ReactNode;
  /** Nodes with absolute positions inside the canvas. */
  nodes: AgentGraphNode[];
  /** Wires between nodes. */
  edges: AgentGraphEdge[];
  /** Sequence of signals played in a loop while `autoPlay` is on. */
  activity?: AgentGraphPulse[];
  /** Play the intro and the activity loop. Default true. */
  autoPlay?: boolean;
  /** Milliseconds between two pulses. Default 270. */
  interval?: number;
  /** Milliseconds before the first pulse. Default 1000. */
  startDelay?: number;
  /** Seconds a pulse needs to cross an edge. Default 0.65. */
  pulseDuration?: number;
  /** Calls per minute shown before any pulse fired. */
  initialCalls?: number;
  /** Cost shown before any pulse fired. */
  initialCost?: number;
  /** Cost added per pulse unless the pulse sets its own. Default 0.01. */
  costPerCall?: number;
  /** Formats the cost stat. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatCost?: (cost: number) => string;
  /** ISO 4217 currency code of the cost stat. */
  currency?: string;
  /** BCP 47 locale for the cost stat. Without it the cost uses `en-US` (the original look). */
  locale?: string;
  /** Legend entries under the graph (default built from `labels.legend`). Pass an empty array to hide. */
  legend?: AgentGraphLegendItem[];
  /** Canvas width in px. Default 756. */
  width?: number;
  /** Canvas height in px. Default 512. */
  height?: number;
  /** Disables node interaction and stops the activity loop. */
  disabled?: boolean;
  /** Called when a node is clicked or activated with the keyboard. */
  onNodeSelect?: (id: string) => void;
  /** Node whose detail popover is open (controlled), `null` for none. */
  selected?: string | null;
  /** Node whose detail popover is open at first (uncontrolled). Default `null`. */
  defaultSelected?: string | null;
  /** Called when a detail popover opens or closes. */
  onSelectedChange?: (id: string | null) => void;
  /** Open a detail popover (status, latest calls, cost) when a node is clicked. Default true. */
  details?: boolean;
  /** Called every time a pulse reaches its destination node. */
  onPulse?: (pulse: AgentGraphPulse, arrivedAt: string) => void;
  /** Override any UI text. */
  labels?: Partial<AgentGraphLabels>;
}

const SIGNAL: Record<AgentGraphSignal, string> = {
  call: "#4c9eeb",
  answer: "#5cc28a",
  "needs-you": "#e2a84c",
  failed: "#e0645a",
};

const defaultLabels: AgentGraphLabels = {
  title: "Agent graph",
  agents: "agents",
  tools: "tools",
  callsPerMinute: "calls/min",
  cost: "Cost",
  legend: {
    call: "Call",
    answer: "Answer",
    "needs-you": "Needs you",
    failed: "Failed",
  },
  kind: { orchestrator: "agent", agent: "agent", tool: "tool", user: "you" },
  status: { working: "working", idle: "idle" },
  idleActivity: "Waiting for a job",
  calls: (n) => `${n} ${n === 1 ? "call" : "calls"} in the last minute`,
  group: (title, agents, tools) => `${title}: ${agents} agents and ${tools} tools`,
  live: (subject, others, cost) => `${subject}. Calls in the last minute: ${others}. Cost ${cost}.`,
  badge: { working: "Working", idle: "Idle" },
  close: "Close",
  latestCalls: "Latest calls",
  direction: { to: "To", from: "From" },
  usedBy: (names) => `Used by ${names.join(", ")}`,
};

const SIGNAL_TEXT: Record<AgentGraphSignal, string> = {
  call: "text-[#70b8ff] light:text-[#0a66c2]",
  answer: "text-[#5cc28a] light:text-[#16794a]",
  "needs-you": "text-[#e2a84c] light:text-[#9a6200]",
  failed: "text-[#e0645a] light:text-[#c0362c]",
};
const POP_GAP = 18;
const POP_W = 260;
const LOG_MAX = 4;

const TILE: Record<AgentGraphNodeKind, { size: number; radius: number; icon: number; gap: number }> = {
  orchestrator: { size: 56, radius: 15, icon: 24.5, gap: 6 },
  agent: { size: 46, radius: 12.5, icon: 20, gap: 6 },
  tool: { size: 34, radius: 9, icon: 15.5, gap: 5 },
  user: { size: 34, radius: 9, icon: 13, gap: 5 },
};

const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";
const KEYFRAMES = `
@property --ui-agent-graph-a { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
@keyframes ui-agent-graph-pop { from { opacity: 0; scale: 0.3; } to { opacity: 1; scale: 1; } }
@keyframes ui-agent-graph-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ui-agent-graph-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes ui-agent-graph-pulse { from { stroke-dashoffset: var(--ag-from); } to { stroke-dashoffset: var(--ag-to); } }
@keyframes ui-agent-graph-breathe { 0%, 100% { box-shadow: 0 0 0 5px rgb(79 176 254 / 0.16); } 50% { box-shadow: 0 0 0 6px rgb(79 176 254 / 0.1); } }
@keyframes ui-agent-graph-halo { from { opacity: 0.9; } to { opacity: 0; } }
@keyframes ui-agent-graph-turn { to { --ui-agent-graph-a: 360deg; } }
@keyframes ui-agent-graph-rise { from { opacity: 0; transform: translateY(4px) scale(0.98); } to { opacity: 1; transform: none; } }
`;
const R = 8;

function attach(n: AgentGraphNode, side: AgentGraphSide, offset = 0) {
  return side === "left" || side === "right" ? { x: n.x, y: n.y + offset } : { x: n.x + offset, y: n.y };
}
const horizontal = (s: AgentGraphSide) => s === "left" || s === "right";

function route(a: AgentGraphNode, b: AgentGraphNode, e: AgentGraphEdge) {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const fromSide = e.fromSide ?? (dy < 1 ? (b.x > a.x ? "right" : "left") : dx < 1 ? (b.y > a.y ? "bottom" : "top") : b.x > a.x ? "right" : "left");
  const toSide = e.toSide ?? (dy < 1 ? (b.x > a.x ? "left" : "right") : dx < 1 ? (b.y > a.y ? "top" : "bottom") : b.y > a.y ? "top" : "bottom");
  const s = attach(a, fromSide, e.fromOffset);
  const t = attach(b, toSide, e.toOffset);
  const length = Math.abs(s.x - t.x) + Math.abs(s.y - t.y);
  if (horizontal(fromSide) === horizontal(toSide) || Math.abs(s.x - t.x) < 1 || Math.abs(s.y - t.y) < 1) {
    return { d: `M${s.x} ${s.y}L${t.x} ${t.y}`, length };
  }
  const c = horizontal(fromSide) ? { x: t.x, y: s.y } : { x: s.x, y: t.y };
  const r = Math.min(R, Math.hypot(c.x - s.x, c.y - s.y) / 2, Math.hypot(t.x - c.x, t.y - c.y) / 2);
  const p1 = {
    x: c.x + Math.sign(s.x - c.x) * r,
    y: c.y + Math.sign(s.y - c.y) * r,
  };
  const p2 = {
    x: c.x + Math.sign(t.x - c.x) * r,
    y: c.y + Math.sign(t.y - c.y) * r,
  };
  return {
    d: `M${s.x} ${s.y}L${p1.x} ${p1.y}Q${c.x} ${c.y} ${p2.x} ${p2.y}L${t.x} ${t.y}`,
    length: length - 0.86 * r,
  };
}

const GraphIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
    <path d="M3.500 4 8 8l4.500-3.500M8 8l3.500 4.500" stroke="#3f8fe0" strokeWidth="1.400" strokeLinecap="round" />
    <rect x="1.500" y="2.500" width="3.200" height="3.200" rx=".8" fill="#4c9eeb" />
    <rect x="11.300" y="2.500" width="3.200" height="3.200" rx=".8" fill="#4c9eeb" />
    <rect x="6.400" y="6.400" width="3.200" height="3.200" rx=".8" fill="#4c9eeb" />
    <rect x="10.300" y="11" width="3.200" height="3.200" rx=".8" fill="#4c9eeb" />
  </svg>
);

interface LivePulse extends AgentGraphPulse {
  key: number;
}

interface CallEntry {
  key: number;
  dir: "to" | "from";
  peer: string;
  label?: string;
  kind: AgentGraphSignal;
}

/**
 * Live map of an orchestrator, its sub-agents and the tools they reach. Wires are orthogonal; signals
 * (call, answer, needs you, failed) travel along them as short coloured pulses and light up the node
 * they arrive at, while the calls/min and cost stats count up.
 */
export function AgentGraph({
  title: titleProp,
  icon,
  nodes,
  edges,
  activity = [],
  autoPlay = true,
  interval = 270,
  startDelay = 1000,
  pulseDuration = 0.65,
  initialCalls = 0,
  initialCost = 0,
  costPerCall = 0.01,
  formatCost: formatCostProp,
  currency = "USD",
  locale,
  legend: legendProp,
  width = 756,
  height = 512,
  disabled,
  onNodeSelect,
  selected: selectedProp,
  defaultSelected = null,
  onSelectedChange,
  details = true,
  onPulse,
  labels: labelOverrides,
  className,
  ...rest
}: AgentGraphProps) {
  const txt: AgentGraphLabels = {
    ...defaultLabels,
    ...labelOverrides,
    legend: { ...defaultLabels.legend, ...labelOverrides?.legend },
    kind: { ...defaultLabels.kind, ...labelOverrides?.kind },
    status: { ...defaultLabels.status, ...labelOverrides?.status },
    badge: { ...defaultLabels.badge, ...labelOverrides?.badge },
    direction: { ...defaultLabels.direction, ...labelOverrides?.direction },
  };
  const title = titleProp ?? txt.title;
  const legend: AgentGraphLegendItem[] =
    legendProp ??
    (["call", "answer", "needs-you", "failed"] as const).map((kind) => ({
      kind,
      label: txt.legend[kind],
    }));
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original output);
  // grouping stays off in that case because the original `toFixed(2)` never grouped.
  const formatCost =
    formatCostProp ??
    ((c: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: locale !== undefined,
      }).format(c));
  const reduce = useReducedMotion();
  const uid = useId();
  const animate = autoPlay && !reduce;
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const hub = useMemo(() => nodes.find((n) => n.kind === "orchestrator") ?? nodes[0], [nodes]);
  const routes = useMemo(
    () =>
      edges.flatMap((e) => {
        const a = byId.get(e.from);
        const b = byId.get(e.to);
        return a && b ? [{ edge: e, ...route(a, b, e) }] : [];
      }),
    [edges, byId],
  );
  const routeById = useMemo(() => new Map(routes.map((r) => [r.edge.id, r])), [routes]);

  /* Intro: agents draw clockwise from the top, then tools and the user; a node pops in as its wire ends. */
  const drawAt = useMemo(() => {
    const at = new Map<string, number>();
    if (!hub) return at;
    const turn = (n: AgentGraphNode) => (Math.atan2(n.x - hub.x, hub.y - n.y) + 2 * Math.PI) % (2 * Math.PI);
    const others = nodes.filter((n) => n !== hub).sort((a, b) => turn(a) - turn(b));
    const agentNodes = others.filter((n) => n.kind === "agent");
    const rest = others.filter((n) => n.kind !== "agent");
    agentNodes.forEach((n, i) => at.set(n.id, 0.14 + 0.09 * i));
    rest.forEach((n, i) => at.set(n.id, 0.14 + 0.09 * agentNodes.length + 0.12 + 0.07 * i));
    return at;
  }, [nodes, hub]);

  const [pulses, setPulses] = useState<LivePulse[]>([]);
  const [flash, setFlash] = useState<Record<string, { key: number; kind: AgentGraphSignal }>>({});
  const [stats, setStats] = useState({
    calls: initialCalls,
    cost: initialCost,
  });
  const [nodeCalls, setNodeCalls] = useState<Record<string, number>>({});
  const [hover, setHover] = useState<string | null>(null);
  const [log, setLog] = useState<Record<string, CallEntry[]>>({});
  const [spend, setSpend] = useState<Record<string, number>>({});
  const [live, setLive] = useState<Record<string, string>>({});
  const [outgoing, setOutgoing] = useState<Record<string, [string, number][]>>({});
  const [selected, setSelected] = useControllableState<string | null>({
    value: selectedProp,
    defaultValue: defaultSelected,
    onChange: onSelectedChange,
  });
  const step = useRef(0);
  const timers = useRef<number[]>([]);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setStats({ calls: initialCalls, cost: initialCost });
    setNodeCalls({});
    setLog({});
    setSpend({});
    setOutgoing({});
  }, [initialCalls, initialCost]);

  useEffect(() => {
    if (!animate || disabled || activity.length === 0) return;
    let id = 0;
    const fire = () => {
      const p = activity[step.current % activity.length];
      const key = step.current++;
      setPulses((list) => [...list, { ...p, key }]);
      setStats((s) => ({
        calls: s.calls + 1,
        cost: s.cost + (p.cost ?? costPerCall),
      }));
      const e = routeById.get(p.edge)?.edge;
      if (!e) return;
      const travel = pulseDuration * 1000;
      if (p.starts) {
        const to = (p.reverse ?? p.kind === "answer") ? e.from : e.to;
        timers.current.push(window.setTimeout(() => setLive((l) => ({ ...l, [to]: p.starts as string })), Math.max(0, travel + (p.startsDelay ?? 0))));
      }
      setNodeCalls((c) => ({
        ...c,
        [e.from]: (c[e.from] ?? 0) + 1,
        [e.to]: (c[e.to] ?? 0) + 1,
      }));
      const kind = p.kind ?? "call";
      const reverse = p.reverse ?? kind === "answer";
      const src = reverse ? e.to : e.from;
      const dst = reverse ? e.from : e.to;
      const pays = (id: string) => {
        const k = byId.get(id)?.kind;
        return k === "agent" || k === "orchestrator";
      };
      const payer = pays(src) ? src : pays(dst) ? dst : undefined;
      if (pays(src) && kind !== "answer")
        setOutgoing((o) => {
          const list = o[src] ?? [];
          const at = list.findIndex(([id]) => id === dst);
          return { ...o, [src]: at < 0 ? [...list, [dst, 1]] : list.map((x, i) => (i === at ? [x[0], x[1] + 1] : x)) };
        });
      if (payer)
        setSpend((s) => ({
          ...s,
          [payer]: (s[payer] ?? 0) + (p.cost ?? costPerCall),
        }));
      setLog((l) => ({
        ...l,
        [src]: [{ key, dir: "to" as const, peer: dst, label: p.label, kind }, ...(l[src] ?? [])].slice(0, LOG_MAX),
        [dst]: [{ key, dir: "from" as const, peer: src, label: p.label, kind }, ...(l[dst] ?? [])].slice(0, LOG_MAX),
      }));
    };
    const t0 = performance.now();
    let due = 0;
    const next = () => {
      const p = activity[step.current % activity.length];
      due += p.delay ?? (step.current === 0 ? startDelay : interval);
      id = window.setTimeout(
        () => {
          fire();
          next();
        },
        Math.max(0, due - (performance.now() - t0)),
      );
    };
    next();
    return () => window.clearTimeout(id);
  }, [animate, disabled, activity, interval, startDelay, costPerCall, routeById, byId, pulseDuration]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const arrive = useCallback(
    (p: LivePulse) => {
      setPulses((list) => list.filter((x) => x.key !== p.key));
      const r = routeById.get(p.edge);
      if (!r) return;
      const kind = p.kind ?? "call";
      const reverse = p.reverse ?? kind === "answer";
      const target = reverse ? r.edge.from : r.edge.to;
      setFlash((f) => ({ ...f, [target]: { key: p.key, kind } }));
      onPulse?.(p, target);
      timers.current.push(
        window.setTimeout(() => {
          setFlash((f) => {
            if (f[target]?.key !== p.key) return f;
            const { [target]: _, ...rest } = f;
            return rest;
          });
        }, 750),
      );
    },
    [routeById, onPulse],
  );

  const fit = useFitScale<HTMLElement>(width);
  const agents = nodes.filter((n) => n.kind === "agent" || n.kind === "orchestrator").length;
  const tools = nodes.filter((n) => n.kind === "tool").length;
  const legendH = legend.length > 0 ? 26 : 0;
  const statusOf = (n: AgentGraphNode) =>
    live[n.id] ? "working" : (n.status ?? (n.kind === "agent" || n.kind === "orchestrator" ? "idle" : undefined));
  const activityOf = (n: AgentGraphNode) => live[n.id] ?? n.activity ?? (statusOf(n) === "idle" ? txt.idleActivity : undefined);
  const describe = (n: AgentGraphNode) => {
    const st = statusOf(n);
    return `${n.label} (${txt.kind[n.kind]}${st ? `, ${txt.status[st]}` : ""})${activityOf(n) ? `: ${activityOf(n)}` : ""}`;
  };
  const subject = nodes.find((n) => statusOf(n) === "working" && n.kind === "orchestrator") ?? nodes.find((n) => statusOf(n) === "working") ?? hub;
  const open = details && !disabled && selected != null ? byId.get(selected) : undefined;

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (popRef.current?.contains(t) || t?.closest?.("[data-agent-graph-node]")) return;
      setSelected(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open, setSelected]);

  const closeTo = (id: string) => {
    setSelected(null);
    (document.querySelector(`[data-agent-graph-node="${CSS.escape(`${uid}-${id}`)}"]`) as HTMLElement | null)?.focus();
  };
  const reported = subject ? [subject, ...nodes.filter((n) => n !== subject && (outgoing[n.id]?.length ?? 0) > 0)] : [];
  const callsOf = (n: AgentGraphNode) => (outgoing[n.id] ?? []).map(([id, c]) => `${byId.get(id)?.label ?? id} ${c}`).join(", ");

  return (
    <section
      {...rest}
      ref={fit.ref}
      className={cn("flex flex-col gap-[18px]", className)}
      style={{ width, ...rest.style, ...fit.style }}
      aria-label={title}
    >
      <style href="ui-agent-graph" precedence="default">
        {KEYFRAMES}
      </style>
      <header className="flex h-4 items-center gap-2">
        <span className="flex size-4 shrink-0 items-center justify-center">{icon ?? <GraphIcon />}</span>
        <h3 className="text-[13px] font-medium leading-4 text-white">{title}</h3>
        <div className="ml-auto flex items-center gap-3 text-[12px] leading-[15px] tabular-nums text-white/50 light:text-black/60" aria-live="off">
          <Stat value={agents} unit={txt.agents} />
          <Stat value={tools} unit={txt.tools} />
          <Stat value={stats.calls} unit={txt.callsPerMinute} />
          <span role="group" aria-label={txt.cost} className="ml-1.5 font-medium text-fg">
            {formatCost(stats.cost)}
          </span>
        </div>
      </header>

      <div className="relative overflow-hidden rounded-[10px] bg-card ring-card" style={{ width, height }} aria-disabled={disabled || undefined}>
        <div role="group" aria-label={txt.group(title, agents, tools)} className="relative" style={{ width, height: height - legendH }}>
          <svg className="absolute inset-0 text-white/62" width={width} height={height - legendH} fill="none" aria-hidden>
            <defs>
              <filter id={`${uid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="2.200" />
              </filter>
              <radialGradient id={`${uid}-hub`}>
                <stop offset="0" stopColor="rgb(56 120 190)" stopOpacity="0.2" />
                <stop offset="0.55" stopColor="rgb(56 120 190)" stopOpacity="0.07" />
                <stop offset="1" stopColor="rgb(56 120 190)" stopOpacity="0" />
              </radialGradient>
            </defs>
            {hub && (
              <ellipse
                cx={hub.x}
                cy={hub.y}
                rx={140.75}
                ry={81}
                fill={`url(#${uid}-hub)`}
                style={animate ? { animation: "ui-agent-graph-fade 1.2s ease both" } : undefined}
              />
            )}
            {routes.map((r) => {
              const focus = hover ?? open?.id ?? null;
              const dim = focus !== null && r.edge.from !== focus && r.edge.to !== focus;
              const delay = Math.max(drawAt.get(r.edge.from) ?? 0, drawAt.get(r.edge.to) ?? 0);
              return (
                <path
                  key={r.edge.id}
                  d={r.d}
                  pathLength={1}
                  stroke="rgb(255 255 255 / 0.105)"
                  strokeWidth={1}
                  strokeDasharray={animate ? 1 : undefined}
                  className="transition-opacity duration-[320ms]"
                  style={{
                    opacity: dim ? 0.1 : 1,
                    animation: animate ? `ui-agent-graph-draw 0.56s ${EASE} ${delay.toFixed(2)}s backwards` : undefined,
                  }}
                />
              );
            })}
            {nodes.map((n) => {
              const lit = flash[n.id];
              if (!lit) return null;
              const t = TILE[n.kind];
              return (
                <rect
                  key={lit.key}
                  x={n.x - t.size / 2 - 2}
                  y={n.y - t.size / 2 - 2}
                  width={t.size + 4}
                  height={t.size + 4}
                  rx={t.radius + 2}
                  stroke={SIGNAL[lit.kind]}
                  strokeWidth={1.5}
                  style={{ animation: "ui-agent-graph-halo 0.4s ease both" }}
                />
              );
            })}
            {pulses.map((p) => {
              const r = routeById.get(p.edge);
              if (!r) return null;
              const kind = p.kind ?? "call";
              const reverse = p.reverse ?? kind === "answer";
              const seg = Math.min(30, r.length * 0.4);
              const from = reverse ? -r.length : seg;
              const to = reverse ? seg : -r.length;
              const common = {
                d: r.d,
                stroke: SIGNAL[kind],
                strokeLinecap: "round" as const,
                strokeDasharray: `${seg} ${r.length + seg}`,
                style: {
                  "--ag-from": `${from}px`,
                  "--ag-to": `${to}px`,
                  animation: `ui-agent-graph-pulse ${pulseDuration}s linear both`,
                } as CSSProperties,
              };
              return (
                <g key={p.key}>
                  <path {...common} strokeWidth={4} opacity={0.35} filter={`url(#${uid}-glow)`} />
                  <path {...common} strokeWidth={1.5} onAnimationEnd={() => arrive(p)} />
                </g>
              );
            })}
          </svg>

          {nodes.map((n) => {
            const t = TILE[n.kind];
            const lit = flash[n.id];
            const st = statusOf(n);
            const working = st === "working";
            const top = n.labelPosition === "top";
            const calls = nodeCalls[n.id] ?? 0;
            const act = activityOf(n);
            const name = `${n.label}, ${txt.kind[n.kind]}${st ? `, ${txt.status[st]}` : ""}${act ? `: ${act}` : ""}. ${txt.calls(calls)}`;
            const box = {
              width: t.size,
              height: t.size,
              borderRadius: t.radius,
            } as const;
            const faded =
              open !== undefined &&
              open.id !== n.id &&
              !edges.some((e) => (e.from === open.id && e.to === n.id) || (e.to === open.id && e.from === n.id));
            return (
              <div
                key={n.id}
                className="absolute size-0"
                style={{
                  left: n.x,
                  top: n.y,
                  animation: animate ? `ui-agent-graph-pop 0.56s ${EASE} ${((drawAt.get(n.id) ?? -0.26) + 0.26).toFixed(2)}s both` : undefined,
                }}
              >
                <div
                  className="absolute size-0"
                  style={{
                    opacity: faded ? 0.3 : undefined,
                    transition: "opacity 0.32s ease",
                  }}
                >
                  {working && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
                      style={{
                        ...box,
                        animation: "ui-agent-graph-breathe 2.6s ease-in-out infinite",
                      }}
                    />
                  )}
                  <button
                    type="button"
                    disabled={disabled}
                    data-agent-graph-node={`${uid}-${n.id}`}
                    aria-expanded={details ? open?.id === n.id : undefined}
                    aria-haspopup={details ? "dialog" : undefined}
                    onClick={() => {
                      onNodeSelect?.(n.id);
                      if (details) setSelected((s) => (s === n.id ? null : n.id));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape" && open?.id === n.id) {
                        e.preventDefault();
                        setSelected(null);
                      }
                    }}
                    onPointerEnter={() => setHover(n.id)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(n.id)}
                    onBlur={() => setHover(null)}
                    aria-label={name}
                    data-kind={n.kind}
                    className={cn(
                      "absolute left-0 top-0 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center outline-offset-4 transition-transform duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]",
                      "disabled:pointer-events-none disabled:opacity-50",
                      n.kind === "user"
                        ? "bg-white/[0.92] [box-shadow:0_1px_2px_rgb(0_0_0/0.16)] light:bg-[rgb(0_0_0/0.88)]"
                        : n.kind === "tool"
                          ? "bg-[#232326] [box-shadow:inset_0_0_0_999px_rgb(0_0_0/0),0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)] light:bg-[#fff] light:[box-shadow:inset_0_0_0_999px_rgb(0_0_0/0),0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.05)]"
                          : "bg-[#232326] [box-shadow:inset_0_0_0_999px_rgb(0_0_0/0),0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.4),0_4px_12px_-4px_rgb(0_0_0/0.5)] light:bg-[#fff] light:[box-shadow:inset_0_0_0_999px_rgb(0_0_0/0),0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_rgb(0_0_0/0.06),0_4px_12px_-4px_rgb(0_0_0/0.12)]",
                    )}
                    style={{
                      ...box,
                      transform: open?.id === n.id ? "scale(1.06)" : undefined,
                    }}
                  >
                    <span className="flex items-center justify-center [&>svg]:size-full" style={{ width: t.icon, height: t.icon }}>
                      {n.icon}
                    </span>
                  </button>
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 p-px"
                    style={{
                      ...box,
                      background: `conic-gradient(from var(--ui-agent-graph-a), transparent 0deg, ${working ? "rgb(79 176 254 / 0.9)" : "rgb(255 255 255 / 0.06)"} 90deg, transparent 180deg)`,
                      mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
                      WebkitMask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
                      animation: "ui-agent-graph-turn 1.2s linear infinite",
                    }}
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute left-0 flex -translate-x-1/2 flex-col items-center whitespace-nowrap rounded-[5px] bg-card px-[5px] text-center",
                      top && "-translate-y-full",
                    )}
                    style={{
                      top: top ? -(t.size / 2 + t.gap) : t.size / 2 + t.gap,
                      boxShadow: "0 0 6px 2px var(--color-card)",
                    }}
                  >
                    <span className={cn("text-[12px] leading-4", n.kind === "tool" || n.kind === "user" ? "text-fg-soft" : "font-medium text-white")}>
                      {n.label}
                    </span>
                    {n.sublabel && <span className="text-[11px] leading-[14px] text-white/50 light:text-black/60">{n.sublabel}</span>}
                  </span>
                </div>
              </div>
            );
          })}
          {open && (
            <NodeDetails
              key={open.id}
              ref={popRef}
              node={open}
              nodes={nodes}
              edges={edges}
              byId={byId}
              canvas={{ width, height: height - legendH }}
              status={statusOf(open)}
              activity={activityOf(open)}
              calls={nodeCalls[open.id] ?? 0}
              cost={(open.cost ?? 0) + (spend[open.id] ?? 0)}
              entries={log[open.id] ?? []}
              formatCost={formatCost}
              txt={txt}
              onClose={() => closeTo(open.id)}
            />
          )}
        </div>

        {legend.length > 0 && (
          <ul className="flex items-start justify-center gap-3.5 text-[11px] leading-[14px] text-white/50 light:text-black/60" style={{ height: legendH }}>
            {legend.map((l) => (
              <li key={l.kind} className="flex h-4 items-center gap-1.5">
                <svg width="20" height="8" viewBox="0 0 20 8" fill="none" aria-hidden>
                  <defs>
                    <linearGradient id={`${uid}-leg-${l.kind}`}>
                      <stop offset="0" stopColor={SIGNAL[l.kind]} />
                      <stop offset="1" stopColor={SIGNAL[l.kind]} stopOpacity="0.6" />
                    </linearGradient>
                  </defs>
                  <path d="M0 4H20" stroke={`url(#${uid}-leg-${l.kind})`} strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                {l.label}
              </li>
            ))}
          </ul>
        )}
      </div>
      <ul className="sr-only text-[13px] text-fg-soft" aria-live="polite">
        {reported.map((n) => (
          <li key={n.id}>{txt.live(describe(n), callsOf(n), formatCost((n.cost ?? 0) + (spend[n.id] ?? 0)))}</li>
        ))}
      </ul>
    </section>
  );
}

interface NodeDetailsProps {
  ref: Ref<HTMLDivElement>;
  node: AgentGraphNode;
  nodes: AgentGraphNode[];
  edges: AgentGraphEdge[];
  byId: Map<string, AgentGraphNode>;
  canvas: { width: number; height: number };
  status?: "working" | "idle";
  activity?: string;
  calls: number;
  cost: number;
  entries: CallEntry[];
  formatCost: (c: number) => string;
  txt: AgentGraphLabels;
  onClose: () => void;
}

function NodeDetails({ ref, node, nodes, edges, byId, canvas, status, activity, calls, cost, entries, formatCost, txt, onClose }: NodeDetailsProps) {
  const box = useRef<HTMLDivElement | null>(null);
  const [h, setH] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    setH(el.offsetHeight);
    return () => ro.disconnect();
  }, []);
  const agent = node.kind === "agent" || node.kind === "orchestrator";
  const half = TILE[node.kind].size / 2;
  const left = node.x >= canvas.width / 2 ? node.x - half - POP_GAP - POP_W : node.x + half + POP_GAP;
  const top = Math.max(8, Math.min(canvas.height - 8 - h, node.y - h / 2));
  const users = nodes
    .filter(
      (m) =>
        (m.kind === "agent" || m.kind === "orchestrator") &&
        edges.some((e) => (e.from === m.id && e.to === node.id) || (e.to === m.id && e.from === node.id)),
    )
    .map((m) => m.label);
  const line = agent ? activity : node.kind === "tool" ? (users.length > 0 ? txt.usedBy(users) : undefined) : node.activity;
  const sub = node.detail ?? node.sublabel;
  return (
    <div
      ref={(el) => {
        box.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) (ref as { current: HTMLDivElement | null }).current = el;
      }}
      role="dialog"
      aria-label={node.label}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
      className="absolute z-10 flex flex-col gap-2.5 rounded-[10px] bg-[#232326] p-2.5 shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] light:bg-[#fff] light:shadow-[0_0_0_0.5px_rgb(0_0_0/0.08),0_12px_28px_-10px_rgb(0_0_0/0.18)] animate-[ui-agent-graph-rise_0.2s_cubic-bezier(0.32,0.72,0.24,1)_both]"
      style={{ left, top, width: POP_W, visibility: h ? undefined : "hidden" }}
    >
      <div className="flex h-[30px] items-center gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#232326] ring-card light:bg-[#fff]">
          <span className={cn("flex size-3.5 items-center justify-center [&>svg]:size-full", node.kind === "user" && "text-fg-soft")}>
            {node.kind === "user" ? <Dot /> : node.icon}
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[13px] font-medium leading-4 text-white">{node.label}</span>
          {sub && <span className="truncate text-[11px] leading-[14px] text-white/50 light:text-black/60">{sub}</span>}
        </span>
        {agent && status && (
          <span
            className={cn(
              "shrink-0 rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium leading-[14px]",
              status === "working" ? "bg-[#0077ff]/23 text-[#70b8ff] light:text-[#0a66c2]" : "bg-fill text-fg-soft",
            )}
          >
            {txt.badge[status]}
          </span>
        )}
        <button
          type="button"
          aria-label={txt.close}
          onClick={onClose}
          className="-ml-0.5 -mr-[3px] flex size-6 shrink-0 items-center justify-center rounded-[6px] text-white/50 outline-none transition-colors hover:text-fg focus-visible:ring-2 focus-visible:ring-[#4fb0fe]"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
            <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {line && <p className="text-[12px] leading-4 text-fg-soft">{line}</p>}
      {entries.length > 0 && (
        <ul aria-label={txt.latestCalls} className="border-y border-white/8 [&>li+li]:border-t [&>li+li]:border-white/8">
          {entries.map((c) => {
            const peer = byId.get(c.peer);
            return (
              <li key={`${c.key}-${c.dir}`} className="flex h-7 items-center gap-1.5 text-[12px] leading-[15px]">
                <span className="relative flex size-3 shrink-0 items-center justify-center text-white/28">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden className="text-white/33">
                    <path
                      d={c.dir === "to" ? "M2.5 6h7M6.5 3l3 3-3 3" : "M9.5 6h-7M5.5 3l-3 3 3 3"}
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="sr-only">{txt.direction[c.dir]}</span>
                </span>
                <span className="flex size-4 shrink-0 items-center justify-center">
                  <span
                    className={cn(
                      "flex items-center justify-center [&>svg]:size-full",
                      peer?.kind === "user" ? "size-1.5 text-fg-soft" : "size-[13px]",
                    )}
                  >
                    {peer?.kind === "user" ? <Dot /> : peer?.icon}
                  </span>
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium text-fg">{peer?.label ?? c.peer}</span>
                  {c.label && <span className="text-white/50 light:text-black/60">{` · ${c.label}`}</span>}
                </span>
                <SignalIcon kind={c.kind} small={peer?.kind === "tool"} />
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex h-4 items-center gap-2 text-[12px] leading-[15px] tabular-nums">
        {agent && <span className="font-medium text-fg">{formatCost(cost)}</span>}
        <span className="text-white/50 light:text-black/60">{txt.calls(calls)}</span>
      </div>
    </div>
  );
}

const Dot = () => (
  <svg width="6" height="6" viewBox="0 0 6 6" aria-hidden>
    <circle cx="3" cy="3" r="3" fill="currentColor" />
  </svg>
);

function SignalIcon({ kind, small }: { kind: AgentGraphSignal; small?: boolean }) {
  const s = small ? 12 : 13.5;
  return (
    <svg width={s} height={s} viewBox="0 0 14 14" fill="none" aria-hidden className={cn("shrink-0", SIGNAL_TEXT[kind])}>
      {kind === "answer" ? (
        <path d="M3 7.5l2.5 2.5L11 4.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <>
          <path d="M4.5 9.5l5-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M5 4.5h4.5V9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

function Stat({ value, unit }: { value: number; unit: string }) {
  return (
    <span>
      <b className="font-medium text-fg">{value}</b> {unit}
    </span>
  );
}
