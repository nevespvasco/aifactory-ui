/**
 * Screen: a live agent run: plan with step states, activity feed and a "needs your input" panel with a tracked-changes draft.
 * Reuses: screens/_layouts AppShell (via _shared/agent-app), screens/app-shell (ShellPromoCard, ShellProgressCard),
 * @/components/spinner, lucide-react. The timeline plays when `autoPlay` is set.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Bell, Check, ChevronDown, ChevronRight, Clock, Ellipsis, FileSpreadsheet, FileText, Image as ImageIcon, Play, Plus, Square } from "lucide-react";
import { cn } from "@/lib/cn";
import { Spinner } from "@/components/spinner";
import { ShellProgressCard, ShellPromoCard, type ShellProgress, type ShellPromo } from "../app-shell/AppShellScreen";
import { shellProgressProps, shellPromoProps, type ScreenShell } from "../_layouts";
import { AgentApp, AsidePanel, useRunClock, type AgentNavGroup } from "../_shared/agent-app";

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
  /** Activity: seconds the tools took, shown after "Used n tools" (defaults to `seconds`). */
  toolSeconds?: number;
  /** Activity: the live call shown while the step runs (`ms` replaces the running timer). */
  call?: { name: string; query: string; ms?: string };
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
  /** Accessible name of the panel tab's "x"; `{tab}` is replaced by the tab label. */
  closeTab: string;
  /** Accessible name of the run-details panel and its resize handle. */
  runDetails: string;
  /** Accessible name of one tracked change: `removed` / `added` are the texts (either may be empty). */
  suggestion: (index: number, total: number, removed: string, added: string) => string;
}
const defaultLabels: AgentLiveRunLabels = {
  done: "Done",
  of: "of",
  seconds: "s",
  more: "Run options",
  newTab: "New tab",
  togglePanel: "Close run details",
  closeTab: "Close {tab}",
  runDetails: "Run details",
  suggestion: (i, n, removed, added) =>
    `${removed}${added}: suggestion ${i} of ${n}, ${removed && added ? `replace “${removed}” with “${added}”` : removed ? `remove “${removed}”` : `add “${added}”`}. Press Y to accept, N to reject`,
};

export interface AgentLiveRunScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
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
  /** Called with the change index and the choice when Y (accept) or N (reject) is pressed on a tracked change. */
  onSuggestion?: (index: number, action: "accept" | "reject") => void;
  /** Called by the panel toggle (top right of the panel). */
  onTogglePanel?: () => void;
  /** Called when the panel tab's "x" is pressed; without it the "x" stays a plain glyph. */
  onCloseTab?: () => void;
  /** Translated fixed words. */
  labels?: Partial<AgentLiveRunLabels>;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const LEAD = 0.46;

