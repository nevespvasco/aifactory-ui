/**
 * Screen: workflow builder (Northwind > Customer onboarding > Main). Breadcrumb bar with Publish, a node library panel
 * (triggers / tools / logic / actions), a dotted canvas with typed nodes, port-to-port connectors (with YES / NO branch
 * labels and "+" add handles) and a bottom toolbar (add, pointer, comment, fit, zoom, run).
 * Reuses: screens/_shared/product-app (AppShell), @/components/button, lucide-react.
 */
import type { HTMLAttributes, KeyboardEvent, ReactNode } from "react";
import { MessageSquare, Minus, MousePointer2, Plus, Rocket, ChevronDown, Maximize2, X, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";
import { Button } from "@/components/button";
import type { ScreenShell } from "../_layouts";
import { ProductApp, type ProductNavGroup } from "../_shared/product-app";

export type NodeKind = "trigger" | "agent" | "tool" | "logic" | "action";

export interface FlowNodeChip {
  label: string;
  icon?: ReactNode;
  /** Accent-tinted chip. */
  accent?: boolean;
}
export interface FlowNodeData {
  id: string;
  kind: NodeKind;
  /** Upper-case tag above the node ("TRIGGER"). */
  kindLabel: string;
  /** Position of the node's top-left corner in canvas px. */
  x: number;
  y: number;
  title: string;
  icon: ReactNode;
  /** Pill at the right of the title. */
  badge?: { text: string; tone?: "neutral" | "danger" };
  description: string;
  /** Description in the danger colour (unconfigured nodes). */
  descriptionDanger?: boolean;
  /** Mono strip under the description. */
  code?: string;
  /** Chip row instead of a code strip. */
  chips?: FlowNodeChip[];
  /** Show a blue "+" handle below the node. */
  addAfter?: boolean;
}
export interface WorkflowEdge {
  from: string;
  to: string;
  /** Horizontal offset of the outgoing port from the node's centre. */
  fromDx?: number;
  /** Label on the line ("YES"). */
  label?: string;
}
export interface LibraryItem {
  id: string;
  label: string;
  icon: ReactNode;
}
export interface LibrarySection {
  id: string;
  label: string;
  items: LibraryItem[];
}
export type FlowTool = "add" | "pointer" | "comment";

/** Fixed words of the workflow builder (aria-labels); English by default. */
export interface WorkflowBuilderLabels {
  /** Accessible name of the library panel's close button. */
  closePanel: string;
  /** Accessible name of the canvas toolbar. */
  canvas: string;
  /** Accessible name of the add-node tool. */
  addNode: string;
  /** Accessible name of the pointer tool. */
  pointer: string;
  /** Accessible name of the comment tool. */
  comment: string;
  /** Accessible name of the fit-to-screen button. */
  fitToScreen: string;
  /** Accessible name of the zoom-out button. */
  zoomOut: string;
  /** Accessible name of the zoom-in button. */
  zoomIn: string;
  /** Accessible name of the run button. */
  run: string;
  /** Accessible name of the "+" handle below a node. */
  addStepAfter: (title: string) => string;
}
export const defaultWorkflowBuilderLabels: WorkflowBuilderLabels = {
  closePanel: "Close panel",
  canvas: "Canvas",
  addNode: "Add node",
  pointer: "Pointer",
  comment: "Comment",
  fitToScreen: "Fit to screen",
  zoomOut: "Zoom out",
  zoomIn: "Zoom in",
  run: "Run",
  addStepAfter: (title) => `Add a step after ${title}`,
};

export interface WorkflowBuilderScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title" | "placeholder"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translations, `fluid`. */
  shell?: ScreenShell;
  /** Translated fixed words (aria-labels). */
  labels?: Partial<WorkflowBuilderLabels>;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  crumbs: { workspace: string; team: string; flow: string; branch: string; env: string };
  publish: string;
  library: { title: string; sections: LibrarySection[] };
  nodes: FlowNodeData[];
  edges: WorkflowEdge[];
  /** Initial zoom in percent. */
  zoom?: number;
  /** Controlled zoom in percent (`zoom` stays the initial value). */
  zoomLevel?: number;
  /** Called when the zoom changes. */
  onZoomChange?: (zoom: number) => void;
  /** Controlled canvas tool. */
  tool?: FlowTool;
  /** Initial canvas tool when uncontrolled; "pointer" by default. */
  defaultTool?: FlowTool;
  /** Called when the canvas tool changes. */
  onToolChange?: (tool: FlowTool) => void;
  /** Called with the library item id and item when a library entry is pressed. */
  onAddNode?: (itemId: string, item: LibraryItem) => void;
  /** Called when Publish is pressed. */
  onPublish?: () => void;
  /** Called with the node id and node when the "+" handle below a node is pressed. */
  onAddAfter?: (nodeId: string, node: FlowNodeData) => void;
  /** Called with the node id and node when a node is pressed (nodes are inert without it). */
  onSelectNode?: (nodeId: string, node: FlowNodeData) => void;
  /** Called when the library panel's close button is pressed. */
  onCloseLibrary?: () => void;
  /** Called when the fit-to-screen button is pressed. */
  onFit?: () => void;
  /** Called when the run button is pressed. */
  onRun?: () => void;
}

