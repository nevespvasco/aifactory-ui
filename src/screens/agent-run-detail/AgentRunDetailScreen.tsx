/**
 * Screen: run detail: stat tiles, a step waterfall (thinking / tool calls / sub-agents) and a step panel with input and output.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, StatusTag, SectionLabel), @/components/{button,badge}, lucide-react.
 * The waterfall is drawn here (the trace-waterfall component bundles its own header/counters, which this screen does not show).
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Copy, Square } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import type { ScreenShell } from "../_layouts";
import { AgentApp, AsideBar, SectionLabel, StatusTag, type AgentNavGroup } from "../_shared/agent-app";

export type RunStepKind = "thinking" | "tool" | "agent";
export interface RunDetailStep {
  id: string;
  name: string;
  kind: RunStepKind;
  /** Seconds from the start of the run. */
  start: number;
  duration: number;
  /** Indent level (steps inside a sub-agent). */
  depth?: number;
  failed?: boolean;
  /** Text after the bar ("3.2s"). Defaults to the duration. */
  label?: string;
}
export interface RunDetailPanel {
  tab: string;
  title: string;
  kind: string;
  done: string;
  fields: { label: string; value: string }[];
  inputTitle: string;
  input: string;
  outputTitle: string;
  output: string;
  copy: string;
}
/** Fixed words of the screen (units, accessible names); English by default. */
export interface AgentRunDetailLabels {
  /** Unit after a step's duration when it has no `label` ("3.2s"). */
  seconds: string;
  /** Accessible name of the panel tab's "x". */
  closeTab: string;
  /** Accessible name of the panel toggle. */
  togglePanel: string;
}
const defaultLabels: AgentRunDetailLabels = { seconds: "s", closeTab: "Close tab", togglePanel: "Toggle panel" };

export interface AgentRunDetailScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation (ids are the English nav labels), search, user, translated labels, `fluid`. */
  shell?: ScreenShell;
  /** Extra classes on the root. */
  className?: string;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  subtitle: string;
  status: string;
  stop: string;
  stats: { label: string; value: ReactNode }[];
  legend: { thinking: string; tool: string; agent: string; failed: string };
  /** Axis tick labels and the total seconds they span. */
  axis: { labels: string[]; step: number; total: number };
  /** Playhead in seconds. */
  now: number;
  steps: RunDetailStep[];
  /** Step selected at first (it stays an initial value; use `activeStepId` to control it). */
  selectedId?: string;
  /** Step selected (controlled). */
  activeStepId?: string;
  /** Initially selected step; `selectedId`, else the first step. */
  defaultActiveStepId?: string;
  /** Called with the step id when another step is selected. */
  onActiveStepIdChange?: (id: string) => void;
  /** Called with the step id and the step whenever a waterfall row is pressed. */
  onStepSelect?: (id: string, step: RunDetailStep) => void;
  panel: RunDetailPanel;
  onStop?: () => void;
  /** Called with which block ("input" or "output") and its text when a Copy button is pressed. */
  onCopyText?: (block: "input" | "output", text: string) => void;
  /** Called when the panel tab's "x" is pressed; without it the "x" stays a plain glyph. */
  onCloseTab?: () => void;
  /** Called by the panel toggle (top right of the panel). */
  onTogglePanel?: () => void;
  /** Translated fixed words. */
  labels?: Partial<AgentRunDetailLabels>;
}

const barStyle: Record<RunStepKind, string> = {
  thinking: "bg-[#2a2338] border-[#4a3d6a]",
  tool: "bg-[#12304f] border-[#235a93]",
  agent: "bg-[#2a2a2d] border-[#47474b]",
};
const dotStyle: Record<RunStepKind, string> = { thinking: "bg-[#8a6ad6]", tool: "bg-[#4c9eeb]", agent: "bg-[#8a8a90]" };

