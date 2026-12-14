/**
 * Screen: scheduled agent runs: activity strip, schedule list with toggles, selected schedule panel.
 * Reuses: _shared/agent-app (AgentApp, AgentHeader, AsidePanel, StatusTag), _shared/agent-bits (Caption), @/components/switch, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { RefreshCw, Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Switch } from "@/components/switch";
import type { ScreenShell } from "../_layouts";
import { AgentApp, AgentHeader, AsidePanel, StatusTag, type AgentNavGroup, type TagTone } from "../_shared/agent-app";
import { Caption } from "../_shared/agent-bits";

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
  /** Accessible names of the run dots, one per entry of `runs` ("Competitor scan, 01:00, in a moment"); the dots are plain marks without it. */
  runLabels?: string[];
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
  /** Accessible name of the detail panel; its resize handle is "Resize" + this, lower-cased. */
  detail: string;
  /** Accessible name of a schedule's row button. Optional: by default the button is named by its visible text (name, cadence, next run, status, cost). */
  row?: (row: ScheduleRow) => string;
  /** Accessible name of a "Skip" button, from the run. */
  skipRun: (run: ScheduleRunRow, skip: string) => string;
}
const defaultLabels: AgentSchedulesLabels = {
  enabled: (name) => `${name} enabled`,
  closeTab: "Close {tab}",
  togglePanel: "Close schedule",
  detail: "Schedule",
  skipRun: (run, skip) => `${skip}: ${run.title}`,
};
const ringSoft = "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_0_rgb(0_0_0/0.3)]";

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
  const pts = a.line.map(([x, y]) => `${x * 7.2},${y * 1.1 + 12}`).join(" ");
  const [rate, ...rateRest] = a.rate.split(" ");
  const [nextWhen, nextRel] = a.nextValue.split(" · ");
  return (
    <div className={cn("rounded-[10.2px] bg-surface px-[17px] pb-[13.65px] pt-[15.4px]", ringSoft)}>
      <div className="flex h-[18px] items-center justify-between text-[12.71px] tabular-nums text-muted">
        <span>{a.title}</span>
        <span><b className="font-medium text-fg">{rate}</b> {rateRest.join(" ")}</span>
      </div>
      <div className="relative mt-[11.9px] h-[144.2px]">
        <svg viewBox="0 0 720 144" className="size-full" preserveAspectRatio="none" role="img" aria-label={a.title}>
          {a.runs.map((x, i) => (
            <g key={i}>
              <line x1={x * 7.2} x2={x * 7.2} y1="24" y2="136" stroke="#9a7ae6" strokeOpacity=".35" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
              <circle cx={x * 7.2} cy="31" r="3.4" fill="#18181a" stroke="#9a7ae6" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
          <polyline points={pts} fill="none" stroke="#4c9eeb" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          {a.hours.map((h, i) => <text key={h} x={(i / Math.max(1, a.hours.length - 1)) * 690 + (i === 0 ? 0 : -4)} y="141" fontSize="12" fill="#909096" textAnchor={i === 0 ? "start" : i === a.hours.length - 1 ? "end" : "middle"}>{h}</text>)}
        </svg>
        {a.runLabels && a.runs.map((x, i) => (
          <button key={i} type="button" aria-label={a.runLabels?.[i]} style={{ left: `${x}%` }} className="absolute top-[23.9px] size-[21.3px] -translate-x-1/2 rounded-full outline-none focus-visible:ring-1 focus-visible:ring-white/40" />
        ))}
      </div>
      <p role="status" className="mt-[11.1px] flex h-[21.3px] items-center gap-[6.8px] text-[13.77px]"><b className="font-medium text-fg">{a.nextLabel}</b> <span className="text-fg-soft">{nextWhen}</span> {nextRel && <span className="tabular-nums text-[#909096] light:text-[#68686e]">· {nextRel}</span>}</p>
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
  const dim = "text-[12.71px] tabular-nums text-[#909096] light:text-[#68686e]";
  return (
    <AgentApp
      {...rest}
      shell={shell}
      className={className}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      asideWidth={390}
      asideName={l.detail}
      bar={<AgentHeader title={title} count={count} countGap={10.2} />}
      contentClassName="px-[39.3px] pb-4 pt-[24.7px] @max-[48rem]:px-4"
      aside={
        <AsidePanel
          tab={d.name}
          tabIcon={d.icon}
          name={l.detail}
          onClose={onCloseTab}
          onTogglePanel={onTogglePanel}
          labels={{ closeTab: l.closeTab, togglePanel: l.togglePanel }}
        >
          <div className="px-[4.3px]">
            <div className="mt-[5.1px] flex items-start gap-[10.2px]">
              <span aria-hidden className="mt-[6px] size-[8.5px] shrink-0 rounded-[1.7px] bg-[#f2a15c]" />
              <div className="min-w-0">
                <h2 className="truncate text-[15.89px] font-medium leading-[20.5px] text-fg">{d.name}</h2>
                <div className="mt-[3.4px] flex items-center gap-[5.1px] text-[12.71px] leading-[16.2px] text-muted"><RefreshCw className="size-[12.8px] shrink-0 stroke-[1.5]" />{d.cadence}</div>
              </div>
            </div>
            <div className="mt-[16.2px] flex items-center gap-[8.5px]">
              <button type="button" onClick={() => sel !== undefined && onRunNow?.(sel, d)} className="inline-flex h-[29.9px] items-center gap-[6px] rounded-[6px] bg-white/90 pl-[8.5px] pr-[10.2px] text-[13.77px] font-medium text-[#1b1b1e] outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/60">
                <Play className="size-[14.5px] fill-current stroke-[1.5]" /><span>{d.runNow}</span>
              </button>
              <button type="button" onClick={() => sel !== undefined && onPause?.(sel, d)} className={cn("inline-flex h-[29.9px] items-center gap-[6px] rounded-[6px] bg-surface pl-[8.5px] pr-[10.2px] text-[13.77px] font-medium text-fg outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40", ringSoft)}>
                <Pause className="size-[14.5px] stroke-[1.5] text-subtle" /><span>{d.pause}</span>
              </button>
              <span className={cn("ml-auto", dim)}>{d.perRun}</span>
            </div>
            <Caption className="mt-[22.2px]">{d.whatTitle}</Caption>
            <blockquote className="mt-[8.5px] pl-[10.2px] text-[13.77px] leading-[19.9px] text-fg-soft [box-shadow:inset_2px_0_0_0_rgb(255_255_255/0.07)]">{d.what}</blockquote>
            <Caption className="mt-[24px]">{d.nextTitle}</Caption>
            <ul className={cn("-mx-[8.5px] mt-[11.1px] rounded-[10.2px] bg-surface px-[12.8px] py-[1.7px]", ringSoft)}>
              {d.next.map((r, i) => (
                <li key={r.title} className={cn("flex h-[42.7px] items-center justify-between pr-[9.4px]", i > 0 && "[box-shadow:inset_0_0.5px_0_0_rgb(255_255_255/0.07)]")}>
                  <span className="text-[13.77px] tabular-nums text-fg">{r.title} <span className={cn("ml-[6px]", dim)}>{r.meta}</span></span>
                  <button type="button" aria-label={l.skipRun(r, d.skip)} onClick={() => onSkipRun?.(r.id ?? r.title, r)} className="rounded text-[12.71px] text-muted outline-none hover:text-fg focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40">{d.skip}</button>
                </li>
              ))}
            </ul>
            <Caption className="mt-[24px]">{d.lastTitle}</Caption>
            <ul className={cn("-mx-[8.5px] mt-[11.1px] rounded-[10.2px] bg-surface px-[12.8px] py-[1.7px]", ringSoft)}>
              {d.last.map((r, i) => (
                <li key={r.title} className={cn("flex items-center justify-between py-[8.6px] pr-[5.1px]", i > 0 && "[box-shadow:inset_0_0.5px_0_0_rgb(255_255_255/0.07)]")}>
                  <div><div className="text-[13.77px] leading-[18.3px] text-fg">{r.title}</div><div className={cn("leading-[18.3px]", dim)}>{r.meta}</div></div>
                  {r.status && <StatusTag tone={r.tone} className="px-[1.7px]">{r.status}</StatusTag>}
                </li>
              ))}
            </ul>
          </div>
        </AsidePanel>
      }
    >
      <Caption className="text-muted">{aroundNow}</Caption>
      <div className="mt-[7.7px]"><Activity a={activity} /></div>
      <Caption className="mt-[29.9px]">{listTitle}</Caption>
      <ul className="-mx-[10.2px] mt-[7.7px] flex flex-col gap-[2.25px]">
        {rows.map((r) => {
          const isOn = on[r.id] ?? r.on;
          return (
            <li key={r.id} data-selected={sel === r.id} className={cn("flex h-[44.4px] items-center gap-[8.5px] rounded-[10.2px] pr-[11.1px] transition-colors hover:bg-white/[0.03] @max-[38rem]/main:h-auto @max-[38rem]/main:flex-wrap @max-[38rem]/main:py-2", sel === r.id && "bg-white/6 hover:bg-white/6")}>
              <button
                type="button"
                aria-label={l.row?.(r)}
                aria-pressed={sel === r.id}
                onClick={() => { setSel(r.id); onSelectSchedule?.(r.id, r); }}
                className="flex h-full min-w-0 flex-1 items-center rounded-[10.2px] pl-[11.95px] text-left outline-none focus-visible:ring-1 focus-visible:ring-white/40"
              >
                <span aria-hidden className="size-[8.5px] shrink-0 rounded-[1.7px]" style={isOn ? { background: r.color } : { boxShadow: `inset 0 0 0 2.5px ${r.color}` }} />
                <span className={cn("ml-[12.8px] shrink-0 whitespace-nowrap text-[13.77px] font-medium", isOn ? "text-fg" : "text-fg-soft")}>{r.name}</span>
                <span className="ml-[10.2px] min-w-0 flex-1 truncate text-[13.77px] text-muted @max-[38rem]/main:basis-full">{r.cadence}</span>
                <span className="mr-[23.1px] flex w-[163px] shrink-0 items-baseline justify-end gap-[6px] whitespace-nowrap">
                  {r.next && <span className="text-[13.77px] tabular-nums text-fg">{r.next}</span>}
                  <span className={r.next ? dim : "text-[13.77px] tabular-nums text-[#909096] light:text-[#68686e]"}>{r.nextRel}</span>
                </span>
                <span className="mr-[40.1px] flex w-[71.7px] shrink-0 justify-end"><StatusTag tone={r.statusTone}>{r.status}</StatusTag></span>
                <span className={cn("w-[36.7px] shrink-0 text-right", "text-[12.71px] tabular-nums text-muted")}>{r.cost}</span>
              </button>
              <Switch
                size="sm"
                className="h-[18.8px] w-[31.6px] rounded-[9.4px] p-[1.7px] data-[state=checked]:bg-[#2b7de0] [&>span:first-child]:size-[14.5px] [&>span:first-child]:group-data-[state=checked]/switch:translate-x-[12.8px] [&>span:first-child]:group-data-[state=checked]/switch:bg-white"
                checked={isOn}
                onCheckedChange={(v) => { setOn((o) => ({ ...o, [r.id]: v })); onToggleSchedule?.(r.id, v, r); }}
                aria-label={l.enabled(r.name)}
              />
            </li>
          );
        })}
      </ul>
    </AgentApp>
  );
}
