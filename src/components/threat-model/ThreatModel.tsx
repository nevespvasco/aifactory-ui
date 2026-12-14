import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Eye, Lock, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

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
  /** Number of data flows, shown at the right of the footer. Defaults to the number of edges touching the node. */
  flows?: number;
  /** Open findings; replaces the flow count with a coloured pill. */
  findings?: { count: number; tone: ThreatModelRisk };
  /** Kind shown in the details panel and in the accessible name ("Person", "Agent", "Data store", "Service"). */
  kind?: string;
  /** How the node relates to personal data in the details panel ("Its own", "Receives it", "None"). */
  personalData?: string;
  /** Fact shown in the details panel; defaults to the first plain tag. */
  facts?: string;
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
  /** Badge on the hop. Risk guards highlight in their colour. */
  guard?: ThreatModelGuard;
  /** Short name of the flow ("Chat message"). Used in the accessible name, the live caption and the panels. */
  name?: string;
  /** Accessible description of the hop / guard; the badge tooltip. */
  label?: string;
  /** Class of data carried, shown as the pill of the details panel ("Personal data", "Internal"). */
  dataClass?: string;
  /** Boundary crossing in the details panel: one string, or `[from, to]` drawn with an arrow. */
  crossing?: string | [string, string];
  /** Protection row of the details panel ("In transit"). */
  protection?: string;
  /** Handling row of the details panel ("Sent as is"). */
  handling?: string;
}

export interface ThreatModelLabels {
  /** Name of the group; receives the busiest node's title. */
  flowsOf: (name: string) => string;
  /** Accessible name of a node button. */
  node: (title: string, kind: string | undefined, flows: number, risks: number) => string;
  /** Accessible name of an edge badge. */
  edge: (name: string, from: string, to: string, risk: ThreatModelRisk | undefined) => string;
  /** Live caption for the traced flow. */
  trace: (name: string, from: string, to: string) => string;
  /** Risk words used in the edge name. */
  risk: Record<ThreatModelRisk, string>;
  from: string;
  to: string;
  boundary: string;
  /** Boundary of a node that sits in no labelled column. */
  outside: string;
  personalData: string;
  facts: string;
  protection: string;
  handling: string;
  /** Name of an edge that has none. */
  flow: string;
}

const DEFAULT_LABELS: ThreatModelLabels = {
  flowsOf: (n) => `Data flows of ${n}`,
  node: (t, k, f, r) =>
    [t, k, `${f} flow${f === 1 ? "" : "s"}`, r ? `${r} open risk${r === 1 ? "" : "s"}` : ""].filter(Boolean).join(", "),
  edge: (n, a, b, risk) => `${n} from ${a} to ${b}${risk ? `, ${risk === "danger" ? "high" : "medium"} risk` : ""}`,
  trace: (n, a, b) => `${n}: ${a} to ${b}`,
  risk: { danger: "high risk", warning: "medium risk" },
  from: "from",
  to: "to",
  boundary: "Boundary",
  outside: "Outside",
  personalData: "Personal data",
  facts: "Facts",
  protection: "Protection",
  handling: "Handling",
  flow: "Flow",
};

/** What is open in the details panel: a node card or a flow badge. */
export type ThreatModelSelection = { kind: "node" | "edge"; id: string } | null;

export interface ThreatModelProps {
  /** Columns left to right; labelled columns are trust boundaries. */
  columns: ThreatModelColumn[];
  /** Data flows between nodes. */
  edges: ThreatModelEdge[];
  /** Edge ids traced in order when `autoPlay` is on. */
  flow?: string[];
  /** Loops the `flow` trace: each hop lights, then the next. */
  autoPlay?: boolean;
  /** Duration of one hop of the trace, ms. */
  stepMs?: number;
  /** Called when a node is pressed. */
  onNodeClick?: (id: string) => void;
  /** Called when an edge badge is pressed. */
  onEdgeClick?: (id: string) => void;
  /** Open details panel (controlled). `null` closes it. */
  selected?: ThreatModelSelection;
  /** Initially open panel when uncontrolled. */
  defaultSelected?: ThreatModelSelection;
  /** Called when the panel opens, switches or closes. */
  onSelectedChange?: (selected: ThreatModelSelection) => void;
  /** Texts and accessible names, for translation. */
  labels?: Partial<ThreatModelLabels>;
  /** Accessible name of the diagram; defaults to `labels.flowsOf(busiest node)`. */
  label?: string;
  className?: string;
}

