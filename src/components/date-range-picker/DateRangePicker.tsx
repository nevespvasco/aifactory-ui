import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Popover } from "radix-ui";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import {
  addDays,
  addMonths,
  compareDays,
  datePickerDefaultLocale,
  getMonthGrid,
  getWeekdayLabels,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  type CalendarHeaderLabels,
  type WeekDay,
} from "@/components/date-picker";

/* ------------------------------------------------------------------ */
/* Types and helpers                                                   */
/* ------------------------------------------------------------------ */

/** Inclusive range of calendar days. */
export interface DateRange {
  /** First day of the range. */
  from: Date;
  /** Last day of the range. */
  to: Date;
}

/** A quick-select entry in the sidebar. */
export interface DateRangePreset {
  /** Stable identifier. */
  id: string;
  /** Sidebar label. */
  label: string;
  /** Resolves the range relative to "today". Omit for a "Custom" entry that is active when no other preset matches. */
  range?: (today: Date) => DateRange;
}

/** A comparison mode shown as a segmented chip. */
export interface DateRangeCompareOption {
  /** Value reported through `onCompareChange` / `onApply`. */
  value: string;
  /** Chip label. */
  label: string;
}

const sameRange = (a?: DateRange | null, b?: DateRange | null) =>
  !!a && !!b && isSameDay(a.from, b.from) && isSameDay(a.to, b.to);

/** Number of days in the range, inclusive of both ends. */
export const rangeDays = (r: DateRange): number =>
  Math.round((startOfDay(r.to).getTime() - startOfDay(r.from).getTime()) / 86_400_000) + 1;

/** Formats a range as "Nov 11 – Dec 10, 2026" (years on both sides when they differ, one date for a one-day range). */
export function formatDateRange(range: DateRange, locale = datePickerDefaultLocale): string {
  const md = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const mdy = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric" });
  if (isSameDay(range.from, range.to)) return mdy.format(range.to);
  const sameYear = range.from.getFullYear() === range.to.getFullYear();
  return `${(sameYear ? md : mdy).format(range.from)} – ${mdy.format(range.to)}`;
}

/** Ready-made presets: Today, Yesterday, Last 7/30/90 days, This/Last month, This quarter, Year to date, Custom. */
export const dateRangePresets: DateRangePreset[] = [
  { id: "today", label: "Today", range: (t) => ({ from: startOfDay(t), to: startOfDay(t) }) },
  { id: "yesterday", label: "Yesterday", range: (t) => ({ from: addDays(t, -1), to: addDays(t, -1) }) },
  { id: "7d", label: "Last 7 days", range: (t) => ({ from: addDays(t, -6), to: startOfDay(t) }) },
  { id: "30d", label: "Last 30 days", range: (t) => ({ from: addDays(t, -29), to: startOfDay(t) }) },
  { id: "90d", label: "Last 90 days", range: (t) => ({ from: addDays(t, -89), to: startOfDay(t) }) },
  { id: "month", label: "This month", range: (t) => ({ from: startOfMonth(t), to: startOfDay(t) }) },
  {
    id: "last-month",
    label: "Last month",
    range: (t) => ({ from: startOfMonth(addMonths(t, -1)), to: addDays(startOfMonth(t), -1) }),
  },
  {
    id: "quarter",
    label: "This quarter",
    range: (t) => ({ from: new Date(t.getFullYear(), Math.floor(t.getMonth() / 3) * 3, 1), to: startOfDay(t) }),
  },
  { id: "ytd", label: "Year to date", range: (t) => ({ from: new Date(t.getFullYear(), 0, 1), to: startOfDay(t) }) },
  { id: "custom", label: "Custom" },
];

const KEYFRAMES = "@keyframes ui-drpc-pick{from{transform:scale(.82)}}";
/** Text that changes (trigger label, summary): fades up 3px. */
const textIn = "animate-[ui-in_0.24s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:3px]";

/* ------------------------------------------------------------------ */
/* Trigger                                                             */
/* ------------------------------------------------------------------ */

