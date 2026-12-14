import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import {
  addDays,
  addMonths,
  formatClock,
  formatter,
  localToday,
  monthGrid,
  sameMonth,
  startOfWeek,
  toDate,
  weekday,
} from "./calendar-dates";

export type CalendarTone = "purple" | "teal" | "red" | "orange" | "blue" | "gray";

export interface CalendarAttendee {
  /** Full name (used for the accessible label, the tooltip and the day view's event details). */
  name: string;
  /** Photo URL. */
  src?: string;
  /** Initials shown when there is no photo. */
  initials?: string;
  /** Custom avatar node; overrides `src` / `initials`. */
  avatar?: ReactNode;
}

export interface CalendarEvent {
  /** Stable id. */
  id: string;
  /** Day the event belongs to: the id of a `days` column, or its ISO date (`YYYY-MM-DD`) when `days` is not passed. */
  dayId: string;
  /** Event title. */
  title: string;
  /** Start, in decimal hours (9.5 = 9:30). */
  start: number;
  /** End, in decimal hours. */
  end: number;
  /** Human readable time range, e.g. "10 – 11:30 AM". Derived from `start` / `end` when omitted; a short (30 min) entry of the week view shows it after its title only when set. */
  time?: string;
  /** Colour family. */
  tone?: CalendarTone;
  /** Dashed outline style for tentative / reminder entries. */
  tentative?: boolean;
  /** Attendee avatars. */
  attendees?: CalendarAttendee[];
  /** Maximum avatars before a "+N" chip. */
  maxAttendees?: number;
  /** Meeting link. Renders the "Join" action when set. */
  joinHref?: string;
  /** Brand mark of the meeting provider. */
  joinIcon?: ReactNode;
  /** Label of the join action. */
  joinLabel?: string;
  /** Meeting provider, e.g. "Google Meet": the day view reads "Join on Google Meet". */
  joinProvider?: string;
}

export interface CalendarDay {
  /** Stable id referenced by `CalendarEvent.dayId`. */
  id: string;
  /** Column header, e.g. "02 Mon". */
  label: string;
  /** Highlights the header as today. */
  today?: boolean;
  /** Dims the header (weekends). */
  muted?: boolean;
}

export interface CalendarView {
  /** View id. `day`, `week`, `month` and `year` have their own layouts when the calendar is date driven. */
  value: string;
  /** Visible label. */
  label: string;
}

/** Every piece of UI text, so the calendar can be translated. Dates and times follow `locale`. */
export interface CalendarLabels {
  /** Accessible name of the view switcher. */
  calendarView: string;
  /** Accessible name of the previous-range button; when set it wins over the per-view names below. */
  previous: string;
  /** Accessible name of the next-range button; when set it wins over the per-view names below. */
  next: string;
  previousDay: string;
  nextDay: string;
  previousWeek: string;
  nextWeek: string;
  previousMonth: string;
  nextMonth: string;
  previousYear: string;
  nextYear: string;
  /** Text of the jump-to-today button (the `todayLabel` prop still wins when set). */
  today: string;
  /** Join action of an event without its own `joinLabel`. */
  join: string;
  /** Join action in the day view, for an event with a `joinProvider`. */
  joinOn: (provider: string) => string;
  /** Tooltip of the "+N" attendee chip, and the overflow line of a month cell. */
  more: (n: number) => string;
  /** Accessible name of the current-time line. */
  now: (time: string) => string;
  /** Accessible name of an event in the day view: title, weekday and time. */
  event: (title: string, day: string, time: string) => string;
  /** Meeting count in the accessible name of a month cell. */
  meetings: (n: number) => string;
  /** Suffix of a year-view day that has meetings. */
  hasMeetings: string;
}

export interface CalendarProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Range title, e.g. "Feb 2 – 8, 2026". Derived from the shown range when omitted. */
  title?: string;
  /**
   * Fixed day columns of a week. When omitted the calendar is date driven: it builds its days from `date`, places
   * events by their ISO `dayId`, and its Day, Week, Month and Year views and the arrows all work by themselves.
   */
  days?: CalendarDay[];
  /** Events placed on the grid. */
  events: CalendarEvent[];
  /** View switcher options. */
  views?: CalendarView[];
  /** Selected view (controlled). */
  view?: string;
  /** Initial view when uncontrolled. */
  defaultView?: string;
  /** Fired when the view changes. */
  onViewChange?: (view: string) => void;
  /** Focused date, ISO `YYYY-MM-DD` (controlled): the day, week, month or year shown. */
  date?: string;
  /** Initial focused date when uncontrolled. Defaults to `today`. */
  defaultDate?: string;
  /** Fired when the arrows, Today or a click on a date move the focused date. */
  onDateChange?: (date: string) => void;
  /** Today, ISO `YYYY-MM-DD`. Defaults to the device's date. */
  today?: string;
  /** Locale of every date and time the calendar writes itself. */
  locale?: string;
  /** Previous range. */
  onPrevious?: () => void;
  /** Next range. */
  onNext?: () => void;
  /** Jump to today. */
  onToday?: () => void;
  /** Label of the today button. Same as `labels.today`; wins over it when both are set. */
  todayLabel?: string;
  /** Override any UI text. */
  labels?: Partial<CalendarLabels>;
  /** Format an hour (0-23, may exceed 23 for next-day rows) for the time gutter. Defaults to "09:00 AM". */
  formatHour?: (hour: number) => string;
  /** First hour shown (0–23). */
  startHour?: number;
  /** Last hour shown (exclusive). */
  endHour?: number;
  /** Pixel height of one hour. */
  hourHeight?: number;
  /** Hour scrolled to the top of the time grid. Defaults to the first hour with an event. */
  scrollToHour?: number;
  /** Position of the current-time indicator. */
  now?: { dayId: string; time: number };
  /** Fired when an event is activated: the event id, then the event. */
  onEventSelect?: (id: string, event: CalendarEvent) => void;
  /** Event shown in the day view's details panel (controlled). */
  selectedEventId?: string;
  /** Initial event of the details panel when uncontrolled. Defaults to the next event of the day. */
  defaultSelectedEventId?: string;
  /** Fired when an event is picked in the day view. */
  onSelectedEventIdChange?: (id: string) => void;
  /** Height of the card in the Day and Week views (Month and Year grow to their content). */
  height?: number;
}

