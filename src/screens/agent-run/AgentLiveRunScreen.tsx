/**
 * Screen: a live agent run: plan with step states, activity feed and a "needs your input" panel with a tracked-changes draft.
 * Reuses: screens/_layouts AppShell (via _shared/agent-app), screens/app-shell (ShellPromoCard, ShellProgressCard),
 * @/components/{button,spinner}, lucide-react. The timeline plays when `autoPlay` is set.
 */
import type { ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Bell, Check, ChevronDown, ChevronRight, Ellipsis, Plus, Square } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { Spinner } from "@/components/spinner";
import { ShellProgressCard, ShellPromoCard, type ShellProgress, type ShellPromo } from "../app-shell/AppShellScreen";
import type { ScreenShell } from "../_layouts";
import { AgentApp, SectionLabel, useRunClock, type AgentNavGroup } from "../_shared/agent-app";
import { PanelRight, X } from "lucide-react";

export interface RunStep {
  id: string;
  title: string;
  hint: string;
  /** Tool chip ("stripe.query"). */
  tool: string;
  /** Seconds this step takes in the timeline. */
  seconds: number;
  /** Activity: marks of the tools used. */
  used: ReactNode[];
  /** Activity: the live call shown while the step runs. */
  call?: { name: string; query: string; ms: string };
}
export interface DraftPart {
  text: string;
  kind: "keep" | "del" | "ins";
}
/** Fixed words of the screen (status, units, accessible names); English by default. */
export interface AgentLiveRunLabels {
  /** Status tag once every step has finished. */
  done: string;
  /** The word between "2" and "5" in "2 of 5". */
  of: string;
  /** Unit after a duration in seconds ("1.9s"). */
  seconds: string;
  /** Accessible name of the header's more button. */
  more: string;
  /** Accessible name of the panel's "+" button. */
  newTab: string;
  /** Accessible name of the panel toggle. */
  togglePanel: string;
  /** Accessible name of the panel tab's "x". */
  closeTab: string;
}
const defaultLabels: AgentLiveRunLabels = { done: "Done", of: "of", seconds: "s", more: "More", newTab: "New tab", togglePanel: "Toggle panel", closeTab: "Close tab" };

