/**
 * Screen: agent orchestration (Northwind). A zoomable canvas of agent cards (orchestrator -> sub-agents -> their
 * helpers, with connectors) above run details (waterfall trace, tokens and cost, events) that tick while the run is live.
 * Pressing an agent anywhere selects it: a panel opens with its overview, tasks and context, and its branch stays lit.
 * The canvas zooms with a trackpad pinch (or Ctrl / ⌘ + wheel), pans by dragging, and has Fit and Center buttons.
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/button, lucide-react.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { ChevronDown, Maximize2, MapPin, Minus, Pause, Play, Plus, Square } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";
import { Button } from "@/components/button";
import { AgentFrame, navSection, type AgentShell } from "../_shared/agent-frame";
import { useSimClock } from "../_shared/use-sim-clock";
import { BASE_ZOOM, clamp, useCanvasGestures, type Pan } from "./use-canvas-gestures";
import { StatusPill, compactTokens } from "./orch-bits";
import { OrchBottomPanel } from "./OrchBottomPanel";
import { DETAIL_TABS, OrchDetailPanel, type OrchDetailTab } from "./OrchDetailPanel";
import {
  buildModel,
  defaultFormatCost,
  defaultFormatTokens,
  defaultLabels,
  fmtDur,
  isLive,
  nodeSeconds,
  ownCost,
  type AgentOrchestrationLabels,
  type OrchNode,
  type OrchStatus,
  type OrchTrace,
} from "./orch-types";

export type { Pan } from "./use-canvas-gestures";
export type { OrchDetailTab } from "./OrchDetailPanel";
export type {
  AgentOrchestrationLabels,
  OrchContext,
  OrchContextSegment,
  OrchContextTone,
  OrchEvent,
  OrchNode,
  OrchStatus,
  OrchTask,
  OrchTool,
  OrchTrace,
  OrchUsage,
  TraceCall,
  TraceRow,
} from "./orch-types";

export interface AgentOrchestrationScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  workflow: string;
  runId: string;
  liveLabel: string;
  /** Agents. `id` ties a card to its trace row (`TraceRow.id`) and its events (`OrchEvent.nodeId`). */
  nodes: OrchNode[];
  /** Id of the root node. */
  rootId: string;
  statusLabels: Record<OrchStatus, string>;
  trace: OrchTrace;
  /** Translated texts; English by default. */
  labels?: Partial<AgentOrchestrationLabels>;
  autoPlay?: boolean;
  /** Controlled trace tab id. */
  tab?: string;
  /** Trace tab id at load when uncontrolled. Default: the first tab. */
  defaultTab?: string;
  /** Called with the tab id when the trace tab changes. */
  onTabChange?: (id: string) => void;
  /** Controlled canvas zoom in percent (`minZoom` to `maxZoom`). Pinch and wheel zoom make it fractional. */
  zoom?: number;
  /** Canvas zoom at load when uncontrolled. Default 70. */
  defaultZoom?: number;
  /** Called with the zoom in percent when it changes (also on every step of a pinch). */
  onZoomChange?: (zoom: number) => void;
  /** Lowest canvas zoom in percent. Default 30. */
  minZoom?: number;
  /** Highest canvas zoom in percent. Default 200. */
  maxZoom?: number;
  /** Controlled canvas offset in design px (positive moves the cards right / down). */
  pan?: Pan;
  /** Canvas offset at load when uncontrolled. Default no offset. */
  defaultPan?: Pan;
  /** Called with the offset when the canvas is panned (drag, scroll, keys, Fit, Center). */
  onPanChange?: (pan: Pan) => void;
  /**
   * Plain mouse wheel / two-finger scroll pans the canvas instead of scrolling the page (like Figma). Pinch, Ctrl / ⌘ + wheel
   * and drag always work. Default on for the full screen, off for the embeddable canvas, where the page keeps its scroll.
   */
  wheelPan?: boolean;
  /** Controlled selected agent id; `null` is "nothing selected". The agent panel is open while one is selected. */
  selectedId?: string | null;
  /** Selected agent id at load when uncontrolled. Default none. */
  defaultSelectedId?: string | null;
  /** Called with the id (or `null` when the panel is closed) when the selection changes. */
  onSelectedIdChange?: (id: string | null) => void;
  /** Controlled tab of the agent panel. */
  detailTab?: OrchDetailTab;
  /** Agent panel tab at load when uncontrolled. Default `overview`. */
  defaultDetailTab?: OrchDetailTab;
  /** Called with the tab id when the agent panel tab changes. */
  onDetailTabChange?: (tab: OrchDetailTab) => void;
  /** Controlled: whether the run details under the canvas are open. */
  traceOpen?: boolean;
  /** Run details open at load when uncontrolled. Default true. */
  defaultTraceOpen?: boolean;
  /** Called when the run details are collapsed or expanded. */
  onTraceOpenChange?: (open: boolean) => void;
  /** Controlled ids of the trace rows that show their calls. */
  expandedRows?: string[];
  /** Rows open at load when uncontrolled. Default the rows with `expanded: true`. */
  defaultExpandedRows?: string[];
  /** Called with the open row ids when a row opens or closes (a selection opens only the selected agent's row). */
  onExpandedRowsChange?: (ids: string[]) => void;
  /** Controlled paused state of the run clock (the Pause button toggles it). Ignored when `autoPlay` is off: the app owns the clock then. */
  paused?: boolean;
  /** Paused at load when uncontrolled. Default false. */
  defaultPaused?: boolean;
  /** Called when the run is paused or resumed through the button. */
  onPausedChange?: (paused: boolean) => void;
  /** Formats costs in the trace header, cards, panel and table; without it a cost renders as `$` and two decimals. */
  formatCost?: (cost: number) => string;
  /** Formats token counts in the header, panel and table; without it tokens render in thousands with one decimal and a `K`. */
  formatTokens?: (tokens: number) => string;
  /** Formats token counts of the Context tab; without it they render compact with a lowercase unit ("2.4k", "128k"). */
  formatContextTokens?: (tokens: number) => string;
  /** Called when the Pause button pauses the run. */
  onPause?: () => void;
  /** Called when the same button resumes it. */
  onResume?: () => void;
  /** Called when the Stop button is pressed. */
  onStop?: () => void;
  /** Called when the canvas center button is pressed. */
  onCenter?: () => void;
}

