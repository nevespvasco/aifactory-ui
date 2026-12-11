import { forwardRef, useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------ */
/* Calendar math (local time, no date library)                         */
/* ------------------------------------------------------------------ */

// api-audit-ignore format the one place the fallback locale is written; every default below refers to it
/** Locale the calendar pieces use when none is passed. */
export const datePickerDefaultLocale = "en-US";

/** 0 = Sunday ... 6 = Saturday. */
export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Returns a copy of `d` at local midnight. */
export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** Adds `n` days (may be negative). */
export const addDays = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** Adds `n` months, clamping the day to the target month's length. */
export const addMonths = (d: Date, n: number): Date => {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
};
/** First day of the month containing `d`. */
export const startOfMonth = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), 1);
/** True when both dates fall on the same local calendar day. */
export const isSameDay = (a?: Date | null, b?: Date | null): boolean =>
  !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
/** True when both dates are in the same local month. */
export const isSameMonth = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
/** Day-granularity comparison: negative, zero or positive. */
export const compareDays = (a: Date, b: Date): number => startOfDay(a).getTime() - startOfDay(b).getTime();

/** Returns the visible weeks (always 6 rows of 7 days) for the month containing `month`. */
export function getMonthGrid(month: Date, weekStartsOn: WeekDay = 0): Date[][] {
  const first = startOfMonth(month);
  const offset = (first.getDay() - weekStartsOn + 7) % 7;
  const start = addDays(first, -offset);
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
}

/** Short weekday names ordered from `weekStartsOn`. */
export function getWeekdayLabels(weekStartsOn: WeekDay = 0, locale = datePickerDefaultLocale, width: "narrow" | "short" = "short") {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: width });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2023, 0, 1 + ((i + weekStartsOn) % 7))));
}

/** Default value format, e.g. "Fri, Dec 11, 2026". */
export const formatDate = (d: Date, locale = datePickerDefaultLocale): string =>
  new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(d);

/* ------------------------------------------------------------------ */
/* Reusable calendar pieces                                            */
/* ------------------------------------------------------------------ */

/** UI text of the month header. */
export interface CalendarHeaderLabels {
  /** Accessible name of the previous-month button. */
  previousMonth: string;
  /** Accessible name of the next-month button. */
  nextMonth: string;
}

const defaultHeaderLabels: CalendarHeaderLabels = { previousMonth: "Previous month", nextMonth: "Next month" };

export interface CalendarHeaderProps {
  /** Any date inside the month being shown. */
  month: Date;
  /** Called with the month to navigate to. */
  onMonthChange: (month: Date) => void;
  /** BCP-47 locale for the title. */
  locale?: string;
  /** Hide the previous-month button (e.g. for the right pane of a range picker). */
  hidePrev?: boolean;
  /** Hide the next-month button. */
  hideNext?: boolean;
  /** Disables previous-month navigation. */
  prevDisabled?: boolean;
  /** Disables next-month navigation. */
  nextDisabled?: boolean;
  /** Override the button names. */
  labels?: Partial<CalendarHeaderLabels>;
  className?: string;
}

const navBtn =
  "inline-flex size-7 items-center justify-center rounded-md text-muted transition-colors duration-150 " +
  "hover:bg-hover hover:text-fg disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:stroke-[1.5]";

/** Month title with previous / next buttons. */
export function CalendarHeader({
  month,
  onMonthChange,
  locale = datePickerDefaultLocale,
  hidePrev,
  hideNext,
  prevDisabled,
  nextDisabled,
  labels,
  className,
}: CalendarHeaderProps) {
  const t = { ...defaultHeaderLabels, ...labels };
  const title = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month);
  return (
    <div className={cn("mb-2 flex h-7 items-center justify-between", className)}>
      <button
        type="button"
        aria-label={t.previousMonth}
        className={cn(navBtn, hidePrev && "invisible")}
        disabled={prevDisabled}
        onClick={() => onMonthChange(addMonths(startOfMonth(month), -1))}
      >
        <ChevronLeft />
      </button>
      <div aria-live="polite" className="text-[0.875rem] font-medium text-fg">
        {title}
      </div>
      <button
        type="button"
        aria-label={t.nextMonth}
        className={cn(navBtn, hideNext && "invisible")}
        disabled={nextDisabled}
        onClick={() => onMonthChange(addMonths(startOfMonth(month), 1))}
      >
        <ChevronRight />
      </button>
    </div>
  );
}

