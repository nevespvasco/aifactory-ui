import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type CalendarTone = "purple" | "teal" | "red" | "orange" | "blue" | "gray";

export interface CalendarAttendee {
  /** Full name (used for the accessible label and tooltip). */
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
  /** Id of the day column the event belongs to. */
  dayId: string;
  /** Event title. */
  title: string;
  /** Start, in decimal hours (9.5 = 9:30). */
  start: number;
  /** End, in decimal hours. */
  end: number;
  /** Human readable time range, e.g. "10 – 11:30 AM". */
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
  /** View id. */
  value: string;
  /** Visible label. */
  label: string;
}

/** Every piece of UI text, so the calendar can be translated. */
export interface CalendarLabels {
  /** Accessible name of the view switcher. */
  calendarView: string;
  /** Accessible name of the previous-range button. */
  previous: string;
  /** Accessible name of the next-range button. */
  next: string;
  /** Text of the jump-to-today button (the `todayLabel` prop still wins when set). */
  today: string;
  /** Join action of an event without its own `joinLabel`. */
  join: string;
  /** Tooltip of the "+N" attendee chip. */
  more: (n: number) => string;
}

export interface CalendarProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Range title, e.g. "Feb 2 – 8, 2026". */
  title: string;
  /** Day columns. */
  days: CalendarDay[];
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
  /** Position of the current-time indicator. */
  now?: { dayId: string; time: number };
  /** Fired when an event is activated: the event id, then the event. */
  onEventSelect?: (id: string, event: CalendarEvent) => void;
  /** Height of the whole card. */
  height?: number;
}

const defaultLabels: CalendarLabels = {
  calendarView: "Calendar view",
  previous: "Previous",
  next: "Next",
  today: "Today",
  join: "Join",
  more: (n) => `${n} more`,
};

const tones: Record<CalendarTone, { bg: string; bar: string; accent: string; line: string }> = {
  purple: { bg: "#3a2f5b", bar: "#9a7bf2", accent: "#b9a2ff", line: "#6b55b0" },
  teal: { bg: "#1a3c3b", bar: "#2ec9a9", accent: "#55d9bb", line: "#23806f" },
  red: { bg: "#531f2a", bar: "#f2506f", accent: "#ff7a93", line: "#a43349" },
  orange: { bg: "#592a1b", bar: "#f27c31", accent: "#ff9d52", line: "#a8541f" },
  blue: { bg: "#1c2a3c", bar: "#4aa3f5", accent: "#6cb6ff", line: "#2f6fb5" },
  gray: { bg: "#2a2a2c", bar: "#8b8b90", accent: "#c4c4c8", line: "#5a5a5f" },
};

function defaultFormatHour(h: number) {
  const hh = ((h + 11) % 12) + 1;
  return `${String(hh).padStart(2, "0")}:00 ${h % 24 < 12 ? "AM" : "PM"}`;
}

function Avatar({ a }: { a: CalendarAttendee }) {
  return (
    <span
      title={a.name}
      className="relative -ml-1.5 grid size-[1.1875rem] shrink-0 place-items-center overflow-hidden rounded-full bg-[#2b2b2e] text-[0.46875rem] font-semibold text-[var(--ev-accent)] ring-[1.5px] ring-[#1b1b1d] first:ml-0"
    >
      {a.avatar ?? (a.src ? <img src={a.src} alt="" className="size-full object-cover" /> : a.initials)}
    </span>
  );
}

function EventCard({
  event,
  top,
  height,
  index,
  onSelect,
  labels,
}: {
  event: CalendarEvent;
  top: number;
  height: number;
  index: number;
  onSelect?: (id: string, event: CalendarEvent) => void;
  labels: CalendarLabels;
}) {
  const reduce = useReducedMotion();
  const tone = tones[event.tone ?? "gray"];
  const max = event.maxAttendees ?? 3;
  const people = event.attendees ?? [];
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  const compact = height < 40;
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.08 + index * 0.045, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-x-[0.3125rem]"
      style={{ top, height, "--ev-accent": tone.accent } as CSSProperties}
    >
      <div
        className={cn(
          "group relative flex size-full cursor-pointer flex-col overflow-hidden rounded-md pl-[0.8125rem] pr-1.5 text-left transition-[filter,transform] duration-150 ease-out-quint hover:brightness-[1.15] active:scale-[0.985]",
          compact ? "justify-center" : "pb-[0.3125rem] pt-[0.3125rem]",
        )}
        style={{
          background: tone.bg,
          border: event.tentative ? `1px dashed ${tone.line}` : undefined,
        }}
      >
        <button
          type="button"
          aria-label={[event.title, event.time].filter(Boolean).join(", ")}
          onClick={() => onSelect?.(event.id, event)}
          className="absolute inset-0 rounded-md focus-visible:outline-offset-[-0.125rem]"
        />
        <span
          aria-hidden
          className="absolute bottom-[0.3125rem] left-[0.3125rem] top-[0.3125rem] w-[0.15625rem] rounded-full"
          style={{ background: tone.bar }}
        />
        <span
          className={cn("line-clamp-2 text-[0.65625rem] font-medium leading-[0.875rem]", compact && "line-clamp-1")}
          style={{ color: event.tentative ? tone.accent : "#f1f1f3" }}
        >
          {event.title}
        </span>
        {!compact && event.time && (
          <span className="truncate text-[0.625rem] leading-[0.875rem] text-white/55">{event.time}</span>
        )}
        {!compact && shown.length > 0 && (
          <span className="mt-[0.3125rem] flex items-center pl-px">
            {shown.map((a) => (
              <Avatar key={a.name} a={a} />
            ))}
            {extra > 0 && <Avatar a={{ name: labels.more(extra), initials: `+${extra}` }} />}
          </span>
        )}
        {!compact && event.joinHref && (
          <a
            href={event.joinHref}
            onClick={(e) => e.stopPropagation()}
            className="relative mt-auto flex w-fit items-center gap-1.5 rounded-[0.1875rem] pt-1 text-[0.6875rem] font-medium leading-[0.875rem] hover:underline [&_svg]:size-3 [&_svg]:shrink-0"
            style={{ color: tone.accent }}
          >
            {event.joinIcon}
            {event.joinLabel ?? labels.join}
          </a>
        )}
      </div>
    </motion.div>
  );
}