const defaultLabels: CalendarLabels = {
  calendarView: "View",
  previous: "Previous",
  next: "Next",
  previousDay: "Previous day",
  nextDay: "Next day",
  previousWeek: "Previous week",
  nextWeek: "Next week",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  previousYear: "Previous year",
  nextYear: "Next year",
  today: "Today",
  join: "Join",
  joinOn: (p) => `Join on ${p}`,
  more: (n) => `${n} more`,
  now: (time) => `Now, ${time}`,
  event: (title, day, time) => `${title}, ${day} ${time}`,
  meetings: (n) => (n === 1 ? "1 meeting" : `${n} meetings`),
  hasMeetings: "has meetings",
};

/** Tone colours as custom properties: tint over the surface, accent text, bar, "+N" chip and the solid the tint comes from. */
const tones: Record<CalendarTone, string> = {
  purple: "[--ev-tint:rgb(124_92_240/0.28)] [--ev-solid:#7c5cf0] [--ev-accent:#bba6ff] [--ev-bar:#a58bff] [--ev-chip:#322e42] light:[--ev-accent:#5a3dcc] light:[--ev-chip:#eae5fd]",
  teal: "[--ev-tint:rgb(16_150_134/0.28)] [--ev-solid:#109686] [--ev-accent:#5edccc] [--ev-bar:#2ccbb7] [--ev-chip:#1f3a38] light:[--ev-accent:#0b7a6d] light:[--ev-chip:#dcf2ef]",
  red: "[--ev-tint:rgb(214_40_70/0.28)] [--ev-solid:#d62846] [--ev-accent:#ff8496] [--ev-bar:#ff5a74] [--ev-chip:#40262c] light:[--ev-accent:#b32640] light:[--ev-chip:#fbe0e4]",
  orange: "[--ev-tint:rgb(214_72_18/0.3)] [--ev-solid:#d64812] [--ev-accent:#ff9a5c] [--ev-bar:#ff7a30] [--ev-chip:#402b21] light:[--ev-accent:#b4500f] light:[--ev-chip:#fde9dc]",
  blue: "[--ev-tint:rgb(1_120_230/0.25)] [--ev-solid:#0178e6] [--ev-accent:#6cbcff] [--ev-bar:#3ba6ff] [--ev-chip:#1f3247] light:[--ev-accent:#0062c4] light:[--ev-chip:#dbeafb]",
  gray: "[--ev-tint:color-mix(in_srgb,var(--color-white)_7%,transparent)] [--ev-solid:var(--color-white)] [--ev-accent:color-mix(in_srgb,var(--color-white)_70%,transparent)] [--ev-bar:color-mix(in_srgb,var(--color-white)_45%,transparent)] [--ev-chip:rgb(44_44_46/0.9)]",
};

const fill = {
  normal: "[--ev-fill:var(--ev-tint)]",
  tentative: "[--ev-fill:color-mix(in_srgb,var(--ev-tint)_60%,transparent)]",
  selected: "[--ev-fill:color-mix(in_srgb,color-mix(in_srgb,var(--ev-solid)_88%,white)_38%,transparent)]",
};

const eventBox =
  "bg-surface [background-image:linear-gradient(var(--ev-fill),var(--ev-fill))] before:pointer-events-none before:absolute before:left-[5px] before:inset-y-[5px] before:w-[3px] before:rounded-full before:bg-(--ev-bar)";
const dashed = "[outline:1px_dashed_color-mix(in_srgb,var(--ev-bar)_70%,transparent)] [outline-offset:-1px]";
const lift =
  "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_1px_2px_0_rgb(0_0_0/0.4)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_0_rgb(0_0_0/0.06)]";
const focusRing = "outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40";

const keyframes =
  "@keyframes ui-calendar-in{from{opacity:0;transform:translateY(4px)}}" +
  "@keyframes ui-calendar-from-left{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:translateX(0)}}" +
  "@keyframes ui-calendar-from-right{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:translateX(0)}}";

function defaultFormatHour(h: number) {
  const hh = ((h + 11) % 12) + 1;
  return `${String(hh).padStart(2, "0")}:00 ${h % 24 < 12 ? "AM" : "PM"}`;
}

function timeRange(locale: string, start: number, end: number) {
  const a = formatClock(locale, start);
  const b = formatClock(locale, end);
  const period = (s: string) => s.match(/\s?([^\d\s:.]+)$/)?.[0] ?? "";
  const pa = period(a);
  return pa && pa === period(b) ? `${a.slice(0, -pa.length)} – ${b}` : `${a} – ${b}`;
}

