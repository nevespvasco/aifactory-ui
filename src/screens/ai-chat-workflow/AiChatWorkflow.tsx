/**
 * Screen: AI chat that builds a workflow. Conversation on the left, a workflow canvas on the right (nodes, labelled
 * edges, controls) with a Logs / Output panel under it. Reuses: _layouts ChatLayout (+ ChatComposer), @/components/{button,icon-button},
 * lucide-react. Nodes and edges are data; positions are native px inside the canvas.
 * Wiring: `shell` (rail), `composer` (send a message), canvas / header callbacks, output tab (`x` / `defaultX` / `onXChange`), `labels`.
 */
import { useState, type HTMLAttributes, type ReactNode } from "react";
import { Building2, ChevronDown, Maximize2, Minus, Play, Plus, Navigation, History, SquarePen } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import type { ChatComposerProps } from "@/components/chat-composer";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";
import { AssistantMark } from "../_shared/chat-screens";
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
  /** Accessible name of the canvas toolbar. */
  canvas: string;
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
  select: "Follow the run",
  canvas: "Canvas",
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
  output: { title: string; empty: string; tabs: [string, string]; /** Accessible name of the Input / Output switch; "Data" by default. */ tabsLabel?: string; /** Accessible name of the step data region; "Step data" by default. */ dataLabel?: string };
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
  purple: "bg-[#8b5cf6]/20 text-[#b79cff]",
  green: "bg-[#12301f] text-[#5fd08a]",
  blue: "bg-[#112a49] text-[#80bdfe]",
  amber: "bg-[#372114] text-[#ffb963]",
  pink: "bg-[#3a1a2a] text-[#f08ab4]",
};

