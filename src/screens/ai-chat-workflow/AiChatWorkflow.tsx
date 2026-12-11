/**
 * Screen: AI chat that builds a workflow. Conversation on the left, a workflow canvas on the right (nodes, labelled
 * edges, controls) with a Logs / Output panel under it. Reuses: _layouts ChatLayout (+ ChatComposer), @/components/{button,icon-button},
 * lucide-react. Nodes and edges are data; positions are native px inside the canvas.
 * Wiring: `shell` (rail), `composer` (send a message), canvas / header callbacks, output tab (`x` / `defaultX` / `onXChange`), `labels`.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { ChevronDown, Maximize2, Minus, Play, Plus, Navigation, History, SquarePen } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import type { ChatComposerProps } from "@/components/chat-composer";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";
import { useSimClock } from "../_shared/use-sim-clock";
import { ChatLayout, type ChatLayoutProps } from "../_layouts";

export interface FlowNode {
  id: string;
  x: number;
  y: number;
  /** Tag above the node ("Generate"). */
  tag?: string;
  tone?: "purple" | "green" | "blue" | "amber" | "pink";
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  description: string;
  status: string;
  /** Seconds into the timeline when the node appears. */
  at?: number;
  width?: number;
}
export interface FlowEdge {
  id: string;
  /** SVG path in canvas px. */
  d: string;
  label?: string;
  lx?: number;
  ly?: number;
  /** Seconds into the timeline when the edge appears. */
  at?: number;
  /** Connector dots. */
  from: [number, number];
  to: [number, number];
}
/** UI text of the workflow chat screen that is not data. */
export interface AiChatWorkflowLabels {
  zoomOut: string;
  zoomIn: string;
  fitView: string;
  /** The canvas "select" tool button. */
  select: string;
  history: string;
  newChat: string;
  /** Label of the composer's approval toggle (icon only; accessible name). */
  approval: string;
  /** Composer mode menu entries. */
  modeAuto: string;
  modeFast: string;
}
const defaultLabels: AiChatWorkflowLabels = {
  zoomOut: "Zoom out",
  zoomIn: "Zoom in",
  fitView: "Fit to view",
  select: "Select",
  history: "History",
  newChat: "New chat",
  approval: "Approval",
  modeAuto: "Auto",
  modeFast: "Fast",
};

export interface AiChatWorkflowProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children" | "placeholder"> {
  /**
   * Props for the collapsed rail (nav icons, user...). Nav item ids come from `nav`; `navLabels` / `sectionLabels` /
   * `brandIcon` / `onBrandClick` translate and decorate it (see `ScreenShell`).
   */
  shell: ChatLayoutProps["shell"];
  /** Props merged over the docked composer's defaults: `onSubmit`, `value` / `onValueChange`, `placeholder`, `onModeChange`, `labels`... */
  composer?: Partial<ChatComposerProps>;
  /** Override the screen's fixed text (aria-labels, composer mode names). */
  labels?: Partial<AiChatWorkflowLabels>;
  /** Active tab of the output panel, one of `output.tabs` (controlled). */
  outputTab?: string;
  /** Initial tab of the output panel; the second tab by default. */
  defaultOutputTab?: string;
  /** Called with the tab when the Input / Output switch is used. */
  onOutputTabChange?: (tab: string) => void;
  title: string;
  placeholder: string;
  /** Conversation: user message, then the answer as rich nodes. */
  userMessage: string;
  answer: ReactNode;
  /** Closing paragraph that appears once the graph is built. */
  closing: ReactNode;
  /** Name shown while the workflow is being drafted. */
  draftName: string;
  /** Plays the build-up (skeleton, nodes, pan). */
  autoPlay?: boolean;
  /** Frozen time in seconds when autoPlay is off. */
  time?: number;
  workspace: string;
  workflowName: string;
  publishLabel: string;
  testLabel: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  logs: { title: string; empty: string };
  output: { title: string; empty: string; tabs: [string, string] };
  onPublish?: () => void;
  onTest?: () => void;
  /** Called by the canvas "zoom out" button. */
  onZoomOut?: () => void;
  /** Called by the canvas "zoom in" button. */
  onZoomIn?: () => void;
  /** Called by the canvas "fit to view" button. */
  onFitView?: () => void;
  /** Called by the canvas "select" tool button. */
  onSelectTool?: () => void;
  /** Called by the conversation header's history button. */
  onHistory?: () => void;
  /** Called by the conversation header's new chat button. */
  onNewChat?: () => void;
}

/** Width the canvas is designed for (about the canvas column at the reference size); narrower columns shrink it with `useFitScale`. */
const CANVAS_W = 1060;
/**
 * Below 56rem of content width the conversation column (fixed 393 px by ChatLayout) and the canvas stack: the layout's inner
 * row becomes a scrolling column, the conversation is full width and the canvas panel gets a fixed height underneath.
 */
