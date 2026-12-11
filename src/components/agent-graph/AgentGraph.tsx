import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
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
  legend: { call: "Call", answer: "Answer", "needs-you": "Needs you", failed: "Failed" },
};

const TILE: Record<AgentGraphNodeKind, { size: number; radius: number; icon: number }> = {
  orchestrator: { size: 56, radius: 15, icon: 27 },
  agent: { size: 46, radius: 13, icon: 21 },
  tool: { size: 34, radius: 9, icon: 17 },
  user: { size: 34, radius: 9, icon: 17 },
};

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/* Keyframes live with the component: CSS animations keep running when the tab is throttled. */
const KEYFRAMES = `
@keyframes ag-node-in { from { opacity: 0; scale: 0.3; } to { opacity: 1; scale: 1; } }
@keyframes ag-glow-in { from { opacity: 0; scale: 0.6; } to { opacity: 1; scale: 1; } }
@keyframes ag-edge-in { from { stroke-dashoffset: 1; opacity: 0; } to { stroke-dashoffset: 0; opacity: 1; } }
@keyframes ag-pulse { from { stroke-dashoffset: var(--ag-from); } to { stroke-dashoffset: var(--ag-to); } }
@keyframes ag-halo { 0% { opacity: 0; scale: 0.9; } 30%, 65% { opacity: 1; scale: 1; } 100% { opacity: 0; scale: 1; } }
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
  const p1 = { x: c.x + Math.sign(s.x - c.x) * r, y: c.y + Math.sign(s.y - c.y) * r };
  const p2 = { x: c.x + Math.sign(t.x - c.x) * r, y: c.y + Math.sign(t.y - c.y) * r };
  return { d: `M${s.x} ${s.y}L${p1.x} ${p1.y}Q${c.x} ${c.y} ${p2.x} ${p2.y}L${t.x} ${t.y}`, length: length - 0.86 * r };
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
  onPulse,
  labels: labelOverrides,
  className,
  ...rest
}: AgentGraphProps) {
  const txt: AgentGraphLabels = { ...defaultLabels, ...labelOverrides };
  const title = titleProp ?? txt.title;
  const legend: AgentGraphLegendItem[] = legendProp ?? (["call", "answer", "needs-you", "failed"] as const).map((kind) => ({ kind, label: txt.legend[kind] }));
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

  const [pulses, setPulses] = useState<LivePulse[]>([]);
  const [flash, setFlash] = useState<Record<string, { key: number; kind: AgentGraphSignal }>>({});
  const [stats, setStats] = useState({ calls: initialCalls, cost: initialCost });
  const step = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => setStats({ calls: initialCalls, cost: initialCost }), [initialCalls, initialCost]);

  useEffect(() => {
    if (!animate || disabled || activity.length === 0) return;
    let id = 0;
    const start = window.setTimeout(() => {
      const fire = () => {
        const p = activity[step.current % activity.length];
        const key = step.current++;
        setPulses((list) => [...list, { ...p, key }]);
        setStats((s) => ({ calls: s.calls + 1, cost: s.cost + (p.cost ?? costPerCall) }));
      };
      fire();
      id = window.setInterval(fire, interval);
    }, 1000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(id);
    };
  }, [animate, disabled, activity, interval, costPerCall]);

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
  const maxDist = hub ? Math.max(1, ...nodes.map((n) => Math.hypot(n.x - hub.x, n.y - hub.y))) : 1;
  const delayOf = (n: AgentGraphNode) => (hub ? (Math.hypot(n.x - hub.x, n.y - hub.y) / maxDist) * 0.55 : 0);

  return (
    <section {...rest} ref={fit.ref} className={cn("flex flex-col gap-4", className)} style={{ width, ...rest.style, ...fit.style }} aria-label={title}>
      <style>{KEYFRAMES}</style>
      <header className="flex h-5 items-center gap-2.5">
        <span className="flex size-4 shrink-0 items-center justify-center">{icon ?? <GraphIcon />}</span>
        <h3 className="text-[0.8125rem] font-medium text-fg">{title}</h3>
        <dl className="ml-auto flex items-center gap-3 text-[0.75rem] tabular-nums text-subtle" aria-live="off">
          <Stat value={agents} unit={txt.agents} />
          <Stat value={tools} unit={txt.tools} />
          <Stat value={stats.calls} unit={txt.callsPerMinute} />
          <div className="ml-1.5 font-medium text-fg-soft">
            <dt className="sr-only">{txt.cost}</dt>
            <dd>{formatCost(stats.cost)}</dd>
          </div>
        </dl>
      </header>

      <div
        className="relative overflow-hidden rounded-xl border border-line bg-[#1d1d1f]"
        style={{ width, height }}
        aria-disabled={disabled || undefined}
      >
        {/* Orchestrator glow */}
        {hub && (
          <div
            aria-hidden
            className="pointer-events-none absolute size-[18.75rem] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: hub.x,
              top: hub.y,
              background: "radial-gradient(closest-side, rgb(56 120 190 / 0.2), rgb(56 120 190 / 0.07) 55%, transparent)",
              animation: animate ? `ag-glow-in 0.8s ${EASE} both` : undefined,
            }}
          />
        )}

        <svg className="absolute inset-0" width={width} height={height} fill="none" aria-hidden>
          <defs>
            <filter id={`${uid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.200" />
            </filter>
          </defs>
          {routes.map((r) => (
            <path
              key={r.edge.id}
              d={r.d}
              pathLength={1}
              stroke="rgb(255 255 255 / 0.105)"
              strokeWidth={1}
              strokeDasharray={animate ? 1 : undefined}
              style={animate ? { animation: `ag-edge-in 0.8s ${EASE} 0.1s both` } : undefined}
            />
          ))}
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
                animation: `ag-pulse ${pulseDuration}s linear both`,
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

        <ul className="contents">
          {nodes.map((n) => {
            const t = TILE[n.kind];
            const lit = flash[n.id];
            const top = n.labelPosition === "top";
            return (
              <li
                key={n.id}
                className="absolute"
                style={{
                  left: n.x,
                  top: n.y,
                  animation: animate ? `ag-node-in 0.55s ${EASE} ${delayOf(n).toFixed(2)}s both` : undefined,
                }}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onNodeSelect?.(n.id)}
                  aria-label={n.sublabel ? `${n.label}, ${n.sublabel}` : n.label}
                  data-kind={n.kind}
                  data-active={lit ? "" : undefined}
                  className={cn(
                    "group absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center border outline-offset-4",
                    "transition-[background-color,border-color,transform] duration-150 ease-out-quint active:scale-[0.96]",
                    "disabled:pointer-events-none disabled:opacity-50",
                    n.kind === "user"
                      ? "border-transparent bg-[#f1f1f1] shadow-button hover:bg-white"
                      : "border-white/[0.06] bg-[#252527] shadow-[0_1px_2px_rgb(0_0_0/0.35)] hover:border-white/15 hover:bg-hover",
                  )}
                  style={{ width: t.size, height: t.size, borderRadius: t.radius }}
                >
                  {lit && (
                      <span
                        key={lit.key}
                        aria-hidden
                        className="pointer-events-none absolute border"
                        style={{
                          inset: n.kind === "tool" || n.kind === "user" ? -6 : -8,
                          borderRadius: t.radius + 7,
                          borderColor: `${SIGNAL[lit.kind]}73`,
                          background: `${SIGNAL[lit.kind]}1f`,
                          animation: `ag-halo 0.75s ease-out both`,
                        }}
                      />
                  )}
                  <span
                    className="relative flex items-center justify-center [&>svg]:size-full"
                    style={{ width: t.icon, height: t.icon }}
                  >
                    {n.icon}
                  </span>
                </button>
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute left-0 flex -translate-x-1/2 flex-col items-center whitespace-nowrap rounded-sm bg-[#1d1d1f]/90 px-1 text-center",
                    top && "-translate-y-full",
                  )}
                  style={{ top: top ? -(t.size / 2 + 5) : t.size / 2 + 5 }}
                >
                  <span
                    className={cn(
                      "text-[0.8125rem] leading-4",
                      n.kind === "tool" || n.kind === "user" ? "text-muted" : "font-medium text-fg",
                    )}
                  >
                    {n.label}
                  </span>
                  {n.sublabel && <span className="text-[0.75rem] leading-[0.9375rem] text-subtle">{n.sublabel}</span>}
                </span>
              </li>
            );
          })}
        </ul>

        {legend.length > 0 && (
          <ul className="absolute inset-x-0 bottom-[0.625rem] flex items-center justify-center gap-[1.125rem] text-[0.71875rem] leading-4 text-subtle">
            {legend.map((l) => (
              <li key={l.kind} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="h-[1.5px] w-4 rounded-full"
                  style={{ background: `linear-gradient(90deg, ${SIGNAL[l.kind]}, ${SIGNAL[l.kind]}99)` }}
                />
                {l.label}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Stat({ value, unit }: { value: number; unit: string }) {
  return (
    <div className="flex items-baseline gap-1">
      <dd className="font-medium text-fg-soft">{value}</dd>
      <dt>{unit}</dt>
    </div>
  );
}