export interface CalendarGridProps {
  /** Any date inside the month to render. */
  month: Date;
  /** Selected date (single selection). */
  selected?: Date | null;
  /** Extra "selected" predicate, e.g. range endpoints. Combined with `selected`. */
  isSelected?: (date: Date) => boolean;
  /** Predicate for days inside a highlighted range (drawn as a soft band). */
  isInRange?: (date: Date) => boolean;
  /** Date that holds the roving tab stop / keyboard focus. */
  focusedDate: Date;
  /** Called when keyboard navigation moves focus to another date. */
  onFocusedDateChange: (date: Date) => void;
  /** Called when a day is activated. */
  onSelect: (date: Date) => void;
  /** Called on pointer hover over an enabled day (for range previews). */
  onHover?: (date: Date | null) => void;
  /** Disabled-day predicate. */
  isDisabled?: (date: Date) => boolean;
  /** Today's date; defaults to the current day. */
  today?: Date;
  /** First day of the week (0 = Sunday). */
  weekStartsOn?: WeekDay;
  /** BCP-47 locale for weekday and aria labels. */
  locale?: string;
  /** Show days of neighbouring months (dimmed) to fill the grid. */
  showOutsideDays?: boolean;
  /** Focus the focused day on mount / when it changes (use inside popovers). */
  autoFocus?: boolean;
  className?: string;
}

const dayBase =
  "relative flex size-9 items-center justify-center rounded-md text-[0.875rem] tabular-nums outline-none " +
  "transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent " +
  "disabled:pointer-events-none";

