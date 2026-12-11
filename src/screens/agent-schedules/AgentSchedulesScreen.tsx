/**
 * Screen: scheduled agent runs: activity strip, schedule list with toggles, selected schedule panel.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, StatusTag, SectionLabel, ColorDot), @/components/{switch,button}, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { RefreshCw, Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import { AgentApp, AsideBar, ColorDot, SectionLabel, StatusTag, type AgentNavGroup, type TagTone } from "../_shared/agent-app";

export interface ScheduleRow {
  id: string;
  name: string;
  cadence: string;
  /** "Today 11:49". */
  next: string;
  /** "in a moment". */
  nextRel?: string;
  status: string;
  statusTone: TagTone;
  cost: string;
  color: string;
  on: boolean;
}
export interface ScheduleRunRow {
  title: string;
  meta: string;
  status?: string;
  tone?: TagTone;
}
export interface ScheduleActivity {
  title: string;
  rate: string;
  /** Polyline points in a 0-100 x 0-100 box. */
  line: [number, number][];
  /** x positions (0-100) of runs, drawn as dashed ticks with a dot. */
  runs: number[];
  hours: string[];
  nextLabel: string;
  nextValue: string;
}
export interface AgentSchedulesScreenProps {
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  count: string;
  aroundNow: string;
  activity: ScheduleActivity;
  listTitle: string;
  rows: ScheduleRow[];
  selectedId?: string;
  detail: {
    name: string;
    cadence: string;
    icon: ReactNode;
    runNow: string;
    pause: string;
    perRun: string;
    whatTitle: string;
    what: string;
    nextTitle: string;
    next: ScheduleRunRow[];
    skip: string;
    lastTitle: string;
    last: ScheduleRunRow[];
  };
}

function Activity({ a }: { a: ScheduleActivity }) {
  const pts = a.line.map(([x, y]) => `${x * 3.4},${y * 0.7 + 4}`).join(" ");
  return (
    <div className="rounded-xl bg-surface px-4 pb-3 pt-3">
      <div className="flex items-center justify-between text-[13px]">
        <span className="text-muted">{a.title}</span>
        <span className="text-muted"><b className="font-medium text-fg">{a.rate.split(" ")[0]}</b> {a.rate.split(" ").slice(1).join(" ")}</span>
      </div>
      <svg viewBox="0 0 340 90" className="mt-2 h-[128px] w-full" preserveAspectRatio="none" role="img" aria-label={a.title}>
        {a.runs.map((x, i) => (
          <g key={i}>
            <line x1={x * 3.4} x2={x * 3.4} y1="6" y2="86" stroke="#9a7ae6" strokeOpacity=".35" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
            <circle cx={x * 3.4} cy="10" r="2" fill="#18181a" stroke="#9a7ae6" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          </g>
        ))}
        <polyline points={pts} fill="none" stroke="#4c9eeb" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
        <circle cx={a.runs[3]! * 3.4} cy="55" r="2.4" fill="#4c9eeb" />
      </svg>
      <div className="mt-1 flex justify-between text-[11.5px] text-[#909096]">{a.hours.map((h) => <span key={h}>{h}</span>)}</div>
      <div className="mt-3 text-[13.5px]"><b className="font-medium text-fg">{a.nextLabel}</b> <span className="text-fg">{a.nextValue.split(" · ")[0]}</span> <span className="text-muted">· {a.nextValue.split(" · ")[1]}</span></div>
    </div>
  );
}

