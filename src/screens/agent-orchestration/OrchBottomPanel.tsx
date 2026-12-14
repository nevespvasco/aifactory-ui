/** Run details under the canvas: Trace (waterfall), Tokens & cost (table) and Events (log), with the run counters. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, ChevronDown, ChevronRight, Clock3, Coins, Contrast, Layers, ListChecks, WandSparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtDur, mmss, ownCost, ownTokens, type AgentOrchestrationLabels, type OrchModel, type OrchNode, type OrchStatus, type OrchTrace, type TraceRow } from "./orch-types";

/** Left edge of the bars inside the trace list, in native px. */
const TRACK_LEFT = 291;
/** Width kept free at the right of the bars for the duration column. */
const DURATION_COL = 72;
/** Pixels per second of an explicit `axis`. */
const LEGACY_PX = 7;

const tabIcons: Record<string, ReactNode> = {
  trace: <Layers className="size-3.5" />,
  cost: <Coins className="size-3.5" />,
  events: <ListChecks className="size-3.5" />,
};

export interface BottomPanelProps {
  trace: OrchTrace;
  labels: AgentOrchestrationLabels;
  statusLabels: Record<OrchStatus, string>;
  model: OrchModel;
  /** Seconds since load on the simulated clock. */
  t: number;
  /** Run time in seconds. */
  run: number;
  tokens: number;
  cost: number;
  tab: string;
  onTabChange: (id: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Agents drawn at full strength; `null` draws everything at full strength. */
  active: Set<string> | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Ids of the trace rows that show their calls. */
  expanded: string[];
  onExpandedChange: (ids: string[]) => void;
  formatCost: (n: number) => string;
  formatTokens: (n: number) => string;
  /** Extra classes on the root (it fills the space under the canvas). */
  className?: string;
}

const dim = "opacity-40";

function StatusGlyph({ s }: { s: OrchStatus }) {
  if (s === "running") return <span className="size-3.5 animate-spin rounded-full border-2 border-info border-r-transparent" />;
  if (s === "needs") return <Clock3 className="size-3.5 text-warning" />;
  if (s === "failed") return <AlertTriangle className="size-3.5 text-danger" />;
  if (s === "queued") return <span className="size-3.5 rounded-full border border-dashed border-muted" />;
  return null;
}

/** Track of a bar: a pill outline with the model calls as the fill and the tool calls as teal ticks. */
function Bar({ row, node, px, t, waiting }: { row: TraceRow; node?: OrchNode; px: number; t: number; waiting: boolean }) {
  const dur = row.running ? row.duration + t : row.duration;
  const failed = node?.status === "failed";
  const calls = row.calls ?? [];
  const lastEnd = calls.length ? Math.max(...calls.map((c) => c.start + (c.running ? c.duration + t : c.duration))) : row.start + dur;
  const solid = waiting ? Math.max(0, Math.min(dur, lastEnd - row.start)) : dur;
  return (
    <span
      className={cn("absolute top-1/2 h-2 -translate-y-1/2 overflow-hidden rounded-full border", failed ? "border-[#b8453d]" : "border-white/25", row.calls ? "bg-[#5d4580]/85" : "bg-[#6a4d86]/80")}
      style={{ left: TRACK_LEFT + row.start * px, width: Math.max(4, dur * px) }}
    >
      {calls.filter((c) => c.kind === "tool").map((c) => (
        <span key={c.id} className="absolute inset-y-0 bg-[#3e8a92]" style={{ left: (c.start - row.start) * px, width: Math.max(1.5, (c.running ? c.duration + t : c.duration) * px) }} />
      ))}
      {waiting && <span className="absolute inset-y-0 right-0 bg-[repeating-linear-gradient(135deg,#46464e_0_2px,#1b1b1e_2px_5px)]" style={{ left: solid * px }} />}
    </span>
  );
}

function Header({ trace, labels, tab, onTabChange, open, onOpenChange, run, tokens, cost, formatCost, formatTokens }: BottomPanelProps) {
  const compact = "@max-[40rem]/main:h-auto @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-y-1 @max-[40rem]/main:pb-1";
  return (
    <div className={cn("flex h-9 shrink-0 items-start justify-between px-3 pt-[0.1875rem]", compact)}>
      <div role="tablist" aria-label={labels.traceTabs} className="flex gap-1">
        {trace.tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === tab} type="button" onClick={() => { onTabChange(x.id); if (!open) onOpenChange(true); }} className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.875rem] hover:text-fg", x.id === tab ? "bg-raised text-fg" : "text-muted")}>
            {tabIcons[x.id]}
            {x.label}
            {x.badge !== undefined && <span className="rounded-md bg-danger-bg px-1 text-[0.6875rem] leading-4 text-danger">{x.badge}</span>}
          </button>
        ))}
      </div>
      <div className="flex h-[1.625rem] items-center gap-5 text-[0.8125rem] text-muted">
        <span className="inline-flex items-center gap-1.5"><Contrast className="size-3.5" />{trace.stats.progress}</span>
        <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" />{mmss(run)}</span>
        <span className="inline-flex items-center gap-1.5"><WandSparkles className="size-3.5" />{formatTokens(tokens)}</span>
        <span className="text-fg">{formatCost(cost)}</span>
        <button type="button" aria-label={open ? labels.collapseTrace : labels.expandTrace} aria-expanded={open} onClick={() => onOpenChange(!open)} className="-ml-2 inline-flex size-6 items-center justify-center rounded-md hover:bg-white/[0.05] hover:text-fg">
          <ChevronDown className={cn("size-4 transition-transform", !open && "-rotate-180")} />
        </button>
      </div>
    </div>
  );
}

