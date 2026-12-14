/**
 * Screen: agent releases (Northwind). A release rolling out in stages (promote / roll back), a live metrics table
 * (v14 vs v15 with change chips and gates), the release history, and a detail panel (rollout steps, what changed, prompt diff).
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { FileText, GitBranch, Plus, Rocket, Settings2, Undo2, Wrench } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { AgentFrame, DetailPanel, navSection, type AgentShell } from "../_shared/agent-frame";
import { Caption } from "../_shared/agent-bits";
import { useSimClock } from "../_shared/use-sim-clock";

export type ChangeTone = "good" | "bad" | "flat";

export interface MetricValue {
  v14: string;
  v15: string;
  change?: string;
  tone?: ChangeTone;
}

export interface MetricRow {
  id: string;
  label: string;
  gate: string;
  /** Snapshots over time: the last one whose `at` <= clock is shown. */
  series: ({ at: number } & MetricValue)[];
}

export type ReleaseStatus = "rolling" | "live" | "rolledBack" | "retired";

export interface ReleaseRow {
  id: string;
  version: string;
  title: string;
  owner: string;
  status: ReleaseStatus;
  statusLabel: string;
  age: string;
}

export interface PromptLine {
  kind: "same" | "add" | "del";
  text: string;
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentReleasesLabels {
  /** New-release button. */
  newRelease: string;
  /** Pause button. */
  pause: string;
  /** Roll-back button. */
  rollBack: string;
  /** Promote button for the next stage. */
  promote: (stage: string) => string;
  /** Accessible name of the rollout progress bar. */
  rolloutProgress: string;
  /** Marker next to the current rollout step in its first seconds. */
  now: string;
  /** Marker next to the next rollout step. */
  next: string;
  /** Age of the current rollout step, in seconds. */
  secondsAgo: (s: number) => string;
  /** Shown when the release list is empty. */
  noReleases: string;
  /** Accessible name of the detail tab's close button. */
  closeTab: string;
  /** Accessible name of the detail panel toggle. */
  togglePanel: string;
}

const defaultLabels: AgentReleasesLabels = {
  newRelease: "New release",
  pause: "Pause",
  rollBack: "Roll back",
  promote: (stage) => `Promote to ${stage}`,
  rolloutProgress: "Rollout progress",
  now: "now",
  next: "Next",
  secondsAgo: (s) => `${s}s ago`,
  noReleases: "No releases yet",
  closeTab: "Close tab",
  togglePanel: "Toggle panel",
};

export interface AgentReleasesScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  title: string;
  release: { name: string; agent: string; stages: string[]; /** Position of each stage on the track, 0-100. */ stagePercents: number[]; stageIndex: number; nextText: (stage: string, s: number) => string; nextInSeconds: number };
  metrics: { headers: { metric: string; v14: string; v15: string; change: string; gate: string }; rows: MetricRow[] };
  releases: ReleaseRow[];
  allTitle: string;
  /** Release shown at load (use `selected` to control it). */
  selectedId: string;
  /** Controlled selected release id; `onSelectedChange` reports every change. */
  selected?: string;
  /** Called with the release id when the selected release changes. */
  onSelectedChange?: (id: string) => void;
  detail: {
    tab: string;
    summary: string;
    status: string;
    owner: string;
    ago: string;
    rolloutTitle: string;
    steps: { id: string; label: string; note?: (s: number) => string }[];
    changedTitle: string;
    changes: { id: string; icon: ReactNode; label: string; value: ReactNode }[];
    promptTitle: string;
    added: number;
    removed: number;
    prompt: PromptLine[];
  };
  /** Translated texts; English by default. */
  labels?: Partial<AgentReleasesLabels>;
  autoPlay?: boolean;
  /** Called with the stage being promoted to (the next stage) when Promote is pressed. */
  onPromote?: (stage: string) => void;
  /** Called when Roll back is pressed. */
  onRollBack?: () => void;
  /** Called when Pause is pressed. */
  onPause?: () => void;
  /** Called when the New release button is pressed. */
  onNewRelease?: () => void;
  /** Called with the release id and the release each time a release row is pressed. */
  onSelectRelease?: (id: string, release: ReleaseRow) => void;
  /** Called with the release id and the release when the detail tab's close button is pressed. */
  onCloseDetail?: (id: string, release: ReleaseRow) => void;
  /** Called when the detail panel toggle is pressed. */
  onToggleDetail?: () => void;
}