const NODE_W = 168;
const NODE_H = 69;
const SLOT_W = 191;
const SLOT_PITCH = 280;
const SLOT_X = 1.5;
const NODE_IN = 11.5;
const TOP = 36;
const ROW = 112;
const R = 8;
const PANEL_W = 247;
const PZ = 14 / 17;

interface Placed { node: ThreatModelNode; x: number; y: number; col: number; row: number; boundary?: string }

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

const chip =
  "relative -top-px inline-flex h-[15px] shrink-0 items-center whitespace-nowrap rounded-[4px] px-[5px] text-[9.05px] font-medium leading-[11px] tabular-nums";
const chipPlain = "bg-surface text-fg-soft [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08)]";

const stroke = {
  info: "stroke-[#4fb0fe] light:stroke-[#0070d6]",
  danger: "stroke-[#ff8a7a] light:stroke-[#c4320a]",
  warning: "stroke-[#ffb35c] light:stroke-[#b25e00]",
};
const strokeSoft = {
  info: "stroke-[#4fb0fe]/32 light:stroke-[#0070d6]/32",
  danger: "stroke-[#ff8a7a]/32 light:stroke-[#c4320a]/32",
  warning: "stroke-[#ffb35c]/32 light:stroke-[#b25e00]/32",
};
const strokeLit = {
  info: "stroke-[#4fb0fe]/55 light:stroke-[#0070d6]/55",
  danger: "stroke-[#ff8a7a]/55 light:stroke-[#c4320a]/55",
  warning: "stroke-[#ffb35c]/55 light:stroke-[#b25e00]/55",
};
const strokePort = "stroke-[#4fb0fe]/40 light:stroke-[#0070d6]/40";

const findingTone = {
  danger: "bg-[#ff6b5f]/14 text-[#ff8a7a] light:bg-[#c4320a]/10 light:text-[#c4320a]",
  warning: "bg-[#f2a15c]/14 text-[#ffb35c] light:bg-[#b25e00]/10 light:text-[#9a5200]",
};

function FlowsIcon() {
  return (
    <svg aria-hidden viewBox="0 0 10 10" className="relative top-px size-2.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3.2h6M6.8 2 8 3.2 6.8 4.4" />
      <path d="M8 6.8H2M3.2 5.6 2 6.8 3.2 8" />
    </svg>
  );
}

const rowIcons = {
  boundary: (
    <svg aria-hidden viewBox="0 0 10.5 10.5" className="size-[10.5px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1.6 1.4">
      <rect x="1" y="1.5" width="8.5" height="7.5" rx="1.8" />
    </svg>
  ),
  data: <Eye aria-hidden className="shrink-0 stroke-[1.5]" />,
  facts: (
    <svg aria-hidden viewBox="0 0 10.5 10.5" className="size-[10.5px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round">
      <path d="M2 3h6.5M2 5.25h6.5M2 7.5h4" />
    </svg>
  ),
};

/** 3x3 pixel mark of an agent: the dots pulse in a diagonal wave. Use it as a node `icon`. */
export function ThreatModelPixels({ className }: { className?: string }) {
  const dots = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => ({ r, c, i: r + c })));
  return (
    <span aria-hidden className={cn("grid grid-cols-3 gap-[1.25px]", className)}>
      <style href="ui-threat-model-pixel" precedence="default">
        {"@keyframes ui-tmc-pixel{0%,100%{opacity:1}50%{opacity:.2}}"}
      </style>
      {dots.map((d) => (
        <i
          key={`${d.r}${d.c}`}
          className="size-[2.5px] rounded-[0.5px] bg-[#4d8dff]/85 light:bg-[#156de4]/85 animate-[ui-tmc-pixel_1.2s_ease-in-out_infinite_both]"
          style={{ animationDelay: `${d.i * 0.12}s` }}
        />
      ))}
    </span>
  );
}