function TraceView(p: BottomPanelProps) {
  const { trace, labels, model, t, run, active, selectedId, onSelect, expanded, onExpandedChange } = p;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setWidth(e!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { px, ticks } = useMemo(() => {
    if (trace.axis) return { px: LEGACY_PX, ticks: trace.axis };
    const span = Math.max(120, Math.ceil((run * 1.5) / 60) * 60);
    const trackW = Math.max(200, width - 24 - TRACK_LEFT - DURATION_COL);
    const list = Array.from({ length: span / 60 + 1 }, (_, i) => ({ s: i * 60, label: i === 0 ? "0s" : `${i}m` }));
    return { px: trackW / span, ticks: list };
  }, [trace.axis, run, width]);
  const rowsRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    rowsRef.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(selectedId)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);
  const toggle = (id: string) => onExpandedChange(expanded.includes(id) ? expanded.filter((x) => x !== id) : [...expanded, id]);

  return (
    <div ref={wrapRef} className="relative px-3 @max-[72rem]/main:min-w-[72rem]">
      <div className="sticky top-0 z-10 h-[2.1875rem] bg-canvas text-[0.6875rem] uppercase tracking-wide text-[#909096] light:text-[#68686e]">
        <span className="absolute left-1 top-[0.625rem]">{trace.header}</span>
        {ticks.map((a) => (
          <span key={a.label} className="absolute top-[0.625rem] normal-case tracking-normal transition-[left] duration-300" style={{ left: TRACK_LEFT + 4 + a.s * px }}>{a.label}</span>
        ))}
      </div>
      <ul ref={rowsRef} className="relative">
        {ticks.map((a) => <span key={`g${a.label}`} aria-hidden className="absolute inset-y-0 w-px bg-white/[0.04] transition-[left] duration-300" style={{ left: TRACK_LEFT + a.s * px }} />)}
        {trace.rows.map((r) => {
          const node = model.byId[r.id];
          const open = expanded.includes(r.id) && !!r.calls?.length;
          const faded = active !== null && !active.has(r.id);
          const dur = r.running ? r.duration + t : r.duration;
          const hasChevron = !!r.calls?.length || r.expanded !== undefined;
          return (
            <li key={r.id} data-row={r.id} className={cn("transition-opacity duration-200", faded && dim, selectedId === r.id && "rounded-md bg-[#18212c]")}>
              <div className="relative flex h-[1.875rem] items-center text-[0.8125rem] text-fg" style={{ paddingLeft: r.depth * 15 }}>
                <button type="button" aria-label={open ? labels.collapseRow : labels.expandRow} aria-expanded={open} disabled={!hasChevron} onClick={() => toggle(r.id)} className="inline-flex w-4 justify-center text-muted disabled:cursor-default">
                  {hasChevron ? (open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />) : null}
                </button>
                <button type="button" aria-pressed={selectedId === r.id} onClick={() => onSelect(r.id)} className="ml-1 inline-flex min-w-0 items-center gap-2 rounded-md text-left">
                  <span className="inline-flex size-6 items-center justify-center rounded-md bg-[#1c1c1e] [&_svg]:size-3.5">{r.icon}</span>
                  <span className="truncate">{r.name}</span>
                </button>
                {node && node.status !== "done" && <span className="absolute inline-flex items-center" style={{ left: TRACK_LEFT - 34 }}><StatusGlyph s={node.status} /></span>}
                <Bar row={r} node={node} px={px} t={t} waiting={node?.status === "needs"} />
                <span className="absolute right-0 pr-1 text-[0.8125rem] text-muted tabular-nums">{fmtDur(dur)}</span>
              </div>
              {open && r.calls && (
                <ul>
                  {r.calls.map((c) => {
                    const cd = c.running ? c.duration + t : c.duration;
                    return (
                      <li key={c.id} className="relative flex h-[1.875rem] items-center text-[0.8125rem]" style={{ paddingLeft: r.depth * 15 + 21 }}>
                        <span className={cn("mr-2 size-2 shrink-0 rounded-[0.1875rem]", c.kind === "model" ? "bg-[#8b74c9]" : "bg-[#3f9aa5]")} />
                        <span className="shrink-0 text-fg">{c.name}</span>
                        {c.detail && <span className="ml-2 truncate text-muted" style={{ maxWidth: TRACK_LEFT - 21 - r.depth * 15 - 100 }}>{c.detail}</span>}
                        <span
                          className={cn("absolute top-1/2 h-3 -translate-y-1/2 rounded-[0.3125rem] border", c.kind === "model" ? "border-[#7b5fb0] bg-[#3a2d52]" : "border-[#4a97a0] bg-[#2a4f56]")}
                          style={{ left: TRACK_LEFT + c.start * px, width: Math.max(3, cd * px) }}
                        />
                        <span className="absolute right-0 pr-1 text-muted tabular-nums">{fmtDur(cd)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <div aria-hidden className="pointer-events-none absolute bottom-0 top-[2.1875rem] w-px bg-info/70" style={{ left: 12 + TRACK_LEFT + run * px }} />
    </div>
  );
}

function CostView({ labels, model, t, active, selectedId, onSelect, formatCost, formatTokens }: BottomPanelProps) {
  const grid = "grid grid-cols-[minmax(11rem,1fr)_9rem_4.75rem_4.75rem_4.75rem_4.75rem_minmax(6rem,14rem)_4.75rem] items-center gap-x-4";
  const nodes = model.order.map((id) => model.byId[id]!);
  const max = Math.max(0.0001, ...nodes.map((n) => ownCost(n, t)));
  const fmtTok = (n: number) => (n === 0 ? "0" : formatTokens(n));
  const headers = [labels.agent, labels.model, labels.input, labels.output, labels.cached, labels.cost, "", labels.branch];
  return (
    <div className="px-3 @max-[72rem]/main:min-w-[72rem]">
      <div className={cn(grid, "sticky top-0 z-10 h-[2.1875rem] bg-canvas px-1 text-[0.6875rem] uppercase tracking-wide text-[#909096] light:text-[#68686e]")}>
        {headers.map((h, i) => <span key={i} className={cn(i >= 2 && i !== 6 && "text-right")}>{h}</span>)}
      </div>
      <ul>
        {nodes.map((n) => {
          const tk = ownTokens(n, t);
          const kids = model.children[n.id] ?? [];
          const branch = model.subtree(n.id).reduce((sum, id) => sum + ownCost(model.byId[id]!, t), 0);
          const faded = active !== null && !active.has(n.id);
          const c = ownCost(n, t);
          return (
            <li key={n.id}>
              <button type="button" aria-pressed={selectedId === n.id} onClick={() => onSelect(n.id)} className={cn(grid, "h-[1.875rem] w-full rounded-md px-1 text-left text-[0.8125rem] text-fg transition-opacity duration-200 hover:bg-white/[0.03]", selectedId === n.id && "bg-[#18212c]", faded && dim)}>
                <span className="flex min-w-0 items-center gap-2" style={{ paddingLeft: model.depth(n.id) * 14 }}>
                  <span className="inline-flex size-4 shrink-0 items-center justify-center [&_svg]:size-3.5">{n.icon}</span>
                  <span className="truncate">{n.name}</span>
                </span>
                <span className="truncate text-muted">{n.model}</span>
                <span className="text-right tabular-nums text-muted">{n.usage ? fmtTok(tk.input) : "–"}</span>
                <span className="text-right tabular-nums text-muted">{n.usage ? fmtTok(tk.output) : "–"}</span>
                <span className="text-right tabular-nums text-muted">{n.usage ? fmtTok(tk.cached) : "–"}</span>
                <span className="text-right tabular-nums">{n.usage ? formatCost(c) : "–"}</span>
                <span aria-hidden className="h-1.5 rounded-full bg-white/[0.06]"><span className="block h-full rounded-full bg-[#9a9aa2]" style={{ width: `${Math.max(2, (c / max) * 100)}%` }} /></span>
                <span className="text-right tabular-nums text-muted">{kids.length > 0 ? formatCost(branch) : ""}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EventsView({ trace, labels, model, run, active, selectedId, onSelect }: BottomPanelProps) {
  const events = useMemo(() => [...(trace.events ?? [])].filter((e) => e.at <= run).sort((a, b) => b.at - a.at), [trace.events, run]);
  const reduced = useReducedMotion();
  if (events.length === 0) return <p className="px-4 pt-3 text-[0.8125rem] text-muted">{labels.noEvents}</p>;
  return (
    <ul className="px-3 pt-1">
      <AnimatePresence initial={false}>
        {events.map((e) => {
          const n = model.byId[e.nodeId];
          const faded = active !== null && !active.has(e.nodeId);
          return (
            <motion.li key={e.id} initial={reduced ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: reduced ? 0 : 0.22 }} className="overflow-hidden">
              <button type="button" aria-pressed={selectedId === e.nodeId} onClick={() => onSelect(e.nodeId)} className={cn("flex h-[2.125rem] w-full items-center gap-3 rounded-md px-2 text-left text-[0.875rem] transition-opacity duration-200 hover:bg-white/[0.03]", faded && dim)}>
                <span className="w-11 shrink-0 text-[0.8125rem] text-muted tabular-nums">{mmss(e.at)}</span>
                <span className="inline-flex w-4 shrink-0 justify-center text-muted [&_svg]:size-3.5">{e.icon}</span>
                <span className="w-44 shrink-0 truncate font-medium text-fg">{n?.name ?? e.nodeId}</span>
                <span className="min-w-0 flex-1 truncate text-muted">{e.text}</span>
                <span className={cn("shrink-0 rounded-md px-2 text-[0.75rem] leading-5", e.kind === "error" ? "bg-danger-bg text-danger" : "bg-raised text-muted")}>{labels.eventKinds[e.kind]}</span>
              </button>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

export function OrchBottomPanel(props: BottomPanelProps) {
  const { tab, open, labels, className } = props;
  const reduced = useReducedMotion();
  return (
    <div className={cn("relative flex min-h-0 flex-col overflow-hidden border-t border-line-strong @max-[72rem]/main:overflow-x-auto", open ? "flex-1" : "h-9 shrink-0", className)}>
      <Header {...props} />
      {open && (
        <div key={tab} role="region" aria-label={labels.traceTabs} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto">
          <motion.div initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : 0.15 }}>
            {tab === "trace" && <TraceView {...props} />}
            {tab === "cost" && <CostView {...props} />}
            {tab === "events" && <EventsView {...props} />}
          </motion.div>
        </div>
      )}
    </div>
  );
}