/** Run detail with step waterfall. */
export function AgentRunDetailScreen({
  shell, className, workspace, nav, activeNav, title, subtitle, status, stop, stats, legend, axis, now, steps, selectedId, activeStepId, defaultActiveStepId, onActiveStepIdChange, onStepSelect, panel, onStop, onCopyText, onCloseTab, onTogglePanel, labels, ...rest
}: AgentRunDetailScreenProps) {
  const l = { ...defaultLabels, ...labels };
  const [sel, setSel] = useControllableState<string | undefined>({
    value: activeStepId,
    defaultValue: defaultActiveStepId ?? selectedId ?? steps[0]?.id,
    onChange: (id) => id !== undefined && onActiveStepIdChange?.(id),
  });
  const span = axis.total;
  const pct = (s: number) => `${(s / span) * 100}%`;
  const d = panel;
  return (
    <AgentApp
      {...rest}
      shell={shell}
      className={className}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      asideWidth={369}
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.tab} icon={<span className="size-2 rounded-full bg-[#8a6ad6]" />} onClose={onCloseTab} onTogglePanel={onTogglePanel} labels={{ closeTab: l.closeTab, togglePanel: l.togglePanel }} />
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 pt-[2.3125rem]">
            <div className="flex items-start gap-2.5">
              <span className="mt-1 size-3.5 rounded-full bg-[#8a6ad6]/70" />
              <div className="flex-1"><div className="text-[0.9375rem] font-medium leading-5 text-fg">{d.title}</div><div className="text-[0.8125rem] text-muted">{d.kind}</div></div>
              <StatusTag tone="success">{d.done}</StatusTag>
            </div>
            <dl className="mt-[1.9375rem] flex flex-col gap-[0.5625rem] text-[0.875rem]">
              {d.fields.map((f) => <div key={f.label} className="flex"><dt className="w-[5.0625rem] text-muted">{f.label}</dt><dd className="text-fg">{f.value}</dd></div>)}
            </dl>
            {[{ k: "input" as const, t: d.inputTitle, v: d.input }, { k: "output" as const, t: d.outputTitle, v: d.output }].map((b) => (
              <div key={b.t} className="mt-[1.8125rem]">
                <SectionLabel action={<button type="button" onClick={() => onCopyText?.(b.k, b.v)} className="inline-flex items-center gap-1 rounded px-1 text-[0.78125rem] text-muted hover:text-fg"><Copy className="size-3" />{d.copy}</button>}>{b.t}</SectionLabel>
                <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-line bg-[#161618] px-[0.9375rem] py-2.5 font-mono text-[0.78125rem] leading-[1.1875rem] text-fg">{b.v}</pre>
              </div>
            ))}
          </div>
        </div>
      }
    >
      <div className="flex items-start justify-between px-[1.3125rem] pt-[1.3125rem] @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 size-4 rounded-[0.25rem] bg-[#8a6ad6]/70" />
          <div><div className="text-[0.9375rem] font-medium leading-5 text-fg">{title}</div><div className="text-[0.8125rem] leading-5 text-muted">{subtitle}</div></div>
        </div>
        <div className="flex items-center gap-2">
          <StatusTag tone="info" className="h-6 px-2 text-[0.78125rem]">{status}</StatusTag>
          <Button size="sm" variant="secondary" leadingIcon={<Square className="!size-3 fill-current" />} onClick={onStop}>{stop}</Button>
        </div>
      </div>
      <div className="mt-[1.3125rem] grid grid-cols-4 gap-3 px-[1.3125rem] @max-[40rem]/main:grid-cols-2">
        {stats.map((s) => (
          <div key={s.label} className="h-[4.1875rem] rounded-xl border border-line bg-surface px-3.5 pt-3"><div className="text-[0.8125rem] text-muted">{s.label}</div><div className="text-[0.9375rem] font-medium leading-[1.375rem] text-fg">{s.value}</div></div>
        ))}
      </div>
      <div className="mt-[1.5625rem] flex items-center justify-end gap-4 px-[1.3125rem] text-[0.78125rem] text-muted @max-[40rem]/main:flex-wrap @max-[40rem]/main:justify-start @max-[40rem]/main:gap-y-1">
        {([["thinking", legend.thinking], ["tool", legend.tool], ["agent", legend.agent]] as const).map(([k, l]) => <span key={k} className="flex items-center gap-1.5"><span className={cn("size-2.5 rounded-[0.1875rem]", dotStyle[k])} />{l}</span>)}
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[0.1875rem] bg-danger" />{legend.failed}</span>
      </div>
      <div className="relative mt-[0.875rem] px-[1.3125rem] @max-[48rem]/main:overflow-x-auto @max-[48rem]/main:[--wn:9rem]">
        <div className="ml-[18.625rem] mr-[0.5rem] flex justify-between @max-[48rem]/main:ml-[var(--wn)] @max-[48rem]/main:min-w-[25rem] text-[0.75rem] text-[#909096] light:text-[#68686e]">{axis.labels.map((l) => <span key={l}>{l}</span>)}</div>
        <div className="relative @max-[48rem]/main:min-w-[34rem]">
          {steps.map((s) => (
            <button key={s.id} type="button" onClick={() => { setSel(s.id); onStepSelect?.(s.id, s); }} aria-pressed={sel === s.id}
              className={cn("flex h-9 w-full items-center rounded-md text-left text-[0.875rem] hover:bg-white/[0.03]", sel === s.id && "bg-surface")}>
              <span className="flex w-[18.625rem] shrink-0 @max-[48rem]/main:w-[var(--wn)] items-center gap-3 text-fg" style={{ paddingLeft: 11 + (s.depth ?? 0) * 19 }}>
                <span className={cn("size-3.5 shrink-0 rounded-full", dotStyle[s.kind], s.kind === "agent" && "rounded-[0.1875rem]")} />
                <span className="truncate">{s.name}</span>
              </span>
              <span className="relative mr-[0.5625rem] h-full flex-1">
                <span className={cn("absolute top-1/2 h-3 -translate-y-1/2 rounded-[0.25rem] border", s.failed ? "border-danger bg-danger-bg" : barStyle[s.kind])} style={{ left: pct(s.start), width: pct(s.duration) }} />
                <span className={cn("absolute top-1/2 -translate-y-1/2 pl-1.5 text-[0.78125rem] tabular-nums", s.failed ? "text-danger" : "text-muted")} style={{ left: pct(s.start + s.duration) }}>{s.label ?? `${s.duration}${l.seconds}`}</span>
              </span>
            </button>
          ))}
          <span aria-hidden className="pointer-events-none absolute -top-1 bottom-0 w-px bg-info" style={{ left: `calc(var(--wn, 298px) + (100% - var(--wn, 298px) - 9px) * ${now / span})` }}>
            <span className="absolute -left-[0.1875rem] -top-0.5 size-[0.4375rem] rounded-full bg-info" />
          </span>
        </div>
      </div>
    </AgentApp>
  );
}
