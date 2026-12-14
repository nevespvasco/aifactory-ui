/**
 * Screen: meeting schedule. "Up next" strip of today's meetings, search / range toolbar and a week grid of meetings with
 * attendee stacks, join links and a current-time line.
 * Reuses: screens/_shared/product-app, @/components/button, lucide-react.
 */
import { useLayoutEffect, useRef, type HTMLAttributes, type ReactNode } from "react";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Funnel, Plus, Search, Video } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import type { ScreenShell } from "../_layouts";
import { ProductApp, type ProductNavGroup } from "../_shared/product-app";

export type ScheduleTone = "blue" | "teal" | "red" | "orange" | "purple" | "gray";
export type ScheduleRange = "today" | "week";

export interface ScheduleAttendee {
  /** Full name (tooltip and accessible name). */
  name: string;
  /** Photo URL. */
  src?: string;
  /** Initials shown when there is no photo. */
  initials?: string;
}
export interface ScheduleMeeting {
  /** Stable id passed to `onSelectMeeting`. */
  id: string;
  title: string;
  /** "10 AM – 11:30 AM". */
  time: string;
  /** Relative status chip: "Now", "In 40 min". */
  status: string;
  /** Chip colour. */
  tone: ScheduleTone;
  attendees?: ScheduleAttendee[];
  /** Avatars shown before the "+N" chip; 3 by default. */
  maxAttendees?: number;
  /** Meeting link; renders the join action. */
  joinHref?: string;
  /** Meeting provider, e.g. "Zoom": the action reads "Join on Zoom". */
  joinProvider?: string;
  /** Provider mark; follows the text colour. */
  joinIcon?: ReactNode;
}
export interface ScheduleWeekDay {
  /** Id referenced by `ScheduleEvent.dayId`. */
  id: string;
  /** "Mon". */
  weekday: string;
  /** "29". */
  date: string;
  /** Full name used in the accessible names of the meetings ("Monday"). */
  name: string;
  /** Highlights the header as today. */
  today?: boolean;
}
export interface ScheduleEvent {
  id: string;
  dayId: string;
  title: string;
  /** Start in decimal hours (9.5 = 9:30). */
  start: number;
  /** End in decimal hours. */
  end: number;
  /** "10 – 11:30 AM". */
  time: string;
  tone?: ScheduleTone;
  /** Lighter tint for tentative entries. */
  tentative?: boolean;
  /** Show the time after the title of a short (30 min) entry; true by default. */
  compactTime?: boolean;
  attendees?: ScheduleAttendee[];
  maxAttendees?: number;
  joinHref?: string;
  joinProvider?: string;
  joinIcon?: ReactNode;
}

/** Fixed words of the screen; English by default. */
export interface ScheduleLabels {
  title: string;
  newMeeting: string;
  upNext: string;
  earlier: string;
  later: string;
  search: string;
  /** Accessible name of the range group. */
  range: string;
  today: string;
  thisWeek: string;
  /** Accessible name of the week picker, from its visible range. */
  pickWeek: (range: string) => string;
  filter: string;
  previousWeek: string;
  nextWeek: string;
  /** Accessible name of the "Join" link. */
  joinOn: (provider?: string) => string;
  /** Accessible name of the current-time line. */
  now: (time: string) => string;
  /** Accessible name of a meeting in the week grid. */
  event: (title: string, day: string, time: string) => string;
  /** Accessible name of an "Up next" card. */
  meeting: (m: ScheduleMeeting) => string;
  /** Tooltip of the "+N" chip. */
  more: (n: number) => string;
}
export const defaultScheduleLabels: ScheduleLabels = {
  title: "Schedule",
  newMeeting: "New meeting",
  upNext: "Up next",
  earlier: "Earlier meetings",
  later: "Later meetings",
  search: "Search",
  range: "Range",
  today: "Today",
  thisWeek: "This week",
  pickWeek: (range) => `${range} – pick a week`,
  filter: "Filter",
  previousWeek: "Previous week",
  nextWeek: "Next week",
  joinOn: (p) => (p ? `Join on ${p}` : "Join"),
  now: (time) => `Now, ${time}`,
  event: (title, day, time) => `${title}, ${day} ${time}`,
  meeting: (m) => `${m.title}, ${m.time}, ${m.status}`,
  more: (n) => `${n} more`,
};

