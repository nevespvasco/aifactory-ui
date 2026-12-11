import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { ArrowRightLeft, Lock, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export type ThreatModelRisk = "danger" | "warning";
/** Control on a data flow: an encrypted / authenticated hop, or a flagged risk. */
export type ThreatModelGuard = "lock" | ThreatModelRisk;

export interface ThreatModelTag {
  /** Chip text. */
  label: string;
  /** `pii` renders the blue personal-data chip. */
  tone?: "default" | "pii";
}

export interface ThreatModelNode {
  /** Stable id, referenced by edges. */
  id: string;
  /** Component name. */
  title: string;
  /** Secondary line (kind, vendor role). */
  subtitle?: string;
  /** Mark in the 24px tile (avatar, vendor glyph, lucide icon). */
  icon?: ReactNode;
  /** Chips in the footer (data classes, region, compliance). */
  tags?: ThreatModelTag[];
  /** Number of data flows, shown at the right of the footer. */
  flows?: number;
  /** Open findings; replaces the flow count with a coloured pill. */
  findings?: { count: number; tone: ThreatModelRisk };
}

export interface ThreatModelColumn {
  /** Stable id. */
  id: string;
  /** Trust boundary label; when set the column is drawn as a boundary box. */
  label?: string;
  /** Nodes by row; `null` leaves a row empty. */
  nodes: (ThreatModelNode | null)[];
}

export interface ThreatModelEdge {
  /** Stable id, referenced by `flow`. */
  id: string;
  /** Source node id. */
  from: string;
  /** Target node id. */
  to: string;
  /** Badge on the hop. Risk guards highlight in their colour when traced. */
  guard?: ThreatModelGuard;
  /** Accessible description of the hop / guard. */
  label?: string;
}

export interface ThreatModelProps {
  /** Columns left to right; labelled columns are trust boundaries. */
  columns: ThreatModelColumn[];
  /** Data flows between nodes. */
  edges: ThreatModelEdge[];
  /** Edge ids traced in order when `autoPlay` is on. */
  flow?: string[];
  /** Loops the `flow` trace: each hop lights, then its target node glows. */
  autoPlay?: boolean;
  /** Duration of one hop of the trace, ms. */
  stepMs?: number;
  /** Called when a node is pressed. */
  onNodeClick?: (id: string) => void;
  /** Called when an edge badge is pressed. */
  onEdgeClick?: (id: string) => void;
  /** Accessible name of the diagram. */
  label?: string;
  className?: string;
}

const NODE_W = 166;
const NODE_H = 68;
const SLOT_W = 190;
const COL_GAP = 90;
const PAD_X = 12;
const TOP = 35;
const ROW = 112;
const R = 8;

const LINE = "#355a7c";
const LIT: Record<"info" | ThreatModelRisk, string> = { info: "#5ea6ea", danger: "#e0705f", warning: "#e2b46c" };

interface Placed { node: ThreatModelNode; x: number; y: number; col: number; row: number }

function route(a: Placed, b: Placed) {
  if (a.col === b.col) {
    const x = a.x + NODE_W / 2;
    const down = b.row > a.row;
    const y1 = down ? a.y + NODE_H : a.y, y2 = down ? b.y : b.y + NODE_H;
    return { d: `M${x} ${y1}V${y2}`, p1: [x, y1], p2: [x, y2], badge: [x, (y1 + y2) / 2] };
  }
  const right = b.col > a.col;
  const x1 = right ? a.x + NODE_W : a.x, x2 = right ? b.x : b.x + NODE_W;
  const y1 = a.y + NODE_H / 2, y2 = b.y + NODE_H / 2;
  const bus = (x1 + x2) / 2;
  if (y1 === y2) return { d: `M${x1} ${y1}H${x2}`, p1: [x1, y1], p2: [x2, y2], badge: [bus, y1] };
  const sx = right ? 1 : -1, sy = y2 > y1 ? 1 : -1;
  const d =
    `M${x1} ${y1}H${bus - sx * R}Q${bus} ${y1} ${bus} ${y1 + sy * R}` +
    `V${y2 - sy * R}Q${bus} ${y2} ${bus + sx * R} ${y2}H${x2}`;
  return { d, p1: [x1, y1], p2: [x2, y2], badge: [bus, (y1 + y2) / 2] };
}

const chip = "inline-flex h-[1.125rem] shrink-0 items-center whitespace-nowrap rounded-[0.3125rem] border px-[0.3125rem] text-[0.625rem] leading-none";

function NodeCard({
  p,
  glow,
  onClick,
}: {
  p: Placed;
  glow: "info" | ThreatModelRisk | null;
  onClick?: (id: string) => void;
}) {
  const { node } = p;
  const Comp = onClick ? "button" : "div";
  const last = useRef(glow);
  if (glow) last.current = glow;
  const tone = glow ?? last.current;
  const bg =
    tone === "info"
      ? "linear-gradient(95deg, rgb(94 166 234 / 0.03) 20%, rgb(94 166 234 / 0.2))"
      : tone
        ? `radial-gradient(130% 160% at 10% 0%, ${tone === "danger" ? "rgb(224 112 95 / 0.24)" : "rgb(226 180 108 / 0.2)"}, rgb(224 112 95 / 0.07))`
        : undefined;
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick ? () => onClick(node.id) : undefined}
            className={cn(
        "absolute flex flex-col rounded-xl border border-line bg-[#1c1c1e] text-left shadow-[0_2px_8px_rgb(0_0_0/0.25)]",
        "transition-[background-color,border-color,box-shadow] duration-500 ease-out-quint",
        glow && "border-line-strong shadow-[0_4px_18px_rgb(0_0_0/0.35)]",
        onClick && "cursor-pointer hover:bg-[#222224] hover:border-line-strong",
      )}
      style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-500 ease-out-quint"
        style={{ background: bg, opacity: glow ? 1 : 0, transitionDelay: glow ? "350ms" : "0ms" }}
      />
      <span className="relative flex h-10 shrink-0 items-start gap-2 px-[0.5625rem] pt-2.5">
        <span
          aria-hidden
          className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-md bg-[#252527] text-muted [&_svg]:size-3.5 [&_svg]:stroke-[1.75]"
        >
          {node.icon}
        </span>
        <span className="mt-[0.5px] flex min-w-0 flex-col">
          <span className="truncate text-[0.65625rem] font-medium leading-[0.8125rem] text-fg">{node.title}</span>
          {node.subtitle && (
            <span className="truncate text-[0.625rem] leading-[0.8125rem] text-muted">{node.subtitle}</span>
          )}
        </span>
      </span>
      <span className="relative mx-1 flex h-6 items-center gap-[0.1875rem] rounded-lg border border-line bg-[#232325] px-[0.1875rem]">
        {node.tags?.map((t) => (
          <span
            key={t.label}
            className={cn(
              chip,
              t.tone === "pii"
                ? "border-transparent bg-[#1f3247] font-medium text-[#6aa6e8]"
                : "border-line bg-[#1c1c1e] text-fg-soft",
            )}
          >
            {t.label}
          </span>
        ))}
        <span className={cn("ml-auto", node.findings ? "pr-px" : "pr-1")}>
          {node.findings ? (
            <span
              className={cn(
                chip,
                "gap-[0.1875rem] border-transparent px-1 [&_svg]:size-[0.6875rem] [&_svg]:stroke-[1.75]",
                node.findings.tone === "danger" ? "bg-danger-bg text-danger" : "bg-warning-bg text-warning",
              )}
              aria-label={`${node.findings.count} finding${node.findings.count === 1 ? "" : "s"}`}
            >
              <TriangleAlert aria-hidden />
              {node.findings.count}
            </span>
          ) : node.flows != null ? (
            <span
              className="inline-flex items-center gap-1.5 text-[0.65625rem] text-muted [&_svg]:size-[0.6875rem] [&_svg]:stroke-[1.75]"
              aria-label={`${node.flows} data flow${node.flows === 1 ? "" : "s"}`}
            >
              <ArrowRightLeft aria-hidden />
              {node.flows}
            </span>
          ) : null}
        </span>
      </span>
    </Comp>
  );
}