const STACK =
  "@max-[56rem]/main:[&_main>div]:flex-col @max-[56rem]/main:[&_main>div]:overflow-y-auto! @max-[56rem]/main:[&_main>div>section]:w-full! " +
  "@max-[56rem]/main:[&_main>div>section]:border-r-0! @max-[56rem]/main:[&_main>div>section]:border-b @max-[56rem]/main:[&_main>div>div:last-child]:flex-none! " +
  "@max-[56rem]/main:[&_main>div>div:last-child]:h-[44rem]!";

const tones = {
  purple: "bg-[#2a2145] text-[#b9a2ff]",
  green: "bg-[#12301f] text-[#5fd08a]",
  blue: "bg-[#112a49] text-[#80bdfe]",
  amber: "bg-[#372114] text-[#ffb963]",
  pink: "bg-[#3a1a2a] text-[#f08ab4]",
};

/** Workflow chat screen. */
const pan = (t: number) => {
  const k = (a: number, b: number, from: number, to: number) => from + (to - from) * Math.min(1, Math.max(0, (t - a) / (b - a)));
  if (t < 2.6) return 296;
  if (t < 4.1) return k(2.6, 4.1, 296, -268);
  return k(4.1, 5.5, -268, 0);
};

export function AiChatWorkflow({
  shell, composer, labels, outputTab, defaultOutputTab, onOutputTabChange, onZoomOut, onZoomIn, onFitView, onSelectTool, onHistory, onNewChat, ...p
}: AiChatWorkflowProps) {
  const {
    title, placeholder, userMessage, answer, closing, draftName, autoPlay, time, workspace, workflowName, publishLabel, testLabel,
    nodes, edges, logs, output, onPublish, onTest, ...rest
  } = p;
  const L = { ...defaultLabels, ...labels };
  const t = useSimClock(p.autoPlay ?? true, p.time ?? 8, 1, 8);
  const fit = useFitScale<HTMLDivElement>(CANVAS_W);
  const drafting = t < 1.3;
  const vis = (at = 0) => ({ opacity: t >= at ? 1 : 0, transition: "opacity 400ms" });
  const [tab, setTab] = useControllableState<string | undefined>({ value: outputTab, defaultValue: defaultOutputTab ?? p.output.tabs[1], onChange: (v) => v !== undefined && onOutputTabChange?.(v) });
  const canvas = (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1" style={{ backgroundImage: "radial-gradient(rgb(255 255 255 / 0.06) 1px, transparent 1px)", backgroundSize: "24px 24px" }}>
        <div className="absolute left-3 top-3 flex h-8 items-center gap-2 rounded-lg border border-line bg-[#18181a] px-3 text-[0.875rem] @max-[26rem]/main:max-w-[calc(100%-6.5rem)]">
          <span className="text-muted @max-[26rem]/main:truncate">{p.workspace}</span>
          <span className="text-[#909096]">/</span>
          <span className="font-medium text-fg @max-[26rem]/main:truncate">{drafting ? p.draftName : p.workflowName}</span>
        </div>
        <Button size="sm" variant="secondary" className="absolute right-3 top-3 !bg-fg !text-canvas hover:!bg-fg-soft" disabled={drafting} onClick={p.onPublish}>{p.publishLabel}</Button>
        {drafting && (
          <div aria-hidden className="absolute left-[9.375rem] top-[18.125rem] flex gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[5.75rem] w-[13.125rem] rounded-xl border border-line bg-[#18181a] p-3 opacity-60">
                <div className="size-4 rounded bg-raised" />
                <div className="mt-2 h-2 w-3/4 rounded bg-raised" />
                <div className="mt-2 h-2 w-1/2 rounded bg-raised" />
              </div>
            ))}
          </div>
        )}
        <div ref={fit.ref} className="absolute inset-0 transition-transform duration-500 ease-out-quint" style={{ ...fit.style, transform: `translateX(${pan(t)}px)` }}>
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none" aria-hidden>
          {p.edges.map((e) => (
            <g key={e.id} style={vis(e.at)} stroke="rgb(255 255 255 / 0.22)" strokeWidth="1.2">
              <path d={e.d} />
              {[e.from, e.to].map((c, i) => <circle key={i} cx={c[0]} cy={c[1]} r="3.5" fill="#141416" />)}
              {e.label && <text x={e.lx} y={e.ly} fontSize="12" fontStyle="italic" fill="#8a8a90" stroke="none" textAnchor="middle">{e.label}</text>}
            </g>
          ))}
        </svg>
        {p.nodes.map((n) => (
          <div key={n.id} className="absolute" style={{ left: n.x, top: n.y, width: n.width ?? 238, ...vis(n.at) }}>
            {n.tag && <span className={cn("absolute -top-[1.375rem] left-0 rounded-[0.3125rem] px-1.5 text-[0.75rem] leading-[1.1875rem]", tones[n.tone ?? "blue"])}>{n.tag}</span>}
            <div className="rounded-xl border border-line bg-[#18181a] px-3 py-2.5 opacity-70">
              <div className="flex items-center gap-2.5">
                <span className="flex size-6 items-center justify-center text-muted [&_svg]:size-4">{n.icon}</span>
                <div className="leading-[1.0625rem]">
                  <p className="text-[0.875rem] text-fg">{n.title}</p>
                  {n.subtitle && <p className="text-[0.75rem] text-muted">{n.subtitle}</p>}
                </div>
              </div>
              <p className="mt-1 text-[0.8125rem] leading-5 text-fg-soft">{n.description}</p>
              <p className="mt-1 text-[0.75rem] leading-4 text-[#909096]">{n.status}</p>
            </div>
          </div>
        ))}
        </div>
        <div className="absolute bottom-3 left-3 flex items-center gap-0.5 rounded-lg border border-line bg-[#18181a] p-1">
          <IconButton aria-label={L.zoomOut} size="sm" onClick={onZoomOut}><Minus /></IconButton>
          <IconButton aria-label={L.zoomIn} size="sm" onClick={onZoomIn}><Plus /></IconButton>
          <IconButton aria-label={L.fitView} size="sm" onClick={onFitView}><Maximize2 /></IconButton>
          <IconButton aria-label={L.select} size="sm" pressed onClick={onSelectTool} className="!bg-[#1d3b66] !text-info"><Navigation /></IconButton>
        </div>
        <button type="button" onClick={p.onTest} className="absolute bottom-3 left-1/2 flex h-8 -translate-x-1/2 items-center gap-2 @max-[26rem]/main:left-auto @max-[26rem]/main:right-3 @max-[26rem]/main:translate-x-0 rounded-lg border border-line bg-[#18181a] px-3 text-[0.875rem] text-fg hover:bg-raised">
          <Play className="size-3.5" />
          {p.testLabel}
        </button>
      </div>
      <div className="flex h-[16.875rem] shrink-0 border-t border-line @max-[40rem]/main:h-auto @max-[40rem]/main:flex-col">
        <section aria-label={p.logs.title} className="w-[15.5rem] shrink-0 border-r border-line px-4 pt-3 @max-[40rem]/main:w-auto @max-[40rem]/main:border-b @max-[40rem]/main:border-r-0 @max-[40rem]/main:pb-3">
          <h3 className="flex items-center gap-2 text-[0.875rem] font-medium text-fg"><ChevronDown className="size-3.5 text-muted" />{p.logs.title}</h3>
          <p className="mt-3 text-[0.8125rem] leading-5 text-muted">{p.logs.empty}</p>
        </section>
        <section aria-label={p.output.title} className="min-w-0 flex-1 px-4 pt-3 @max-[40rem]/main:pb-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[0.875rem] font-medium text-fg">{p.output.title}</h3>
            <div role="tablist" className="flex rounded-lg bg-[#1d1d1f] p-0.5 text-[0.8125rem]">
              {p.output.tabs.map((t) => (
                <button key={t} role="tab" type="button" aria-selected={t === tab} onClick={() => setTab(t)} className={cn("h-6 rounded-md px-2.5 text-muted transition-colors hover:text-fg", t === tab && "bg-raised text-fg")}>{t}</button>
              ))}
            </div>
          </div>
          <p className="mt-3 text-[0.8125rem] leading-5 text-muted">{p.output.empty}</p>
        </section>
      </div>
    </div>
  );
  return (
    <ChatLayout
      {...rest}
      className={cn(STACK, rest.className)}
      shell={shell}
      title={p.title}
      titleIcon={<span className="inline-flex size-6 items-center justify-center rounded-md bg-info-bg text-info"><Navigation className="!size-3.5" /></span>}
      headerActions={<><IconButton aria-label={L.history} size="sm" onClick={onHistory}><History /></IconButton><IconButton aria-label={L.newChat} size="sm" onClick={onNewChat}><SquarePen /></IconButton></>}
      composer={{
        placeholder: p.placeholder,
        approvalLabel: L.approval,
        modes: [{ value: "auto", label: L.modeAuto }, { value: "fast", label: L.modeFast }],
        defaultMode: "auto",
        onAttach: () => {},
        onVoice: () => {},
        approvalIconOnly: true,
        minHeight: 64,
        ...composer,
      }}
      rail={canvas}
    >
      <div className="ml-auto max-w-[21.25rem] rounded-xl bg-surface px-3 py-2 @max-[30rem]/main:max-w-full text-[0.875rem] leading-5 text-fg">{p.userMessage}</div>
      <p className="mt-1 text-[0.875rem] leading-5 text-fg" style={vis(1.0)}>{p.answer}</p>
      <p className="mt-2 text-[0.875rem] leading-5 text-fg" style={vis(3.6)}>{p.closing}</p>
    </ChatLayout>
  );
}