/** Schedules overview. */
export function AgentSchedulesScreen(p: AgentSchedulesScreenProps) {
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(p.rows.map((r) => [r.id, r.on])));
  const [sel, setSel] = useState(p.selectedId ?? p.rows[0]!.id);
  const d = p.detail;
  return (
    <AgentApp
      workspace={p.workspace}
      nav={p.nav}
      activeId={p.activeNav}
      asideWidth={389}
      header={<span className="px-1 text-[14px] font-medium text-fg">{p.title} <span className="ml-1 text-[12.5px] font-normal text-[#909096]">{p.count}</span></span>}
      contentClassName="px-[36px] pb-4 pt-3"
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.name} icon={d.icon} />
          <div className="min-h-0 flex-1 overflow-y-auto px-[19px] pb-4 pt-[29px]">
            <div className="flex items-start gap-1">
              <div className="min-w-0">
                <span className="inline-block size-2 rounded-[2px] bg-[#e08a45]" />
                <span className="ml-1.5 text-[17px] font-medium text-fg">{d.name}</span>
                <div className="mt-0.5 flex items-center gap-1 text-[13px] text-muted"><RefreshCw className="size-3" />{d.cadence}</div>
              </div>
            </div>
            <div className="mt-[18px] flex items-center gap-2">
              <Button size="sm" variant="primary" leadingIcon={<Play />}>{d.runNow}</Button>
              <Button size="sm" variant="secondary" leadingIcon={<Pause />}>{d.pause}</Button>
              <span className="ml-auto text-[12.5px] text-[#909096]">{d.perRun}</span>
            </div>
            <SectionLabel className="mt-5">{d.whatTitle}</SectionLabel>
            <p className="mt-2 border-l-2 border-line-strong pl-3 text-[14px] leading-5 text-fg">{d.what}</p>
            <SectionLabel className="mt-5">{d.nextTitle}</SectionLabel>
            <ul className="mt-2 rounded-xl bg-surface px-3">
              {d.next.map((r) => (
                <li key={r.title} className="flex h-[42px] items-center justify-between border-b border-line text-[14px] last:border-0">
                  <span className="text-fg">{r.title} <span className="ml-1 text-[13px] text-muted">{r.meta}</span></span>
                  <button type="button" className="rounded px-1 text-[12.5px] text-muted hover:text-fg">{d.skip}</button>
                </li>
              ))}
            </ul>
            <SectionLabel className="mt-5">{d.lastTitle}</SectionLabel>
            <ul className="mt-2 rounded-xl bg-surface px-2">
              {d.last.map((r) => (
                <li key={r.title} className="flex items-center justify-between rounded-lg px-1 py-2 hover:bg-white/[0.03]">
                  <div><div className="text-[14px] leading-5 text-fg">{r.title}</div><div className="text-[12.5px] text-muted">{r.meta}</div></div>
                  {r.status && <StatusTag tone={r.tone}>{r.status}</StatusTag>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      }
    >
      <SectionLabel className="px-1 pb-2 pt-1">{p.aroundNow}</SectionLabel>
      <Activity a={p.activity} />
      <SectionLabel className="px-1 pb-2 pt-5">{p.listTitle}</SectionLabel>
      <ul className="flex flex-col">
        {p.rows.map((r) => (
          <li
            key={r.id}
            data-selected={sel === r.id}
            onClick={() => setSel(r.id)}
            className={cn("flex h-[46px] cursor-pointer items-center gap-2 rounded-lg px-3 text-[14px] hover:bg-white/[0.03]", sel === r.id && "bg-surface")}
          >
            <ColorDot color={r.color} />
            <span className="text-fg">{r.name}</span>
            <span className="min-w-0 flex-1 truncate text-muted">{r.cadence}</span>
            <span className="text-fg">{r.next}</span>
            <span className="w-[84px] whitespace-nowrap text-[13px] text-muted">{r.nextRel}</span>
            <span className="flex w-[84px] justify-end"><StatusTag tone={r.statusTone} className="whitespace-nowrap">{r.status}</StatusTag></span>
            <span className="w-[44px] text-right text-[13px] text-muted">{r.cost}</span>
            <Switch size="sm" className="data-[state=checked]:bg-[#2b7de0]" checked={on[r.id]} onCheckedChange={(v) => setOn((o) => ({ ...o, [r.id]: v }))} aria-label={`${r.name} enabled`} onClick={(e) => e.stopPropagation()} />
          </li>
        ))}
      </ul>
    </AgentApp>
  );
}