const statusStyle: Record<ReleaseStatus, string> = {
  rolling: "bg-info-bg text-info",
  live: "bg-success-bg text-success",
  rolledBack: "bg-danger-bg text-danger",
  retired: "bg-raised text-muted",
};
const toneStyle: Record<ChangeTone, string> = { good: "bg-success-bg text-success", bad: "bg-danger-bg text-danger", flat: "bg-raised text-muted" };

/** Agent releases screen. */
export function AgentReleasesScreen({
  shell, title, release, metrics, releases, allTitle, selectedId, selected, onSelectedChange, detail, labels: labelsProp, autoPlay, onPromote, onRollBack, onPause, onNewRelease, onSelectRelease, onCloseDetail, onToggleDetail, ...rest
}: AgentReleasesScreenProps) {
  const t = useSimClock(autoPlay ?? true, 0, 1, 99, 200);
  const labels = { ...defaultLabels, ...labelsProp };
  const [sel, setSel] = useControllableState<string>({ value: selected, defaultValue: selectedId, onChange: onSelectedChange });
  const rel = releases.find((r) => r.id === sel) ?? releases[0];
  const nextIn = Math.max(0, Math.ceil(release.nextInSeconds - t));
  const nextStage = release.stages[release.stageIndex + 1] ?? "";
  const COLS = "grid-cols-[300px_152px_104px_121px_93px] @max-[51.5rem]/main:min-w-[49.5rem]";
  const d = detail;
  const pcts = release.stagePercents;

  return (
    <AgentFrame
      {...rest}
      shell={shell}
      brand="Northwind"
      activeId="Releases"
      nav={[navSection("a", ["Overview", "Agents", "Executions", "Guardrails", "Releases"])]}
      asideWidth={389}
      aside={
        <DetailPanel tab={d.tab} tabIcon={<GitBranch />} labels={labels} onClose={() => rel && onCloseDetail?.(rel.id, rel)} onTogglePanel={onToggleDetail}>
          <h2 className="pt-4 text-[0.9375rem] font-medium leading-[1.375rem] text-fg">{d.summary}</h2>
          <div className="mt-2 flex items-center gap-2 text-[0.8125rem] text-muted">
            <span className="rounded-md bg-info-bg px-2 py-0.5 text-[0.75rem] text-info">{d.status}</span>
            {d.owner} <span className="text-[#909096] light:text-[#68686e]">· {d.ago}</span>
          </div>
          <Caption className="mt-6">{d.rolloutTitle}</Caption>
          <ol className="relative mt-2 rounded-xl border border-line bg-sunken px-4 py-1.5">
            <span className="absolute bottom-[1.375rem] left-[1.1875rem] top-[1.375rem] w-px bg-line-strong" aria-hidden />
            {d.steps.map((s, i) => (
              <li key={s.id} className="relative flex h-8 items-center gap-3 text-[0.875rem]">
                <span className={cn("relative z-10 size-2 rounded-full border", i === release.stageIndex ? "border-info bg-info" : "border-line-strong bg-sunken")} />
                <span className={i === release.stageIndex ? "text-fg" : "text-muted"}>{s.label}</span>
                <span className="ml-auto text-[0.8125rem] text-[#909096] light:text-[#68686e]">{i === release.stageIndex ? (t < 2 ? releases[0] && labels.now : labels.secondsAgo(Math.floor(t))) : i === release.stageIndex + 1 ? labels.next : ""}</span>
              </li>
            ))}
          </ol>
          <Caption className="mt-5" count={d.changes.length}>{d.changedTitle}</Caption>
          <ul className="mt-2 rounded-xl border border-line bg-sunken px-3 py-1.5">
            {d.changes.map((c) => (
              <li key={c.id} className="flex items-start gap-3 py-1.5">
                <span className="mt-0.5 inline-flex size-[1.625rem] shrink-0 items-center justify-center rounded-md bg-raised text-muted [&_svg]:size-3.5">{c.icon}</span>
                <span className="text-[0.875rem] leading-5"><span className="block text-[0.75rem] leading-4 text-muted">{c.label}</span><span className="block text-fg">{c.value}</span></span>
              </li>
            ))}
          </ul>
          <div className="mt-[1.6875rem] flex items-center justify-between">
            <Caption>{d.promptTitle}</Caption>
            <span className="text-[0.8125rem]"><span className="text-success">+{d.added}</span> <span className="text-danger">−{d.removed}</span></span>
          </div>
          <div className="mt-[0.8125rem] flex flex-col gap-1 rounded-xl border border-line bg-sunken p-1 text-[0.875rem] leading-5">
            {d.prompt.map((l, i) => (
              <div key={i} className={cn("flex gap-3 rounded-md px-2 py-1", l.kind === "add" && "bg-[#143323] text-fg", l.kind === "del" && "bg-[#3a1a1d] text-muted line-through", l.kind === "same" && "text-fg")}>
                <span className={cn("w-3 shrink-0 text-center no-underline", l.kind === "add" && "text-success", l.kind === "del" && "text-danger")}>{l.kind === "add" ? "+" : l.kind === "del" ? "−" : ""}</span>
                <span>{l.text}</span>
              </div>
            ))}
          </div>
        </DetailPanel>
      }
    >
      <div className="flex h-full flex-col overflow-y-auto">
        <header className="flex h-[3.8125rem] shrink-0 items-start justify-between px-4 pt-[0.6875rem]">
          <span className="mt-1 text-[0.875rem] font-medium text-fg">{title}</span>
          <Button variant="secondary" size="sm" leadingIcon={<Plus />} onClick={onNewRelease}>{labels.newRelease}</Button>
        </header>
        <div className="pb-6 pl-5 pr-4">
          <section className="rounded-xl border border-line bg-surface px-5 pb-[0.9375rem] pt-3.5">
            <div className="flex items-center gap-3 @max-[40rem]/main:flex-wrap">
              <span className="inline-flex size-[1.875rem] items-center justify-center rounded-lg bg-raised"><span className="grid grid-cols-3 gap-[0.125rem]">{Array.from({ length: 9 }).map((_, i) => <span key={i} className="size-[0.1875rem] rounded-[1px] bg-info" />)}</span></span>
              <div className="leading-5"><div className="text-[0.875rem] text-fg">{release.name}</div><div className="text-[0.8125rem] text-muted">{release.agent}</div></div>
              <div className="ml-auto flex items-center gap-2 @max-[40rem]/main:flex-wrap">
                <Button variant="ghost" size="sm" leadingIcon={<Settings2 className="rotate-90" />} onClick={onPause}>{labels.pause}</Button>
                <Button variant="secondary" size="sm" leadingIcon={<Undo2 />} onClick={onRollBack}>{labels.rollBack}</Button>
                <Button variant="primary" size="sm" leadingIcon={<Rocket />} onClick={() => onPromote?.(nextStage)}>{labels.promote(nextStage)}</Button>
              </div>
            </div>
            <div className="relative mt-4 h-2 rounded-full bg-raised" role="progressbar" aria-label={labels.rolloutProgress} aria-valuenow={pcts[release.stageIndex]} aria-valuemin={0} aria-valuemax={100}>
              <span className="absolute inset-y-0 left-0 rounded-full border border-info bg-info/30" style={{ width: `${pcts[release.stageIndex]}%` }} />
              {pcts.slice(0, -1).map((x, i) => <span key={i} className="absolute -bottom-1 h-1.5 w-px bg-line-strong" style={{ left: `${x}%` }} />)}
            </div>
            <div className="relative mt-[0.4375rem] h-4 text-[0.8125rem]">
              {release.stages.map((st, i) => (
                <span key={st} className={cn("absolute whitespace-nowrap", i <= release.stageIndex + 1 ? "text-fg" : "text-[#909096] light:text-[#68686e]", i === pcts.length - 1 ? "-translate-x-full" : "-translate-x-1/2")} style={{ left: `${i === 0 ? 5 : pcts[i]}%` }}>{st}</span>
              ))}
            </div>
            <div className="mt-4 text-[0.8125rem] text-muted">{release.nextText(nextStage, nextIn)}</div>
          </section>
          <div role="table" className="mt-6 @max-[51.5rem]/main:overflow-x-auto">
            <div role="row" className={cn("grid h-9 items-center pl-[0.5625rem] pr-[0.6875rem] text-[0.8125rem] text-[#909096] light:text-[#68686e]", COLS)}>
              <span role="columnheader">{metrics.headers.metric}</span>
              <span role="columnheader" className="text-right">{metrics.headers.v14}</span>
              <span role="columnheader" className="text-right">{metrics.headers.v15}</span>
              <span role="columnheader" className="pl-7 text-center">{metrics.headers.change}</span>
              <span role="columnheader" className="text-right">{metrics.headers.gate}</span>
            </div>
            {metrics.rows.map((m, i) => {
              const v = [...m.series].reverse().find((x) => x.at <= t) ?? m.series[0] ?? { at: 0, v14: "", v15: "" };
              return (
                <div key={m.id} role="row" className={cn("grid h-[2.625rem] items-center rounded-lg pl-[0.5625rem] pr-[0.6875rem] text-[0.875rem]", COLS, i % 2 === 1 && "bg-white/[0.03]")}>
                  <span role="cell" className="text-fg">{m.label}</span>
                  <span role="cell" className="text-right text-muted">{v.v14}</span>
                  <span role="cell" className="text-right font-medium text-fg">{v.v15}</span>
                  <span role="cell" className="flex justify-center pl-7">{v.change && <span className={cn("rounded-md px-2 text-[0.8125rem] leading-6", toneStyle[v.tone ?? "flat"])}>{v.change}</span>}</span>
                  <span role="cell" className="text-right text-muted">{m.gate}</span>
                </div>
              );
            })}
          </div>
          <Caption className="mt-[1.8125rem] px-[0.5625rem]">{allTitle}</Caption>
          <ul className="mt-1">
            {releases.length === 0 && <li className="px-3 py-3 text-[0.875rem] text-muted">{labels.noReleases}</li>}
            {releases.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  aria-pressed={r.id === sel}
                  onClick={() => { setSel(r.id); onSelectRelease?.(r.id, r); }}
                  className={cn("flex h-[3.1875rem] w-full items-center gap-3 rounded-lg px-3 text-left text-[0.875rem] transition-colors hover:bg-white/[0.03] @max-[40rem]/main:h-auto @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-y-1 @max-[40rem]/main:py-2", r.id === sel && "bg-[#202022]")}
                >
                  <span className="rounded-md border border-line-strong px-1.5 text-[0.75rem] leading-5 text-muted">{r.version}</span>
                  <span className="min-w-0 flex-1 truncate text-fg @max-[40rem]/main:basis-[calc(100%-3.5rem)]">{r.title}</span>
                  <span className="w-[6.875rem] shrink-0 text-muted @max-[40rem]/main:w-auto">{r.owner}</span>
                  <span className="w-[9.375rem] shrink-0 @max-[40rem]/main:w-auto"><span className={cn("inline-flex h-5 items-center rounded-md px-2 text-[0.75rem]", statusStyle[r.status])}>{r.statusLabel}</span></span>
                  <span className="w-[3.5rem] shrink-0 text-right text-[0.8125rem] text-muted @max-[40rem]/main:w-auto">{r.age}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AgentFrame>
  );
}
void FileText; void Wrench;