export interface ScheduleScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title" | "onSelect"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translations, `fluid`. */
  shell?: ScreenShell;
  /** Translated fixed words. */
  labels?: Partial<ScheduleLabels>;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  /** Date written after "Up next" ("Wednesday, Dec 31"). */
  upNextDate: string;
  /** Meetings of the "Up next" strip. */
  upNext: ScheduleMeeting[];
  /** Visible range of the week picker ("Dec 29 – Jan 02, 1970"). */
  rangeLabel: string;
  /** Week columns. */
  days: ScheduleWeekDay[];
  /** Meetings placed on the week grid. */
  events: ScheduleEvent[];
  /** Current-time line. */
  now?: { dayId: string; time: number; label: string };
  /** First hour of the grid. Default 8. */
  startHour?: number;
  /** Last hour of the grid, exclusive. Default 18. */
  endHour?: number;
  /** Hour scrolled to the top of the grid; defaults to the first hour with a meeting. */
  scrollToHour?: number;
  /** Formats an hour (0-23) for the time gutter; "09:00 AM" by default. */
  formatHour?: (hour: number) => string;
  /** Controlled range chip. */
  range?: ScheduleRange;
  /** Initial range chip when uncontrolled; "week" by default. */
  defaultRange?: ScheduleRange;
  /** Called when the range chip changes. */
  onRangeChange?: (range: ScheduleRange) => void;
  /** Controlled search text. */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called when the search text changes. */
  onQueryChange?: (query: string) => void;
  /** Called when "New meeting" is pressed. */
  onNewMeeting?: () => void;
  /** Called when the earlier / later arrows of "Up next" are pressed. */
  onEarlier?: () => void;
  onLater?: () => void;
  /** Called with the meeting id and meeting when an "Up next" card is pressed. */
  onSelectMeeting?: (id: string, meeting: ScheduleMeeting) => void;
  /** Called with the event id and event when a meeting of the grid is pressed. */
  onSelectEvent?: (id: string, event: ScheduleEvent) => void;
  /** Called when the week picker is pressed. */
  onPickWeek?: () => void;
  /** Called when Filter is pressed. */
  onFilter?: () => void;
  onPreviousWeek?: () => void;
  onNextWeek?: () => void;
}

const statusTone: Record<ScheduleTone, string> = {
  blue: "bg-[#1f2c39] text-[#6cb6ff]",
  teal: "bg-[#1d3232] text-[#57d6c6]/98",
  red: "bg-[#392329] text-[#ff7b90]/98",
  purple: "bg-[#2d2a3b] text-[#b7a3ff]/98",
  orange: "bg-[#402b21] text-[#ff9a5c]",
  gray: "bg-[#2c2c2e] text-white/62",
};

const eventTone: Record<ScheduleTone, string> = {
  purple: "[--ev-tint:rgb(124_92_240/0.28)] [--ev-accent:#bba6ff] [--ev-bar:#a58bff] [--ev-chip:#322e42] light:[--ev-accent:#5a3dcc] light:[--ev-chip:#eae5fd]",
  teal: "[--ev-tint:rgb(16_150_134/0.28)] [--ev-accent:#5edccc] [--ev-bar:#2ccbb7] [--ev-chip:#1f3a38] light:[--ev-accent:#0b7a6d] light:[--ev-chip:#dcf2ef]",
  red: "[--ev-tint:rgb(214_40_70/0.28)] [--ev-accent:#ff8496] [--ev-bar:#ff5a74] [--ev-chip:#40262c] light:[--ev-accent:#b32640] light:[--ev-chip:#fbe0e4]",
  orange: "[--ev-tint:rgb(214_72_18/0.3)] [--ev-accent:#ff9a5c] [--ev-bar:#ff7a30] [--ev-chip:#402b21] light:[--ev-accent:#b4500f] light:[--ev-chip:#fde9dc]",
  blue: "[--ev-tint:rgb(1_120_230/0.25)] [--ev-accent:#6cbcff] [--ev-bar:#3ba6ff] [--ev-chip:#1f3247] light:[--ev-accent:#0062c4] light:[--ev-chip:#dbeafb]",
  gray: "[--ev-tint:color-mix(in_srgb,var(--color-white)_7%,transparent)] [--ev-accent:color-mix(in_srgb,var(--color-white)_70%,transparent)] [--ev-bar:color-mix(in_srgb,var(--color-white)_45%,transparent)] [--ev-chip:rgb(44_44_46/0.9)]",
};