const orchNav = [navSection("a", ["Orchestrations", "Runs", "Agents", "Traces", "Datasets"], { Runs: "3" }), navSection("w", ["Knowledge", "Settings"], {}, "Workspace")];

const CARD_W = 178;
const CARD_H = 81;
/** Width of the agent panel (25.5rem) plus its inset, in native px. */
const PANEL_RESERVE = 428;
const NO_PAN: Pan = { x: 0, y: 0 };
const noop = () => {};

/** Props of the canvas and run details without the sidebar frame. The app owns the clock: `autoPlay` is off and `runSeconds` / `liveSeconds` come from it. */
export type AgentOrchestrationProps = Omit<AgentOrchestrationScreenProps, "shell"> & {
  /** Called with the node id when a card (or any agent row) is pressed, in addition to `onSelectedIdChange`. Cards are plain until it or a selection prop is set, or an agent has details. */
  onSelectNode?: (id: string) => void;
  /** Extra classes on the canvas (for its height). */
  canvasClassName?: string;
};

const hasDetail = (n: OrchNode) => !!(n.usage || n.toolUsage || n.tasks || n.context || n.taskFull);

/** Canvas layer drawn at `designWidth`; shrinks (CSS zoom) when the canvas is narrower. */
function FitLayer({ designWidth, layerRef, fitRef, style, ...rest }: HTMLAttributes<HTMLDivElement> & { designWidth: number; layerRef: RefObject<HTMLDivElement | null>; fitRef: RefObject<number> }) {
  const fit = useFitScale<HTMLDivElement>(designWidth);
  fitRef.current = fit.scale;
  return (
    <div
      ref={(el) => {
        fit.ref.current = el;
        layerRef.current = el;
      }}
      {...rest}
      style={{ ...style, ...fit.style }}
    />
  );
}

