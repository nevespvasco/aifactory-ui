/**
 * Screen: agent releases (Northwind). A release rolling out in stages (promote / roll back), a live metrics table
 * (v14 vs v15 with change chips and gates), the release history, and a detail panel (rollout steps, what changed, prompt diff).
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/button, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { FileText, GitBranch, Plus, Rocket, Settings2, Undo2, Wrench } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { AgentFrame, DetailPanel, navSection } from "../_shared/agent-frame";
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

export interface AgentReleasesScreenProps {
  title: string;
  release: { name: string; agent: string; stages: string[]; /** Position of each stage on the track, 0-100. */ stagePercents: number[]; stageIndex: number; nextText: (stage: string, s: number) => string; nextInSeconds: number };
  metrics: { headers: { metric: string; v14: string; v15: string; change: string; gate: string }; rows: MetricRow[] };
  releases: ReleaseRow[];
  allTitle: string;
  selectedId: string;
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
  labels: { newRelease: string; pause: string; rollBack: string; promote: (stage: string) => string };
  autoPlay?: boolean;
  onPromote?: () => void;
  onRollBack?: () => void;
  onPause?: () => void;
  onNewRelease?: () => void;
}

const statusStyle: Record<ReleaseStatus, string> = {
  rolling: "bg-info-bg text-info",
  live: "bg-success-bg text-success",
  rolledBack: "bg-danger-bg text-danger",
  retired: "bg-raised text-muted",
};
const toneStyle: Record<ChangeTone, string> = { good: "bg-success-bg text-success", bad: "bg-danger-bg text-danger", flat: "bg-raised text-muted" };