function NodeCard({
  p,
  flows,
  aria,
  selected,
  onPress,
}: {
  p: Placed;
  flows: number;
  aria: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { node } = p;
  return (
    <div
      className={cn(
        "absolute rounded-[10px] bg-surface",
        selected ? "shadow-[0_0_0_0.5px_rgb(255_255_255/0.14),0_2px_10px_rgb(0_0_0/0.5)]" : "ring-card-soft",
      )}
      style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H }}
    >
      <button
        type="button"
        data-tm-keep
        aria-label={aria}
        aria-haspopup="dialog"
        aria-expanded={selected}
        onClick={onPress}
        className="absolute inset-0 cursor-pointer rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      />
      <span className="pointer-events-none relative flex items-start gap-2 px-2.5 pt-2.5">
        <span
          aria-hidden
          className="grid size-[23px] shrink-0 place-items-center overflow-hidden rounded-[6.5px] bg-surface text-fg-soft ring-card-soft [&_svg]:size-[11.5px] [&_svg]:stroke-[1.75]"
        >
          {node.icon}
        </span>
        <span className="-mt-[1.5px] flex min-w-0 flex-col">
          <b className="truncate text-[10.7px] font-medium leading-[13px] tabular-nums text-white">{node.title}</b>
          {node.subtitle && (
            <span className="truncate text-[9.88px] leading-[12px] tabular-nums text-muted">{node.subtitle}</span>
          )}
        </span>
      </span>
      <span className="pointer-events-none absolute bottom-[5px] left-[5px] right-[5px] flex h-[24.5px] items-center gap-[3px] rounded-[6.5px] bg-fill-faint px-[5px] ring-inset">
        {node.tags?.map((t) => (
          <span
            key={t.label}
            className={cn(
              chip,
              t.tone === "pii"
                ? "bg-[#4fb0fe]/14 text-[#4fb0fe] light:bg-[#0070d6]/10 light:text-[#005bb0]"
                : chipPlain,
            )}
          >
            {t.label}
          </span>
        ))}
        <span
          className={cn(
            chip,
            "-mr-[2.5px] ml-auto gap-[3px]",
            node.findings ? findingTone[node.findings.tone] : "bg-transparent text-muted",
          )}
        >
          {node.findings ? <TriangleAlert aria-hidden className="relative top-px size-2.5 stroke-[1.75]" /> : <FlowsIcon />}
          {node.findings ? node.findings.count : flows}
        </span>
      </span>
    </div>
  );
}