function AvatarStack({ event, labels, ring }: { event: CalendarEvent; labels: CalendarLabels; ring?: boolean }) {
  const max = event.maxAttendees ?? 3;
  const people = event.attendees ?? [];
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  const chip =
    "grid size-[18.5px] shrink-0 place-items-center rounded-[42.5px] bg-(--ev-chip) text-[7.65px] font-semibold leading-none text-(--ev-accent)";
  const edge = ring ? "[box-shadow:0_0_0_1.5px_var(--color-surface)]" : "";
  return (
    <span className="mt-[6px] flex shrink-0 items-center pl-[1.5px] [&>*+*]:-ml-1">
      {shown.map((a) =>
        a.avatar ? (
          <span key={a.name} title={a.name} className={cn("size-[18.5px] shrink-0 overflow-hidden rounded-[42.5px]", edge)}>
            {a.avatar}
          </span>
        ) : a.src ? (
          <img key={a.name} src={a.src} alt={a.name} title={a.name} className={cn("size-[18.5px] shrink-0 rounded-[42.5px] bg-surface object-cover", edge)} />
        ) : (
          <span key={a.name} title={a.name} className={cn(chip, edge)}>
            {a.initials}
          </span>
        ),
      )}
      {extra > 0 && (
        <span title={labels.more(extra)} className={cn(chip, edge)}>
          +{extra}
        </span>
      )}
    </span>
  );
}

function JoinLink({ event, label, className }: { event: CalendarEvent; label: string; className?: string }) {
  return (
    <a
      href={event.joinHref}
      onClick={(e) => e.stopPropagation()}
      className={cn("relative flex shrink-0 items-center gap-[5px] text-[10.2px] font-medium leading-[12px] [&_svg]:size-3 [&_svg]:shrink-0", focusRing, className)}
    >
      {event.joinIcon}
      <span>{label}</span>
    </a>
  );
}

type Col = {
  key: string;
  date?: string;
  header: ReactNode;
  aria: string;
  weekend: boolean;
  today: boolean;
  events: CalendarEvent[];
};