/** Agent releases screen. */
export function AgentReleasesScreen(p: AgentReleasesScreenProps) {
  const t = useSimClock(p.autoPlay ?? true, 0, 1, 99, 200);
  const [sel, setSel] = useState(p.selectedId);
  const rel = p.releases.find((r) => r.id === sel) ?? p.releases[0]!;
  const nextIn = Math.max(0, Math.ceil(p.release.nextInSeconds - t));
  const nextStage = p.release.stages[p.release.stageIndex + 1] ?? "";
  const COLS = "grid-cols-[300px_152px_104px_121px_93px]";
  const d = p.detail;
  const pcts = p.release.stagePercents;

  return (
    <AgentFrame
      brand="Northwind"
      activeId="Releases"
      nav={[navSection("a", ["Overview", "Agents", "Executions", "Guardrails", "Releases"])]}
      asideWidth={389}
      aside={
        <DetailPanel tab={d.tab} tabIcon={<GitBranch />}>
          <h2 className="pt-4 text-[15px] font-medium leading-[22px] text-fg">{d.summary}</h2>
          <div className="mt-2 flex items-center gap-2 text-[13px] text-muted">
            <span className="rounded-md bg-info-bg px-2 py-0.5 text-[12px] text-info">{d.status}</span>
            {d.owner} <span className="text-[#909096]">· {d.ago}</span>
          </div>
          <Caption className="mt-6">{d.rolloutTitle}</Caption>
          <ol className="relative mt-2 rounded-xl border border-line bg-sunken px-4 py-1.5">
            <span className="absolute bottom-[22px] left-[19px] top-[22px] w-px bg-line-strong" aria-hidden />
            {d.steps.map((s, i) => (
              <li key={s.id} className="relative flex h-8 items-center gap-3 text-[14px]">
                <span className={cn("relative z-10 size-2 rounded-full border", i === p.release.stageIndex ? "border-info bg-info" : "border-line-strong bg-sunken")} />
                <span className={i === p.release.stageIndex ? "text-fg" : "text-muted"}>{s.label}</span>
                <span className="ml-auto text-[13px] text-[#909096]">{i === p.release.stageIndex ? (t < 2 ? p.releases[0] && "now" : `${Math.floor(t)}s ago`) : i === p.release.stageIndex + 1 ? "Next" : ""}</span>
              </li>
            ))}
          </ol>
          <Caption className="mt-5" count={d.changes.length}>{d.changedTitle}</Caption>
          <ul className="mt-2 rounded-xl border border-line bg-sunken px-3 py-1.5">
            {d.changes.map((c) => (
              <li key={c.id} className="flex items-start gap-3 py-1.5">
                <span className="mt-0.5 inline-flex size-[26px] shrink-0 items-center justify-center rounded-md bg-raised text-muted [&_svg]:size-3.5">{c.icon}</span>
                <span className="text-[14px] leading-5"><span className="block text-[12px] leading-4 text-muted">{c.label}</span><span className="block text-fg">{c.value}</span></span>
              </li>
            ))}
          </ul>
          <div className="mt-[27px] flex items-center justify-between">
            <Caption>{d.promptTitle}</Caption>
            <span className="text-[13px]"><span className="text-success">+{d.added}</span> <span className="text-danger">−{d.removed}</span></span>
          </div>
          <div className="mt-[13px] flex flex-col gap-1 rounded-xl border border-line bg-sunken p-1 text-[14px] leading-5">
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
        <header className="flex h-[61px] shrink-0 items-start justify-between px-4 pt-[11px]">
          <span className="mt-1 text-[14px] font-medium text-fg">{p.title}</span>
          <Button variant="secondary" size="sm" leadingIcon={<Plus />} onClick={p.onNewRelease}>{p.labels.newRelease}</Button>
        </header>
        <div className="pb-6 pl-5 pr-4">
          <section className="rounded-xl border border-line bg-surface px-5 pb-[15px] pt-3.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-[30px] items-center justify-center rounded-lg bg-raised"><span className="grid grid-cols-3 gap-[2px]">{Array.from({ length: 9 }).map((_, i) => <span key={i} className="size-[3px] rounded-[1px] bg-info" />)}</span></span>
              <div className="leading-5"><div className="text-[14px] text-fg">{p.release.name}</div><div className="text-[13px] text-muted">{p.release.agent}</div></div>
              <div className="ml-auto flex items-center gap-2">
                <Button variant="ghost" size="sm" leadingIcon={<Settings2 className="rotate-90" />} onClick={p.onPause}>{p.labels.pause}</Button>
                <Button variant="secondary" size="sm" leadingIcon={<Undo2 />} onClick={p.onRollBack}>{p.labels.rollBack}</Button>
                <Button variant="primary" size="sm" leadingIcon={<Rocket />} onClick={p.onPromote}>{p.labels.promote(nextStage)}</Button>
              </div>
            </div>
            <div className="relative mt-4 h-2 rounded-full bg-raised" role="progressbar" aria-label="Rollout progress" aria-valuenow={pcts[p.release.stageIndex]} aria-valuemin={0} aria-valuemax={100}>
              <span className="absolute inset-y-0 left-0 rounded-full border border-info bg-info/30" style={{ width: `${pcts[p.release.stageIndex]}%` }} />
              {pcts.slice(0, -1).map((x, i) => <span key={i} className="absolute -bottom-1 h-1.5 w-px bg-line-strong" style={{ left: `${x}%` }} />)}
            </div>
            <div className="relative mt-[7px] h-4 text-[13px]">
              {p.release.stages.map((st, i) => (
                <span key={st} className={cn("absolute whitespace-nowrap", i <= p.release.stageIndex + 1 ? "text-fg" : "text-[#909096]", i === pcts.length - 1 ? "-translate-x-full" : "-translate-x-1/2")} style={{ left: `${i === 0 ? 5 : pcts[i]}%` }}>{st}</span>
              ))}
            </div>
            <div className="mt-4 text-[13px] text-muted">{p.release.nextText(nextStage, nextIn)}</div>
          </section>
          <div role="table" className="mt-6">
            <div role="row" className={cn("grid h-9 items-center pl-[9px] pr-[11px] text-[13px] text-[#909096]", COLS)}>
              <span role="columnheader">{p.metrics.headers.metric}</span>
              <span role="columnheader" className="text-right">{p.metrics.headers.v14}</span>
              <span role="columnheader" className="text-right">{p.metrics.headers.v15}</span>
              <span role="columnheader" className="pl-7 text-center">{p.metrics.headers.change}</span>
              <span role="columnheader" className="text-right">{p.metrics.headers.gate}</span>
            </div>
            {p.metrics.rows.map((m, i) => {
              const v = [...m.series].reverse().find((x) => x.at <= t) ?? m.series[0]!;
              return (
                <div key={m.id} role="row" className={cn("grid h-[42px] items-center rounded-lg pl-[9px] pr-[11px] text-[14px]", COLS, i % 2 === 1 && "bg-white/[0.03]")}>
                  <span role="cell" className="text-fg">{m.label}</span>
                  <span role="cell" className="text-right text-muted">{v.v14}</span>
                  <span role="cell" className="text-right font-medium text-fg">{v.v15}</span>
                  <span role="cell" className="flex justify-center pl-7">{v.change && <span className={cn("rounded-md px-2 text-[13px] leading-6", toneStyle[v.tone ?? "flat"])}>{v.change}</span>}</span>
                  <span role="cell" className="text-right text-muted">{m.gate}</span>
                </div>
              );
            })}
          </div>
          <Caption className="mt-[29px] px-[9px]">{p.allTitle}</Caption>
          <ul className="mt-1">
            {p.releases.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  aria-pressed={r.id === sel}
                  onClick={() => setSel(r.id)}
                  className={cn("flex h-[51px] w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] transition-colors hover:bg-white/[0.03]", r.id === sel && "bg-[#202022]")}
                >
                  <span className="rounded-md border border-line-strong px-1.5 text-[12px] leading-5 text-muted">{r.version}</span>
                  <span className="min-w-0 flex-1 truncate text-fg">{r.title}</span>
                  <span className="w-[110px] shrink-0 text-muted">{r.owner}</span>
                  <span className="w-[150px] shrink-0"><span className={cn("inline-flex h-5 items-center rounded-md px-2 text-[12px]", statusStyle[r.status])}>{r.statusLabel}</span></span>
                  <span className="w-[56px] shrink-0 text-right text-[13px] text-muted">{r.age}</span>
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
