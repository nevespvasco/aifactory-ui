/**
 * Screen: scheduled agent runs: activity strip, schedule list with toggles, selected schedule panel.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, StatusTag, SectionLabel, ColorDot), @/components/{switch,button}, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { RefreshCw, Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import type { ScreenShell } from "../_layouts";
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
  /** Stable id passed to `onSkipRun`; the title when omitted. */
  id?: string;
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
/** Fixed words of the screen (accessible names); English by default. */
export interface AgentSchedulesLabels {
  /** Accessible name of a schedule's switch, from the schedule name. */
  enabled: (name: string) => string;
  /** Accessible name of the detail tab's "x". */
  closeTab: string;
  /** Accessible name of the panel toggle. */
  togglePanel: string;
}
const defaultLabels: AgentSchedulesLabels = { enabled: (name) => `${name} enabled`, closeTab: "Close tab", togglePanel: "Toggle panel" };

export interface AgentSchedulesScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "onPause"> {
  /** App wiring of the sidebar: navigation (ids are the English nav labels), search, user, translated labels, `fluid`. */
  shell?: ScreenShell;
  /** Extra classes on the root. */
  className?: string;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  count: string;
  aroundNow: string;
  activity: ScheduleActivity;
  listTitle: string;
  rows: ScheduleRow[];
  /** Schedule selected at first (it stays an initial value; use `selectedScheduleId` to control it). */
  selectedId?: string;
  /** Selected schedule id (controlled). */
  selectedScheduleId?: string;
  /** Initially selected schedule; `selectedId`, else the first row. */
  defaultSelectedScheduleId?: string;
  /** Called with the schedule id when another schedule is selected. */
  onSelectedScheduleIdChange?: (id: string) => void;
  /** Called with the schedule id and the row whenever a row is pressed. */
  onSelectSchedule?: (id: string, row: ScheduleRow) => void;
  /** Schedule switches by schedule id (controlled). */
  enabled?: Record<string, boolean>;
  /** Initial switches; each row's `on` by default. */
  defaultEnabled?: Record<string, boolean>;
  /** Called with the next switches after one is toggled. */
  onEnabledChange?: (enabled: Record<string, boolean>) => void;
  /** Called with the schedule id, the new state and the row when its switch is toggled. */
  onToggleSchedule?: (id: string, on: boolean, row: ScheduleRow) => void;
  /** Called with the selected schedule's id and the `detail` shown when "Run now" is pressed. */
  onRunNow?: (id: string, detail: AgentSchedulesScreenProps["detail"]) => void;
  /** Called with the selected schedule's id and the `detail` shown when "Pause" is pressed. */
  onPause?: (id: string, detail: AgentSchedulesScreenProps["detail"]) => void;
  /** Called with the run id (its `id`, else its title) and the run when a "Skip" button of the next runs is pressed. */
  onSkipRun?: (id: string, run: ScheduleRunRow) => void;
  /** Called when the detail tab's "x" is pressed; without it the "x" stays a plain glyph. */
  onCloseTab?: () => void;
  /** Called by the panel toggle (top right of the panel). */
  onTogglePanel?: () => void;
  /** Translated fixed words. */
  labels?: Partial<AgentSchedulesLabels>;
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
      <div className="flex items-center justify-between text-[0.8125rem]">
        <span className="text-muted">{a.title}</span>
        <span className="text-muted"><b className="font-medium text-fg">{a.rate.split(" ")[0]}</b> {a.rate.split(" ").slice(1).join(" ")}</span>
      </div>
      <svg viewBox="0 0 340 90" className="mt-2 h-[8rem] w-full" preserveAspectRatio="none" role="img" aria-label={a.title}>
        {a.runs.map((x, i) => (
          <g key={i}>
            <line x1={x * 3.4} x2={x * 3.4} y1="6" y2="86" stroke="#9a7ae6" strokeOpacity=".35" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
            <circle cx={x * 3.4} cy="10" r="2" fill="#18181a" stroke="#9a7ae6" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          </g>
        ))}
        <polyline points={pts} fill="none" stroke="#4c9eeb" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
        {a.runs[3] !== undefined && <circle cx={a.runs[3] * 3.4} cy="55" r="2.4" fill="#4c9eeb" />}
      </svg>
      <div className="mt-1 flex justify-between text-[0.71875rem] text-[#909096]">{a.hours.map((h) => <span key={h}>{h}</span>)}</div>
      <div className="mt-3 text-[0.84375rem]"><b className="font-medium text-fg">{a.nextLabel}</b> <span className="text-fg">{a.nextValue.split(" · ")[0]}</span> <span className="text-muted">· {a.nextValue.split(" · ")[1]}</span></div>
    </div>
  );
}