const Trigger = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { open: boolean; label: string }>(
  function Trigger({ children, open, label, className, ...props }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          "inline-flex h-8 items-center gap-2 rounded-[8px] bg-surface px-2 text-[13px] font-medium text-fg ring-card",
          "transition-[box-shadow] duration-[160ms]",
          "hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.18),0_1px_2px_0_rgb(0_0_0/0.4)]",
          "light:hover:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.12),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)]",
          "disabled:pointer-events-none disabled:opacity-45",
          className,
        )}
        {...props}
      >
        <Calendar aria-hidden className="size-4 shrink-0 stroke-[1.5] text-white/50" />
        <span key={label} className={cn("whitespace-nowrap leading-5", textIn)}>
          {children}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 shrink-0 stroke-[1.5] text-white/50 transition-transform duration-[260ms] ease-out-quint",
            open && "[transform:rotate(180deg)]",
          )}
        />
      </button>
    );
  },
);

/* ------------------------------------------------------------------ */
/* Month grid                                                          */
/* ------------------------------------------------------------------ */

interface RangeMonthProps {
  month: Date;
  shown: DateRange | null;
  focused: Date;
  today: Date;
  weekStartsOn: WeekDay;
  locale: string;
  isDisabled: (d: Date) => boolean;
  onPick: (d: Date) => void;
  onHover?: (d: Date | null) => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
}