/** 7-column month grid with weekday header and full arrow/Home/End/PageUp/PageDown keyboard support. */
export function CalendarGrid({
  month,
  selected,
  isSelected,
  isInRange,
  focusedDate,
  onFocusedDateChange,
  onSelect,
  onHover,
  isDisabled,
  today,
  weekStartsOn = 0,
  locale = datePickerDefaultLocale,
  showOutsideDays = true,
  autoFocus,
  className,
}: CalendarGridProps) {
  const ref = useRef<HTMLDivElement>(null);
  const now = today ?? new Date();
  const weeks = getMonthGrid(month, weekStartsOn);
  const labels = getWeekdayLabels(weekStartsOn, locale, "short");
  const ariaFmt = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      if (!autoFocus) return;
    }
    ref.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedDate.getTime()]);

  const onKeyDown = (e: KeyboardEvent) => {
    const map: Record<string, Date | undefined> = {
      ArrowLeft: addDays(focusedDate, -1),
      ArrowRight: addDays(focusedDate, 1),
      ArrowUp: addDays(focusedDate, -7),
      ArrowDown: addDays(focusedDate, 7),
      PageUp: addMonths(focusedDate, e.shiftKey ? -12 : -1),
      PageDown: addMonths(focusedDate, e.shiftKey ? 12 : 1),
      Home: addDays(focusedDate, -((focusedDate.getDay() - weekStartsOn + 7) % 7)),
      End: addDays(focusedDate, 6 - ((focusedDate.getDay() - weekStartsOn + 7) % 7)),
    };
    const next = map[e.key];
    if (next) {
      e.preventDefault();
      onFocusedDateChange(next);
    }
  };

  return (
    <div ref={ref} role="grid" aria-label={new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month)} className={className} onKeyDown={onKeyDown} onMouseLeave={() => onHover?.(null)}>
      <div role="row" className="grid grid-cols-7">
        {labels.map((l) => (
          <div key={l} role="columnheader" className="flex h-8 items-center justify-center text-[0.75rem] font-medium text-subtle">
            {l.slice(0, 2)}
          </div>
        ))}
      </div>
      {weeks.map((week, wi) => (
        <div key={wi} role="row" className="grid grid-cols-7">
          {week.map((date) => {
            const outside = !isSameMonth(date, month);
            if (outside && !showOutsideDays) return <div key={date.getTime()} role="gridcell" className="size-9" />;
            const disabled = !!isDisabled?.(date);
            const sel = isSameDay(date, selected) || !!isSelected?.(date);
            const isToday = isSameDay(date, now);
            const inRange = !!isInRange?.(date);
            const focusable = isSameDay(date, focusedDate);
            return (
              <div key={date.getTime()} role="gridcell" aria-selected={sel || undefined} className={cn(inRange && !sel && "bg-raised")}>
                <button
                  type="button"
                  tabIndex={focusable ? 0 : -1}
                  disabled={disabled}
                  aria-label={ariaFmt.format(date)}
                  aria-current={isToday ? "date" : undefined}
                  data-selected={sel || undefined}
                  data-today={isToday || undefined}
                  data-outside={outside || undefined}
                  onClick={() => onSelect(date)}
                  onMouseEnter={() => !disabled && onHover?.(date)}
                  className={cn(
                    dayBase,
                    sel
                      ? "bg-solid font-medium text-solid-fg"
                      : cn(
                          "hover:bg-hover",
                          outside ? "text-faint" : "text-fg-soft hover:text-fg",
                          isToday && "font-medium text-fg shadow-[inset_0_0_0_1px_var(--color-line-strong)]",
                        ),
                    disabled && "text-faint line-through opacity-50 hover:bg-transparent",
                  )}
                >
                  {date.getDate()}
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export interface CalendarPanelProps
  extends Omit<CalendarGridProps, "month" | "focusedDate" | "onFocusedDateChange"> {
  /** Date the keyboard focus starts on (defaults to `selected`, then today). */
  defaultFocusedDate?: Date;
  /** Earliest navigable month bound (dates before are expected to be disabled). */
  minDate?: Date;
  /** Latest navigable month bound. */
  maxDate?: Date;
  /** Override the month button names. */
  labels?: Partial<CalendarHeaderLabels>;
}

/** Header plus grid with built-in month / focus state. Used by `DatePicker`. */
export function CalendarPanel({ defaultFocusedDate, minDate, maxDate, selected, today, locale, labels, ...grid }: CalendarPanelProps) {
  const [focused, setFocused] = useState(() => startOfDay(defaultFocusedDate ?? selected ?? today ?? new Date()));
  const [month, setMonth] = useState(() => startOfMonth(focused));
  const move = (d: Date) => {
    setFocused(d);
    setMonth(startOfMonth(d));
  };
  const goMonth = (m: Date) => {
    setMonth(m);
    setFocused(addMonths(focused, (m.getFullYear() - month.getFullYear()) * 12 + m.getMonth() - month.getMonth()));
  };
  return (
    <div className="w-[15.75rem]">
      <CalendarHeader
        month={month}
        locale={locale}
        labels={labels}
        onMonthChange={goMonth}
        prevDisabled={!!minDate && compareDays(addDays(month, -1), startOfDay(minDate)) < 0 && isSameMonth(month, minDate)}
        nextDisabled={!!maxDate && isSameMonth(month, maxDate)}
      />
      <CalendarGrid {...grid} month={month} selected={selected} today={today} locale={locale} focusedDate={focused} onFocusedDateChange={move} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DatePicker                                                          */
/* ------------------------------------------------------------------ */

/** Every piece of UI text, so the picker can be translated. */
export interface DatePickerLabels extends CalendarHeaderLabels {
  /** Trigger text when no date is selected (overridden by `placeholder`). */
  placeholder: string;
  /** Tag next to the label when `optional` is set. */
  optional: string;
}

export interface DatePickerProps extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue" | "placeholder"> {
  /** Selected date, or `null` for none. `undefined` leaves the picker uncontrolled. */
  value?: Date | null;
  /** Initial value when uncontrolled. */
  defaultValue?: Date | null;
  /** Called when the user picks a date (or clears it). */
  onValueChange?: (value: Date | null) => void;
  /** @deprecated Use `onValueChange`. Still called together with it. */
  onChange?: (value: Date | null) => void;
  /** Field label shown above the trigger. */
  label?: ReactNode;
  /** Muted "Optional" tag next to the label. */
  optional?: boolean;
  /** Helper text below the trigger. */
  description?: ReactNode;
  /** Trigger text when no date is selected. Defaults to `labels.placeholder`. */
  placeholder?: string;
  /** Override any UI text. */
  labels?: Partial<DatePickerLabels>;
  /** Earliest selectable date. */
  minDate?: Date;
  /** Latest selectable date. */
  maxDate?: Date;
  /** Extra disabled-day predicate (e.g. weekends). */
  isDateDisabled?: (date: Date) => boolean;
  /** First day of the week (0 = Sunday). */
  weekStartsOn?: WeekDay;
  /** BCP-47 locale. */
  locale?: string;
  /** Custom value formatter for the trigger. */
  formatValue?: (date: Date) => string;
  /** Reference "today" (useful for deterministic stories). */
  today?: Date;
  /** Disables the trigger. */
  disabled?: boolean;
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state. */
  defaultOpen?: boolean;
  /** Called when the popover opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Popover alignment relative to the trigger. */
  align?: "start" | "center" | "end";
  /** Allow clicking the selected date again to clear it. */
  clearable?: boolean;
  /** Id for the trigger button. */
  id?: string;
}

/** Trigger button (calendar icon, value / placeholder, chevron). Reusable by range pickers. */
export const DatePickerTrigger = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { placeholder?: ReactNode; hasValue?: boolean }
>(function DatePickerTrigger({ children, placeholder, hasValue, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        "flex h-[1.9375rem] w-full items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-left text-[0.8125rem] " +
          "transition-colors duration-150 hover:bg-raised disabled:pointer-events-none disabled:opacity-45 " +
          "data-[state=open]:bg-raised",
        className,
      )}
      {...props}
    >
      <CalendarDays className="size-4 shrink-0 stroke-[1.5] text-muted" />
      <span className={cn("flex-1 truncate", hasValue ? "text-fg" : "text-subtle")}>{hasValue ? children : placeholder}</span>
      <ChevronDown className="size-4 shrink-0 stroke-[1.5] text-muted" />
    </button>
  );
});

/** Popover surface classes shared by date pickers. */
export const datePickerPopoverClass =
  "z-50 rounded-xl border border-line bg-overlay p-3 shadow-overlay outline-none " +
  "data-[state=open]:animate-pop-in";

const defaultLabels: DatePickerLabels = { ...defaultHeaderLabels, placeholder: "Select a date", optional: "Optional" };

/** Single date picker: a field trigger that opens a calendar popover. */
export function DatePicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  onChange,
  label,
  optional,
  description,
  placeholder,
  labels,
  minDate,
  maxDate,
  isDateDisabled,
  weekStartsOn = 0,
  locale = datePickerDefaultLocale,
  formatValue,
  today,
  disabled,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  align = "start",
  clearable,
  className,
  id,
  ...rest
}: DatePickerProps) {
  const auto = useId();
  const triggerId = id ?? auto;
  const t = { ...defaultLabels, ...labels };
  const [value, setValue] = useControllableState<Date | null>({
    value: valueProp,
    defaultValue,
    onChange: (v) => {
      onValueChange?.(v);
      onChange?.(v);
    },
  });
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const disabledFn = (d: Date) =>
    (!!minDate && compareDays(d, minDate) < 0) || (!!maxDate && compareDays(d, maxDate) > 0) || !!isDateDisabled?.(d);

  return (
    <div className={cn("flex flex-col", className)} {...rest}>
      {label && (
        <label htmlFor={triggerId} className="mb-1.5 flex items-baseline gap-2 text-[0.8125rem] font-medium text-fg">
          {label}
          {optional && <span className="text-[0.75rem] font-normal text-subtle">{t.optional}</span>}
        </label>
      )}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <DatePickerTrigger id={triggerId} disabled={disabled} hasValue={!!value} placeholder={placeholder ?? t.placeholder}>
            {value && (formatValue ?? ((d) => formatDate(d, locale)))(value)}
          </DatePickerTrigger>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align={align} sideOffset={6} className={datePickerPopoverClass}>
            <CalendarPanel
              selected={value}
              today={today}
              weekStartsOn={weekStartsOn}
              locale={locale}
              labels={t}
              minDate={minDate}
              maxDate={maxDate}
              isDisabled={disabledFn}
              autoFocus
              onSelect={(d) => {
                const next = clearable && isSameDay(d, value) ? null : d;
                setValue(next);
                setOpen(false);
              }}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {description && <p className="mt-1.5 text-[0.75rem] leading-4 text-subtle">{description}</p>}
    </div>
  );
}