/** Agent run screen. */
export function AgentLiveRunScreen({
  shell, className, workspace, nav, activeNav, promo, progress, crumbs, stopRun, source, title, uses, usesLabel, statLabels, cost, calls, planTitle, stepsWord, steps, running, activityTitle, usedTools, usingTools, aside, autoPlay, time, onStop, onAcceptAll, onRejectAll, onSuggestion, onCrumbSelect, onMore, onNewTab, onTogglePanel, onCloseTab, labels, ...rest
}: AgentLiveRunScreenProps) {
  const l = { ...defaultLabels, ...labels };
  const reduced = useReducedMotion();
  const t = useRunClock((autoPlay ?? true) && !reduced, time ?? 0);
  const starts = steps.reduce<number[]>((acc, _s, i) => [...acc, i ? acc[i - 1]! + steps[i - 1]!.seconds : LEAD], []);
  const state = (i: number) => (t >= starts[i]! + steps[i]!.seconds ? "done" : t >= starts[i]! ? "run" : "todo");
  const done = steps.filter((_, i) => state(i) === "done").length;
  const current = steps.findIndex((_, i) => state(i) === "run");
  const finished = done === steps.length;
  const shown = Math.min(done + 1, steps.length);
  const a = aside;
  const groups: { id: number; keep?: string; del?: string; ins?: string }[] = [];
  a.draft.forEach((d, i) => {
    const last = groups[groups.length - 1];
    if (d.kind === "keep") groups.push({ id: i, keep: d.text });
    else if (d.kind === "ins" && last && last.del !== undefined && last.ins === undefined) last.ins = d.text;
    else groups.push({ id: i, [d.kind]: d.text });
  });
  const total = groups.filter((g) => g.keep === undefined).length;
  let n = 0;
  const chip = "inline-flex size-[21.3px] shrink-0 items-center justify-center rounded-[6px] bg-white [box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.12),0_1px_1.5px_rgb(0_0_0/0.08)] [&_svg]:size-[12.8px]";
  const marks = (list: ReactNode[]) => <span className="flex">{list.map((u, k) => <span key={k} className={cn(chip, k > 0 && "-ml-[3.4px]")}>{u}</span>)}</span>;
  const head = "flex h-[50px] items-center justify-between px-[16.2px] text-[13.77px]";
  const cardPad = "-mx-[4.3px] rounded-[14.5px] bg-white/3";
  const circle = "inline-flex size-[17px] shrink-0 items-center justify-center rounded-[53px]";
  const focus = "outline-none focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:outline-[#4fb0fe]/60";
  const fileIcon = (f: string) => (f.endsWith(".md") ? <FileText className="text-[#4fb0fe]" /> : f.endsWith(".csv") ? <FileSpreadsheet className="text-[#7dcf9f]" /> : <ImageIcon className="text-[#f06db5]" />);
  const suggest = (g: { id: number; del?: string; ins?: string }) => {
    const idx = ++n;
    return (
      <span
        key={g.id}
        role="button"
        tabIndex={0}
        aria-label={l.suggestion(idx, total, g.del ?? "", g.ins ?? "")}
        onKeyDown={(e) => {
          const k = e.key.toLowerCase();
          if (k === "y") onSuggestion?.(idx - 1, "accept");
          else if (k === "n") onSuggestion?.(idx - 1, "reject");
        }}
        className={cn("rounded-[4.3px]", focus)}
      >
        {g.del !== undefined && <del className="rounded-[4.3px] bg-[#ff6b5f]/14 px-[2.5px] text-white/50 light:text-black/60 decoration-[#ff6b5f]/60 [box-decoration-break:clone]">{g.del}</del>}
        {g.ins !== undefined && <ins className={cn("rounded-[4.3px] bg-[#7dcf9f]/14 px-[2.5px] text-fg no-underline [box-decoration-break:clone]", g.del !== undefined && "ml-[1.7px]")}>{g.ins}</ins>}
      </span>
    );
  };
  return (
    <AgentApp
      {...rest}
      shell={shell}
      className={className}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      asideWidth={368}
      asideName={l.runDetails}
      sidebarFooter={<><ShellPromoCard promo={promo} {...shellPromoProps(shell)} /><ShellProgressCard p={progress} {...shellProgressProps(shell)} /></>}
      bar={
        <header className="flex h-[51.2px] shrink-0 items-center justify-between gap-x-[8.5px] pl-[22.2px] pr-[13.65px] @max-[44rem]/main:h-auto @max-[44rem]/main:flex-wrap @max-[44rem]/main:gap-y-1.5 @max-[44rem]/main:py-1.5">
          <div className="flex items-center gap-[8.5px] text-[13.77px]">
            {onCrumbSelect ? (
              <button type="button" onClick={() => onCrumbSelect?.("runs")} className={cn("inline-flex items-center gap-[7.7px] text-subtle transition-colors hover:text-fg", focus)}><Play className="size-[16.2px] stroke-[1.5]" />{crumbs.runs}</button>
            ) : (
              <span className="inline-flex items-center gap-[7.7px] text-subtle"><Play className="size-[16.2px] stroke-[1.5]" />{crumbs.runs}</span>
            )}
            <i className="not-italic text-subtle">/</i>
            <b className="font-medium text-fg">{crumbs.title}</b>
            <span className="ml-[6px] inline-flex h-[18.8px] items-center gap-[6.8px] rounded-[1058px] bg-[#4fb0fe]/16 px-[6px] text-[12.71px] font-medium text-[#4fb0fe]"><span aria-hidden className="size-[6px] rounded-[53px] bg-[#4fb0fe]" />{finished ? l.done : crumbs.status}</span>
          </div>
          <div className="flex items-center gap-[6.8px]">
            <button type="button" disabled={finished} onClick={onStop} className={cn("inline-flex h-[25.6px] items-center gap-[4.3px] rounded-[6px] bg-card pl-[6.8px] pr-[8.5px] text-[12.71px] font-medium text-fg ring-card transition-colors hover:bg-white/5 disabled:opacity-50", focus)}><Square className="size-[14.5px] fill-current text-white/50" /><span>{stopRun}</span></button>
            <button type="button" aria-label={l.more} onClick={onMore} className={cn("inline-flex size-[29.9px] items-center justify-center rounded-md text-subtle transition-colors hover:bg-white/5 hover:text-fg", focus)}><Ellipsis className="size-[16.2px] stroke-[1.5]" /></button>
          </div>
        </header>
      }
      contentClassName="flex flex-col overflow-hidden"
      aside={
        <AsidePanel
          tab={a.tab}
          tabIcon={<Bell />}
          name={l.runDetails}
          onClose={onCloseTab}
          onTogglePanel={onTogglePanel}
          labels={{ closeTab: l.closeTab, togglePanel: l.togglePanel }}
          extra={<button type="button" aria-label={l.newTab} onClick={onNewTab} className={cn("ml-[1.7px] inline-flex size-[29.9px] items-center justify-center rounded-md text-subtle transition-colors hover:bg-white/5 hover:text-fg", focus)}><Plus className="size-[14.5px] stroke-[1.5]" /></button>}
          className="px-[2.1px]"
        >
          <div className="mx-auto mt-[31.6px] flex size-[44.4px] items-center justify-center rounded-[12px] bg-white/6 text-subtle"><Bell className="size-[18.8px] stroke-[1.5]" /></div>
          <p className="mt-[18.8px] text-center text-[13.77px] font-medium leading-[17px] text-white">{a.emptyTitle}</p>
          <p className="mx-auto mt-[8.5px] max-w-[180px] text-center text-[13.77px] leading-[19.2px] text-subtle">{a.emptyText}</p>
          <div className="mt-[54.6px] text-[12.71px] font-medium leading-[16.2px] text-subtle">{a.draftTitle}</div>
          <div className="mt-[11.9px] rounded-[12.8px] bg-card ring-card">
            <div className="px-[14.5px] pt-[14.5px]">
              <div className="flex h-[17px] items-center gap-[6.8px] text-[12.71px] text-fg-soft"><FileText className="size-[17px] shrink-0 stroke-[1.5]" />{a.draftMeta}</div>
              <p className="-mr-[8.5px] mt-[9px] mb-[16.6px] text-[13.24px] leading-[22.2px] text-fg">
                {groups.map((g) => (g.keep !== undefined ? <span key={g.id}>{g.keep}</span> : suggest(g)))}
              </p>
            </div>
            <div className="flex h-[47px] items-center gap-[8.5px] border-t-[0.5px] border-white/8 pl-[14.5px] pr-[8.5px]">
              <span className="mr-auto inline-flex h-[21px] min-w-[20.5px] items-center justify-center rounded-[5px] bg-white/8 px-[7px] text-[12.71px] font-medium tabular-nums text-fg">{a.changes}</span>
              <button type="button" onClick={onRejectAll} className={cn("h-[28.4px] rounded-[6px] bg-card px-[10.2px] text-[13.24px] font-medium text-white ring-card transition-colors hover:bg-white/5", focus)}>{a.rejectAll}</button>
              <button type="button" onClick={onAcceptAll} className={cn("h-[28.4px] rounded-[6px] bg-white/90 px-[10.2px] text-[13.24px] font-medium text-card transition-colors hover:bg-white", focus)}>{a.acceptAll}</button>
            </div>
          </div>
          <div className="mt-[22.9px] text-[12.71px] font-medium leading-[16.2px] text-subtle">{a.filesTitle}</div>
          <div className="mt-[11px] flex flex-wrap gap-[6.8px]">
            {a.files.map((f) => <button key={f} type="button" className={cn("inline-flex h-[27.3px] items-center gap-[6px] rounded-[6px] bg-white/6 pl-[7.7px] pr-[9.4px] text-[12.71px] text-fg [&_svg]:size-[12.8px] [&_svg]:stroke-[1.5]", focus)}>{fileIcon(f)}<span>{f}</span></button>)}
          </div>
        </AsidePanel>
      }
    >
      <div tabIndex={0} role="region" aria-label={title} className="min-h-0 flex-1 overflow-y-auto pb-8 outline-offset-[-0.125rem]">
        <div className="mx-auto w-full max-w-[864px] px-[50.3px] pt-[26.4px]">
          <div className="flex items-center gap-[9.4px] text-[13.24px] text-subtle">
            <span className="inline-flex size-[23px] items-center justify-center rounded-[7.7px] bg-white/6 text-fg"><FileText className="size-[14.5px] stroke-[1.5]" /></span>
            <span className="inline-flex items-center gap-[8.5px]">{source.agent}<i className="not-italic text-subtle">·</i>{source.startedBy}</span>
          </div>
          <h1 className="mt-[12.8px] text-[23.3px] font-medium leading-[27.3px] tracking-[-0.466px] text-white">{title}</h1>
          <div className="mt-[18.8px] h-[4.27px] w-full rounded-[1.7px] bg-white/6"><div className="h-full rounded-[1.7px] bg-[#4fb0fe] transition-[width] duration-[350ms]" style={{ width: `${((finished ? steps.length : done) / steps.length) * 100}%` }} /></div>
          <div className="mt-[10.3px] flex items-center text-[12.71px] text-subtle"><span>{usesLabel}</span><span className="ml-[10.2px] flex gap-[6px]">{uses.map((u, i) => <span key={i} className={chip}>{u}</span>)}</span></div>
          <dl className="mt-[18.7px] grid grid-cols-4 gap-x-[13.65px]">
            {([[statLabels.steps, `${done} / ${steps.length}`], [statLabels.calls, String(calls ?? 8)], [statLabels.time, fmt(Math.round(t))], [statLabels.cost, cost]] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col gap-[3.4px]"><dt className="text-[12.71px] leading-[16.2px] text-subtle">{k}</dt><dd className="text-[15.89px] font-medium leading-[20.5px] tabular-nums text-fg">{v}</dd></div>
            ))}
          </dl>

          <section className={cn("mt-[31.6px]", cardPad)} aria-label={planTitle}>
            <div className={head}><span className="flex items-center gap-[8.5px] font-medium text-fg"><ChevronDown className="size-[16.2px] stroke-[1.5] text-subtle" />{planTitle}</span><span className="text-[12.71px] tabular-nums text-subtle">{steps.length} {stepsWord}</span></div>
            <ol className="mt-[6.3px] px-[16.2px]">
              {steps.map((s, i) => {
                const st = state(i);
                const elapsed = st === "done" ? s.seconds : st === "run" ? t - starts[i]! : 0;
                return (
                  <li key={s.id} className="relative flex h-[55px] gap-[11.1px]">
                    <span className={cn(circle, st === "done" ? "bg-[#4fb0fe] text-white" : "bg-surface", st === "todo" && "ring-inset")}>
                      {st === "done" ? <Check className="size-[9.4px]" strokeWidth={3} /> : st === "run" ? <Spinner size={13} label="" className="text-[#4fb0fe]" /> : <span className="text-[10.07px] font-medium tabular-nums text-muted">{i + 1}</span>}
                    </span>
                    {i < steps.length - 1 && <span aria-hidden className="absolute left-[8.3px] top-[19.6px] h-[35.8px] w-[0.85px] bg-white/10" />}
                    <div className="min-w-0 flex-1">
                      <div className={cn("text-[13.77px] font-medium leading-[17px]", st === "todo" ? "text-fg-soft" : "text-fg")}>{s.title}</div>
                      <div className="mt-[4.3px] flex items-center gap-[9.4px] text-[12.71px] leading-[16.2px] text-muted">{s.hint}<code className="rounded-[5px] bg-white/7 px-[3.4px] font-mono text-[11.66px] leading-[13.6px] text-fg-soft">{s.tool}</code></div>
                    </div>
                    {st !== "todo" && <span className={cn("self-start text-[12.71px] leading-[16.2px] tabular-nums", st === "run" ? "text-fg" : "text-muted")}>{elapsed.toFixed(1)}{l.seconds}</span>}
                  </li>
                );
              })}
            </ol>
            <div className="mx-[16.2px] flex h-[35px] items-end justify-between border-t-[0.5px] border-white/8 pb-[2.6px] text-[13.77px] text-muted">
              <span className="flex items-center gap-[8.5px] tabular-nums">{finished ? <Check className="size-[14.5px] stroke-[1.5]" /> : <Spinner size={14} label="" className="text-[#4fb0fe]" />}<span>{running} · {shown} {l.of} {steps.length}</span></span>
              <span className="text-[12.71px] tabular-nums text-subtle">{Math.round(t)}{l.seconds}</span>
            </div>
            <div className="h-[16.2px]" />
          </section>

          <section className={cn("mt-[13.65px] pb-[16.2px]", cardPad)} aria-label={activityTitle}>
            <div className={cn(head, "h-[47.8px]")}><span className="flex items-center gap-[8.5px] font-medium text-fg"><ChevronDown className="size-[16.2px] stroke-[1.5] text-subtle" />{activityTitle}</span><span className="text-[12.71px] tabular-nums text-subtle">{shown} {l.of} {steps.length}</span></div>
            <ol className="-mt-[1.7px] flex flex-col px-[16.2px]">
              {steps.map((s, i) => {
                const st = state(i);
                if (st === "todo") return null;
                const secs = st === "done" ? (s.toolSeconds ?? s.seconds) : Math.max(0, t - starts[i]! - 0.2);
                return (
                  <li key={s.id} className="flex min-h-[85.3px] gap-[11.9px]">
                    <span className={cn("inline-flex size-[17.9px] shrink-0 items-center justify-center rounded-[53px]", st === "done" ? "bg-white/8 text-fg" : "bg-surface ring-inset")}>
                      {st === "done" ? <Check className="size-[11.9px] stroke-[1.5]" /> : <span className="text-[10.6px] font-medium tabular-nums text-subtle">{i + 1}</span>}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.77px] font-medium leading-[17px] text-fg">{s.title}</div>
                      <button type="button" className={cn("-ml-[6px] mt-[10.2px] flex h-[34px] items-center gap-[10.2px] rounded-[6px] pl-[7.7px] pr-[11px] text-[13.77px]", focus)}>
                        {marks(st === "done" ? s.used : s.used.slice(0, 1))}
                        <span className={cn("font-medium", st === "done" ? "text-fg" : "text-muted")}>{st === "done" ? usedTools.replace("{n}", String(s.used.length)) : usingTools}</span>
                        <span className="-ml-[3.4px] tabular-nums text-subtle">· {secs.toFixed(1)}{l.seconds}</span>
                        {st === "done" ? <ChevronRight className="size-[12.8px] stroke-[1.5] text-fg" /> : <ChevronDown className="size-[12.8px] stroke-[1.5] text-fg" />}
                      </button>
                      {st === "run" && current === i && s.call && (
                        <div className="mt-[6px] h-[46.9px] rounded-[10.2px] bg-card ring-card"><button type="button" className={cn("flex size-full items-center gap-[6.8px] rounded-[10.2px] pl-[14.5px] pr-[15.4px] pt-[2px] text-left text-[13.77px]", focus)}>
                          {marks(s.used.slice(0, 1))}
                          <code className="font-mono text-[12.71px] font-medium text-white">{s.call.name}</code>
                          <span className="min-w-0 flex-1 truncate text-fg-soft">{s.call.query}</span>
                          <Clock className="size-[17px] stroke-[1.5] text-muted" />
                          <span className="ml-[-1.7px] text-[12.71px] tabular-nums text-muted">{s.call.ms ?? `${secs.toFixed(1)}${l.seconds}`}</span>
                          <ChevronDown className="ml-[4.3px] size-[12.8px] stroke-[1.5] text-fg" />
                        </button></div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>
    </AgentApp>
  );
}