/** Data-flow threat model: trust boundaries, components, guarded hops, with an animated trace through the flows. */
export function ThreatModel({
  columns,
  edges,
  flow = [],
  autoPlay = false,
  stepMs = 1500,
  onNodeClick,
  onEdgeClick,
  label = "Threat model",
  className,
}: ThreatModelProps) {
  const reduce = useReducedMotion();
  const playing = autoPlay && !reduce && flow.length > 0;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!playing) return;
    setTick(0);
    const t = setInterval(() => setTick((n) => n + 1), stepMs);
    return () => clearInterval(t);
  }, [playing, stepMs, flow.length]);

  const placed = useMemo(() => {
    const m = new Map<string, Placed>();
    columns.forEach((c, col) =>
      c.nodes.forEach((node, row) => {
        if (node) m.set(node.id, { node, col, row, x: col * (SLOT_W + COL_GAP) + PAD_X, y: TOP + row * ROW });
      }),
    );
    return m;
  }, [columns]);

  const rows = Math.max(1, ...columns.map((c) => c.nodes.length));
  const width = columns.length * SLOT_W + (columns.length - 1) * COL_GAP;
  const height = TOP + (rows - 1) * ROW + NODE_H + 12;
  const fit = useFitScale<HTMLDivElement>(width);

  const routed = useMemo(
    () =>
      edges.flatMap((e) => {
        const a = placed.get(e.from), b = placed.get(e.to);
        return a && b ? [{ edge: e, ...route(a, b) }] : [];
      }),
    [edges, placed],
  );

  const activeId = playing ? flow[tick % flow.length] : undefined;
  const active = routed.find((r) => r.edge.id === activeId);
  const activeTone: "info" | ThreatModelRisk =
    active?.edge.guard === "danger" || active?.edge.guard === "warning" ? active.edge.guard : "info";

  const ports = useMemo(() => {
    const m = new Map<string, { x: number; y: number; nodes: string[] }>();
    routed.forEach((r) =>
      [
        [r.p1, r.edge.from],
        [r.p2, r.edge.to],
      ].forEach(([p, id]) => {
        const [x, y] = p as number[];
        const k = `${x},${y}`;
        const v = m.get(k) ?? { x, y, nodes: [] };
        v.nodes.push(id as string);
        m.set(k, v);
      }),
    );
    return [...m.values()];
  }, [routed]);

  const litPorts = active ? new Set([`${active.p1.join(",")}`, `${active.p2.join(",")}`]) : new Set<string>();

  return (
    <div
      role="figure"
      aria-label={label}
      ref={fit.ref}
      className={cn("relative max-w-full shrink-0", className)}
      style={{ width, height, ...fit.style }}
    >
      <style>{"@keyframes tm-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}"}</style>
      {columns.map((c, i) =>
        c.label ? (
          <div
            key={c.id}
            className="absolute rounded-2xl border border-line bg-[#242426]"
            style={{ left: i * (SLOT_W + COL_GAP), top: 0, width: SLOT_W, height }}
          >
            <span className="absolute left-2 top-2 inline-flex h-4 items-center rounded-[0.3125rem] border border-line-strong px-[0.3125rem] text-[0.59375rem] leading-none text-fg-soft">
              {c.label}
            </span>
          </div>
        ) : null,
      )}

      <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={height} fill="none">
        {routed.map((r) => (
          <path key={r.edge.id} d={r.d} stroke={LINE} strokeWidth={1.25} />
        ))}
        {routed
          .filter((r) => flow.includes(r.edge.id))
          .map((r) => {
            const on = r === active;
            const tone = r.edge.guard === "danger" || r.edge.guard === "warning" ? r.edge.guard : "info";
            return (
              <g key={r.edge.id} style={{ opacity: on ? 1 : 0, transition: "opacity 350ms" }}>
                {[4, 1.5].map((w) => (
                  <path
                    key={on ? `${w}-${tick}` : w}
                    d={r.d}
                    pathLength={1}
                    strokeDasharray="1 1"
                    stroke={LIT[tone]}
                    strokeWidth={w}
                    strokeOpacity={w > 2 ? 0.25 : 1}
                    style={{
                      filter: w > 2 ? "blur(2px)" : undefined,
                      animation: on ? "tm-draw 500ms cubic-bezier(0.22,1,0.36,1) both" : undefined,
                    }}
                  />
                ))}
              </g>
            );
          })}
      </svg>

      {[...placed.values()].map((p) => (
        <NodeCard
          key={p.node.id}
          p={p}
          glow={active && active.edge.to === p.node.id ? activeTone : null}
          onClick={onNodeClick}
        />
      ))}

      <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={height} fill="none">
        {ports.map((p) => {
          const lit = litPorts.has(`${p.x},${p.y}`);
          return (
            <circle
              key={`${p.x},${p.y}`}
              cx={p.x}
              cy={p.y}
              r={3}
              fill="#1f1f21"
              stroke={lit ? LIT[activeTone] : "#4a7ba6"}
              strokeWidth={1.25}
              style={{ transition: "stroke 300ms" }}
            />
          );
        })}
      </svg>

      {routed.map((r) => {
        if (!r.edge.guard) return null;
        const g = r.edge.guard;
        const lit = active?.edge.id === r.edge.id;
        const Icon = g === "lock" ? Lock : TriangleAlert;
        const tone =
          g === "danger"
            ? "bg-[#4a2b29] text-danger"
            : g === "warning"
              ? "bg-[#45361f] text-warning"
              : lit
                ? "bg-[#1f3a56] text-[#7fb8f2]"
                : "bg-[#2c2c2f] text-muted";
        const Comp = onEdgeClick ? "button" : "span";
        return (
          <Comp
            key={r.edge.id}
            type={onEdgeClick ? "button" : undefined}
            onClick={onEdgeClick ? () => onEdgeClick(r.edge.id) : undefined}
            title={r.edge.label}
            aria-label={r.edge.label ?? (g === "lock" ? "Encrypted" : `${g} risk`)}
            className={cn(
              "absolute grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md",
              "transition-[background-color,color,box-shadow] delay-200 duration-300 [&_svg]:size-3 [&_svg]:stroke-[1.75]",
              tone,
              lit && (g === "lock" ? "shadow-[0_0_10px_rgb(94_166_234/0.25)]" : "shadow-[0_0_10px_rgb(224_112_95/0.3)]"),
              onEdgeClick && "cursor-pointer hover:brightness-125",
            )}
            style={{ left: r.badge[0], top: r.badge[1] }}
          >
            <Icon aria-hidden />
          </Comp>
        );
      })}
    </div>
  );
}