/** Schedules overview. */
export function AgentSchedulesScreen({
  shell, className, workspace, nav, activeNav, title, count, aroundNow, activity, listTitle, rows, selectedId, selectedScheduleId, defaultSelectedScheduleId, onSelectedScheduleIdChange, onSelectSchedule, enabled, defaultEnabled, onEnabledChange, onToggleSchedule, onRunNow, onPause, onSkipRun, onCloseTab, onTogglePanel, labels, detail, ...rest
}: AgentSchedulesScreenProps) {
  const l = { ...defaultLabels, ...labels };
  const [on, setOn] = useControllableState<Record<string, boolean>>({
    value: enabled,
    defaultValue: defaultEnabled ?? Object.fromEntries(rows.map((r) => [r.id, r.on])),
    onChange: onEnabledChange,
  });
  const [sel, setSel] = useControllableState<string | undefined>({
    value: selectedScheduleId,
    defaultValue: defaultSelectedScheduleId ?? selectedId ?? rows[0]?.id,
    onChange: (id) => id !== undefined && onSelectedScheduleIdChange?.(id),
  });
  const d = detail;
  return (
    <AgentApp
      {...rest}
      shell={shell}
      className={className}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      asideWidth={389}
      header={<span className="px-1 text-[0.875rem] font-medium text-fg">{title} <span className="ml-1 text-[0.78125rem] font-normal text-[#909096]">{count}</span></span>}
      contentClassName="px-[2.25rem] pb-4 pt-3 @max-[48rem]:px-4"
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.name} icon={d.icon} onClose={onCloseTab} onTogglePanel={onTogglePanel} labels={{ closeTab: l.closeTab, togglePanel: l.togglePanel }} />
          <div className="min-h-0 flex-1 overflow-y-auto px-[1.1875rem] pb-4 pt-[1.8125rem]">
            <div className="flex items-start gap-1">
              <div className="min-w-0">
                <span className="inline-block size-2 rounded-[0.125rem] bg-[#e08a45]" />
                <span className="ml-1.5 text-[1.0625rem] font-medium text-fg">{d.name}</span>
                <div className="mt-0.5 flex items-center gap-1 text-[0.8125rem] text-muted"><RefreshCw className="size-3" />{d.cadence}</div>
              </div>
            </div>
            <div className="mt-[1.125rem] flex items-center gap-2">
              <Button size="sm" variant="primary" leadingIcon={<Play />} onClick={() => sel !== undefined && onRunNow?.(sel, d)}>{d.runNow}</Button>
              <Button size="sm" variant="secondary" leadingIcon={<Pause />} onClick={() => sel !== undefined && onPause?.(sel, d)}>{d.pause}</Button>
              <span className="ml-auto text-[0.78125rem] text-[#909096]">{d.perRun}</span>
            </div>
            <SectionLabel className="mt-5">{d.whatTitle}</SectionLabel>
            <p className="mt-2 border-l-2 border-line-strong pl-3 text-[0.875rem] leading-5 text-fg">{d.what}</p>
            <SectionLabel className="mt-5">{d.nextTitle}</SectionLabel>
            <ul className="mt-2 rounded-xl bg-surface px-3">
              {d.next.map((r) => (
                <li key={r.title} className="flex h-[2.625rem] items-center justify-between border-b border-line text-[0.875rem] last:border-0">
                  <span className="text-fg">{r.title} <span className="ml-1 text-[0.8125rem] text-muted">{r.meta}</span></span>
                  <button type="button" onClick={() => onSkipRun?.(r.id ?? r.title, r)} className="rounded px-1 text-[0.78125rem] text-muted hover:text-fg">{d.skip}</button>
                </li>
              ))}
            </ul>
            <SectionLabel className="mt-5">{d.lastTitle}</SectionLabel>
            <ul className="mt-2 rounded-xl bg-surface px-2">
              {d.last.map((r) => (
                <li key={r.title} className="flex items-center justify-between rounded-lg px-1 py-2 hover:bg-white/[0.03]">
                  <div><div className="text-[0.875rem] leading-5 text-fg">{r.title}</div><div className="text-[0.78125rem] text-muted">{r.meta}</div></div>
                  {r.status && <StatusTag tone={r.tone}>{r.status}</StatusTag>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      }
    >
      <SectionLabel className="px-1 pb-2 pt-1">{aroundNow}</SectionLabel>
      <Activity a={activity} />
      <SectionLabel className="px-1 pb-2 pt-5">{listTitle}</SectionLabel>
      <ul className="flex flex-col">
        {rows.map((r) => (
          <li
            key={r.id}
            data-selected={sel === r.id}
            onClick={() => { setSel(r.id); onSelectSchedule?.(r.id, r); }}
            className={cn("flex h-[2.875rem] cursor-pointer items-center gap-2 rounded-lg px-3 text-[0.875rem] hover:bg-white/[0.03] @max-[38rem]/main:h-auto @max-[38rem]/main:flex-wrap @max-[38rem]/main:gap-y-1 @max-[38rem]/main:py-2", sel === r.id && "bg-surface")}
          >
            <ColorDot color={r.color} />
            <span className="text-fg">{r.name}</span>
            <span className="min-w-0 flex-1 truncate text-muted @max-[38rem]/main:basis-full">{r.cadence}</span>
            <span className="text-fg">{r.next}</span>
            <span className="w-[5.25rem] whitespace-nowrap text-[0.8125rem] text-muted @max-[38rem]/main:w-auto">{r.nextRel}</span>
            <span className="flex w-[5.25rem] justify-end @max-[38rem]/main:w-auto"><StatusTag tone={r.statusTone} className="whitespace-nowrap">{r.status}</StatusTag></span>
            <span className="w-[2.75rem] text-right text-[0.8125rem] text-muted @max-[38rem]/main:w-auto">{r.cost}</span>
            <Switch size="sm" className="data-[state=checked]:bg-[#2b7de0]" checked={on[r.id] ?? r.on} onCheckedChange={(v) => { setOn((o) => ({ ...o, [r.id]: v })); onToggleSchedule?.(r.id, v, r); }} aria-label={l.enabled(r.name)} onClick={(e) => e.stopPropagation()} />
          </li>
        ))}
      </ul>
    </AgentApp>
  );
}