const navBtn =
  "grid h-6 place-items-center rounded-sm border border-line bg-[#1b1b1d] text-muted transition-colors duration-150 hover:bg-raised hover:text-fg active:scale-[0.97] disabled:opacity-40 [&_svg]:size-3.5";

/** Week calendar with timed events, attendee stacks and a current-time indicator. */
export function Calendar({
  title,
  days,
  events,
  views = [],
  view,
  defaultView,
  onViewChange,
  onPrevious,
  onNext,
  onToday,
  todayLabel,
  labels: labelOverrides,
  formatHour = defaultFormatHour,
  startHour = 9,
  endHour = 18,
  hourHeight = 102,
  now,
  onEventSelect,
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
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);
  const PAD = 14;
  const y = (t: number) => PAD + (t - startHour) * hourHeight;
  const ordered = [...events].sort(
    (a, b) =>
      days.findIndex((d) => d.id === a.dayId) - days.findIndex((d) => d.id === b.dayId) || a.start - b.start,
  );

  return (
    <section
      {...rest}
      aria-label={title}
      className={cn("@container flex w-full max-w-[53.375rem] flex-col overflow-x-auto overflow-y-hidden rounded-[0.875rem] border border-line bg-[#1b1b1d]", className)}
      style={{ ...style, height }}
    >
      <header className="flex h-[2.3125rem] shrink-0 items-center justify-between pl-[0.8125rem] pr-[0.4375rem] @max-[44rem]:sticky @max-[44rem]:left-0">
        <h3 className="text-[0.71875rem] font-medium leading-5 text-fg" aria-live="polite">
          {title}
        </h3>
        <div className="flex items-center gap-[0.4375rem]">
          {views.length > 0 && (
            <ToggleGroup.Root
              type="single"
              value={current}
              onValueChange={(v) => {
                if (!v) return;
                setCurrent(v);
              }}
              aria-label={t.calendarView}
              className="flex h-6 items-center rounded-md bg-[#2a2a2c] p-px"
            >
              {views.map((v) => (
                <ToggleGroup.Item
                  key={v.value}
                  value={v.value}
                  className="h-[1.375rem] rounded-[0.4375rem] px-[0.53125rem] text-[0.71875rem] font-medium text-muted transition-colors duration-150 hover:text-fg data-[state=on]:bg-[#1b1b1d] data-[state=on]:text-fg data-[state=on]:shadow-button"
                >
                  {v.label}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
          )}
          <div className="flex items-center gap-[0.1875rem]">
            <button type="button" aria-label={t.previous} onClick={onPrevious} className={cn(navBtn, "w-6")}>
              <ChevronLeft strokeWidth={1.75} />
            </button>
            <button type="button" onClick={onToday} className={cn(navBtn, "px-2 text-[0.71875rem] font-medium")}>
              {todayLabel ?? t.today}
            </button>
            <button type="button" aria-label={t.next} onClick={onNext} className={cn(navBtn, "w-6")}>
              <ChevronRight strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      <div className="flex h-[1.875rem] shrink-0 items-center border-b border-line pl-[4.25rem] @max-[44rem]:min-w-[44rem]" aria-hidden>
        {days.map((d) => (
          <span
            key={d.id}
            className={cn(
              "flex-1 text-center text-[0.65625rem] leading-4",
              d.today ? "font-medium text-fg" : d.muted ? "text-faint" : "text-subtle",
            )}
          >
            {d.label}
          </span>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] @max-[44rem]:min-w-[44rem] [&::-webkit-scrollbar]:hidden">
        <div className="relative flex" style={{ height: y(endHour) + PAD }}>
          <div className="relative w-[4.25rem] shrink-0">
            {hours.map((h) => (
              <span
                key={h}
                className="absolute left-[0.8125rem] -translate-y-1/2 text-[0.625rem] leading-none text-subtle tabular-nums"
                style={{ top: y(h) }}
              >
                {formatHour(h)}
              </span>
            ))}
          </div>
          <div className="relative flex flex-1">
            {hours.map((h) => (
              <span key={h} aria-hidden className="absolute -left-[0.4375rem] right-0 h-px bg-white/[0.045]" style={{ top: y(h) }} />
            ))}
            {days.map((d) => (
              <div key={d.id} role="group" aria-label={d.label} className="relative flex-1 border-l border-white/[0.045]">
                {ordered.map((e, i) => {
                  if (e.dayId !== d.id) return null;
                  const short = e.end - e.start <= 0.5;
                  const inset = short ? 2.5 : 5;
                  return (
                    <EventCard
                      key={e.id}
                      event={e}
                      index={i}
                      top={y(e.start) + inset}
                      height={Math.max((e.end - e.start) * hourHeight - inset * 2 - 0.5, 23.5)}
                      onSelect={onEventSelect}
                      labels={t}
                    />
                  );
                })}
                {now?.dayId === d.id && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: y(now.time) }}>
                    <span className="-ml-[0.15625rem] size-[0.3125rem] -translate-y-1/2 rounded-full bg-[#f5a3c9]" />
                    <span className="ml-1 h-px flex-1 -translate-y-1/2 bg-[#f5a3c9]" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