const focusRing = "outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40";
const iconBtn = cn("inline-flex size-[25.6px] shrink-0 items-center justify-center rounded-[6px] text-subtle transition-colors hover:text-fg [&_svg]:size-[14.5px] [&_svg]:stroke-[1.5]", focusRing);

function defaultFormatHour(h: number) {
  return `${String(((h + 11) % 12) + 1).padStart(2, "0")}:00 ${h % 24 < 12 ? "AM" : "PM"}`;
}

/** Overlapping avatar stack with a "+N" chip. `ring` is the colour of the cut-out between avatars. */
function Stack({ people, max = 3, ring, chip, more, className, text = "text-[9.54px] tabular-nums", img = "bg-surface" }: { people: ScheduleAttendee[]; max?: number; ring: string; chip: string; more: (n: number) => string; className?: string; text?: string; img?: string }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  const base = cn("grid size-[23px] shrink-0 place-items-center rounded-[53px] font-semibold leading-none", text, ring);
  return (
    <span className={cn("flex items-center [&>*+*]:-ml-[5.1px]", className)}>
      {shown.map((a) =>
        a.src ? (
          <img key={a.name} src={a.src} alt={a.name} title={a.name} className={cn(base, img, "object-cover")} />
        ) : (
          <span key={a.name} title={a.name} className={cn(base, chip)}>{a.initials}</span>
        ),
      )}
      {extra > 0 && <span title={more(extra)} className={cn(base, chip)}>+{extra}</span>}
    </span>
  );
}

function JoinLink({ href, icon, label, className }: { href: string; icon?: ReactNode; label: string; className?: string }) {
  return (
    <a href={href} className={cn("flex items-start gap-[6.8px] rounded text-[12.71px] font-medium tabular-nums leading-[16.2px] [&_svg]:size-[14.5px] [&_svg]:shrink-0", focusRing, className)}>
      {icon ?? <Video aria-hidden className="stroke-[1.5]" />}
      <span>{label}</span>
    </a>
  );
}

const meetingStyle = "@keyframes ui-schedule-in{from{opacity:0;transform:translateY(6.8px)}to{opacity:1;transform:none}}";

function EventBlock({ event, top, span, delay, dayName, labels, onSelect }: { event: ScheduleEvent; top: number; span: number; delay: number; dayName: string; labels: ScheduleLabels; onSelect?: (id: string, e: ScheduleEvent) => void }) {
  const compact = event.end - event.start <= 0.5;
  const aria = labels.event(event.title, dayName, event.time);
  const tone = event.tone ?? "gray";
  const title = (
    <button
      type="button"
      aria-label={aria}
      onClick={() => onSelect?.(event.id, event)}
      className={cn("block max-w-full shrink-0 text-left leading-[17px]", compact ? "h-[21.3px] truncate pt-[2.6px]" : "min-h-[21.3px] w-full pt-[2.1px] leading-[19.2px]", focusRing)}
    >
      <bdi className={cn("text-[13.77px] tabular-nums", compact ? "leading-[17px]" : "leading-[19.2px]", compact ? "text-(--ev-accent)" : "text-white/90")}>{event.title}</bdi>
    </button>
  );
  return (
    <article
      className={cn(
        "absolute inset-x-[6.4px] overflow-hidden rounded-[8.5px] bg-surface [background-image:linear-gradient(var(--ev-fill),var(--ev-fill))] animate-[ui-schedule-in_0.42s_var(--ease-grow)_both]",
        "before:pointer-events-none before:absolute before:left-[5px] before:inset-y-[5px] before:w-[3px] before:rounded-full before:bg-(--ev-bar)",
        eventTone[tone],
        event.tentative ? "[--ev-fill:color-mix(in_srgb,var(--ev-tint)_60%,transparent)]" : "[--ev-fill:var(--ev-tint)]",
      )}
      style={{ top: top + (compact ? 3.4 : 6.8), height: compact ? 29.9 : span - 12.8, animationDelay: delay ? `${delay}ms` : undefined }}
    >
      {compact ? (
        <div className="flex h-full items-start gap-[6px] pl-[15.4px] pr-[9.4px] pt-[4.3px]">
          {title}
          {event.compactTime !== false && <p className="mt-[6px] truncate text-[11.65px] leading-[14.5px] tabular-nums text-(--ev-accent) opacity-80">{event.time}</p>}
        </div>
      ) : (
        <div className="flex h-full flex-col pb-[6.8px] pl-[15.4px] pr-[9.4px] pt-[6px]">
          {title}
          <p className="mt-[1.7px] shrink-0 truncate text-[11.65px] leading-[14.5px] tabular-nums text-white/62">{event.time}</p>
          {(event.attendees?.length ?? 0) > 0 && (
            <Stack people={event.attendees!} max={event.maxAttendees} ring="[box-shadow:0_0_0_1.5px_var(--color-surface)]" chip="bg-(--ev-chip) text-(--ev-accent)" more={labels.more} className="mt-[7.7px] shrink-0 pl-[1.7px]" />
          )}
          {event.joinHref && (
            <JoinLink href={event.joinHref} icon={event.joinIcon} label={labels.joinOn(event.joinProvider)} className="mt-auto h-[25.6px] w-full pt-[7.7px] text-(--ev-accent)" />
          )}
        </div>
      )}
    </article>
  );
}

