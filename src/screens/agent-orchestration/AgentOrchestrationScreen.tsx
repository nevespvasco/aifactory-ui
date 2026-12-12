/**
 * Screen: agent orchestration (Northwind). A zoomable canvas of agent cards (orchestrator -> sub-agents -> their
 * helpers, with connectors) above a trace panel (waterfall of calls, live counters) that ticks while the run is live.
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, Clock3, Crosshair, Hash, Maximize2, Minus, Pause, Plus, Square } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";
import { Button } from "@/components/button";
import { AgentFrame, navSection, type AgentShell } from "../_shared/agent-frame";
import { useSimClock } from "../_shared/use-sim-clock";

export type OrchStatus = "done" | "running" | "failed" | "needs" | "queued";

export interface OrchNode {
  id: string;
  /** Tag above the card ("RESEARCH"). */
  tag: string;
  name: string;
  icon: ReactNode;
  status: OrchStatus;
  /** One-line task, truncated by the card. */
  task: string;
  /** Small tool glyphs in the footer chip. */
  tools: ReactNode[];
  model: string;
  /** Static cost / time text ("$0.41 · 41s"); live cards show `cost` + a ticking time from `liveSeconds`. */
  cost?: string;
  time?: string;
  liveSeconds?: number;
  /** Position in native px inside the canvas. */
  x: number;
  y: number;
  /** Parent node id: top-level cards hang off the orchestrator bus, others off their parent's bottom-left port. */
  parent?: string;
}

export interface TraceRow {
  id: string;
  name: string;
  icon: ReactNode;
  depth: number;
  /** Seconds from run start and duration. Running rows grow with the clock. */
  start: number;
  duration: number;
  running?: boolean;
  expanded?: boolean;
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentOrchestrationLabels {
  /** Pause button. */
  pause: string;
  /** Stop button. */
  stop: string;
  /** Zoom-in button. */
  zoomIn: string;
  /** Zoom-out button. */
  zoomOut: string;
  /** Fit-to-screen button. */
  fit: string;
  /** Center button. */
  center: string;
  /** Shown when there are no agents to draw. */
  noAgents: string;
}

const defaultLabels: AgentOrchestrationLabels = {
  pause: "Pause run",
  stop: "Stop",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  fit: "Fit to screen",
  center: "Center",
  noAgents: "No agents in this run",
};

export interface AgentOrchestrationScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  workflow: string;
  runId: string;
  liveLabel: string;
  nodes: OrchNode[];
  /** Id of the root node. */
  rootId: string;
  statusLabels: Record<OrchStatus, string>;
  trace: {
    tabs: { id: string; label: string; badge?: number }[];
    header: string;
    axis: { s: number; label: string }[];
    rows: TraceRow[];
    stats: { progress: string; tokens: number; tokensPerSec: number; cost: number; costPerSec: number };
    /** Run time in seconds at load. */
    runSeconds: number;
  };
  /** Translated texts; English by default. */
  labels?: Partial<AgentOrchestrationLabels>;
  autoPlay?: boolean;
  /** Controlled trace tab id. */
  tab?: string;
  /** Trace tab id at load when uncontrolled. Default: the first tab. */
  defaultTab?: string;
  /** Called with the tab id when the trace tab changes. */
  onTabChange?: (id: string) => void;
  /** Controlled canvas zoom in percent (40 to 120). */
  zoom?: number;
  /** Canvas zoom at load when uncontrolled. Default 70. */
  defaultZoom?: number;
  /** Called with the zoom in percent when it changes. */
  onZoomChange?: (zoom: number) => void;
  /** Formats the running cost in the trace header; without it the cost renders as `$` and two decimals. */
  formatCost?: (cost: number) => string;
  /** Formats the running token count in the trace header; without it tokens render in thousands with one decimal and a `K`. */
  formatTokens?: (tokens: number) => string;
  /** Called when the Pause button is pressed. */
  onPause?: () => void;
  /** Called when the Stop button is pressed. */
  onStop?: () => void;
  /** Called when the canvas center button is pressed. */
  onCenter?: () => void;
}

const orchNav = [navSection("a", ["Orchestrations", "Runs", "Agents", "Traces", "Datasets"], { Runs: "3" }), navSection("w", ["Knowledge", "Settings"], {}, "Workspace")];