const hide = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** Week calendar with timed events, attendee stacks and a current-time indicator; Day, Month and Year views when date driven. */
export function Calendar({
  title,
  days,
  events,
  views = [],
  view,
  defaultView,
  onViewChange,
  date,
  defaultDate,
  onDateChange,
  today: todayProp,
  locale = "en",
  onPrevious,
  onNext,
  onToday,
  todayLabel,
  labels: labelOverrides,
  formatHour = defaultFormatHour,
  startHour = 9,
  endHour = 18,
  hourHeight = 102,
  scrollToHour,
  now,
  onEventSelect,
  selectedEventId,
  defaultSelectedEventId,
  onSelectedEventIdChange,
  height = 548,
  className,
  style,
  ...rest
}: CalendarProps) {
  const t = { ...defaultLabels, ...labelOverrides };
    const [current, setCurrent] = useControllableState<string | undefined>({
    value: view,
    defaultValue: defaultView ?? views[0]?.value,
    onChange: (v) => v !== undefined && onViewChange?.(v),
  });
  const today = useMemo(() => todayProp ?? localToday(), [todayProp]);
  const [focus, setFocus] = useControllableState<string>({
    value: date,
    defaultValue: defaultDate ?? today,
    onChange: onDateChange,
  });
  const dated = !days;
  const mode = dated && (current === "day" || current === "month" || current === "year") ? current : "week";
  const [motionState, setMotionState] = useState<{ enter: boolean; dir?: "left" | "right"; n: number }>({ enter: true, n: 0 });

  const fmt = useMemo(
    () => ({
      dayLong: formatter(locale, { weekday: "long", month: "long", day: "numeric" }),
      weekdayLong: formatter(locale, { weekday: "long" }),
      weekdayShort: formatter(locale, { weekday: "short" }),
      weekdayNarrow: formatter(locale, { weekday: "narrow" }),
      detail: formatter(locale, { weekday: "short", month: "short", day: "numeric" }),
      monthDay: formatter(locale, { month: "short", day: "numeric" }),
      fullDay: formatter(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
      monthYear: formatter(locale, { month: "long", year: "numeric" }),
      monthLong: formatter(locale, { month: "long" }),
      year: formatter(locale, { year: "numeric" }),
    }),
    [locale],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events) {
      const list = map.get(e.dayId);
      if (list) list.push(e);
      else map.set(e.dayId, [e]);
    }
    for (const list of map.values()) list.sort((a, b) => a.start - b.start);
    return map;
  }, [events]);
  const eventsOf = (id: string) => byDay.get(id) ?? [];
  const timeOf = (e: CalendarEvent) => e.time ?? timeRange(locale, e.start, e.end);

  const weekStart = startOfWeek(focus);
  const cols: Col[] = days
    ? days.map((d) => ({ key: d.id, header: d.label, aria: d.label, weekend: !!d.muted, today: !!d.today, events: eventsOf(d.id) }))
    : (mode === "day" ? [focus] : Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))).map((iso) => ({
        key: iso,
        date: iso,
        header: (
          <>
            <span>{iso.slice(8)}</span> {fmt.weekdayShort(iso)}
          </>
        ),
        aria: fmt.dayLong(iso),
        weekend: weekday(iso) > 4,
        today: iso === today,
        events: eventsOf(iso),
      }));

  const heading = (() => {
    if (title !== undefined || !dated) return title ?? "";
    if (mode === "day") return fmt.fullDay(focus);
    if (mode === "month") return fmt.monthYear(focus);
    if (mode === "year") return fmt.year(focus);
    const f = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    return f.formatRange(toDate(weekStart), toDate(addDays(weekStart, 6))).replace(/ /g, " ");
  })();

  const showsToday = !dated
    ? cols.some((c) => c.today)
    : mode === "day"
      ? focus === today
      : mode === "week"
        ? today >= weekStart && today <= addDays(weekStart, 6)
        : mode === "month"
          ? sameMonth(focus, today)
          : focus.slice(0, 4) === today.slice(0, 4);

  const nav = (dir: -1 | 1) => {
    if (dated) {
      setFocus((d) =>
        mode === "day" ? addDays(d, dir) : mode === "week" ? addDays(d, 7 * dir) : addMonths(d, (mode === "month" ? 1 : 12) * dir),
      );
      setMotionState((s) => ({ enter: false, dir: dir < 0 ? "left" : "right", n: s.n + 1 }));
    }
    (dir < 0 ? onPrevious : onNext)?.();
  };
  const goToday = () => {
    if (dated && focus !== today) {
      setMotionState((s) => ({ enter: false, dir: today < focus ? "left" : "right", n: s.n + 1 }));
      setFocus(today);
    }
    onToday?.();
  };
  const openDay = (iso: string) => {
    setFocus(iso);
    setMotionState((s) => ({ enter: true, n: s.n + 1 }));
    if (views.some((v) => v.value === "day")) setCurrent("day");
  };
  const openMonth = (iso: string) => {
    setFocus(iso);
    setMotionState((s) => ({ enter: true, n: s.n + 1 }));
    if (views.some((v) => v.value === "month")) setCurrent("month");
  };

  const navLabels = {
    day: [t.previousDay, t.nextDay],
    week: [t.previousWeek, t.nextWeek],
    month: [t.previousMonth, t.nextMonth],
    year: [t.previousYear, t.nextYear],
  }[mode];
  const prevLabel = labelOverrides?.previous ?? (dated ? navLabels[0] : t.previous);
  const nextLabel = labelOverrides?.next ?? (dated ? navLabels[1] : t.next);

  const slide = motionState.dir
    ? motionState.dir === "left"
      ? "animate-[ui-calendar-from-left_0.38s_var(--ease-grow)_both]"
      : "animate-[ui-calendar-from-right_0.38s_var(--ease-grow)_both]"
    : "";

  const dayEvents = mode === "day" ? cols[0].events : [];
  const nextOfDay =
    dayEvents.find((e) => now?.dayId === focus && e.end > now.time) ?? dayEvents[0];
  const [selected, setSelected] = useControllableState<string | undefined>({
    value: selectedEventId,
    defaultValue: defaultSelectedEventId,
    onChange: (id) => id !== undefined && onSelectedEventIdChange?.(id),
  });
  const detail = dayEvents.find((e) => e.id === selected) ?? nextOfDay;

  return (
    <div
      {...rest}
      className={cn(
        "@container flex w-full max-w-[53.375rem] flex-col overflow-hidden rounded-[12px] bg-surface tabular-nums ring-card",
        className,
      )}
      style={{ ...style, height: mode === "month" || mode === "year" ? undefined : height }}
    >
      <style href="ui-calendar-keys" precedence="default">
        {keyframes}
      </style>
      <header className="flex h-[37.5px] shrink-0 items-center justify-between gap-3 pl-[13.5px] pr-[6.5px] @max-[34rem]:h-auto @max-[34rem]:flex-wrap @max-[34rem]:gap-y-[6px] @max-[34rem]:py-[6.5px]">
        <h3 className="mb-[2px] truncate text-[11.05px] font-medium leading-[14px] text-white" aria-live="polite">
          {heading}
        </h3>
        <div className="flex shrink-0 items-center @max-[34rem]:contents">
          {views.length > 0 && (
            <ToggleGroup.Root
              type="single"
              role="radiogroup"
              value={current}
              onValueChange={(v) => {
                if (!v) return;
                setMotionState((s) => ({ enter: true, n: s.n + 1 }));
                setCurrent(v);
              }}
              aria-label={t.calendarView}
              className="mr-[7px] flex h-6 items-center rounded-[7.5px] bg-white/7 p-[1.5px] @max-[34rem]:order-last @max-[34rem]:mr-0"
            >
              {views.map((v) => (
                <ToggleGroup.Item
                  key={v.value}
                  value={v.value}
                  className={cn(
                    "h-[20.5px] rounded-[6px] px-[8.5px] pb-[2px] text-[11.05px] font-medium leading-[14px] text-white/62 transition-[color,background-color,border-color,box-shadow] duration-[160ms] hover:text-white data-[state=on]:bg-surface data-[state=on]:text-white",
                    "data-[state=on]:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_1px_2px_0_rgb(0_0_0/0.4)] light:data-[state=on]:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_0_rgb(0_0_0/0.06)]",
                    focusRing,
                  )}
                >
                  {v.label}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
          )}
          <div className="flex items-center gap-[3px]">
            <NavButton label={prevLabel} onClick={() => nav(-1)}>
              <ChevronLeft strokeWidth={1.75} />
            </NavButton>
            <button
              type="button"
              onClick={goToday}
              className={cn(
                "h-6 rounded-[7px] bg-surface px-[8.5px] pb-[2px] text-[11.05px] font-medium leading-[14px] transition-colors hover:text-white",
                showsToday ? "text-white/50 light:text-black/60" : "text-white",
                lift,
                focusRing,
              )}
            >
              {todayLabel ?? t.today}
            </button>
            <NavButton label={nextLabel} onClick={() => nav(1)} className="ml-[0.5px]">
              <ChevronRight strokeWidth={1.75} />
            </NavButton>
          </div>
        </div>
      </header>

      {mode === "month" ? (
        <MonthGrid
          key={`month-${motionState.n}`}
          focus={focus}
          today={today}
          eventsOf={eventsOf}
          fmt={fmt}
          labels={t}
          locale={locale}
          onOpen={openDay}
          className={slide}
        />
      ) : mode === "year" ? (
        <YearGrid
          key={`year-${motionState.n}`}
          focus={focus}
          today={today}
          eventsOf={eventsOf}
          fmt={fmt}
          labels={t}
          onOpenDay={openDay}
          onOpenMonth={openMonth}
          className={slide}
        />
      ) : (
        <div key={mode} className="flex min-h-0 flex-1 @max-[40rem]:flex-col">
          <TimeGrid
            cols={cols}
            header={mode === "week"}
            fmt={fmt}
            labels={t}
            locale={locale}
            day={mode === "day"}
            startHour={startHour}
            endHour={endHour}
            hourHeight={hourHeight}
            scrollToHour={scrollToHour}
            formatHour={formatHour}
            now={now}
            enter={motionState.enter}
            slide={slide}
            slideKey={motionState.n}
            selectedId={detail?.id}
            timeOf={timeOf}
            onSelect={(e) => {
              setSelected(e.id);
              onEventSelect?.(e.id, e);
            }}
            selectable={mode === "day" || !!onEventSelect}
          />
          {mode === "day" && (
            <aside className="w-[224.5px] shrink-0 overflow-y-auto border-l border-white/8 px-[13.5px] @max-[40rem]:max-h-[50%] @max-[40rem]:w-full @max-[40rem]:border-t @max-[40rem]:border-l-0">
              <MiniMonth focus={focus} today={today} fmt={fmt} labels={t} onPick={(iso) => setFocus(iso)} />
              {detail && (
                <EventDetails
                  key={detail.id}
                  event={detail}
                  when={`${fmt.detail(focus)} · ${timeOf(detail)}`}
                  labels={t}
                />
              )}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

function NavButton({ label, onClick, className, children }: { label: string; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "grid size-6 place-items-center rounded-[7px] bg-surface text-white/62 transition-colors hover:bg-[color-mix(in_srgb,var(--color-surface),var(--color-white)_4%)] hover:text-white [&_svg]:size-[13.5px]",
        lift,
        focusRing,
        className,
      )}
    >
      {children}
    </button>
  );
}

type Fmt = Record<
  "dayLong" | "weekdayLong" | "weekdayShort" | "weekdayNarrow" | "detail" | "monthDay" | "fullDay" | "monthYear" | "monthLong" | "year",
  (iso: string) => string
>;

function TimeGrid({
  cols,
  header,
  fmt,
  labels,
  locale,
  day,
  startHour,
  endHour,
  hourHeight,
  scrollToHour,
  formatHour,
  now,
  enter,
  slide,
  slideKey,
  selectedId,
  timeOf,
  onSelect,
  selectable,
}: {
  cols: Col[];
  header: boolean;
  fmt: Fmt;
  labels: CalendarLabels;
  locale: string;
  day: boolean;
  startHour: number;
  endHour: number;
  hourHeight: number;
  scrollToHour?: number;
  formatHour: (h: number) => string;
  now?: { dayId: string; time: number };
  enter: boolean;
  slide: string;
  slideKey: number;
  selectedId?: string;
  timeOf: (e: CalendarEvent) => string;
  onSelect: (e: CalendarEvent) => void;
  selectable: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const hours = Array.from({ length: Math.max(0, endHour - startHour) }, (_, i) => startHour + i);
  const y = (time: number) => (time - startHour) * hourHeight;
  const first = Math.min(...cols.flatMap((c) => c.events.map((e) => e.start)));
  const target = scrollToHour ?? (Number.isFinite(first) ? Math.floor(first) : startHour);
  const rangeKey = cols.map((c) => c.key).join();

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, y(target));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeKey, target]);

  return (
    <div ref={scroller} className={cn("min-h-0 flex-1 overflow-auto", hide)}>
      <div className={cn(!day && "@max-[44rem]:min-w-[44rem]")}>
        {header && (
          <div className="sticky top-0 z-[3] flex h-[30.5px]" aria-hidden>
            <div className="sticky left-0 z-[1] w-[68px] shrink-0 bg-surface" />
            {cols.map((c) => (
              <div
                key={c.key}
                className={cn(
                  "flex-1 bg-surface pt-[8px] text-center text-[10.2px] leading-[12px]",
                  c.today ? "text-white" : c.weekend ? "text-white/50 light:text-black/60" : "text-white/50 light:text-black/60",
                )}
              >
                {c.header}
              </div>
            ))}
          </div>
        )}
        <div className="py-[14px]">
          <div className="relative flex" style={{ height: hours.length * hourHeight }}>
            <div className="sticky left-0 z-[2] w-[68px] shrink-0 bg-surface">
              {hours.map((h) => (
                <span
                  key={h}
                  className="absolute left-[13.5px] text-[10.2px] leading-[12px] whitespace-nowrap text-white/50 light:text-black/60"
                  style={{ top: y(h) - 7 }}
                >
                  {formatHour(h)}
                </span>
              ))}
            </div>
            <div key={slideKey} className={cn("grid min-w-0 flex-1", slide)} style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
              {cols.map((c, ci) => (
                <section
                  key={c.key}
                  aria-label={c.aria}
                  className={cn("relative min-w-0", ci > 0 && "border-l border-white/8", c.weekend && !day && "bg-white/2")}
                >
                  {hours.map((h) => (
                    <span key={h} aria-hidden className="absolute inset-x-0 h-px border-t border-white/8" style={{ top: y(h) }} />
                  ))}
                  {c.events.map((e, i) => (
                    <EventBlock
                      key={e.id}
                      event={e}
                      time={timeOf(e)}
                      top={y(e.start)}
                      span={(e.end - e.start) * hourHeight}
                      delay={enter ? (day ? i : ci + i) * 30 : undefined}
                      day={day}
                      dayName={c.date ? fmt.weekdayLong(c.date) : c.aria}
                      selected={day && e.id === selectedId}
                      selectable={selectable}
                      onSelect={onSelect}
                      labels={labels}
                    />
                  ))}
                  {now?.dayId === (c.date ?? c.key) && (
                    <span
                      role="img"
                      aria-label={labels.now(formatClock(locale, now.time))}
                      className="pointer-events-none absolute inset-x-0 z-[1] h-px border-t border-[#f799c8] before:absolute before:-top-[3px] before:-left-[2.5px] before:size-[5px] before:rounded-full before:bg-[#f799c8]"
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

function EventBlock({
  event,
  time,
  top,
  span,
  delay,
  day,
  dayName,
  selected,
  selectable,
  onSelect,
  labels,
}: {
  event: CalendarEvent;
  time: string;
  top: number;
  span: number;
  delay?: number;
  day: boolean;
  dayName: string;
  selected: boolean;
  selectable: boolean;
  onSelect: (e: CalendarEvent) => void;
  labels: CalendarLabels;
}) {
  const compact = event.end - event.start <= 0.5;
  const style: CSSProperties = {
    top: top + (compact ? 2.5 : 5),
    height: compact ? 24 : span - 10,
    animationDelay: delay ? `${delay}ms` : undefined,
  };
  const box = cn(
    "absolute inset-x-[5px] overflow-hidden rounded-[7px]",
    tones[event.tone ?? "gray"],
    selected ? fill.selected : event.tentative ? fill.tentative : fill.normal,
    eventBox,
    event.tentative && dashed,
    delay !== undefined && "animate-[ui-calendar-in_0.42s_var(--ease-grow)_both]",
  );
  const join = event.joinLabel ?? (day && event.joinProvider ? labels.joinOn(event.joinProvider) : labels.join);
  const aria = day ? labels.event(event.title, dayName, time) : [event.title, time].filter(Boolean).join(", ");

  if (day) {
    const titleButton = (
      <button
        type="button"
        aria-label={aria}
        onClick={() => onSelect(event)}
        className={cn("block h-[17px] max-w-full shrink-0 truncate pt-px text-left leading-[14px]", !compact && "w-full", focusRing)}
      >
        <bdi className={cn("text-[11.05px] leading-[14px]", compact ? "text-(--ev-accent)" : "text-white/90")}>{event.title}</bdi>
      </button>
    );
    return (
      <article className={box} style={style}>
        {compact ? (
          <div className="flex h-full items-center gap-[5px] pl-[13px] pr-[6px]">
            {titleButton}
            <p className="mt-[2px] truncate text-[9.35px] leading-[12px] text-(--ev-accent) opacity-80">{time}</p>
          </div>
        ) : (
          <div className="flex h-full flex-col pt-[5px] pr-[6px] pb-[5px] pl-[13px]">
            {titleButton}
            <p className="mt-[2px] shrink-0 truncate text-[9.35px] leading-[12px] text-white/62">{time}</p>
            {(event.attendees?.length ?? 0) > 0 && <AvatarStack event={event} labels={labels} ring />}
            {event.joinHref && <JoinLink event={event} label={join} className="mt-auto h-[20.5px] w-full pt-[4.5px] text-(--ev-accent)" />}
          </div>
        )}
      </article>
    );
  }

  return (
    <article className={box} style={style}>
      {selectable && (
        <button type="button" aria-label={aria} onClick={() => onSelect(event)} className={cn("absolute inset-0 rounded-[7px]", focusRing)} />
      )}
      {compact ? (
        <div className="pointer-events-none flex h-full items-center pl-[13px] pr-[6px]">
          <span className="min-w-0 truncate text-[11.05px] leading-[14px] text-(--ev-accent)">
            <bdi className="font-medium">{event.title}</bdi>
            {event.time && <span className="ml-[5px] text-[9.35px] leading-none opacity-80">{event.time}</span>}
          </span>
        </div>
      ) : (
        <div className="pointer-events-none flex h-full flex-col pt-[5px] pr-[6.5px] pb-[5px] pl-[13px]">
          <bdi className="line-clamp-2 shrink-0 text-[10.2px] font-medium leading-[13.5px] text-white">{event.title}</bdi>
          {time && <p className="mt-[1.5px] shrink-0 truncate text-[9.35px] leading-[12px] text-white/62">{time}</p>}
          {(event.attendees?.length ?? 0) > 0 && <AvatarStack event={event} labels={labels} ring />}
          {event.joinHref && (
            <JoinLink event={event} label={join} className="pointer-events-auto mt-auto h-[20.5px] w-full pt-[4.5px] text-(--ev-accent) [&_svg]:translate-y-[0.5px]" />
          )}
        </div>
      )}
    </article>
  );
}

function MiniMonth({
  focus,
  today,
  fmt,
  labels,
  onPick,
}: {
  focus: string;
  today: string;
  fmt: Fmt;
  labels: CalendarLabels;
  onPick: (iso: string) => void;
}) {
  const [month, setMonth] = useState(focus.slice(0, 7));
  const [shownFor, setShownFor] = useState(focus);
  if (shownFor !== focus) {
    setShownFor(focus);
    setMonth(focus.slice(0, 7));
  }
  const anchor = `${month}-01`;
  const grid = monthGrid(anchor, 6);
  const mini =
    "grid size-[20.5px] place-items-center rounded-[6px] text-white/50 transition-colors hover:bg-white/7 hover:text-white [&_svg]:size-[13.5px]";
  return (
    <div className="pt-[5px]">
      <div className="flex h-[20.5px] items-center justify-between">
        <span className="text-[11.05px] font-medium leading-[14px] text-white">{fmt.monthYear(anchor)}</span>
        <span className="flex gap-[1.5px]">
          <button type="button" aria-label={labels.previousMonth} onClick={() => setMonth(addMonths(anchor, -1).slice(0, 7))} className={cn(mini, focusRing)}>
            <ChevronLeft strokeWidth={1.75} />
          </button>
          <button type="button" aria-label={labels.nextMonth} onClick={() => setMonth(addMonths(anchor, 1).slice(0, 7))} className={cn(mini, focusRing)}>
            <ChevronRight strokeWidth={1.75} />
          </button>
        </span>
      </div>
      <div className="mt-[8.5px] grid grid-cols-7 text-center text-[9.35px] leading-[12px] text-white/50 light:text-black/60" aria-hidden>
        {grid.slice(0, 7).map((iso) => (
          <span key={iso}>{fmt.weekdayNarrow(iso)}</span>
        ))}
      </div>
      <div className="mt-[6px] grid grid-cols-7 gap-y-[1.5px]">
        {grid.map((iso) => {
          const inMonth = iso.startsWith(month);
          return (
            <button
              key={iso}
              type="button"
              aria-label={fmt.dayLong(iso)}
              aria-current={iso === today ? "date" : undefined}
              onClick={() => onPick(iso)}
              className={cn(
                "mx-auto grid size-6 place-items-center rounded-[42.5px] text-[10.2px] leading-[12px] transition-colors hover:bg-white/7",
                iso === focus && "bg-white/7",
                iso === today
                  ? "font-semibold text-[#f799c8]"
                  : !inMonth
                    ? "text-white/50 light:text-black/60"
                    : weekday(iso) > 4
                      ? "text-white/62"
                      : "text-white/90",
                focusRing,
              )}
            >
              {Number(iso.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EventDetails({ event, when, labels }: { event: CalendarEvent; when: string; labels: CalendarLabels }) {
  return (
    <section
      className={cn(
        "relative mt-[14px] mb-[14px] animate-[ui-calendar-in_0.32s_var(--ease-grow)_both] rounded-[8.5px] bg-(--ev-tint) pt-[10px] pr-[10px] pb-[10px] pl-[16.5px]",
        "before:absolute before:inset-y-[8px] before:left-[8.5px] before:w-[3px] before:rounded-full before:bg-(--ev-bar)",
        tones[event.tone ?? "gray"],
      )}
    >
      <bdi className="block truncate text-[11.05px] font-medium leading-[14px] text-white">{event.title}</bdi>
      <p className="mt-[4px] text-[10.2px] leading-[12px] text-white/62">{when}</p>
      {(event.attendees?.length ?? 0) > 0 && (
        <ul className="mt-[12.5px] flex flex-col gap-[5.5px]">
          {event.attendees!.map((a) => (
            <li key={a.name} className="flex items-center gap-[7px]">
              {a.avatar ? (
                <span className="size-[18.5px] shrink-0 overflow-hidden rounded-[42.5px]">{a.avatar}</span>
              ) : a.src ? (
                <img src={a.src} alt="" className="size-[18.5px] shrink-0 rounded-[42.5px] bg-surface object-cover" />
              ) : (
                <span className="grid size-[18.5px] shrink-0 place-items-center rounded-[42.5px] bg-(--ev-chip) text-[7.65px] font-semibold text-(--ev-accent)">
                  {a.initials}
                </span>
              )}
              <bdi className="truncate text-[10.2px] leading-[12px] text-white/90">{a.name}</bdi>
            </li>
          ))}
        </ul>
      )}
      {event.joinHref && (
        <JoinLink
          event={event}
          label={event.joinLabel ?? (event.joinProvider ? labels.joinOn(event.joinProvider) : labels.join)}
          className={cn("mt-[12px] h-6 w-full justify-center rounded-[7px] bg-surface text-white transition-colors hover:bg-[color-mix(in_srgb,var(--color-surface),var(--color-white)_4%)]", lift)}
        />
      )}
    </section>
  );
}

function MonthGrid({
  focus,
  today,
  eventsOf,
  fmt,
  labels,
  locale,
  onOpen,
  className,
}: {
  focus: string;
  today: string;
  eventsOf: (iso: string) => CalendarEvent[];
  fmt: Fmt;
  labels: CalendarLabels;
  locale: string;
  onOpen: (iso: string) => void;
  className?: string;
}) {
  const grid = monthGrid(focus);
  return (
    <div className="overflow-x-auto">
      <div className={cn("@max-[44rem]:min-w-[44rem]", className)}>
        <div className="grid h-[30.5px] grid-cols-7" aria-hidden>
          {grid.slice(0, 7).map((iso) => (
            <span key={iso} className={cn("pt-[8px] pr-[8.5px] text-right text-[10.2px] leading-[12px]", weekday(iso) > 4 ? "text-white/50 light:text-black/60" : "text-white/50 light:text-black/60")}>
              {fmt.weekdayShort(iso)}
            </span>
          ))}
        </div>
        <div className="grid auto-rows-[102px] grid-cols-7">
          {grid.map((iso, i) => {
            const list = eventsOf(iso);
            const inMonth = sameMonth(iso, focus);
            const shown = list.length > 4 ? list.slice(0, 3) : list;
            const first = iso.endsWith("-01");
            return (
              <div
                key={iso}
                className={cn("relative min-w-0", i % 7 > 0 && "border-l border-white/8", i >= 7 && "border-t border-white/8", weekday(iso) > 4 && "bg-white/2")}
              >
                <button
                  type="button"
                  aria-label={`${fmt.dayLong(iso)}, ${labels.meetings(list.length)}`}
                  onClick={() => onOpen(iso)}
                  className={cn("absolute inset-0 transition-colors hover:bg-white/2", focusRing)}
                />
                <div
                  className={cn(
                    "pointer-events-none relative pt-[7px] pr-[8.5px] text-right text-[10.2px] leading-[12px]",
                    iso === today ? "font-semibold text-[#f799c8]" : inMonth ? "text-white/90" : "text-white/50 light:text-black/60",
                  )}
                >
                  <span>{first ? fmt.monthDay(iso) : Number(iso.slice(8))}</span>
                </div>
                <ul className={cn("pointer-events-none relative mt-[3.5px]", !inMonth && "opacity-50")}>
                  {shown.map((e) => (
                    <li
                      key={e.id}
                      className={cn(
                        "relative flex h-[17px] items-center gap-[4px] pr-[7px] pl-[16px] text-[9.35px] leading-[12px]",
                        "before:absolute before:top-[3px] before:bottom-[3px] before:left-[9px] before:w-[3px] before:rounded-full before:bg-(--ev-bar)",
                        tones[e.tone ?? "gray"],
                      )}
                    >
                      <bdi className="min-w-0 flex-1 truncate text-white/90">{e.title}</bdi>
                      <span className="shrink-0 text-white/50 light:text-black/60">{formatClock(locale, e.start)}</span>
                    </li>
                  ))}
                  {list.length > shown.length && (
                    <li className="h-[17px] pl-[16px] text-[9.35px] leading-[12px] text-white/50 light:text-black/60">
                      <span>{labels.more(list.length - shown.length)}</span>
                    </li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function YearGrid({
  focus,
  today,
  eventsOf,
  fmt,
  labels,
  onOpenDay,
  onOpenMonth,
  className,
}: {
  focus: string;
  today: string;
  eventsOf: (iso: string) => CalendarEvent[];
  fmt: Fmt;
  labels: CalendarLabels;
  onOpenDay: (iso: string) => void;
  onOpenMonth: (iso: string) => void;
  className?: string;
}) {
  const year = focus.slice(0, 4);
  return (
    <div
      className={cn(
        "grid grid-cols-4 gap-x-[24px] gap-y-[20px] px-[16.5px] pt-[6.5px] pb-[19px] @max-[44rem]:grid-cols-3 @max-[34rem]:grid-cols-2",
        className,
      )}
    >
      {Array.from({ length: 12 }, (_, m) => {
        const first = `${year}-${String(m + 1).padStart(2, "0")}-01`;
        const grid = monthGrid(first);
        const lead = weekday(first);
        const isNow = sameMonth(first, today);
        return (
          <div key={first} className="min-w-0">
            <button
              type="button"
              onClick={() => onOpenMonth(first)}
              className={cn(
                "h-[18px] rounded-[5px] px-[8.5px] text-[11.05px] font-medium leading-[18px] transition-colors hover:bg-white/7",
                isNow ? "text-[#f799c8]" : "text-white",
                focusRing,
              )}
            >
              {fmt.monthLong(first)}
            </button>
            <div className="mt-[9.5px] grid grid-cols-7 text-center text-[9.35px] leading-[12px] text-white/50 light:text-black/60" aria-hidden>
              {grid.slice(0, 7).map((iso) => (
                <span key={iso}>{fmt.weekdayNarrow(iso)}</span>
              ))}
            </div>
            <div className="mt-[6px] grid grid-cols-7 gap-y-[1.5px]">
              {Array.from({ length: lead }, (_, i) => (
                <span key={`lead-${i}`} />
              ))}
              {grid
                .filter((iso) => sameMonth(iso, first))
                .map((iso) => {
                  const busy = eventsOf(iso).length > 0;
                  const isToday = iso === today;
                  return (
                    <button
                      key={iso}
                      type="button"
                      aria-label={busy ? `${fmt.dayLong(iso)}, ${labels.hasMeetings}` : fmt.dayLong(iso)}
                      aria-current={isToday ? "date" : undefined}
                      onClick={() => onOpenDay(iso)}
                      className={cn(
                        "relative h-6 rounded-[6px] text-[10.2px] leading-[12px] transition-colors hover:bg-white/7",
                        isToday ? "font-semibold text-[#f799c8]" : weekday(iso) > 4 ? "text-white/62" : "text-white/90",
                        busy &&
                          "after:absolute after:bottom-[2px] after:left-1/2 after:size-[3px] after:-translate-x-1/2 after:rounded-full",
                        busy && (isToday ? "after:bg-[#f799c8]" : "after:bg-white/28"),
                        focusRing,
                      )}
                    >
                      {Number(iso.slice(8))}
                    </button>
                  );
                })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
