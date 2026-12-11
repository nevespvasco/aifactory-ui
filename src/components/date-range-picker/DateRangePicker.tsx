import { forwardRef, useMemo, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { CalendarDays, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import {
  CalendarGrid,
  CalendarHeader,
  addDays,
  addMonths,
  compareDays,
  datePickerDefaultLocale,
  datePickerPopoverClass,
  isSameDay,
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

/** Formats a range as "Nov 11 – Dec 10, 2026" (years shown on both sides when they differ). */
export function formatDateRange(range: DateRange, locale = datePickerDefaultLocale): string {
  const md = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const mdy = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric" });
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

/* ------------------------------------------------------------------ */
/* Trigger                                                             */
/* ------------------------------------------------------------------ */

const Trigger = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { open: boolean }>(
  function Trigger({ children, open, className, ...props }, ref) {
    const Chevron = open ? ChevronUp : ChevronDown;
    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          "inline-flex h-[1.875rem] items-center gap-2 rounded-lg border border-line bg-surface px-2 text-[0.8125rem] text-fg " +
            "transition-colors duration-150 hover:bg-raised disabled:pointer-events-none disabled:opacity-45",
          className,
        )}
        {...props}
      >
        <CalendarDays className="size-4 shrink-0 stroke-[1.5] text-muted" />
        <span className="whitespace-nowrap">{children}</span>
        <Chevron className="size-4 shrink-0 stroke-[1.5] text-muted" />
      </button>
    );
  },
);

/* ------------------------------------------------------------------ */
/* Calendar styling for range bands                                    */
/* ------------------------------------------------------------------ */

/** Overrides applied to the shared CalendarGrid: 32x28 cells, 6px row gap, pill-shaped weekly bands, "today" dot. */
const rangeGridClass = cn(
  "w-[14rem]",
  "[&_[role=columnheader]]:uppercase [&_[role=columnheader]]:tracking-[0.04em]",
  "[&_[role=columnheader]]:text-[0.625rem] [&_[role=columnheader]]:text-[#8b8b8d]",
  "[&_[role=row]]:mb-1.5 [&_[role=row]:first-child]:mb-0",
  "[&_[role=gridcell]]:h-7 [&_[role=gridcell]>button]:h-7 [&_[role=gridcell]>button]:w-full",
  "[&_[role=gridcell]>button:disabled]:no-underline [&_[role=gridcell]>button:disabled]:opacity-100",
  // weekly band ends
  "[&_.bg-raised]:bg-hover",
  "[&_.bg-raised:first-child]:ml-0.5 [&_.bg-raised:first-child]:rounded-l-md",
  "[&_.bg-raised:last-child]:mr-0.5 [&_.bg-raised:last-child]:rounded-r-md",
  "[&_[role=gridcell]:not(.bg-raised):not([aria-selected])+.bg-raised]:ml-0.5 [&_[role=gridcell]:not(.bg-raised):not([aria-selected])+.bg-raised]:rounded-l-md",
  "[&_.bg-raised:has(+[role=gridcell]:not(.bg-raised):not([aria-selected]))]:mr-0.5 [&_.bg-raised:has(+[role=gridcell]:not(.bg-raised):not([aria-selected]))]:rounded-r-md",
  // the band runs under the selected end cells (white boxes): range end (after a band cell) and range start (before one)
  "[&_.bg-raised+[role=gridcell][aria-selected]]:bg-hover [&_.bg-raised+[role=gridcell][aria-selected]]:mr-0.5 [&_.bg-raised+[role=gridcell][aria-selected]]:rounded-r-md [&_.bg-raised+[role=gridcell][aria-selected]]:pl-0.5",
  "[&_[role=gridcell][aria-selected]:has(+.bg-raised)]:bg-hover [&_[role=gridcell][aria-selected]:has(+.bg-raised)]:ml-0.5 [&_[role=gridcell][aria-selected]:has(+.bg-raised)]:rounded-l-md [&_[role=gridcell][aria-selected]:has(+.bg-raised)]:pr-0.5",
  "[&_.bg-raised>button]:text-fg",
  // today marker
  "[&_button[data-today]]:shadow-none",
  "[&_button[data-today]]:after:absolute [&_button[data-today]]:after:bottom-[0.125rem] [&_button[data-today]]:after:left-1/2",
  "[&_button[data-today]]:after:size-1 [&_button[data-today]]:after:-translate-x-1/2 [&_button[data-today]]:after:rounded-full",
  "[&_button[data-today]]:after:bg-info [&_button[data-today]]:after:content-['']",
);

/* ------------------------------------------------------------------ */
/* DateRangePicker                                                     */
/* ------------------------------------------------------------------ */

/** Every piece of UI text, so the picker can be translated. */
export interface DateRangePickerLabels extends CalendarHeaderLabels {
  /** Accessible name of the preset list. */
  presets: string;
  /** Label of the compare row (overridden by `compareLabel`). */
  compare: string;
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
  presets: "Presets",
  compare: "Compare",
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
  const [leftMonth, setLeftMonth] = useState(() => startOfMonth(addMonths(value?.to ?? today, -1)));
  const contentRef = useRef<HTMLDivElement>(null);

  const resetTo = (v: DateRange | null) => {
    setDraft(v);
    setAnchor(null);
    setHover(null);
    const f = startOfDay(v?.to ?? today);
    setFocused(f);
    setLeftMonth(startOfMonth(addMonths(f, -1)));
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
    moveFocus(r.to);
    setLeftMonth(startOfMonth(addMonths(r.to, -1)));
  };

  const grid = (month: Date) => (
    <CalendarGrid
      className={rangeGridClass}
      month={month}
      showOutsideDays={false}
      weekStartsOn={weekStartsOn}
      locale={locale}
      today={today}
      focusedDate={focused}
      onFocusedDateChange={moveFocus}
      onSelect={pick}
      onHover={anchor ? setHover : undefined}
      isDisabled={isDisabled}
      isSelected={(d) => !!shown && (isSameDay(d, shown.from) || isSameDay(d, shown.to))}
      isInRange={(d) => !!shown && compareDays(d, shown.from) >= 0 && compareDays(d, shown.to) <= 0}
    />
  );

  const complete = !!draft && !anchor;
  const close = () => setOpen(false);

  return (
    <div className={cn("inline-flex", className)} {...rest}>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <Trigger open={open} disabled={disabled}>
            {value ? fmt(value) : <span className="text-subtle">{placeholder ?? t.placeholder}</span>}
          </Trigger>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            ref={contentRef}
            align={align}
            sideOffset={5}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              contentRef.current?.focus();
            }}
            className={cn(datePickerPopoverClass, "w-[40.625rem] overflow-hidden bg-surface p-0")}
          >
            <div className="flex">
              {presets.length > 0 && (
                <div role="group" aria-label={t.presets} className="flex w-[8.875rem] shrink-0 flex-col border-r border-line px-1 pt-1 pb-px">
                  {presets.map((p) => {
                    const active = activePreset?.id === p.id;
                    const custom = !p.range;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={active}
                        aria-disabled={custom && !active ? true : undefined}
                        onClick={() => applyPreset(p)}
                        className={cn(
                          "h-[1.875rem] rounded-md px-2.5 text-left text-[0.875rem] transition-colors duration-150",
                          active
                            ? "bg-[#39393b] text-fg"
                            : custom
                              ? "cursor-default text-faint"
                              : "text-muted hover:bg-hover hover:text-fg",
                        )}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="flex gap-[1.4375rem] px-[1.125rem] pt-2.5 pb-3">
                <div>
                  <CalendarHeader
                    className="-mx-[0.5625rem] mb-0"
                    month={leftMonth}
                    locale={locale}
                    labels={t}
                    hideNext
                    onMonthChange={setLeftMonth}
                  />
                  {grid(leftMonth)}
                </div>
                <div>
                  <CalendarHeader
                    className="-mx-[0.5625rem] mb-0"
                    month={rightMonth}
                    locale={locale}
                    labels={t}
                    hidePrev
                    onMonthChange={(m) => setLeftMonth(addMonths(m, -1))}
                  />
                  {grid(rightMonth)}
                </div>
              </div>
            </div>
            <div className="flex h-[5.375rem] items-end justify-between border-t border-line pr-2 pl-[0.8125rem] pb-3">
              <div className="self-start pt-[0.6875rem]">
                <div className="flex h-5 items-baseline gap-2">
                  {draft && (
                    <>
                      <span className="text-[0.8125rem] font-medium text-fg">{fmt(draft)}</span>
                      <span className="text-[0.75rem] text-subtle">
                        {rangeDays(draft)} {rangeDays(draft) === 1 ? (dayLabels?.[0] ?? t.day) : (dayLabels?.[1] ?? t.days)}
                      </span>
                    </>
                  )}
                </div>
                {compareOptions && compareOptions.length > 0 && (
                  <div role="radiogroup" aria-label={compareLabel ?? t.compare} className="mt-[0.4375rem] flex items-center gap-1">
                    <span className="mr-0.5 text-[0.8125rem] text-subtle">{compareLabel ?? t.compare}</span>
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
                            "h-7 rounded-md border px-2.5 text-[0.8125rem] transition-colors duration-150",
                            on
                              ? "border-line bg-[#2a2a2c] text-fg"
                              : "border-line bg-transparent text-muted hover:bg-hover hover:text-fg",
                          )}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  className="border border-line bg-transparent shadow-none"
                  onClick={() => {
                    onCancel?.();
                    close();
                  }}
                >
                  {cancelLabel ?? t.cancel}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={!complete}
                  onClick={() => {
                    if (!draft) return;
                    setValue(draft);
                    onApply?.(draft, compare);
                    close();
                  }}
                >
                  {applyLabel ?? t.apply}
                </Button>
              </div>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