function WeekGrid({
  days, events, now, startHour, endHour, scrollToHour, formatHour, labels, onSelect, onPrevious, onNext,
}: {
  days: ScheduleWeekDay[];
  events: ScheduleEvent[];
  now?: ScheduleScreenProps["now"];
  startHour: number;
  endHour: number;
  scrollToHour?: number;
  formatHour: (h: number) => string;
  labels: ScheduleLabels;
  onSelect?: ScheduleScreenProps["onSelectEvent"];
  onPrevious?: () => void;
  onNext?: () => void;
}) {
  const hourHeight = 127.1;
  const scroller = useRef<HTMLDivElement>(null);
  const hours = Array.from({ length: Math.max(0, endHour - startHour) }, (_, i) => startHour + i);
  const y = (t: number) => (t - startHour) * hourHeight;
  const first = Math.min(...events.map((e) => e.start));
  const target = scrollToHour ?? (Number.isFinite(first) ? Math.floor(first) : startHour);
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, y(target));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, startHour]);
  const bg = "bg-surface";
  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="@max-[48rem]/main:min-w-[44rem]">
        <div className="sticky top-0 z-[3] flex h-[31.6px]">
          <div className={cn("sticky left-0 z-[1] flex w-[84.5px] shrink-0 items-center pl-[15.4px]", bg)}>
            <button type="button" aria-label={labels.previousWeek} onClick={onPrevious} className={cn(iconBtn, "text-fg-soft")}><ChevronLeft /></button>
            <button type="button" aria-label={labels.nextWeek} onClick={onNext} className={cn(iconBtn, "ml-[2.6px] text-fg-soft")}><ChevronRight /></button>
          </div>
          {days.map((d) => (
            <div key={d.id} className={cn("flex-1 pt-[6.8px] text-center text-[12.71px] leading-[16.2px] tabular-nums", bg, d.today ? "text-white" : "text-white/50 light:text-black/60")}>
              <span>{d.date}</span> {d.weekday}
            </div>
          ))}
        </div>
        <div className="py-[17px]">
          <div className="relative flex" style={{ height: hours.length * hourHeight }}>
            <div className={cn("sticky left-0 z-[2] w-[84.5px] shrink-0", bg)}>
              {hours.map((h) => (
                <span key={h} className="absolute left-[17px] whitespace-nowrap text-[12.71px] leading-[16.2px] tabular-nums text-white/50 light:text-black/60" style={{ top: y(h) - 8.5 }}>
                  {formatHour(h)}
                </span>
              ))}
            </div>
            <div className="grid min-w-0 flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
              {days.map((d, ci) => (
                <section key={d.id} aria-label={d.name} className="relative min-w-0">
                  {hours.map((h) => (
                    <span key={h} aria-hidden className="absolute inset-x-0 h-0 border-t-[0.5px] border-white/8" style={{ top: y(h) }} />
                  ))}
                  {events
                    .filter((e) => e.dayId === d.id)
                    .sort((a, b) => a.start - b.start)
                    .map((e, i) => (
                      <EventBlock key={e.id} event={e} top={y(e.start)} span={(e.end - e.start) * hourHeight} delay={(ci + i) * 30} dayName={d.name} labels={labels} onSelect={onSelect} />
                    ))}
                  {now?.dayId === d.id && (
                    <span
                      role="img"
                      aria-label={labels.now(now.label)}
                      className="pointer-events-none absolute inset-x-0 z-[1] h-0 border-t-[0.5px] border-[#f799c8] before:absolute before:-top-[3px] before:-left-[2.5px] before:size-[5px] before:rounded-full before:bg-[#f799c8]"
                      style={{ top: y(now.time) }}
                    />
                  )}
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const chip = "inline-flex h-[31.6px] items-center rounded-[8.5px] px-[11.9px] text-[13.24px] font-medium leading-none outline-none transition-colors focus-visible:outline-2 focus-visible:outline-white/40";
const raised = "bg-[#1b1b1e] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.09),0_1px_2px_0_rgb(0_0_0/0.04)] light:bg-white";

/** Schedule screen. */
export function ScheduleScreen({
  shell, labels, workspace, nav, active, upNextDate, upNext, rangeLabel, days, events, now, startHour = 8, endHour = 18, scrollToHour, formatHour = defaultFormatHour,
  range: rangeProp, defaultRange = "week", onRangeChange, query: queryProp, defaultQuery = "", onQueryChange,
  onNewMeeting, onEarlier, onLater, onSelectMeeting, onSelectEvent, onPickWeek, onFilter, onPreviousWeek, onNextWeek, ...rest
}: ScheduleScreenProps) {
  const l = { ...defaultScheduleLabels, ...labels };
  const [range, setRange] = useControllableState<ScheduleRange>({ value: rangeProp, defaultValue: defaultRange, onChange: onRangeChange });
  const [query, setQuery] = useControllableState<string>({ value: queryProp, defaultValue: defaultQuery, onChange: onQueryChange });
  return (
    <ProductApp {...rest} shell={shell} workspace={workspace} nav={nav} active={active} contentClassName="overflow-hidden">
      <style href="ui-schedule-in" precedence="default">{meetingStyle}</style>
      <div className="flex h-full flex-col px-[25.6px] @max-[44rem]/main:overflow-y-auto @max-[44rem]/main:px-4">
        <header className="-mx-[25.6px] flex h-[51.2px] shrink-0 items-center justify-between pl-[21.3px] pr-[12.8px] @max-[44rem]/main:-mx-4 @max-[44rem]/main:pl-4">
          <h1 className="text-[13.77px] font-medium text-fg">{l.title}</h1>
          <button type="button" aria-label={l.newMeeting} onClick={onNewMeeting} className={cn("inline-flex h-[29.9px] items-center gap-[6px] rounded-[6px] bg-white/90 pl-[8.5px] pr-[10.2px] text-[13.77px] font-medium text-[#161618] transition-colors hover:bg-white", focusRing)}>
            <span aria-hidden className="inline-flex animate-[ui-in_0.52s_cubic-bezier(0.25,1,0.5,1)_both] [--in-blur:2px] [--in-scale:0.7] [--in-y:0px]"><Plus className="size-[17px] stroke-[1.5]" /></span>
            <span className="animate-[ui-in_0.48s_cubic-bezier(0.25,1,0.5,1)_both] [--in-blur:3px] [--in-y:8.5px]">{l.newMeeting}</span>
          </button>
        </header>
        <div className="mt-[8.5px] flex h-[25.6px] shrink-0 items-center">
          <h2 className="flex items-baseline gap-[6px] text-[12.71px] font-medium text-subtle">
            {l.upNext}
            <span className="font-normal text-white/50 light:text-black/60">{upNextDate}</span>
          </h2>
          <span className="ml-auto flex gap-[1.7px]">
            <button type="button" aria-label={l.earlier} onClick={onEarlier} className={iconBtn}><ChevronLeft /></button>
            <button type="button" aria-label={l.later} onClick={onLater} className={iconBtn}><ChevronRight /></button>
          </span>
        </div>
        <ul className="mt-[10.2px] grid shrink-0 grid-cols-4 gap-[12.8px] @max-[60rem]/main:grid-cols-2 @max-[30rem]/main:grid-cols-1">
          {upNext.map((m) => (
            <li key={m.id} className="relative h-[108.4px] rounded-[14.5px] bg-[#222225] px-[17px] pt-[17px]">
              <button type="button" aria-label={l.meeting(m)} onClick={() => onSelectMeeting?.(m.id, m)} className={cn("absolute inset-0 rounded-[14.5px]", focusRing)} />
              <div className="flex items-center justify-between pr-[6.9px]">
                <span className="truncate text-[13.77px] font-medium leading-[17px] text-fg">{m.title}</span>
                <span className={cn("ml-2 inline-flex h-[14.5px] shrink-0 items-center rounded-[6px] px-[4.3px] text-[12.18px] font-medium leading-none tabular-nums", statusTone[m.tone])}>{m.status}</span>
              </div>
              <bdi className="mt-[6.8px] block text-[13.24px] leading-[16.2px] tabular-nums text-subtle">{m.time}</bdi>
              <div className="absolute inset-x-[17px] bottom-[17.9px] flex h-[18.8px] items-center justify-between">
                {m.joinHref ? <JoinLink href={m.joinHref} icon={m.joinIcon} label={l.joinOn(m.joinProvider)} className="relative items-center text-fg" /> : <span />}
                {m.attendees && m.attendees.length > 0 && (
                  <Stack people={m.attendees} max={m.maxAttendees} ring="[box-shadow:0_0_0_2px_#222225]" chip="bg-[#2c2c2e]/99 text-subtle" img="bg-[#2c2c2e]/99" text="text-[10.07px]" more={l.more} />
                )}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-[29px] flex h-[31.6px] shrink-0 items-center gap-[9.4px] @max-[44rem]/main:flex-wrap @max-[44rem]/main:h-auto">
          <label className="flex h-[29.9px] w-[233px] shrink-0 items-center gap-[6px] rounded-[6px] bg-surface pl-[8.5px] pr-[7.7px] ring-card-strong">
            <Search aria-hidden className="size-[17px] shrink-0 stroke-[1.5] text-white/50" />
            <input
              type="text"
              aria-label={l.search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent text-[13.24px] text-fg outline-none placeholder:text-subtle"
            />
          </label>
          <div role="group" aria-label={l.range} className="flex items-center gap-[6px]">
            <button type="button" aria-pressed={range === "today"} onClick={() => setRange("today")} className={cn(chip, range === "today" ? "bg-white/6 text-fg" : cn(raised, "text-subtle"))}>{l.today}</button>
            <button type="button" aria-pressed={range === "week"} onClick={() => setRange("week")} className={cn(chip, range === "week" ? "bg-white/6 text-fg" : cn(raised, "text-subtle"))}>{l.thisWeek}</button>
            <button type="button" aria-label={l.pickWeek(rangeLabel)} onClick={onPickWeek} className={cn(chip, raised, "gap-[6.8px] px-[11.9px] text-fg")}>
              <Calendar aria-hidden className="size-[14.5px] shrink-0 stroke-[1.5] text-subtle" />
              <span className="tabular-nums">{rangeLabel}</span>
              <ChevronDown aria-hidden className="size-[12.8px] shrink-0 stroke-[1.5] text-subtle" />
            </button>
          </div>
          <button type="button" onClick={onFilter} className={cn("ml-auto inline-flex h-[29.9px] items-center gap-[6px] rounded-[6px] bg-[#1b1b1e] pl-[8.5px] pr-[11.1px] text-[13.77px] text-fg-soft ring-card", focusRing)}>
            <Funnel aria-hidden className="size-[16.2px] stroke-[1.5] text-subtle" />
            {l.filter}
            <ChevronDown aria-hidden className="size-[13.65px] stroke-[1.5] text-subtle" />
          </button>
        </div>
        <div className="mt-[11.1px] flex h-[678.3px] shrink-0 flex-col overflow-hidden rounded-[14.5px] bg-surface ring-card">
          <WeekGrid
            days={days}
            events={events}
            now={now}
            startHour={startHour}
            endHour={endHour}
            scrollToHour={scrollToHour}
            formatHour={formatHour}
            labels={l}
            onSelect={onSelectEvent}
            onPrevious={onPreviousWeek}
            onNext={onNextWeek}
          />
        </div>
      </div>
    </ProductApp>
  );
}