export const NODE_W = 270;
export const NODE_H = 108;
/** Width of the canvas content (right edge of the right-most node plus margin): below it the node layers shrink to fit. */
const CANVAS_FIT_W = 1125;

const tagTone: Record<NodeKind, string> = {
  trigger: "border-[#1f4a78] bg-[#14304f] text-[#58aef5]",
  agent: "border-[#4a3a75] bg-[#2a2040] text-[#b690ee]",
  tool: "border-[#34363c] bg-[#1d1f23] text-[#b4b6bb]",
  logic: "border-[#5a4020] bg-[#3a2a15] text-[#e8a548]",
  action: "border-[#1d5a3a] bg-[#10331f] text-[#4cc884]",
};

function Port({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r="4.5" fill="#141416" stroke="#5a5a5f" strokeWidth="1.25" />;
}

function Node({ n, onSelect }: { n: FlowNodeData; onSelect?: (id: string, node: FlowNodeData) => void }) {
  return (
    <div className="absolute" style={{ left: n.x, top: n.y, width: NODE_W }}>
      <span className={cn("absolute -top-[1rem] left-0 z-10 inline-flex h-[1.125rem] items-center rounded-[0.3125rem] border px-[0.4375rem] text-[0.65625rem] font-medium uppercase leading-none tracking-[0.06em]", tagTone[n.kind])}>
        {n.kindLabel}
      </span>
      <article
        {...(onSelect && {
          tabIndex: 0,
          onClick: () => onSelect(n.id, n),
          onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
            if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              onSelect(n.id, n);
            }
          },
        })}
        className={cn("rounded-xl border border-line bg-surface px-3 pb-[0.625rem] pt-3", onSelect && "cursor-pointer")}
        style={{ height: NODE_H }}
      >
        <div className="flex items-center gap-3">
          <span className={cn("inline-flex size-[1.125rem] shrink-0 items-center justify-center [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]", n.badge?.tone === "danger" ? "text-danger" : "text-fg-soft")}>{n.icon}</span>
          <h3 className="min-w-0 flex-1 truncate text-[0.875rem] font-medium leading-5 text-fg">{n.title}</h3>
          {n.badge && (
            <span className={cn("inline-flex h-[1.125rem] shrink-0 items-center rounded-[0.3125rem] px-[0.3125rem] text-[0.6875rem] leading-none", n.badge.tone === "danger" ? "bg-danger-bg text-danger" : "bg-raised text-muted")}>{n.badge.text}</span>
          )}
        </div>
        <p className={cn("mt-[0.3125rem] truncate pl-[1.875rem] text-[0.8125rem] leading-5", n.descriptionDanger ? "text-danger" : "text-muted")}>{n.description}</p>
        {n.code && <div className="mt-[0.4375rem] truncate rounded-md bg-[#232325] px-2 py-[0.375rem] font-mono text-[0.71875rem] leading-4 text-muted">{n.code}</div>}
        {n.chips && (
          <div className="mt-[0.4375rem] flex gap-1">
            {n.chips.map((c) => (
              <span key={c.label} className={cn("inline-flex h-7 items-center gap-1 rounded-md px-2 text-[0.78125rem] [&_svg]:size-3", c.accent ? "bg-[#382b45] text-[#c9a4f5]" : "bg-[#232325] text-fg-soft")}>
                {c.icon}
                {c.label}
              </span>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}

/** Workflow builder screen. */
export function WorkflowBuilderScreen({
  shell, labels, workspace, nav, active, crumbs, publish, library, nodes, edges, zoom: initialZoom, zoomLevel, onZoomChange,
  tool: toolProp, defaultTool = "pointer", onToolChange, onAddNode, onPublish, onAddAfter, onSelectNode, onCloseLibrary, onFit, onRun, ...rest
}: WorkflowBuilderScreenProps) {
  const p = { crumbs, publish, library, nodes, edges };
  const t = { ...defaultWorkflowBuilderLabels, ...labels };
  const [zoom, setZoom] = useControllableState({ value: zoomLevel, defaultValue: initialZoom ?? 94, onChange: onZoomChange });
  const [tool, setTool] = useControllableState<FlowTool>({ value: toolProp, defaultValue: defaultTool, onChange: onToolChange });
  const fit = useFitScale<HTMLDivElement>(CANVAS_FIT_W);
  const byId = Object.fromEntries(p.nodes.map((n) => [n.id, n]));
  const toolBtn = "inline-flex size-[1.8125rem] items-center justify-center rounded-lg text-fg-soft transition-colors hover:bg-white/[0.06] hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]";
  return (
    <ProductApp {...rest} shell={shell} workspace={workspace} nav={nav} active={active} contentClassName="overflow-hidden">
      <div className="relative h-full overflow-hidden bg-[radial-gradient(#2c2c2f_1px,transparent_1px)] [background-position:10px_10px] [background-size:20px_20px]">
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" style={fit.style} aria-hidden>
          {p.edges.map((e) => {
            const a = byId[e.from];
            const b = byId[e.to];
            if (!a || !b) return null;
            const x1 = a.x + NODE_W / 2 + (e.fromDx ?? 0);
            const y1 = a.y + NODE_H + 0;
            const x2 = b.x + NODE_W / 2;
            const y2 = b.y;
            const mid = (y1 + y2) / 2;
            const d = x1 === x2 ? `M${x1} ${y1}V${y2}` : `M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}`;
            return (
              <g key={`${e.from}-${e.to}`}>
                <path d={d} fill="none" stroke="#3b3b3f" strokeWidth="1.5" />
                <Port x={x1} y={y1} />
                <Port x={x2} y={y2} />
                {e.label && (
                  <g>
                    <rect x={(x1 + x2) / 2 - 18} y={mid - 8} width="36" height="16" rx="3" fill="#141416" />
                    <text x={(x1 + x2) / 2} y={mid + 3.5} textAnchor="middle" fontSize="10" letterSpacing="1" fill="#8d8d92">
                      {e.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {p.nodes.filter((n) => n.addAfter).map((n) => (
            <g key={`add-${n.id}`}>
              <path d={`M${n.x + NODE_W / 2} ${n.y + NODE_H}V${n.y + NODE_H + 22}`} stroke="#3b3b3f" strokeWidth="1.5" />
              <Port x={n.x + NODE_W / 2} y={n.y + NODE_H} />
            </g>
          ))}
        </svg>
        <div ref={fit.ref} className="absolute inset-0 origin-center" style={{ transform: `scale(${zoom / 94})`, ...fit.style }}>
          {p.nodes.map((n) => (
            <Node key={n.id} n={n} onSelect={onSelectNode} />
          ))}
          {p.nodes.filter((n) => n.addAfter).map((n) => (
            <button
              key={`btn-${n.id}`}
              type="button"
              aria-label={t.addStepAfter(n.title)}
              onClick={() => onAddAfter?.(n.id, n)}
              className="absolute inline-flex size-4 items-center justify-center rounded-full bg-accent text-[#0d1624] transition-transform hover:scale-110"
              style={{ left: n.x + NODE_W / 2 - 8, top: n.y + NODE_H + 14 }}
            >
              <Plus className="size-3 stroke-[3]" />
            </button>
          ))}
        </div>

        <div className="absolute left-[0.875rem] top-[0.875rem] flex items-center gap-2 @max-[44rem]/main:right-[0.875rem]">
          <div className="flex h-[2.4375rem] items-center gap-1.5 rounded-xl @max-[44rem]/main:min-w-0 @max-[44rem]/main:flex-1 @max-[44rem]/main:overflow-x-auto @max-[44rem]/main:whitespace-nowrap @max-[44rem]/main:[&>*]:shrink-0 border border-line bg-surface px-2.5 text-[0.875rem] text-fg">
            <span className="inline-flex size-[1.125rem] items-center justify-center rounded-[0.3125rem] bg-raised text-[0.6875rem]">{p.crumbs.workspace[0]}</span>
            {p.crumbs.workspace}
            <span className="rounded-[0.3125rem] bg-[#1f3352] px-1.5 py-[0.125rem] text-[0.65625rem] font-medium uppercase tracking-[0.04em] text-[#58aef5]">{p.crumbs.team}</span>
            <ChevronDown className="size-3.5 text-muted" />
            <span className="mx-1 text-subtle">/</span>
            {p.crumbs.flow}
            <ChevronDown className="size-3.5 text-muted" />
            <span className="mx-1 text-subtle">/</span>
            {p.crumbs.branch}
            <span className="rounded-[0.3125rem] bg-raised px-1.5 py-[0.125rem] text-[0.65625rem] font-medium uppercase tracking-[0.04em] text-muted">{p.crumbs.env}</span>
            <ChevronDown className="size-3.5 text-muted" />
          </div>
          <Button variant="primary" size="sm" className="h-[1.8125rem] @max-[44rem]/main:shrink-0" leadingIcon={<Rocket className="!size-4" />} onClick={onPublish}>
            {p.publish}
          </Button>
        </div>

        <aside aria-label={p.library.title} className="absolute left-[0.875rem] top-[3.8125rem] bottom-[1rem] w-[14.375rem] overflow-hidden rounded-xl border border-line bg-[#1c1c1e] px-[0.875rem] pt-[0.5rem] @max-[40rem]/main:bottom-[3.5rem] @max-[40rem]/main:overflow-y-auto">
          <div className="flex h-7 items-center justify-between text-[0.875rem] font-medium text-fg">
            {p.library.title}
            <button type="button" aria-label={t.closePanel} onClick={onCloseLibrary} className="inline-flex size-6 items-center justify-center rounded-md text-muted hover:bg-white/[0.06] hover:text-fg">
              <X className="size-4" />
            </button>
          </div>
          {p.library.sections.map((s, i) => (
            <section key={s.id} className={cn(i > 0 && "mt-[0.5rem] border-t border-line pt-[0.6875rem]", i === 0 && "mt-[0.1875rem]")}>
              <h4 className="flex items-baseline gap-1.5 px-1 pb-[0.4375rem] text-[0.6875rem] uppercase leading-4 tracking-[0.06em] text-[#909096] light:text-[#68686e]">
                {s.label}
                <span className="tracking-normal">{s.items.length}</span>
              </h4>
              <ul>
                {s.items.map((it) => (
                  <li key={it.id}>
                    <button
                      type="button"
                      onClick={() => onAddNode?.(it.id, it)}
                      className="flex h-[1.975rem] w-full items-center gap-3 rounded-md px-1 text-left text-[0.875rem] text-fg-soft transition-colors hover:bg-white/[0.05] hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5] [&_svg]:text-muted"
                    >
                      {it.icon}
                      {it.label}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </aside>

        <div role="toolbar" aria-label={t.canvas} className="absolute bottom-[0.875rem] left-1/2 flex h-[2.125rem] -translate-x-[8%] items-center gap-[0.375rem] @max-[40rem]/main:left-[0.875rem] @max-[40rem]/main:right-[0.875rem] @max-[40rem]/main:translate-x-0 @max-[40rem]/main:overflow-x-auto @max-[40rem]/main:[&>*]:shrink-0 px-[0.3125rem] rounded-xl border border-line bg-surface py-[0.125rem] shadow-card">
          <button type="button" aria-label={t.addNode} aria-pressed={tool === "add"} onClick={() => setTool("add")} className={cn(toolBtn, tool === "add" && "bg-accent text-[#0d1624] [&_svg]:!stroke-2")}>
            <Plus />
          </button>
          <button type="button" aria-label={t.pointer} aria-pressed={tool === "pointer"} onClick={() => setTool("pointer")} className={cn(toolBtn, tool === "pointer" && "bg-raised text-fg")}>
            <MousePointer2 />
          </button>
          <button type="button" aria-label={t.comment} aria-pressed={tool === "comment"} onClick={() => setTool("comment")} className={cn(toolBtn, tool === "comment" && "bg-raised text-fg")}>
            <MessageSquare />
          </button>
          <span className="mx-0.5 h-4 w-px bg-line-strong" />
          <button type="button" aria-label={t.fitToScreen} onClick={onFit} className={toolBtn}>
            <Maximize2 />
          </button>
          <button type="button" aria-label={t.zoomOut} onClick={() => setZoom((z) => Math.max(40, z - 10))} className={toolBtn}>
            <Minus />
          </button>
          <span className="w-9 text-center text-[0.8125rem] tabular-nums text-muted">{zoom}%</span>
          <button type="button" aria-label={t.zoomIn} onClick={() => setZoom((z) => Math.min(200, z + 10))} className={toolBtn}>
            <Plus />
          </button>
          <button type="button" aria-label={t.run} onClick={onRun} className="ml-1 inline-flex size-[1.8125rem] items-center justify-center rounded-lg bg-accent text-[#0d1624] transition-colors hover:brightness-110">
            <Play className="size-4 fill-current" />
          </button>
        </div>
      </div>
    </ProductApp>
  );
}