export function AgentOrchestration({
  workflow, runId, liveLabel, nodes, rootId, statusLabels, trace, labels: labelsProp, autoPlay = false,
  tab: tabProp, defaultTab, onTabChange,
  zoom: zoomProp, defaultZoom, onZoomChange, minZoom = 30, maxZoom = 200, pan: panProp, defaultPan, onPanChange, wheelPan = false,
  selectedId: selectedProp, defaultSelectedId, onSelectedIdChange, detailTab: detailTabProp, defaultDetailTab, onDetailTabChange,
  traceOpen: traceOpenProp, defaultTraceOpen, onTraceOpenChange, expandedRows: expandedProp, defaultExpandedRows, onExpandedRowsChange,
  paused: pausedProp, defaultPaused, onPausedChange,
  formatCost = defaultFormatCost, formatTokens = defaultFormatTokens, formatContextTokens = compactTokens,
  onPause, onResume, onStop, onCenter, onSelectNode, canvasClassName, className, onKeyDown, ...rest
}: AgentOrchestrationProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const reduced = useReducedMotion();
  const [paused, setPaused] = useControllableState<boolean>({ value: pausedProp, defaultValue: defaultPaused ?? false, onChange: onPausedChange });
  const t = useSimClock(autoPlay, 0, 1, 1e6, 250, paused);
  const [zoom, setZoom] = useControllableState<number>({ value: zoomProp, defaultValue: defaultZoom ?? BASE_ZOOM, onChange: onZoomChange });
  const [tab, setTab] = useControllableState<string>({ value: tabProp, defaultValue: defaultTab ?? trace.tabs[0]?.id ?? "", onChange: onTabChange });
  const [pan, setPanState] = useControllableState<Pan>({ value: panProp, defaultValue: defaultPan ?? NO_PAN, onChange: onPanChange });
  const [selectedId, setSelectedId] = useControllableState<string | null>({ value: selectedProp, defaultValue: defaultSelectedId ?? null, onChange: onSelectedIdChange });
  const [detailTab, setDetailTab] = useControllableState<OrchDetailTab>({ value: detailTabProp, defaultValue: defaultDetailTab ?? "overview", onChange: onDetailTabChange });
  const [traceOpen, setTraceOpen] = useControllableState<boolean>({ value: traceOpenProp, defaultValue: defaultTraceOpen ?? true, onChange: onTraceOpenChange });
  const [expanded, setExpanded] = useControllableState<string[]>({ value: expandedProp, defaultValue: defaultExpandedRows ?? trace.rows.filter((r) => r.expanded).map((r) => r.id), onChange: onExpandedRowsChange });

  const model = useMemo(() => buildModel(nodes, rootId), [nodes, rootId]);
  const setPan = useCallback((p: Pan) => setPanState((cur) => (cur.x === p.x && cur.y === p.y ? cur : p)), [setPanState]);
  const setZoomClamped = (z: number) => setZoom(clamp(z, minZoom, maxZoom));
  const layerRef = useRef<HTMLDivElement | null>(null);
  const fitRef = useRef(1);

  // Buttons (zoom, fit, center) and the panel's reveal glide; pinch, wheel and drag follow the fingers with no transition.
  const [gliding, setGliding] = useState(false);
  const glideTimer = useRef<number | undefined>(undefined);
  const stopGlide = useCallback(() => {
    window.clearTimeout(glideTimer.current);
    setGliding(false);
  }, []);
  const glide = (move: () => void) => {
    if (!reduced) {
      setGliding(true);
      window.clearTimeout(glideTimer.current);
      glideTimer.current = window.setTimeout(() => setGliding(false), 320);
    }
    move();
  };
  useEffect(() => () => window.clearTimeout(glideTimer.current), []);
  const gestures = useCanvasGestures({ zoom, setZoom: setZoomClamped, minZoom, maxZoom, pan, setPan, fitRef, wheelPan, layerRef, onUserMove: stopGlide });

  const selected = selectedId ? model.byId[selectedId] : undefined;
  const root = model.byId[rootId] ?? nodes[0];
  const selectable = !!onSelectNode || !!onSelectedIdChange || selectedProp !== undefined || nodes.some(hasDetail);
  /** Agents at full strength: the selected agent and everything below it. Selecting the root lights everything. */
  const active = useMemo(() => (selected && selected.id !== root?.id ? new Set(model.subtree(selected.id)) : null), [selected, root, model]);

  /** Moves and zooms the view so the layer box `box` (design px) is centred in the free part of the canvas. */
  const showBox = (box: { x0: number; y0: number; x1: number; y1: number }, fitToBox: boolean, reserve: number) => {
    const canvas = gestures.canvasRef.current;
    const layer = layerRef.current;
    if (!canvas || !layer) return;
    const k = fitRef.current || 1;
    const lw = canvas.clientWidth / k;
    const layerTop = (parseFloat(getComputedStyle(layer).top) || 0) / k;
    const free = { l: 24, r: canvas.clientWidth - 24 - reserve, t: 56, b: canvas.clientHeight - 64 };
    let s = zoom / BASE_ZOOM;
    if (fitToBox) {
      const fw = (free.r - free.l) / k / Math.max(1, box.x1 - box.x0);
      const fh = (free.b - free.t) / k / Math.max(1, box.y1 - box.y0);
      s = clamp(BASE_ZOOM * Math.min(fw, fh), minZoom, maxZoom) / BASE_ZOOM;
    }
    const bcx = (box.x0 + box.x1) / 2;
    const bcy = (box.y0 + box.y1) / 2;
    const fx = (free.l + free.r) / 2 / k;
    const fy = (free.t + free.b) / 2 / k;
    glide(() => {
      setZoomClamped(s * BASE_ZOOM);
      setPan({ x: fx - 10 - lw / 2 - (bcx - lw / 2) * s, y: fy - layerTop - bcy * s });
    });
  };
  const nodeBox = (n: OrchNode) => ({ x0: n.x, y0: n.y - 22, x1: n.x + CARD_W, y1: n.y + CARD_H });
  const reserve = selected ? PANEL_RESERVE : 0;
  const fitAll = () => {
    if (nodes.length === 0) return;
    showBox({ x0: Math.min(...nodes.map((n) => n.x)), y0: Math.min(...nodes.map((n) => n.y)) - 22, x1: Math.max(...nodes.map((n) => n.x + CARD_W)), y1: Math.max(...nodes.map((n) => n.y + CARD_H)) }, true, reserve);
  };
  const centerView = () => {
    if (selected) showBox(nodeBox(selected), false, reserve);
    else glide(() => setPan(NO_PAN));
    onCenter?.();
  };

  const select = (id: string) => {
    setSelectedId(id);
    onSelectNode?.(id);
    if (model.byId[id] && trace.rows.some((r) => r.id === id && r.calls?.length)) setExpanded([id]);
  };
  const close = () => setSelectedId(null);

  // When an agent is selected from anywhere, bring its card out from under the panel.
  useEffect(() => {
    const canvas = gestures.canvasRef.current;
    if (!selectedId || !canvas) return;
    const n = model.byId[selectedId];
    const el = canvas.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(selectedId)}"]`);
    if (!n || !el) return;
    const c = canvas.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const sc = c.width / canvas.clientWidth || 1;
    const free = { l: c.left + 16 * sc, r: c.right - (PANEL_RESERVE + 8) * sc, t: c.top + 52 * sc, b: c.bottom - 60 * sc };
    if (r.left < free.l || r.right > free.r || r.top < free.t || r.bottom > free.b) showBox(nodeBox(n), false, PANEL_RESERVE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.key === "Escape" && selectedId && !e.defaultPrevented) {
      e.preventDefault();
      close();
    }
  };

  if (!root)
    return <p {...rest} className={cn("px-5 pt-4 text-[0.875rem] text-muted", className)}>{labels.noAgents}</p>;

  const busY = root.y + CARD_H + 20;
  const run = trace.runSeconds + t;
  const tokens = trace.stats.tokens + trace.stats.tokensPerSec * t;
  const cost = trace.stats.cost + trace.stats.costPerSec * t;
  const showPause = !!(onPause || onResume || onPausedChange || pausedProp !== undefined);

  const edges = nodes.flatMap((n) => {
    if (!n.parent) return [];
    const dim = n.status === "queued";
    const col = dim ? "#3a3a3e" : "#3b82c4";
    const op = active && !active.has(n.id) ? 0.3 : 1;
    const fade = { style: { opacity: op, transition: "opacity 200ms" } };
    if (n.parent === rootId) {
      const cx = n.x + CARD_W / 2;
      const rx = root.x + CARD_W / 2;
      const dir = Math.sign(cx - rx) || 0;
      const d = dir === 0 ? `M${rx},${busY} V${n.y}` : `M${rx},${busY} H${cx - dir * 10} Q${cx},${busY} ${cx},${busY + 10} V${n.y}`;
      return [<path key={n.id} d={d} fill="none" stroke={col} strokeWidth="1.4" {...fade} />];
    }
    const par = model.byId[n.parent];
    if (!par) return [];
    const px = par.x + 16;
    const py = par.y + CARD_H;
    const cy = n.y + CARD_H / 2;
    return [
      <path key={n.id} d={`M${px},${py} V${cy - 10} Q${px},${cy} ${px + 10},${cy} H${n.x}`} fill="none" stroke={col} strokeWidth="1.4" {...fade} />,
      <circle key={`${n.id}-p`} cx={px} cy={py} r="3.5" fill="#141416" stroke={col} strokeWidth="1.4" {...fade} />,
    ];
  });

  const branchOf = (n: OrchNode) => model.subtree(n.id).reduce((sum, id) => sum + ownCost(model.byId[id]!, t), 0);

  return (
    <div {...rest} onKeyDown={handleKeyDown} className={cn("@container/main flex h-full min-h-0 flex-col", className)}>
      <div
        ref={gestures.canvasRef}
        role="group"
        aria-label={labels.canvas}
        tabIndex={0}
        {...gestures.handlers}
        onClick={(e) => {
          if (gestures.consumeDragClick()) return;
          if (selectedId && !(e.target as HTMLElement).closest("[data-node-card], button, [data-no-pan]")) close();
        }}
        className={cn(
          "relative shrink-0 overflow-hidden bg-[radial-gradient(circle,rgba(255,255,255,0.07)_1px,transparent_1.2px)] [background-size:24px_24px] transition-[height] duration-300 ease-out-quint",
          traceOpen ? "h-[41.875rem] @max-[33rem]/main:h-[27rem]" : "h-[calc(100%-2.25rem)]",
          gestures.dragging ? "cursor-grabbing" : "cursor-grab",
          canvasClassName,
        )}
      >
        <div data-no-pan className="absolute left-2.5 top-2.5 z-10 flex h-8 max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-[0.875rem] text-fg">
          {workflow}
          <ChevronDown className="size-3.5 text-muted" />
          <span className="ml-1.5 text-[#909096] light:text-[#68686e]">/</span>
          <span className="rounded-md border border-line bg-sunken px-2 text-[0.8125rem] leading-[1.375rem]">{runId}</span>
          <span className="rounded-[0.25rem] bg-raised px-1.5 text-[0.625rem] leading-4 tracking-wide text-muted">{liveLabel}</span>
        </div>
        <div
          data-no-pan
          className={cn("absolute right-2.5 top-2.5 z-10 flex gap-2 transition-[right] duration-200 ease-out-quint @max-[33rem]/main:left-2.5 @max-[33rem]/main:right-auto @max-[33rem]/main:top-[3.25rem]", selected && "@min-[33rem]/main:right-[calc(25.5rem+1.25rem)]")}
        >
          {showPause && (
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={paused ? <Play /> : <Pause />}
              onClick={() => {
                const next = !paused;
                setPaused(next);
                if (next) onPause?.();
                else onResume?.();
              }}
            >
              {paused ? labels.resume : labels.pause}
            </Button>
          )}
          {onStop && <Button variant="secondary" size="sm" leadingIcon={<Square />} onClick={onStop}>{labels.stop}</Button>}
        </div>
        <FitLayer
          designWidth={1160}
          layerRef={layerRef}
          fitRef={fitRef}
          className="absolute inset-0 origin-top @max-[33rem]/main:top-[5.5rem]"
          style={{ transform: `translate(${10 + pan.x}px, ${pan.y}px) scale(${zoom / BASE_ZOOM})`, transformOrigin: "50% 0", transition: gliding ? "transform 280ms var(--ease-out-quint)" : undefined }}
        >
          <svg className="absolute inset-0 overflow-visible" width="100%" height="100%" aria-hidden>{edges}</svg>
          {nodes.map((n) => {
            const live = isLive(n);
            const faded = active !== null && !active.has(n.id);
            const isSel = selectedId === n.id;
            const secs = nodeSeconds(n, t);
            const costText = n.cost ?? (n.usage ? formatCost(branchOf(n)) : undefined);
            const timeText = live ? fmtDur(secs!) : (n.time ?? (secs !== undefined ? fmtDur(secs) : undefined));
            return (
              <div key={n.id} data-node-id={n.id} className={cn("absolute transition-opacity duration-200", faded ? "opacity-35" : n.status === "queued" && "opacity-60")} style={{ left: n.x, top: n.y }}>
                <span className={cn("absolute -top-[1.3125rem] left-0 rounded-[0.25rem] bg-raised px-1.5 text-[0.5625rem] leading-4 tracking-wide", n.status === "queued" ? "text-[#d4d4d7]" : "text-muted")}>{n.tag}</span>
                <div
                  role="group"
                  data-node-card
                  className={cn("origin-top-left scale-[0.7] rounded-lg border bg-[#1a1a1c] px-3 pt-2 transition-colors", isSel ? "border-[#6a6a72] ring-1 ring-white/20" : "border-line", selectable && "cursor-pointer hover:border-line-strong focus-visible:outline-2")}
                  style={{ width: CARD_W / 0.7, height: CARD_H / 0.7 }}
                  aria-label={[n.name, statusLabels[n.status], n.task, n.model, costText, timeText].filter(Boolean).join(" ")}
                  {...(selectable ? { role: "button", tabIndex: 0, "aria-pressed": isSel, onClick: () => select(n.id), onKeyDown: (e: ReactKeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(n.id); } } } : {})}
                >
                  <div className="flex h-6 items-center gap-2">
                    <span className="inline-flex size-6 items-center justify-center rounded-md bg-sunken [&_svg]:size-4">{n.icon}</span>
                    <span className="min-w-0 flex-1 truncate text-[0.875rem] font-medium text-fg">{n.name}</span>{" "}
                    <StatusPill s={n.status} label={statusLabels[n.status]} dim={n.status === "queued"} />
                  </div>{" "}
                  <p className={cn("mt-[0.6875rem] truncate text-[0.8125rem] leading-4", n.status === "queued" ? "text-[#cdcdd0]" : "text-muted")}>{n.task}</p>{" "}
                  <div className={cn("mt-4 flex h-6 items-center gap-2 rounded-md bg-sunken px-2 text-[0.8125rem]", n.status === "queued" ? "text-[#cdcdd0]" : "text-[#909096] light:text-[#68686e]")}>
                    <span className="flex items-center gap-1 text-muted [&_svg]:size-3.5">{n.tools}</span>{" "}
                    <span className="min-w-0 flex-1 truncate">{n.model}</span>{" "}
                    <span className="text-fg">{costText}</span>{" "}
                    {timeText && <span className={n.status === "queued" ? "text-[#cdcdd0]" : "text-muted"}>· {timeText}</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </FitLayer>
        <div data-no-pan className="absolute bottom-[1.375rem] left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-line-strong bg-surface px-2 py-1">
          <button type="button" aria-label={labels.center} onClick={centerView} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><MapPin className="size-4" /></button>
          <button type="button" aria-label={labels.fit} onClick={fitAll} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><Maximize2 className="size-4" /></button>
          <button type="button" aria-label={labels.zoomOut} onClick={() => glide(() => setZoomClamped(Math.ceil(zoom / 10) * 10 - 10))} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><Minus className="size-4" /></button>
          <span className="w-10 text-center text-[0.8125rem] text-fg tabular-nums">{Math.round(zoom)}%</span>
          <button type="button" aria-label={labels.zoomIn} onClick={() => glide(() => setZoomClamped(Math.floor(zoom / 10) * 10 + 10))} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><Plus className="size-4" /></button>
        </div>
        <AnimatePresence>
          {selected && (
            <OrchDetailPanel
              key="panel"
              node={selected}
              model={model}
              labels={labels}
              statusLabels={statusLabels}
              t={t}
              tab={DETAIL_TABS.includes(detailTab) ? detailTab : "overview"}
              onTabChange={setDetailTab}
              onClose={close}
              onSelect={select}
              formatCost={formatCost}
              formatTokens={formatTokens}
              formatContextTokens={formatContextTokens}
            />
          )}
        </AnimatePresence>
      </div>
      <OrchBottomPanel
        trace={trace}
        labels={labels}
        statusLabels={statusLabels}
        model={model}
        t={t}
        run={run}
        tokens={tokens}
        cost={cost}
        tab={tab}
        onTabChange={setTab}
        open={traceOpen}
        onOpenChange={setTraceOpen}
        active={active}
        selectedId={selectedId}
        onSelect={select}
        expanded={expanded}
        onExpandedChange={setExpanded}
        formatCost={formatCost}
        formatTokens={formatTokens}
      />
    </div>
  );
}

/** Agent orchestration screen: Northwind sidebar around the canvas and the run details (a recording; `autoPlay` ticks the clock). */
export function AgentOrchestrationScreen({ shell, autoPlay = true, wheelPan = true, ...props }: AgentOrchestrationScreenProps) {
  return (
    <AgentFrame shell={shell} brand="Northwind" activeId="Orchestrations" nav={orchNav} contentClassName="overflow-hidden">
      <AgentOrchestration {...props} autoPlay={autoPlay} wheelPan={wheelPan} onPause={props.onPause ?? noop} onStop={props.onStop ?? noop} />
    </AgentFrame>
  );
}