export interface AgentLiveRunScreenProps {
  /** App wiring of the sidebar: navigation (ids are the English nav labels), search, user, translated labels, `fluid`. */
  shell?: ScreenShell;
  /** Extra classes on the root. */
  className?: string;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  promo: ShellPromo;
  progress: ShellProgress;
  crumbs: { runs: string; title: string; status: string };
  stopRun: string;
  source: { agent: string; startedBy: string };
  title: string;
  uses: ReactNode[];
  usesLabel: string;
  statLabels: { steps: string; calls: string; time: string; cost: string };
  cost: string;
  /** Tool calls shown in the stats; 8 by default. */
  calls?: number | string;
  planTitle: string;
  stepsWord: string;
  steps: RunStep[];
  running: string;
  activityTitle: string;
  usedTools: string;
  usingTools: string;
  aside: {
    tab: string;
    emptyTitle: string;
    emptyText: string;
    draftTitle: string;
    draftMeta: string;
    draft: DraftPart[];
    changes: number;
    rejectAll: string;
    acceptAll: string;
    filesTitle: string;
    files: string[];
  };
  autoPlay?: boolean;
  /** Seconds into the timeline (start value when autoPlay). */
  time?: number;
  onStop?: () => void;
  onAcceptAll?: () => void;
  onRejectAll?: () => void;
  /** Called with the crumb id ("runs") when the first breadcrumb is pressed; it becomes a button only then. */
  onCrumbSelect?: (id: "runs") => void;
  /** Called by the "more" button of the header. */
  onMore?: () => void;
  /** Called by the "+" button of the panel. */
  onNewTab?: () => void;
  /** Called by the panel toggle (top right of the panel). */
  onTogglePanel?: () => void;
  /** Called when the panel tab's "x" is pressed; without it the "x" stays a plain glyph. */
  onCloseTab?: () => void;
  /** Translated fixed words. */
  labels?: Partial<AgentLiveRunLabels>;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Agent run screen. */
export function AgentLiveRunScreen(p: AgentLiveRunScreenProps) {
  const l = { ...defaultLabels, ...p.labels };
  const reduced = useReducedMotion();
  const t = useRunClock((p.autoPlay ?? true) && !reduced, p.time ?? 0);
  const starts = p.steps.reduce<number[]>((acc, s, i) => [...acc, (acc[i] ?? 0) + (i ? p.steps[i - 1]!.seconds : 0)], []);
  const state = (i: number) => (t >= starts[i]! + p.steps[i]!.seconds ? "done" : t >= starts[i]! ? "run" : "todo");
  const done = p.steps.filter((_, i) => state(i) === "done").length;
  const current = p.steps.findIndex((_, i) => state(i) === "run");
  const finished = done === p.steps.length;
  const shown = Math.min(done + 1, p.steps.length);
  const a = p.aside;
  const stat = "flex flex-col gap-0.5";
  return (
    <AgentApp
      shell={p.shell}
      className={p.className}
      workspace={p.workspace}
      nav={p.nav}
      activeId={p.activeNav}
      asideWidth={368}
      sidebarFooter={<><ShellPromoCard promo={p.promo} /><ShellProgressCard p={p.progress} /></>}
      header={
        <div className="flex items-center gap-1.5 text-[0.875rem]">
          {p.onCrumbSelect ? (
            <button type="button" onClick={() => p.onCrumbSelect?.("runs")} className="text-muted transition-colors hover:text-fg">{p.crumbs.runs}</button>
          ) : (
            <span className="text-muted">{p.crumbs.runs}</span>
          )}<span className="text-[#909096]">/</span>
          <span className="font-medium text-fg">{p.crumbs.title}</span>
          <span className="ml-1 inline-flex h-5 items-center rounded-md bg-info-bg px-1.5 text-[0.75rem] text-info">{finished ? l.done : p.crumbs.status}</span>
        </div>
      }
      headerActions={
        <>
          <Button size="sm" variant="secondary" disabled={finished} leadingIcon={<Square className="!size-3 fill-current" />} onClick={p.onStop}>{p.stopRun}</Button>
          <button type="button" aria-label={l.more} onClick={p.onMore} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><Ellipsis className="size-4" /></button>
        </>
      }
      contentClassName="pb-8"
      aside={
        <div className="flex h-full flex-col">
          <div className="flex h-10 shrink-0 items-center justify-between px-3">
            <div className="flex items-center gap-1">
              <span className="inline-flex h-[1.625rem] items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2 text-[0.875rem] text-fg">{a.tab}{p.onCloseTab ? <button type="button" aria-label={l.closeTab} onClick={p.onCloseTab} className="inline-flex"><X className="ml-1 size-3 text-[#909096]" /></button> : <X className="ml-1 size-3 text-[#909096]" />}</span>
              <button type="button" aria-label={l.newTab} onClick={p.onNewTab} className="inline-flex size-6 items-center justify-center rounded text-muted hover:text-fg"><Plus className="size-4" /></button>
            </div>
            <button type="button" aria-label={l.togglePanel} onClick={p.onTogglePanel} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><PanelRight className="size-[1.125rem] stroke-[1.5]" /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-[1.1875rem] pb-4">
            <div className="flex flex-col items-center pb-2 pt-[2.125rem] text-center">
              <span className="inline-flex size-[2.625rem] items-center justify-center rounded-xl bg-surface text-muted"><Bell className="size-5 stroke-[1.5]" /></span>
              <div className="mt-4 text-[0.875rem] font-medium text-fg">{a.emptyTitle}</div>
              <p className="mt-1 max-w-[13.125rem] text-[0.8125rem] leading-[1.1875rem] text-muted">{a.emptyText}</p>
            </div>
            <SectionLabel className="mt-[1.875rem]">{a.draftTitle}</SectionLabel>
            <div className="mt-2 rounded-xl border border-line/60 bg-surface/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[0.78125rem] text-muted"><span className="inline-block size-3 rounded-[0.1875rem] bg-raised" />{a.draftMeta}</div>
              <p className="mt-2 text-[0.875rem] leading-[1.375rem] text-fg">
                {a.draft.map((d, i) => (
                  <span key={i} className={cn(d.kind === "del" && "mx-[0.1875rem] rounded-[0.1875rem] bg-danger-bg/70 text-danger line-through decoration-danger/60", d.kind === "ins" && "mx-[0.1875rem] rounded-[0.1875rem] bg-success-bg text-success")}>{d.text}</span>
                ))}
              </p>
              <div className="mt-3 flex items-center justify-end gap-2">
                <span className="mr-auto inline-flex h-5 min-w-5 items-center justify-center rounded bg-raised px-1 text-[0.75rem] text-muted">{a.changes}</span>
                <Button size="sm" variant="ghost" onClick={p.onRejectAll}>{a.rejectAll}</Button>
                <Button size="sm" variant="primary" onClick={p.onAcceptAll}>{a.acceptAll}</Button>
              </div>
            </div>
            <SectionLabel className="mt-5">{a.filesTitle}</SectionLabel>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {a.files.map((f) => <span key={f} className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-surface px-2 text-[0.8125rem] text-fg"><span className={cn("size-2.5 rounded-[0.125rem]", f.endsWith(".md") ? "bg-[#4c7be0]" : f.endsWith(".csv") ? "bg-[#3fa56b]" : "bg-[#c8458a]")} />{f}</span>)}
            </div>
          </div>
        </div>
      }
    >
      <div className="mx-auto w-[47.75rem] pt-5">
        <div className="flex items-center gap-2 text-[0.84375rem] text-muted"><span className="inline-flex items-center gap-1.5 text-fg"><span className="size-3 rounded-full border border-line-strong" />{p.source.agent}</span>· {p.source.startedBy}</div>
        <h1 className="mt-4 text-[1.625rem] font-medium leading-8 text-fg">{p.title}</h1>
        <div className="mt-3 h-[0.125rem] w-full bg-line"><div className="h-full bg-info transition-[width] duration-500" style={{ width: `${(finished ? 1 : (done + 0.5) / p.steps.length) * 100}%`, minWidth: 148 }} /></div>
        <div className="mt-4 flex items-center gap-2 text-[0.8125rem] text-muted">{p.usesLabel}<span className="ml-1 flex gap-1">{p.uses.map((u, i) => <span key={i} className="inline-flex size-[1.375rem] items-center justify-center rounded-md bg-surface [&_svg]:size-3.5">{u}</span>)}</span></div>
        <div className="mt-5 grid grid-cols-4 gap-0">
          <div className={stat}><span className="text-[0.8125rem] text-muted">{p.statLabels.steps}</span><span className="text-[0.9375rem] text-fg">{done} / {p.steps.length}</span></div>
          <div className={stat}><span className="text-[0.8125rem] text-muted">{p.statLabels.calls}</span><span className="text-[0.9375rem] text-fg">{p.calls ?? 8}</span></div>
          <div className={stat}><span className="text-[0.8125rem] text-muted">{p.statLabels.time}</span><span className="text-[0.9375rem] tabular-nums text-fg">{fmt(t)}</span></div>
          <div className={stat}><span className="text-[0.8125rem] text-muted">{p.statLabels.cost}</span><span className="text-[0.9375rem] text-fg">{p.cost}</span></div>
        </div>

        <section className="mt-6 rounded-xl border border-line bg-surface" aria-label={p.planTitle}>
          <div className="flex h-[2.8125rem] items-center justify-between px-4 text-[0.875rem]"><span className="flex items-center gap-2 text-fg"><ChevronDown className="size-3.5 text-[#909096]" />{p.planTitle}</span><span className="text-[0.8125rem] text-muted">{p.steps.length} {p.stepsWord}</span></div>
          <ol className="px-4 pb-1 pt-1">
            {p.steps.map((s, i) => {
              const st = state(i);
              const elapsed = st === "done" ? s.seconds : st === "run" ? t - starts[i]! : 0;
              return (
                <li key={s.id} className="flex items-start gap-3 py-[0.4375rem]">
                  <span className="mt-1 inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[0.6875rem] text-[#909096]">
                    {st === "done" ? <Check className="size-3.5 rounded-full bg-info p-0.5 text-white" strokeWidth={3} /> : st === "run" ? <Spinner size={14} label="" className="text-info" /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={cn("text-[0.9375rem] leading-5", st === "todo" ? "text-fg" : "text-fg")}>{s.title}</div>
                    <div className="flex items-center gap-2 text-[0.8125rem] leading-[1.375rem] text-muted">{s.hint}<code className="rounded-[0.25rem] bg-raised px-1 font-mono text-[0.71875rem] leading-4 text-muted">{s.tool}</code></div>
                  </div>
                  {st !== "todo" && <span className="mt-0.5 text-[0.8125rem] tabular-nums text-muted">{elapsed.toFixed(1)}{l.seconds}</span>}
                </li>
              );
            })}
          </ol>
          <div className="mx-4 flex h-10 items-center justify-between border-t border-line text-[0.8125rem] text-muted">
            <span className="flex items-center gap-2">{finished ? <Check className="size-3.5" /> : <Spinner size={13} label="" className="text-info" />}<span className="text-fg">{p.running}</span> · {Math.min(shown, p.steps.length)}{` ${l.of} `}{p.steps.length}</span>
            <span className="tabular-nums">{Math.floor(t)}{l.seconds}</span>
          </div>
        </section>

        <section className="mt-5 rounded-xl border border-line bg-surface pb-3" aria-label={p.activityTitle}>
          <div className="flex h-10 items-center justify-between px-4 text-[0.875rem]"><span className="flex items-center gap-2 text-fg"><ChevronDown className="size-3.5 text-[#909096]" />{p.activityTitle}</span><span className="text-[0.8125rem] text-muted">{done}{` ${l.of} `}{p.steps.length}</span></div>
          <ol className="flex flex-col gap-3 px-4">
            {p.steps.map((s, i) => {
              const st = state(i);
              if (st === "todo") return null;
              return (
                <li key={s.id} className="flex gap-3">
                  <span className="mt-1 inline-flex size-4 shrink-0 items-center justify-center">{st === "done" ? <Check className="size-3.5 text-muted" /> : <Spinner size={13} label="" className="text-info" />}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.875rem] leading-5 text-fg">{s.title}</div>
                    {st === "done" && (
                      <div className="mt-1.5 flex items-center gap-2 text-[0.8125rem] text-muted">
                        <span className="flex">{s.used.map((u, k) => <span key={k} className="-ml-0.5 inline-flex size-5 items-center justify-center rounded-md bg-raised ring-2 ring-surface first:ml-0 [&_svg]:size-3">{u}</span>)}</span>
                        {p.usedTools.replace("{n}", String(s.used.length))} · {s.seconds.toFixed(1)}{l.seconds} <ChevronRight className="size-3" />
                      </div>
                    )}
                    {st === "run" && current === i && s.call && (
                      <>
                        <div className="mt-1.5 flex items-center gap-2 text-[0.8125rem] text-muted"><span className="flex">{s.used.map((u, k) => <span key={k} className="-ml-0.5 inline-flex size-5 items-center justify-center rounded-md bg-raised ring-2 ring-surface first:ml-0 [&_svg]:size-3">{u}</span>)}</span>{p.usingTools} · {(t - starts[i]!).toFixed(1)}{l.seconds} <ChevronDown className="size-3" /></div>
                        <div className="mt-2 flex h-8 items-center gap-2 rounded-lg border border-line bg-[#161618] px-2.5 text-[0.8125rem]"><span className="inline-flex size-4 items-center justify-center rounded bg-info/30"><span className="size-1.5 rounded-full bg-info" /></span><span className="font-mono text-muted">{s.call.name}</span><span className="flex-1 text-fg">{s.call.query}</span><span className="tabular-nums text-muted">{s.call.ms}</span><span className="size-2 rounded-full bg-info" /></div>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </AgentApp>
  );
}