/** Workflow chat screen. */
const pan = (t: number) => {
  const k = (a: number, b: number, from: number, to: number) => from + (to - from) * Math.min(1, Math.max(0, (t - a) / (b - a)));
  if (t < 2) return 296;
  if (t < 2.56) return k(2, 2.56, 296, 0);
  if (t < 4.1) return k(2.56, 4.1, 0, -268);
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
  const t = useSimClock(p.autoPlay ?? true, p.time ?? ((p.autoPlay ?? true) ? 0 : 8), 1, 8);
  const fit = useFitScale<HTMLDivElement>(CANVAS_W);
  const drafting = t < 1.3;
  const [tab, setTab] = useControllableState<string | undefined>({ value: outputTab, defaultValue: defaultOutputTab ?? p.output.tabs[1], onChange: (v) => v !== undefined && onOutputTabChange?.(v) });
  const anim = autoPlay ?? true;
  const enter = anim ? "animate-[ui-in_0.36s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:6px] [--in-scale:0.97]" : undefined;
  const [logsOpen, setLogsOpen] = useState(true);
  const bar = "[box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.08)] light:[box-shadow:inset_0_-0.5px_0_0_rgb(0_0_0/0.08)]";
  const toolBtn = "size-[25.6px] [&_svg]:size-[14.5px]";
  const divider = <span aria-hidden className="mx-[1.7px] h-[12.8px] w-[0.85px] shrink-0 bg-white/14" />;
  const canvas = (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1 bg-sunken" style={{ backgroundImage: "radial-gradient(rgb(255 255 255 / 0.06) 1px, transparent 1px)", backgroundSize: "24px 24px" }}>
        <div className="absolute left-[10.2px] top-[11px] flex h-[30px] items-center gap-[8.5px] rounded-[6px] bg-card px-[8.5px] text-[13.77px] ring-card @max-[26rem]/main:max-w-[calc(100%-6.5rem)]">
          <Building2 aria-hidden className="size-[14.5px] shrink-0 text-white/50" />
          <span className="text-white/50 light:text-black/60 @max-[26rem]/main:truncate">{p.workspace}</span>
          <span aria-hidden className="text-white/50 light:text-black/60">/</span>
          <span className="font-medium text-fg @max-[26rem]/main:truncate">{drafting ? p.draftName : p.workflowName}</span>
        </div>
        <Button size="sm" variant="secondary" className="absolute right-[11px] top-[11px] !bg-fg !text-canvas hover:!bg-fg-soft" disabled={drafting} onClick={p.onPublish}>{p.publishLabel}</Button>
        {drafting && (
          <div aria-hidden className="absolute left-[9.375rem] top-[18.125rem] flex gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[5.75rem] w-[13.125rem] rounded-xl bg-card p-3 opacity-60 ring-card">
                <div className="size-4 rounded bg-raised" />
                <div className="mt-2 h-2 w-3/4 rounded bg-raised" />
                <div className="mt-2 h-2 w-1/2 rounded bg-raised" />
              </div>
            ))}
          </div>
        )}
        <div ref={fit.ref} role="list" className="absolute inset-0 transition-transform duration-500 ease-out-quint" style={{ ...fit.style, transform: `translateX(${pan(t)}px)` }}>
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none" aria-hidden>
          {p.edges.filter((e) => t >= (e.at ?? 0)).map((e) => (
            <g key={e.id} className={anim ? "animate-[ui-fade_0.36s_ease_both]" : undefined} stroke="rgb(255 255 255 / 0.22)" strokeWidth="1.2">
              <path d={e.d} />
              {[e.from, e.to].map((c, i) => <circle key={i} cx={c[0]} cy={c[1]} r="3.5" fill="#141416" />)}
              {e.label && <text x={e.lx} y={e.ly} fontSize="12" fontStyle="italic" fill="#8a8a90" stroke="none" textAnchor="middle">{e.label}</text>}
            </g>
          ))}
        </svg>
        {p.nodes.filter((n) => t >= (n.at ?? 0)).map((n) => (
          <div key={n.id} role="listitem" aria-label={`${n.title}, ${n.status}`} className={cn("absolute", enter)} style={{ left: n.x, top: n.y, width: n.width ?? 238 }}>
            {n.tag && <span className={cn("absolute -top-[1.375rem] left-0 rounded-[4.3px] px-1.5 text-[11.65px] font-medium leading-[14.5px]", tones[n.tone ?? "blue"])}>{n.tag}</span>}
            <div className="h-[93px] rounded-[8.5px] bg-card px-[11px] pt-[11px] ring-card">
              <div className="flex items-start gap-[8.5px]">
                <span className="flex size-[23px] shrink-0 items-center justify-center rounded-[6px] bg-card text-white/50 ring-card [&_svg]:size-[13.65px]">{n.icon}</span>
                <div className="-mt-1">
                  <p className="text-[13.77px] font-medium leading-[17px] text-white">{n.title}</p>
                  {n.subtitle && <p className="text-[11.65px] leading-[14.5px] text-white/50 light:text-black/60">{n.subtitle}</p>}
                </div>
              </div>
              <p className="mt-[1.5px] text-[12.71px] leading-[16px] text-white/62">{n.description}</p>
              <p className="mt-[10.5px] text-[11.65px] leading-[14px] tabular-nums text-white/50 light:text-black/60">{n.status}</p>
            </div>
          </div>
        ))}
        </div>
        <div role="toolbar" aria-label={L.canvas} className="absolute bottom-3 left-3 flex items-center rounded-[7.7px] bg-card p-[1.7px] ring-card">
          <IconButton aria-label={L.zoomOut} variant="ghost" size="sm" className={toolBtn} onClick={onZoomOut}><Minus /></IconButton>
          <IconButton aria-label={L.zoomIn} variant="ghost" size="sm" className={toolBtn} onClick={onZoomIn}><Plus /></IconButton>
          {divider}
          <IconButton aria-label={L.fitView} variant="ghost" size="sm" className={toolBtn} onClick={onFitView}><Maximize2 /></IconButton>
          {divider}
          <IconButton aria-label={L.select} variant="ghost" size="sm" pressed className={cn(toolBtn, "aria-pressed:!bg-[#0077ff]/23 aria-pressed:!text-[#4fb0fe] light:aria-pressed:!text-[#0070d6]")} onClick={onSelectTool}><Navigation /></IconButton>
        </div>
        <button type="button" onClick={p.onTest} className="absolute bottom-3 left-1/2 flex h-[30px] -translate-x-1/2 items-center gap-[6.8px] rounded-[6px] bg-card px-[11px] text-[13.77px] font-medium text-white/90 ring-card transition-colors hover:bg-white/6 @max-[26rem]/main:left-auto @max-[26rem]/main:right-3 @max-[26rem]/main:translate-x-0">
          <Play className="size-[13.65px] text-white/50" />
          {p.testLabel}
        </button>
      </div>
      <div role="region" aria-label={p.logs.title} className="flex h-[267px] shrink-0 bg-card [box-shadow:inset_0_0.5px_0_0_rgb(255_255_255/0.14)] light:[box-shadow:inset_0_0.5px_0_0_rgb(0_0_0/0.1)] @max-[40rem]/main:h-auto @max-[40rem]/main:flex-col">
        <aside className="w-[245.7px] shrink-0 [box-shadow:inset_-0.5px_0_0_0_rgb(255_255_255/0.08)] light:[box-shadow:inset_-0.5px_0_0_0_rgb(0_0_0/0.08)] @max-[40rem]/main:w-auto">
          <header className={cn("flex h-[42.7px] items-center px-[14.5px]", bar)}>
            <button type="button" aria-expanded={logsOpen} onClick={() => setLogsOpen((v) => !v)} className="flex items-center gap-[6.8px] text-[13.77px] font-medium text-white">
              <ChevronDown className={cn("size-[14.5px] text-white/50 transition-transform", !logsOpen && "-rotate-90")} />
              {p.logs.title}
            </button>
          </header>
          <p inert={!logsOpen} hidden={!logsOpen} className="px-[14.5px] pt-[13.65px] text-[12.71px] leading-[17.5px] text-white/50 light:text-black/60">{p.logs.empty}</p>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className={cn("flex h-[42.7px] shrink-0 items-center justify-between pl-[14.5px] pr-[72px]", bar)}>
            <b className="text-[13.77px] font-medium text-white">{p.output.title}</b>
            <div role="tablist" aria-label={p.output.tabsLabel ?? "Data"} className="flex">
              {p.output.tabs.map((t) => (
                <button key={t} role="tab" type="button" aria-selected={t === tab} onClick={() => setTab(t)} className={cn("h-[27px] rounded-[6px] px-[11px] text-[12.71px] font-medium text-white/50 light:text-black/60 transition-colors hover:text-fg", t === tab && "bg-white/6 text-white/90")}>{t}</button>
              ))}
            </div>
          </header>
          <div role="region" aria-label={p.output.dataLabel ?? "Step data"} className="min-h-0 flex-1 px-[14.5px] pt-[13.65px]">
            <p className="text-[12.71px] leading-[17.5px] text-white/50 light:text-black/60">{p.output.empty}</p>
          </div>
        </div>
      </div>
    </div>
  );
  return (
    <ChatLayout
      {...rest}
      className={cn(STACK, rest.className)}
      shell={shell}
      title={p.title}
      threadWidth={403}
      titleIcon={<span className="inline-flex size-[25.6px] items-center justify-center rounded-[7.7px] bg-card ring-card"><AssistantMark /></span>}
      headerActions={
        <>
          <IconButton aria-label={L.history} variant="ghost" size="md" className="size-[30px] [&_svg]:size-[16.2px]" onClick={onHistory}><History /></IconButton>
          <IconButton aria-label={L.newChat} variant="ghost" size="md" className="size-[30px] [&_svg]:size-[16.2px]" onClick={onNewChat}><SquarePen /></IconButton>
        </>
      }
      composer={{
        placeholder: p.placeholder,
        approvalLabel: L.approval,
        modes: [{ value: "auto", label: L.modeAuto }, { value: "fast", label: L.modeFast }],
        defaultMode: "auto",
        onAttach: () => {},
        onVoice: () => {},
        approvalIconOnly: true,
        ...composer,
      }}
      rail={canvas}
    >
      <div className="ml-auto max-w-[313px] rounded-[12.8px] bg-white/6 px-3 py-[10px] text-[13.77px] leading-[21.3px] text-fg @max-[30rem]/main:max-w-full">{p.userMessage}</div>
      {t >= 1.0 && <p className={cn("mt-[5px] text-[13.77px] leading-[21.3px] text-fg", enter)}>{p.answer}</p>}
      {t >= 3.6 && <p className={cn("mt-2 text-[13.77px] leading-[21.3px] text-fg", enter)}>{p.closing}</p>}
    </ChatLayout>
  );
}