/** One month: weekday header and only the weeks the month spans, with a band under the range and white range ends. */
function RangeMonth({ month, shown, focused, today, weekStartsOn, locale, isDisabled, onPick, onHover, onKeyDown }: RangeMonthProps) {
  const weeks = getMonthGrid(month, weekStartsOn).filter((w) => w.some((d) => isSameMonth(d, month)));
  const heads = getWeekdayLabels(weekStartsOn, locale, "short").map((l) => l.slice(0, 2));
  const ariaFmt = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const band = !!shown && !isSameDay(shown.from, shown.to);

  return (
    <div
      role="grid"
      aria-label={new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month)}
      className="mx-2 mt-1 flex w-56 flex-col gap-0.5"
      onKeyDown={onKeyDown}
      onMouseLeave={() => onHover?.(null)}
    >
      <div role="row" className="grid h-6 grid-cols-7 items-center">
        {heads.map((l) => (
          <span key={l} role="columnheader" className="text-center text-[10px] font-medium leading-3 tracking-[0.5px] text-muted uppercase">
            {l}
          </span>
        ))}
      </div>
      {weeks.map((week, wi) => (
        <div key={wi} role="row" className="grid h-8 grid-cols-7">
          {week.map((date, col) => {
            if (!isSameMonth(date, month)) return <span key={date.getTime()} role="gridcell" className="size-8" />;
            const disabled = isDisabled(date);
            const sel = !!shown && (isSameDay(date, shown.from) || isSameDay(date, shown.to));
            const inBand = band && compareDays(date, shown!.from) >= 0 && compareDays(date, shown!.to) <= 0;
            const capL = inBand && (isSameDay(date, shown!.from) || col === 0 || date.getDate() === 1);
            const capR = inBand && (isSameDay(date, shown!.to) || col === 6 || !isSameMonth(addDays(date, 1), month));
            const isToday = isSameDay(date, today);
            return (
              <span
                key={date.getTime()}
                role="gridcell"
                aria-selected={sel || undefined}
                className={cn(
                  "relative flex size-8 items-center justify-center",
                  inBand && "before:absolute before:inset-y-0.5 before:bg-white/8 before:content-['']",
                  inBand && (capL ? "before:left-0.5 before:rounded-l-[6px]" : "before:left-0"),
                  inBand && (capR ? "before:right-0.5 before:rounded-r-[6px]" : "before:right-0"),
                )}
              >
                <button
                  type="button"
                  tabIndex={isSameDay(date, focused) ? 0 : -1}
                  disabled={disabled}
                  aria-label={ariaFmt.format(date)}
                  aria-current={isToday ? "date" : undefined}
                  data-day={date.getTime()}
                  data-selected={sel || undefined}
                  onClick={() => onPick(date)}
                  onMouseEnter={() => !disabled && onHover?.(date)}
                  className={cn(
                    "relative size-7 rounded-[6px] text-[13px] leading-4 tabular-nums transition-[color,background-color] duration-[120ms]",
                    "focus-visible:outline-2 focus-visible:outline-accent",
                    sel
                      ? "animate-[ui-drpc-pick_0.38s_cubic-bezier(0.34,1.56,0.64,1)] bg-white/90 font-medium text-[#111113] light:text-[#fcfcfc]"
                      : disabled
                        ? "text-subtle"
                        : "text-fg hover:bg-white/8",
                    isToday &&
                      "after:absolute after:bottom-[3px] after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-[#0a84ff] after:content-['']",
                  )}
                >
                  {date.getDate()}
                </button>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DateRangePicker                                                     */
/* ------------------------------------------------------------------ */

/** Every piece of UI text, so the picker can be translated. */
export interface DateRangePickerLabels extends CalendarHeaderLabels {
  /** Accessible name of the popover. */
  dialog: string;
  /** Accessible name of the preset list. */
  presets: string;
  /** Label of the compare row (overridden by `compareLabel`). */
  compare: string;
  /** Accessible name of the compare chips. */
  compareGroup: string;
  /** Trigger text when no range is applied (overridden by `placeholder`). */
  placeholder: string;
  /** Cancel button (overridden by `cancelLabel`). */
  cancel: ReactNode;
  /** Apply button (overridden by `applyLabel`). */
  apply: ReactNode;
  /** Unit after a one-day range (overridden by `dayLabels`). */
  day: string;
  /** Unit after a longer range (overridden by `dayLabels`). */
  days: string;
}

const defaultLabels: DateRangePickerLabels = {
  previousMonth: "Previous month",
  nextMonth: "Next month",
  dialog: "Choose a date range",
  presets: "Presets",
  compare: "Compare",
  compareGroup: "Compare to",
  placeholder: "Select a range",
  cancel: "Cancel",
  apply: "Apply",
  day: "day",
  days: "days",
};

export interface DateRangePickerProps extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue" | "placeholder"> {
  /** Applied range (controlled). */
  value?: DateRange | null;
  /** Initial applied range when uncontrolled. */
  defaultValue?: DateRange | null;
  /** Called with the new range when the user presses Apply. */
  onValueChange?: (range: DateRange) => void;
  /** @deprecated Use `onValueChange`. Still called together with it. */
  onChange?: (range: DateRange) => void;
  /** Quick-select entries shown in the sidebar. An entry without `range` is the "Custom" fallback. */
  presets?: DateRangePreset[];
  /** Comparison modes. Hides the compare row when omitted. */
  compareOptions?: DateRangeCompareOption[];
  /** Selected comparison value (controlled). */
  compare?: string;
  /** Initial comparison value when uncontrolled. */
  defaultCompare?: string;
  /** Called when the comparison chip changes. */
  onCompareChange?: (value: string) => void;
  /** Called on Apply with the range and comparison value. */
  onApply?: (range: DateRange, compare?: string) => void;
  /** Called when the user cancels. */
  onCancel?: () => void;
  /** Label for the compare row. Defaults to `labels.compare`. */
  compareLabel?: string;
  /** Text on the trigger when no range is applied. Defaults to `labels.placeholder`. */
  placeholder?: string;
  /** Override any UI text. */
  labels?: Partial<DateRangePickerLabels>;
  /** Formats a range for the trigger and the summary line. Defaults to `formatDateRange` with `locale`. */
  formatValue?: (range: DateRange) => string;
  /** Reference "today" (marked with a dot; useful for deterministic stories). */
  today?: Date;
  /** Earliest selectable day. */
  minDate?: Date;
  /** Latest selectable day. */
  maxDate?: Date;
  /** First day of the week (0 = Sunday). */
  weekStartsOn?: WeekDay;
  /** BCP-47 locale. */
  locale?: string;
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
  /** Label of the cancel button. Defaults to `labels.cancel`. */
  cancelLabel?: ReactNode;
  /** Label of the apply button. Defaults to `labels.apply`. */
  applyLabel?: ReactNode;
  /** Unit label for the day count, `[singular, plural]`. Defaults to `labels.day` / `labels.days`. */
  dayLabels?: [string, string];
}

const navBtn =
  "absolute inline-flex size-7 items-center justify-center rounded-[6px] text-white/50 transition-colors " +
  "hover:bg-white/4 hover:text-fg-soft focus-visible:outline-2 focus-visible:outline-accent";

/** Range picker: trigger plus a popover with presets, two calendars, an optional compare row and Cancel / Apply. */
export function DateRangePicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  onChange,
  presets = [],
  compareOptions,
  compare: compareProp,
  defaultCompare,
  onCompareChange,
  onApply,
  onCancel,
  compareLabel,
  placeholder,
  labels,
  formatValue,
  today: todayProp,
  minDate,
  maxDate,
  weekStartsOn = 1,
  locale = datePickerDefaultLocale,
  disabled,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  align = "start",
  cancelLabel,
  applyLabel,
  dayLabels,
  className,
  ...rest
}: DateRangePickerProps) {
  const t = { ...defaultLabels, ...labels };
  const fmt = formatValue ?? ((r: DateRange) => formatDateRange(r, locale));
  const today = useMemo(() => startOfDay(todayProp ?? new Date()), [todayProp]);
  const [value, setValue] = useControllableState<DateRange | null>({
    value: valueProp,
    defaultValue,
    onChange: (r) => {
      if (!r) return;
      onValueChange?.(r);
      onChange?.(r);
    },
  });
  const [open, setOpenState] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const [compare, setCompare] = useControllableState<string | undefined>({
    value: compareProp,
    defaultValue: defaultCompare ?? compareOptions?.[0]?.value,
    onChange: (v) => {
      if (v !== undefined) onCompareChange?.(v);
    },
  });

  // api-audit-ignore mirror-state `draft` is the pending selection inside the popover; it is reset from `value` every time the popover opens
  const [draft, setDraft] = useState<DateRange | null>(value);
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [hover, setHover] = useState<Date | null>(null);
  const [focused, setFocused] = useState<Date>(() => startOfDay(value?.to ?? today));
  const [leftMonth, setLeftMonthState] = useState(() => startOfMonth(addMonths(value?.to ?? today, -1)));
  const [slideBack, setSlideBack] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const presetsRef = useRef<HTMLDivElement>(null);
  const keyFocus = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // The popover is portalled out of the themed stage: it carries the trigger's theme and style along.
  const [scope, setScope] = useState<{ theme?: string; style?: string }>({});
  useLayoutEffect(() => {
    if (!open) return;
    const el = rootRef.current;
    setScope({
      theme: el?.closest("[data-theme]")?.getAttribute("data-theme") ?? undefined,
      style: el?.closest("[data-style]")?.getAttribute("data-style") ?? undefined,
    });
  }, [open]);

  const setLeftMonth = (m: Date) => {
    const next = startOfMonth(m);
    if (next.getTime() === leftMonth.getTime()) return;
    setSlideBack(next.getTime() < leftMonth.getTime());
    setLeftMonthState(next);
  };

  useEffect(() => {
    if (!keyFocus.current) return;
    keyFocus.current = false;
    contentRef.current?.querySelector<HTMLButtonElement>(`button[data-day="${focused.getTime()}"]`)?.focus();
  }, [focused, leftMonth]);

  const resetTo = (v: DateRange | null) => {
    setDraft(v);
    setAnchor(null);
    setHover(null);
    const f = startOfDay(v?.to ?? today);
    setFocused(f);
    setSlideBack(false);
    setLeftMonthState(startOfMonth(addMonths(f, -1)));
  };
  const setOpen = (o: boolean) => {
    if (o) resetTo(value);
    setOpenState(o);
  };

  const rightMonth = addMonths(leftMonth, 1);
  const isDisabled = (d: Date) => (!!minDate && compareDays(d, minDate) < 0) || (!!maxDate && compareDays(d, maxDate) > 0);

  // Range painted on the calendars: the draft, or the pending anchor..hover preview.
  const shown: DateRange | null =
    anchor && hover
      ? compareDays(hover, anchor) < 0
        ? { from: hover, to: anchor }
        : { from: anchor, to: hover }
      : anchor
        ? { from: anchor, to: anchor }
        : draft;

  const moveFocus = (d: Date) => {
    setFocused(d);
    const m = startOfMonth(d);
    if (compareDays(m, leftMonth) < 0) setLeftMonth(m);
    else if (compareDays(m, rightMonth) > 0) setLeftMonth(addMonths(m, -1));
  };

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const f = focused;
    const map: Record<string, Date | undefined> = {
      ArrowLeft: addDays(f, -1),
      ArrowRight: addDays(f, 1),
      ArrowUp: addDays(f, -7),
      ArrowDown: addDays(f, 7),
      PageUp: addMonths(f, e.shiftKey ? -12 : -1),
      PageDown: addMonths(f, e.shiftKey ? 12 : 1),
      Home: addDays(f, -((f.getDay() - weekStartsOn + 7) % 7)),
      End: addDays(f, 6 - ((f.getDay() - weekStartsOn + 7) % 7)),
    };
    const next = map[e.key];
    if (!next) return;
    e.preventDefault();
    keyFocus.current = true;
    moveFocus(next);
  };

  const pick = (d: Date) => {
    setFocused(d);
    if (!anchor) {
      setAnchor(d);
      setDraft({ from: d, to: d });
      return;
    }
    setDraft(compareDays(d, anchor) < 0 ? { from: d, to: anchor } : { from: anchor, to: d });
    setAnchor(null);
    setHover(null);
  };

  const activePreset = draft
    ? (presets.find((p) => p.range && sameRange(p.range(today), draft)) ?? presets.find((p) => !p.range))
    : undefined;

  const applyPreset = (p: DateRangePreset) => {
    if (!p.range) return;
    const r = p.range(today);
    setDraft(r);
    setAnchor(null);
    setHover(null);
    setFocused(startOfDay(r.to));
    setLeftMonth(addMonths(r.to, -1));
  };

  const onPresetKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(presetsRef.current?.querySelectorAll<HTMLButtonElement>("button[role=option]") ?? []);
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const to =
      e.key === "ArrowDown" ? items[Math.min(i + 1, items.length - 1)]
      : e.key === "ArrowUp" ? items[Math.max(i - 1, 0)]
      : e.key === "Home" ? items[0]
      : e.key === "End" ? items[items.length - 1]
      : undefined;
    if (!to) return;
    e.preventDefault();
    to.focus();
  };
  const presetTabStop = presets.findIndex((p) => p.range && p.id === activePreset?.id);
  const firstPreset = presets.findIndex((p) => p.range);

  const complete = !!draft && !anchor;
  const close = () => setOpen(false);
  const dayCount = draft ? rangeDays(draft) : 0;
  const dayText = draft ? `${dayCount} ${dayCount === 1 ? (dayLabels?.[0] ?? t.day) : (dayLabels?.[1] ?? t.days)}` : "";
  const triggerText = value ? fmt(value) : (placeholder ?? t.placeholder);

  const month = (m: Date, side: "left" | "right") => (
    <div className="w-60">
      <div className="relative flex h-7 items-center justify-center">
        {side === "left" && (
          <button type="button" aria-label={t.previousMonth} className={cn(navBtn, "left-0")} onClick={() => setLeftMonth(addMonths(leftMonth, -1))}>
            <ChevronLeft aria-hidden className="size-4 stroke-[1.5]" />
          </button>
        )}
        <div aria-live="polite" className="text-[13px] font-medium leading-4 text-white">
          {new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(m)}
        </div>
        {side === "right" && (
          <button type="button" aria-label={t.nextMonth} className={cn(navBtn, "right-0")} onClick={() => setLeftMonth(addMonths(leftMonth, 1))}>
            <ChevronRight aria-hidden className="size-4 stroke-[1.5]" />
          </button>
        )}
      </div>
      <RangeMonth
        month={m}
        shown={shown}
        focused={focused}
        today={today}
        weekStartsOn={weekStartsOn}
        locale={locale}
        isDisabled={isDisabled}
        onPick={pick}
        onHover={anchor ? setHover : undefined}
        onKeyDown={onGridKey}
      />
    </div>
  );

  return (
    <div ref={rootRef} className={cn("inline-flex", className)} {...rest}>
      <style href="ui-date-range-picker" precedence="default">
        {KEYFRAMES}
      </style>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <Trigger open={open} disabled={disabled} label={triggerText}>
            {value ? triggerText : <span className="text-subtle">{triggerText}</span>}
          </Trigger>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            ref={contentRef}
            aria-label={t.dialog}
            data-theme={scope.theme}
            data-style={scope.style}
            align={align}
            sideOffset={6}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              contentRef.current?.focus();
            }}
            className={cn(
              "z-50 w-[652px] max-w-[calc(100vw-16px)] overflow-hidden rounded-[10px] bg-surface outline-none",
              "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_12px_28px_-10px_rgb(0_0_0/0.6),0_1px_2px_0_rgb(0_0_0/0.4)]",
              "light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_12px_28px_-10px_rgb(0_0_0/0.16),0_1px_2px_0_rgb(0_0_0/0.05)]",
              "origin-(--radix-popover-content-transform-origin) animate-[ui-in_0.24s_cubic-bezier(0.22,1,0.36,1)_both] [--in-scale:0.98] [--in-y:-4px]",
            )}
          >
            <div className="overflow-x-auto">
              <div className="w-[652px]">
                <div className="flex">
                  {presets.length > 0 && (
                    <div
                      ref={presetsRef}
                      role="listbox"
                      aria-label={t.presets}
                      onKeyDown={onPresetKey}
                      className="flex w-[140px] shrink-0 flex-col gap-0.5 border-r border-white/8 p-1"
                    >
                      {presets.map((p, i) => {
                        const active = activePreset?.id === p.id;
                        if (!p.range)
                          return (
                            <span
                              key={p.id}
                              role="option"
                              aria-selected={active}
                              aria-disabled
                              className={cn(
                                "flex h-7 shrink-0 items-center rounded-[6px] px-2.5 text-[13px] font-medium leading-5",
                                active ? "bg-white/8 text-fg" : "text-subtle",
                              )}
                            >
                              {p.label}
                            </span>
                          );
                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            tabIndex={i === (presetTabStop >= 0 ? presetTabStop : firstPreset) ? 0 : -1}
                            onClick={() => applyPreset(p)}
                            className={cn(
                              "flex h-7 shrink-0 items-center rounded-[6px] px-2.5 text-left text-[13px] font-medium transition-colors duration-[120ms]",
                              "focus-visible:outline-2 focus-visible:outline-accent",
                              active ? "bg-white/8 text-fg" : "text-fg-soft hover:bg-white/4 hover:text-fg",
                            )}
                          >
                            <span className="leading-5">{p.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 overflow-hidden px-3 pt-2.5">
                    <div
                      key={leftMonth.getTime()}
                      className={cn(
                        "flex gap-2 animate-[ui-in_0.32s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:0px]",
                        slideBack ? "[--in-x:-14px]" : "[--in-x:14px]",
                      )}
                    >
                      {month(leftMonth, "left")}
                      {month(rightMonth, "right")}
                    </div>
                  </div>
                </div>
                <div className="flex h-[85px] items-end justify-between border-t border-white/8">
                  <div className="self-start pt-3 pl-3.5">
                    <div className="flex h-4 items-baseline gap-2">
                      {draft && (
                        <>
                          <span key={fmt(draft)} className={cn("text-[13px] font-medium leading-4 text-white", textIn)}>
                            {fmt(draft)}
                          </span>
                          <span key={dayText} className={cn("text-[12px] leading-[15px] text-muted tabular-nums", textIn)}>
                            {dayText}
                          </span>
                        </>
                      )}
                    </div>
                    {compareOptions && compareOptions.length > 0 && (
                      <div className="mt-2.5 flex items-center gap-2">
                        <span className="text-[12px] leading-[15px] text-muted">{compareLabel ?? t.compare}</span>
                        <div role="radiogroup" aria-label={t.compareGroup} className="flex items-center gap-1">
                          {compareOptions.map((o) => {
                            const on = compare === o.value;
                            return (
                              <button
                                key={o.value}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                onClick={() => setCompare(o.value)}
                                className={cn(
                                  "h-7 rounded-[6px] px-2.5 text-[13px] font-medium leading-4 ring-inset-soft transition-colors",
                                  "focus-visible:outline-2 focus-visible:outline-accent",
                                  on ? "bg-white/8 text-fg" : "text-fg-soft hover:text-fg",
                                )}
                              >
                                {o.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="mr-2.5 mb-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      className={cn(
                        "h-7 rounded-[6px] bg-surface px-2.5 text-[13px] font-medium leading-4 text-white ring-card transition-[box-shadow]",
                        "hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.18),0_1px_2px_0_rgb(0_0_0/0.4)] focus-visible:outline-2 focus-visible:outline-accent",
                      )}
                      onClick={() => {
                        onCancel?.();
                        close();
                      }}
                    >
                      {cancelLabel ?? t.cancel}
                    </button>
                    <button
                      type="button"
                      disabled={!complete}
                      className={cn(
                        "h-7 rounded-[6px] bg-white/90 px-2.5 text-[13px] font-medium leading-4 text-[#111113] transition-colors light:text-[#fcfcfc]",
                        "hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                        "disabled:pointer-events-none disabled:opacity-45",
                      )}
                      onClick={() => {
                        if (!draft) return;
                        setValue(draft);
                        onApply?.(draft, compare);
                        close();
                      }}
                    >
                      {applyLabel ?? t.apply}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