/** Data-flow threat model: trust boundaries, components, guarded hops, an animated trace through the flows and a details panel per node or flow. */
export function ThreatModel({
  columns,
  edges,
  flow = [],
  autoPlay = false,
  stepMs = 1500,
  onNodeClick,
  onEdgeClick,
  selected: selectedProp,
  defaultSelected = null,
  onSelectedChange,
  labels: labelsProp,
  label,
  className,
}: ThreatModelProps) {
  const L = useMemo<ThreatModelLabels>(() => ({ ...DEFAULT_LABELS, ...labelsProp }), [labelsProp]);
  const reduce = useReducedMotion();
  const playing = autoPlay && !reduce && flow.length > 0;
  const [tick, setTick] = useState(0);
  const [selected, setSelected] = useControllableState<ThreatModelSelection>({
    value: selectedProp,
    defaultValue: defaultSelected,
    onChange: onSelectedChange,
  });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const maskId = useId();

  useEffect(() => {
    if (!playing) return;
    setTick(0);
    const t = setInterval(() => setTick((n) => n + 1), stepMs);
    return () => clearInterval(t);
  }, [playing, stepMs, flow.length]);

  useEffect(() => {
    if (!selected) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t && !t.closest("[data-tm-keep]")) setSelected(null);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [selected, setSelected]);

  const placed = useMemo(() => {
    const m = new Map<string, Placed>();
    columns.forEach((c, col) =>
      c.nodes.forEach((node, row) => {
        if (node)
          m.set(node.id, {
            node,
            col,
            row,
            boundary: c.label,
            x: SLOT_X + col * SLOT_PITCH + NODE_IN,
            y: TOP + row * ROW,
          });
      }),
    );
    return m;
  }, [columns]);

  const rows = Math.max(1, ...columns.map((c) => c.nodes.length));
  const width = SLOT_X * 2 + (columns.length - 1) * SLOT_PITCH + SLOT_W;
  const height = TOP + (rows - 1) * ROW + NODE_H + 13.5;
  const fit = useFitScale<HTMLDivElement>(width);

  const routed = useMemo(
    () =>
      edges.flatMap((e) => {
        const a = placed.get(e.from), b = placed.get(e.to);
        return a && b ? [{ edge: e, a, b, ...route(a, b) }] : [];
      }),
    [edges, placed],
  );

  const flowCount = useMemo(() => {
    const m = new Map<string, number>();
    routed.forEach((r) => {
      m.set(r.edge.from, (m.get(r.edge.from) ?? 0) + 1);
      m.set(r.edge.to, (m.get(r.edge.to) ?? 0) + 1);
    });
    return m;
  }, [routed]);
  const hub = [...placed.values()].reduce<Placed | undefined>(
    (best, p) => ((flowCount.get(p.node.id) ?? 0) > (flowCount.get(best?.node.id ?? "") ?? -1) ? p : best),
    undefined,
  );

  const activeId = playing && !selected ? flow[tick % flow.length] : undefined;
  const active = routed.find((r) => r.edge.id === activeId);
  const nameOf = (e: ThreatModelEdge) => e.name ?? L.flow;
  const toneOf = (g?: ThreatModelGuard): "info" | ThreatModelRisk => (g === "danger" || g === "warning" ? g : "info");

  const selNode = selected?.kind === "node" ? placed.get(selected.id) : undefined;
  const selEdge = selected?.kind === "edge" ? routed.find((r) => r.edge.id === selected.id) : undefined;

  const pressNode = (id: string) => {
    setSelected(selected?.kind === "node" && selected.id === id ? null : { kind: "node", id });
    onNodeClick?.(id);
  };
  const pressEdge = (id: string) => {
    setSelected(selected?.kind === "edge" && selected.id === id ? null : { kind: "edge", id });
    onEdgeClick?.(id);
  };
  const openEdge = (id: string) => {
    setSelected({ kind: "edge", id });
    onEdgeClick?.(id);
  };

  const panelAt = (cx: number, bottom: number) => ({
    left: Math.min(Math.max(cx - PANEL_W / 2, 7), width - 7 - PANEL_W),
    top: bottom + 8.5,
    scale: PZ,
    transformOrigin: "0 0",
    width: PANEL_W / PZ,
  });

  const flowRow = (r: (typeof routed)[number], mine: string) => {
    const out = r.edge.from === mine;
    const other = out ? r.b : r.a;
    const tone = r.edge.guard;
    const Icon = tone === "lock" || !tone ? Lock : TriangleAlert;
    return (
      <button
        key={r.edge.id}
        type="button"
        data-tm-keep
        onClick={() => openEdge(r.edge.id)}
        className="flex h-[26px] w-full cursor-pointer items-center gap-[6.5px] rounded-[6px] px-1.5 text-left text-[11.5px] leading-[14px] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      >
        <span
          className={cn(
            "grid size-[18px] shrink-0 place-items-center rounded-[5px] [&_svg]:size-[11px]",
            tone === "danger"
              ? "bg-[#ff6b5f]/[0.085] text-[#ff8a7a]"
              : tone === "warning"
                ? "bg-[#f2a15c]/[0.11] text-[#ffb35c]"
                : "bg-white/[0.02] text-muted",
          )}
        >
          <Icon aria-hidden />
        </span>
        <span className="truncate text-fg-soft">{nameOf(r.edge)}</span>
        <span className="ml-auto flex shrink-0 gap-1 text-muted">
          <span>{out ? L.to : L.from}</span>
          <bdi>{other.node.title}</bdi>
        </span>
      </button>
    );
  };

  const dl = (rowsList: { icon: ReactNode; term: string; value: ReactNode }[]) => (
    <dl className="mx-1.5 mt-[12.4px] rounded-[8px] bg-fill-faint py-[3.15px] ring-inset">
      {rowsList.map((x) => (
        <div key={x.term} className="flex h-[22px] items-center gap-[6.5px] px-[8.5px] text-[11px] leading-[14px] tabular-nums">
          <dt className="flex items-center gap-[6.5px] text-muted [&_svg]:size-[13px]">
            {x.icon}
            {x.term}
          </dt>
          <dd className="ml-auto flex gap-1 text-fg">{x.value}</dd>
        </div>
      ))}
    </dl>
  );

  const panelShell = "absolute z-20 rounded-[12px] bg-[#232326] pb-[7.3px] shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_16px_40px_-8px_rgb(0_0_0/0.7)] animate-[ui-tmc-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both]";

  const head = (tile: ReactNode, title: string, sub: ReactNode, pill?: string) => (
    <div className="flex items-center gap-2.5 px-3 pt-2.5">
      <span aria-hidden className="grid size-[28px] shrink-0 place-items-center overflow-hidden rounded-[8px] bg-surface text-fg-soft ring-card-soft [&_svg]:size-[14px] [&_svg]:stroke-[1.75]">
        {tile}
      </span>
      <span className="flex min-w-0 flex-col">
        <b className="truncate text-[13px] font-medium leading-[16px] tabular-nums text-white">{title}</b>
        <span className="truncate text-[12px] leading-[15px] tabular-nums text-muted">{sub}</span>
      </span>
      {pill && (
        <span className="ml-auto inline-flex h-[21px] shrink-0 items-center rounded-[5px] bg-white/7 px-1.5 text-[11px] font-medium leading-[14px] tabular-nums text-fg-soft">
          {pill}
        </span>
      )}
    </div>
  );

  let panel: ReactNode = null;
  if (selNode) {
    const n = selNode.node;
    const mine = routed.filter((r) => r.edge.from === n.id || r.edge.to === n.id);
    const facts = n.facts ?? n.tags?.find((t) => t.tone !== "pii")?.label;
    const rowsList = [
      { icon: rowIcons.boundary, term: L.boundary, value: selNode.boundary ?? L.outside },
      ...(n.personalData ? [{ icon: rowIcons.data, term: L.personalData, value: n.personalData }] : []),
      ...(facts ? [{ icon: rowIcons.facts, term: L.facts, value: facts }] : []),
    ];
    panel = (
      <div role="dialog" aria-label={n.title} data-tm-keep className={panelShell} style={{ ...panelAt(selNode.x + NODE_W / 2, selNode.y + NODE_H) }}>
        {head(n.icon, n.title, n.subtitle, n.kind)}
        {dl(rowsList)}
        <div className="mx-1.5 mt-1.5">{mine.map((r) => flowRow(r, n.id))}</div>
      </div>
    );
  } else if (selEdge) {
    const e = selEdge.edge;
    const Icon = e.guard === "lock" || !e.guard ? Lock : TriangleAlert;
    const tone = toneOf(e.guard);
    const rowsList = [
      ...(e.crossing
        ? [
            {
              icon: rowIcons.boundary,
              term: L.boundary,
              value: Array.isArray(e.crossing) ? (
                <>
                  <span>{e.crossing[0]}</span>
                  <span>→ {e.crossing[1]}</span>
                </>
              ) : (
                e.crossing
              ),
            },
          ]
        : []),
      ...(e.protection ? [{ icon: rowIcons.data, term: L.protection, value: e.protection }] : []),
      ...(e.handling ? [{ icon: rowIcons.facts, term: L.handling, value: e.handling }] : []),
    ];
    panel = (
      <div role="dialog" aria-label={nameOf(e)} data-tm-keep className={panelShell} style={{ ...panelAt(selEdge.badge[0], selEdge.badge[1] + 11.5) }}>
        {head(
          <Icon className={tone === "danger" ? "text-[#ff8a7a]" : tone === "warning" ? "text-[#ffb35c]" : "text-[#4fb0fe]"} />,
          nameOf(e),
          <>
            {selEdge.a.node.title} <span>→</span> {selEdge.b.node.title}
          </>,
          e.dataClass,
        )}
        {rowsList.length > 0 && dl(rowsList)}
      </div>
    );
  }

  return (
    <div ref={(el) => { rootRef.current = el; (fit.ref as { current: HTMLDivElement | null }).current = el; }} className={cn("relative max-w-full shrink-0", className)} style={{ width, ...fit.style }}>
      <style href="ui-threat-model-pop" precedence="default">
        {"@keyframes ui-tmc-pop{from{opacity:0;transform:translateY(-4px) scale(.97)}}@keyframes ui-tmc-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}"}
      </style>
      <div role="group" aria-label={label ?? L.flowsOf(hub?.node.title ?? "")} className="relative" style={{ width, height }}>
        {columns.map((c, i) =>
          c.label ? (
            <div
              key={c.id}
              className="absolute rounded-[13px] bg-white/[0.02] ring-inset"
              style={{ left: SLOT_X + i * SLOT_PITCH, top: 1.5, width: SLOT_W, height: height - 3.5 }}
            >
              <span className={cn(chip, chipPlain, "absolute left-2.5 top-[7.5px]")}>{c.label}</span>
            </div>
          ) : null,
        )}

        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={height} fill="none">
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x={-20} y={-20} width={width + 40} height={height + 40}>
              <rect x={-20} y={-20} width={width + 40} height={height + 40} fill="#fff" />
              {routed.map((r) =>
                r.edge.guard ? (
                  <rect key={r.edge.id} x={r.badge[0] - 11.5} y={r.badge[1] - 11.5} width={23} height={23} rx={6.5} fill="#000" />
                ) : null,
              )}
            </mask>
          </defs>
          <g mask={`url(#${maskId})`}>
          {routed.map((r) => {
            const tone = "info";
            return (
              <path
                key={r.edge.id}
                d={r.d}
                strokeWidth={1.25}
                className={cn("transition-[stroke]", r === active ? strokeLit[tone] : strokeSoft[tone])}
                style={{ transitionDuration: "0.3s" }}
              />
            );
          })}
          {routed
            .filter((r) => flow.includes(r.edge.id))
            .map((r) => {
              const on = r === active;
              const tone = toneOf(r.edge.guard);
              return (
                <path
                  key={on ? `${r.edge.id}-${tick}` : r.edge.id}
                  d={r.d}
                  pathLength={1}
                  strokeDasharray="1 1"
                  strokeWidth={1.25}
                  className={stroke[tone]}
                  style={{
                    opacity: on ? 1 : 0,
                    animation: on ? "ui-tmc-draw 600ms cubic-bezier(0.45,0,0.25,1) both" : undefined,
                  }}
                />
              );
            })}
          </g>
        </svg>

        {[...placed.values()].map((p) => {
          const n = p.node;
          const f = n.flows ?? flowCount.get(n.id) ?? 0;
          const risks = n.findings?.count ?? 0;
          return (
            <NodeCard
              key={n.id}
              p={p}
              flows={f}
              aria={L.node(n.title, n.kind, f, risks)}
              selected={selected?.kind === "node" && selected.id === n.id}
              onPress={() => pressNode(n.id)}
            />
          );
        })}

        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={height} fill="none">
          {routed.flatMap((r) =>
            [r.p1, r.p2].map((pt, k) => {
              const lit = r === active;
              const tone = toneOf(r.edge.guard);
              return (
                <circle
                  key={`${r.edge.id}-${k}`}
                  cx={pt[0]}
                  cy={pt[1]}
                  r={2.125}
                  strokeWidth={1.25}
                  className={cn("fill-canvas transition-[stroke]", lit ? stroke[tone] : strokePort)}
                  style={{ transitionDuration: "0.3s" }}
                />
              );
            }),
          )}
        </svg>

        {routed.map((r) => {
          const g = r.edge.guard;
          if (!g) return null;
          const lit = r === active;
          const Icon = g === "lock" ? Lock : TriangleAlert;
          const tone =
            g === "danger"
              ? "bg-[#ff6b5f]/10 text-[#ff8a7a] light:bg-[#ff6b5f]/14 light:text-[#c4320a]"
              : g === "warning"
                ? "bg-[#f2a15c]/15 text-[#ffb35c] light:bg-[#ff9f43]/14 light:text-[#9a5200]"
                : lit
                  ? "bg-[#4fb0fe]/[0.11] text-[#4fb0fe] light:bg-[#1aa0ff]/[0.13] light:text-[#005bb0]"
                  : "bg-white/5 text-fg-soft";
          return (
            <button
              key={r.edge.id}
              type="button"
              data-tm-keep
              onClick={() => pressEdge(r.edge.id)}
              title={r.edge.label}
              aria-label={L.edge(nameOf(r.edge), r.a.node.title, r.b.node.title, g === "lock" ? undefined : g)}
              aria-haspopup="dialog"
              aria-expanded={selected?.kind === "edge" && selected.id === r.edge.id}
              className={cn(
                "absolute grid size-[23px] cursor-pointer place-items-center rounded-[6.5px] outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-white/40 [&_svg]:size-[13px]",
                tone,
              )}
              style={{ left: r.badge[0] - 11.5, top: r.badge[1] - 11.5 }}
            >
              <Icon aria-hidden />
            </button>
          );
        })}
      </div>
      <span aria-live="polite" className="sr-only text-[13px] text-fg-soft">
        {active ? L.trace(nameOf(active.edge), active.a.node.title, active.b.node.title) : ""}
      </span>
      {panel}
    </div>
  );
}