const CARD_W = 178;
const CARD_H = 81;
const fmtDur = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${Math.floor(s % 60)}s` : `${s < 10 ? s.toFixed(1) : Math.floor(s)}s`);
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const pill: Record<OrchStatus, string> = {
  done: "bg-[#12301d] text-[#6fd196]",
  running: "bg-[#12294a] text-[#6db3ff]",
  failed: "bg-[#3a1b1b] text-[#f2756b]",
  needs: "bg-[#38250f] text-[#f5a95a]",
  queued: "bg-transparent text-[#909096]",
};

const noop = () => {};

/** Props of the canvas and trace without the sidebar frame. The app owns the clock: `autoPlay` is off and `runSeconds` / `liveSeconds` come from it. */
export type AgentOrchestrationProps = Omit<AgentOrchestrationScreenProps, "shell"> & {
  /** Called with the node id when a card is pressed. Cards are plain until it is set. */
  onSelectNode?: (id: string) => void;
  /** Extra classes on the canvas (for its height). */
  canvasClassName?: string;
};

/** `dim`: the node sits under a 60% opacity wrapper (queued), so the label tone is lifted to stay at 4.5:1 after the fade. */
function StatusPill({ s, label, dim }: { s: OrchStatus; label: string; dim?: boolean }) {
  return (
    <span className={cn("inline-flex h-[1.125rem] shrink-0 items-center gap-1 rounded-[0.3125rem] px-1 text-[0.625rem]", pill[s], dim && s === "queued" && "text-[#cdcdd0]")}>
      {s === "done" && <Check className="size-2.5 stroke-[2.5]" />}
      {s === "running" && <span className="size-2.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />}
      {s === "failed" && <AlertTriangle className="size-2.5" />}
      {s === "queued" && <span className="size-2 rounded-full border border-current" />}
      {label}
    </span>
  );
}

/** Canvas layer drawn at `designWidth`; shrinks (CSS zoom) when the canvas is narrower. Adds no DOM. */
function FitLayer({ designWidth, style, ...rest }: HTMLAttributes<HTMLDivElement> & { designWidth: number }) {
  const fit = useFitScale<HTMLDivElement>(designWidth);
  return <div ref={fit.ref} {...rest} style={{ ...style, ...fit.style }} />;
}

export function AgentOrchestration({
  workflow, runId, liveLabel, nodes, rootId, statusLabels, trace, labels: labelsProp, autoPlay = false, tab: tabProp, defaultTab, onTabChange, zoom: zoomProp, defaultZoom, onZoomChange, formatCost, formatTokens, onPause, onStop, onCenter, onSelectNode, canvasClassName, className, ...rest
}: AgentOrchestrationProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const t = useSimClock(autoPlay, 0, 1, 1e6, 250);
  const [zoom, setZoom] = useControllableState<number>({ value: zoomProp, defaultValue: defaultZoom ?? 70, onChange: onZoomChange });
  const [tab, setTab] = useControllableState<string>({ value: tabProp, defaultValue: defaultTab ?? trace.tabs[0]?.id ?? "", onChange: onTabChange });
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const root = byId[rootId] ?? nodes[0];
  if (!root)
    return <p {...rest} className={cn("px-5 pt-4 text-[0.875rem] text-muted", className)}>{labels.noAgents}</p>;
  const tops = nodes.filter((n) => n.parent === rootId);
  const busY = root.y + CARD_H + 20;
  const run = trace.runSeconds + t;
  const tokens = trace.stats.tokens + trace.stats.tokensPerSec * t;
  const cost = trace.stats.cost + trace.stats.costPerSec * t;
  const axisPx = 7;
  const traceLeft = 307;

  const edges = nodes.flatMap((n) => {
    if (!n.parent) return [];
    const dim = n.status === "queued";
    const col = dim ? "#3a3a3e" : "#3b82c4";
    if (n.parent === rootId) {
      const cx = n.x + CARD_W / 2;
      const rx = root.x + CARD_W / 2;
      const dir = Math.sign(cx - rx) || 0;
      const d = dir === 0 ? `M${rx},${busY} V${n.y}` : `M${rx},${busY} H${cx - dir * 10} Q${cx},${busY} ${cx},${busY + 10} V${n.y}`;
      return [<path key={n.id} d={d} fill="none" stroke={col} strokeWidth="1.4" />];
    }
    const par = byId[n.parent];
    if (!par) return [];
    const px = par.x + 16;
    const py = par.y + CARD_H;
    const cy = n.y + CARD_H / 2;
    return [
      <path key={n.id} d={`M${px},${py} V${cy - 10} Q${px},${cy} ${px + 10},${cy} H${n.x}`} fill="none" stroke={col} strokeWidth="1.4" />,
      <circle key={`${n.id}-p`} cx={px} cy={py} r="3.5" fill="#141416" stroke={col} strokeWidth="1.4" />,
    ];
  });

  return (
      <div {...rest} className={cn("@container/main flex h-full min-h-0 flex-col", className)}>
        <div className={cn("relative h-[41.875rem] shrink-0 overflow-hidden @max-[33rem]/main:h-[27rem] bg-[radial-gradient(circle,rgba(255,255,255,0.07)_1px,transparent_1.2px)] [background-size:24px_24px]", canvasClassName)}>
          <div className="absolute left-2.5 top-2.5 z-10 flex h-8 max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-[0.875rem] text-fg">
            {workflow}
            <ChevronDown className="size-3.5 text-muted" />
            <span className="ml-1.5 text-[#909096]">/</span>
            <span className="rounded-md border border-line bg-sunken px-2 text-[0.8125rem] leading-[1.375rem]">{runId}</span>
            <span className="rounded-[0.25rem] bg-raised px-1.5 text-[0.625rem] leading-4 tracking-wide text-muted">{liveLabel}</span>
          </div>
          <div className="absolute right-2.5 top-2.5 z-10 flex gap-2 @max-[33rem]/main:left-2.5 @max-[33rem]/main:right-auto @max-[33rem]/main:top-[3.25rem]">
            {onPause && <Button variant="secondary" size="sm" leadingIcon={<Pause />} onClick={onPause}>{labels.pause}</Button>}
            {onStop && <Button variant="secondary" size="sm" leadingIcon={<Square />} onClick={onStop}>{labels.stop}</Button>}
          </div>
          <FitLayer designWidth={1160} className="absolute inset-0 origin-top @max-[33rem]/main:top-[5.5rem]" style={{ transform: `translateX(10px) scale(${zoom / 70})`, transformOrigin: "50% 0" }}>
            <svg className="absolute inset-0 overflow-visible" width="100%" height="100%" aria-hidden>{edges}</svg>
            {nodes.map((n) => {
              const live = n.status === "running" && n.liveSeconds !== undefined;
              return (
                <div key={n.id} className={cn("absolute", n.status === "queued" && "opacity-60")} style={{ left: n.x, top: n.y }}>
                  <span className={cn("absolute -top-[1.3125rem] left-0 rounded-[0.25rem] bg-raised px-1.5 text-[0.5625rem] leading-4 tracking-wide", n.status === "queued" ? "text-[#d4d4d7]" : "text-muted")}>{n.tag}</span>
                  <article
                    className={cn("origin-top-left scale-[0.7] rounded-lg border border-line bg-[#1a1a1c] px-3 pt-2", onSelectNode && "cursor-pointer hover:border-line-strong focus-visible:outline-2")}
                    style={{ width: CARD_W / 0.7, height: CARD_H / 0.7 }}
                    aria-label={n.name}
                    {...(onSelectNode ? { role: "button", tabIndex: 0, onClick: () => onSelectNode(n.id), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectNode(n.id); } } } : {})}
                  >
                    <div className="flex h-6 items-center gap-2">
                      <span className="inline-flex size-6 items-center justify-center rounded-md bg-sunken [&_svg]:size-4">{n.icon}</span>
                      <span className="min-w-0 flex-1 truncate text-[0.875rem] font-medium text-fg">{n.name}</span>
                      <StatusPill s={n.status} label={statusLabels[n.status]} dim={n.status === "queued"} />
                    </div>
                    <p className={cn("mt-[0.6875rem] truncate text-[0.8125rem] leading-4", n.status === "queued" ? "text-[#cdcdd0]" : "text-muted")}>{n.task}</p>
                    <div className={cn("mt-4 flex h-6 items-center gap-2 rounded-md bg-sunken px-2 text-[0.8125rem]", n.status === "queued" ? "text-[#cdcdd0]" : "text-[#909096]")}>
                      <span className="flex items-center gap-1 text-muted [&_svg]:size-3.5">{n.tools}</span>
                      <span className="min-w-0 flex-1 truncate">{n.model}</span>
                      <span className="text-fg">{n.cost}</span>
                      {(n.time || live) && <span className={n.status === "queued" ? "text-[#cdcdd0]" : "text-muted"}>· {live ? fmtDur(n.liveSeconds! + t) : n.time}</span>}
                    </div>
                  </article>
                </div>
              );
            })}
          </FitLayer>
          <div className="absolute bottom-[1.375rem] left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-line-strong bg-surface px-2 py-1">
            <button type="button" aria-label={labels.center} onClick={onCenter} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><Crosshair className="size-4" /></button>
            <button type="button" aria-label={labels.fit} onClick={() => setZoom(70)} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><Maximize2 className="size-4" /></button>
            <button type="button" aria-label={labels.zoomOut} onClick={() => setZoom((z) => Math.max(40, z - 10))} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><Minus className="size-4" /></button>
            <span className="w-10 text-center text-[0.8125rem] text-fg">{zoom}%</span>
            <button type="button" aria-label={labels.zoomIn} onClick={() => setZoom((z) => Math.min(120, z + 10))} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><Plus className="size-4" /></button>
          </div>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden border-t border-line-strong @max-[72rem]/main:overflow-x-auto">
          <div className="flex h-9 items-start justify-between px-3 pt-[0.1875rem] @max-[40rem]/main:h-auto @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-y-1 @max-[40rem]/main:pb-1">
            <div role="tablist" className="flex gap-1">
              {trace.tabs.map((x) => (
                <button key={x.id} role="tab" aria-selected={x.id === tab} type="button" onClick={() => setTab(x.id)} className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.875rem] hover:text-fg", x.id === tab ? "bg-raised text-fg" : "text-muted")}>
                  {x.label}
                  {x.badge !== undefined && <span className="rounded-md bg-warning-bg px-1 text-[0.6875rem] leading-4 text-warning">{x.badge}</span>}
                </button>
              ))}
            </div>
            <div className="flex h-[1.625rem] items-center gap-5 text-[0.8125rem] text-muted">
              <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" />{trace.stats.progress}</span>
              <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" />{mmss(run)}</span>
              <span className="inline-flex items-center gap-1.5"><Hash className="size-3.5" />{formatTokens ? formatTokens(tokens) : <>{(tokens / 1000).toFixed(1)}K</>}</span>
              <span className="text-fg">{formatCost ? formatCost(cost) : <>${cost.toFixed(2)}</>}</span>
              <ChevronDown className="-ml-2 size-4" />
            </div>
          </div>
          <div className="relative px-3 @max-[72rem]/main:min-w-[72rem]">
            <div className="relative h-[2.1875rem] text-[0.6875rem] uppercase tracking-wide text-[#909096]">
              <span className="absolute left-1 top-[0.625rem]">{trace.header}</span>
              {trace.axis.map((a) => (
                <span key={a.label} className="absolute top-[0.625rem] normal-case tracking-normal" style={{ left: traceLeft + a.s * axisPx - 12 }}>{a.label}</span>
              ))}
            </div>
            <ul className="relative">
              {trace.axis.map((a) => <span key={`g${a.label}`} aria-hidden className="absolute inset-y-0 w-px bg-white/[0.04]" style={{ left: traceLeft - 12 + a.s * axisPx - 4 }} />)}
              {trace.rows.map((r) => {
                const dur = r.running ? r.duration + t : r.duration;
                return (
                  <li key={r.id} className="relative flex h-[1.875rem] items-center text-[0.8125rem] text-fg" style={{ paddingLeft: r.depth * 15 }}>
                    <span className="inline-flex w-4 justify-center text-muted">{r.expanded === undefined ? null : r.expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}</span>
                    <span className="ml-1 inline-flex size-6 items-center justify-center rounded-md bg-[#1c1c1e] [&_svg]:size-3.5">{r.icon}</span>
                    <span className="ml-2">{r.name}</span>
                    <span
                      className="absolute top-1/2 h-[0.375rem] -translate-y-1/2 rounded-full opacity-80"
                      style={{ left: traceLeft - 16 + r.start * axisPx, width: dur * axisPx, backgroundImage: "linear-gradient(90deg,#6a4d86 0 38%,#3e7378 38% 42%,#6a4d86 42% 70%,#3e7378 70% 75%,#6a4d86 75% 100%)" }}
                    />
                    <span className="absolute right-0 text-[0.8125rem] text-muted">{fmtDur(dur)}</span>
                  </li>
                );
              })}
            </ul>
            <div className="pointer-events-none absolute bottom-0 top-[2.1875rem] w-px bg-info/70" style={{ left: traceLeft - 12 + run * axisPx }} />
          </div>
        </div>
      </div>
  );
}

/** Agent orchestration screen: Northwind sidebar around the canvas and the trace (a recording; `autoPlay` ticks the clock). */
export function AgentOrchestrationScreen({ shell, autoPlay = true, ...props }: AgentOrchestrationScreenProps) {
  return (
    <AgentFrame shell={shell} brand="Northwind" activeId="Orchestrations" nav={orchNav} contentClassName="overflow-hidden">
      <AgentOrchestration {...props} autoPlay={autoPlay} onPause={props.onPause ?? noop} onStop={props.onStop ?? noop} />
    </AgentFrame>
  );
}
