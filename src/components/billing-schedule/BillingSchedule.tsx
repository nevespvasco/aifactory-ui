import { useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { DropdownMenu, Popover } from "radix-ui";
import { ArrowRight, BadgePercent, Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Plus, Repeat, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface BillingOption<T extends string = string> {
  /** Stored value. */
  value: T;
  /** Label shown in the trigger and the menu. */
  label: string;
  /** Lower-case unit shown after the price ("/ once", "/ month"). Repeat options only. */
  unit?: string;
}

export interface BillingProduct {
  /** Stable id. */
  id: string;
  /** Product name. */
  name: string;
  /** Unit price in major currency units. */
  price: number;
  /** Value of one of `repeatOptions`. */
  repeats: string;
  /** Value of one of `timingOptions`. */
  timing: string;
}

/** Every piece of UI text, so the card can be translated. Entries with names are functions. */
export interface BillingScheduleLabels {
  /** Default label of the start date field (overridden by `startDateLabel`). */
  startDate: string;
  /** Default label of the duration field (overridden by `durationLabel`). */
  duration: string;
  /** Accessible name of the phase name field. */
  phaseName: string;
  /** Accessible name of the table of line items. */
  billingLines: string;
  /** Accessible name of a product's price field. */
  priceOf: (product: string) => string;
  /** Shown when there are no line items. */
  noProducts: string;
  /** Read between the start date and the duration in place of the arrow (screen-reader only). */
  to: string;
  /** Column heading of the product name. */
  name: string;
  /** Column heading of the cadence. */
  repeats: string;
  /** Column heading of the price. */
  price: string;
  /** Accessible name of a product's cadence menu. */
  repeatsOf: (product: string, option: string) => string;
  /** Accessible name of a product's timing menu. */
  timingOf: (product: string, option: string) => string;
  /** Accessible name of a product's remove button. */
  removeProduct: (product: string) => string;
  addProduct: string;
  addDiscount: string;
  addMinimum: string;
  firstInvoice: string;
  phaseTotal: string;
  /** Accessible name of the start date calendar. */
  chooseStartDate: string;
  /** Calendar button to the previous month. */
  previousMonth: string;
  /** Calendar button to the next month. */
  nextMonth: string;
  /** Column headings of the calendar, Monday first. */
  weekdays: string[];
  /** Accessible names of the calendar's columns, Monday first. Defaults to the locale's weekday names. */
  weekdayNames?: string[];
  /** Accessible name of a calendar day. Defaults to "Thursday, 1 January 2026" in the locale. */
  dayLabel?: (date: Date) => string;
  /** Name of the discount line. */
  discount: string;
  /** What the discount applies to. */
  discountScope: string;
  /** Accessible name of the discount percentage field. */
  discountPercent: string;
  /** Word after the discount percentage. */
  off: string;
  /** Accessible name of the discount line's remove button. */
  removeDiscount: string;
  /** Name of the minimum commitment line. */
  minimum: string;
  /** What the minimum applies to. */
  minimumScope: string;
  /** Accessible name of the minimum amount field. */
  minimumAmount: string;
  /** Word after the minimum amount. */
  minimumWord: string;
  /** Accessible name of the minimum line's remove button. */
  removeMinimum: string;
  /** Shown next to the phase total when the minimum raises it. */
  minimumApplies: string;
  /** Secondary line of a catalogue product in the "Add product" menu. */
  catalogDetail: (price: string, repeats: string) => string;
}

export interface BillingScheduleProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children" | "onDurationChange"> {
  /** Card heading. */
  title: string;
  /** Name of the phase being edited. */
  phaseName: string;
  /** Called with the new name while it is edited. Without it the field keeps its own text. */
  onPhaseNameChange?: (name: string) => void;
  /** Start date as `YYYY-MM-DD`. */
  startDate: string;
  /** Called with the new ISO date. */
  onStartDateChange?: (date: string) => void;
  /** Label of the start date field. */
  startDateLabel?: string;
  /** Selected duration value. */
  duration: string;
  /** Choices for the duration select. */
  durationOptions: BillingOption[];
  /** Called with the new duration value. */
  onDurationChange?: (value: string) => void;
  /** Label of the duration field. */
  durationLabel?: string;
  /** Line items. */
  products: BillingProduct[];
  /** Choices for a product's cadence. */
  repeatOptions: BillingOption[];
  /** Choices for when a product is billed. */
  timingOptions: BillingOption[];
  /** Called when a product's cadence or timing changes. */
  onProductChange?: (id: string, patch: Partial<Pick<BillingProduct, "repeats" | "timing">>, product: BillingProduct) => void;
  /** Called with the new price when a price field is committed (blur or Enter). */
  onPriceChange?: (id: string, price: number, product: BillingProduct) => void;
  /** Called from the row's remove button. Omit to hide the button. */
  onRemoveProduct?: (id: string, product: BillingProduct) => void;
  /** "Add product": with `catalog` it receives the product picked from the menu, without it the button calls it directly. */
  onAddProduct?: (product?: BillingProduct) => void;
  /** Products offered by the "Add product" menu. Without it the button only calls `onAddProduct`. */
  catalog?: BillingProduct[];
  /** "Add discount" button. */
  onAddDiscount?: () => void;
  /** "Add minimum" button. */
  onAddMinimum?: () => void;
  /** Discount in percent over the whole phase (controlled); `null` shows no discount line. */
  discount?: number | null;
  /** Initial discount when uncontrolled. */
  defaultDiscount?: number | null;
  /** Called when the discount is added, edited or removed. */
  onDiscountChange?: (percent: number | null) => void;
  /** When set, "Add discount" also adds a discount line starting at this percentage (uncontrolled) or reports it through `onDiscountChange`. */
  newDiscount?: number;
  /** Minimum commitment per phase (controlled); `null` shows no minimum line. */
  minimum?: number | null;
  /** Initial minimum when uncontrolled. */
  defaultMinimum?: number | null;
  /** Called when the minimum is added, edited or removed. */
  onMinimumChange?: (amount: number | null) => void;
  /** When set, "Add minimum" also adds a minimum line starting at this amount (uncontrolled) or reports it through `onMinimumChange`. */
  newMinimum?: number;
  /** Amount of the first invoice. Defaults to the sum of all product prices, less the discount. */
  firstInvoice?: number;
  /** Total for the phase. Defaults to the sum of all product prices, less the discount, raised to the minimum. */
  phaseTotal?: number;
  /** ISO 4217 currency code. */
  currency?: string;
  /** BCP 47 locale for dates and money. Without it dates use `en-GB` and money `en-US` (the original look). */
  locale?: string;
  /** Formats every amount. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatMoney?: (amount: number) => string;
  /** Override any UI text. */
  labels?: Partial<BillingScheduleLabels>;
  /** Plays the entrance of the recording: the line items slide in and the duration fades in. */
  demo?: boolean;
  /** Disables every control. */
  disabled?: boolean;
}

const menuContent =
  "z-50 animate-[ui-in_0.2s_cubic-bezier(0.22,1,0.36,1)_both] origin-[var(--radix-dropdown-menu-content-transform-origin)] rounded-[10px] bg-surface p-1 shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),var(--shadow-overlay)] [--in-scale:0.97] [--in-y:-3.88px] [zoom:1.08] motion-reduce:animate-none";
const popoverContent = menuContent.replace("dropdown-menu", "popover").replace(" p-1 ", " p-2 ");
const menuItem =
  "relative flex h-[28.8px] cursor-default select-none items-center justify-between gap-4 rounded-[6px] px-[7px] text-[13px] text-white/90 outline-none " +
  "data-[highlighted]:bg-white/6";

function OptionMenu({
  value,
  options,
  onChange,
  children,
  align = "start",
  wide = false,
  alignOffset = 0,
}: {
  value: string;
  options: BillingOption[];
  onChange?: (value: string) => void;
  children: ReactNode;
  align?: "start" | "end";
  wide?: boolean;
  alignOffset?: number;
}) {
  return (
    <DropdownMenu.Root>
      {children}
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          alignOffset={alignOffset}
          sideOffset={6.5}
          tabIndex={-1}
          className={cn(menuContent, wide ? "w-[180px]" : "w-[calc(var(--radix-dropdown-menu-trigger-width)/1.08)]")}
        >
          {options.map((o) => (
            <DropdownMenu.Item
              key={o.value}
              role="menuitemradio"
              aria-checked={o.value === value}
              onSelect={() => o.value !== value && onChange?.(o.value)}
              className={menuItem}
            >
              {o.label}
              {o.value === value && <Check className="size-4 text-[#4fb0fe] light:text-[#005bb0]" strokeWidth={1.5} />}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const ringHover = "ring-card transition-shadow hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.18),0_1px_2px_0_rgb(0_0_0/0.4)]! data-[state=open]:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.18),0_1px_2px_0_rgb(0_0_0/0.4)]!";

const field =
  "flex h-8 w-full items-center justify-between rounded-[8px] bg-surface pl-2.5 pr-2 text-[13px] text-white/90 disabled:pointer-events-none disabled:opacity-45 " +
  ringHover +
  " [&_svg]:size-4 [&_svg]:text-white/50";

const actionButton =
  "inline-flex h-7 items-center gap-[5.5px] rounded-[6px] bg-surface pl-2 pr-2.5 text-[13px] font-medium text-white active:scale-[0.97] disabled:opacity-40 " +
  ringHover +
  " [transition:box-shadow_0.14s_ease,opacity_0.2s_ease] [&_svg]:size-4 [&_svg]:text-white/50";

const removeButton =
  "grid size-7 place-items-center rounded-[6px] text-white/50 opacity-0 [transition:opacity_0.12s_ease,color_0.12s_ease,background-color_0.12s_ease] hover:bg-white/4 hover:text-white/90 focus-visible:opacity-100 group-hover/row:opacity-100 group-has-[[data-state=open]]/row:opacity-100 disabled:pointer-events-none";

const hoverBg =
  "[transition:background-color_0.12s_ease] hover:bg-white/8 data-[state=open]:bg-white/8 disabled:pointer-events-none disabled:opacity-45";
const hoverFill =
  "[transition:background-color_0.12s_ease,color_0.12s_ease] hover:bg-white/8 hover:text-fg data-[state=open]:bg-white/8 data-[state=open]:text-fg disabled:pointer-events-none disabled:opacity-45";

/** Stacked-bars glyph used by "Add minimum". */
function MinimumIcon() {
  return (
    <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
      <path d="M2 12.5h10M3.5 9.8h7M5 7.1h4M7 1.5v2.8" />
    </svg>
  );
}

const defaultLabels: BillingScheduleLabels = {
  startDate: "Start date",
  duration: "Duration",
  phaseName: "Phase name",
  billingLines: "Billing lines",
  priceOf: (product) => `${product} price`,
  noProducts: "No products yet – add one below.",
  to: "to",
  name: "Name",
  repeats: "Repeats",
  price: "Price",
  repeatsOf: (product, option) => `${product} repeats: ${option}`,
  timingOf: (product, option) => `${product} billed: ${option.replace(/^billed\s+/i, "").toLowerCase()}`,
  removeProduct: (product) => `Remove ${product}`,
  addProduct: "Add product",
  addDiscount: "Add discount",
  addMinimum: "Add minimum",
  firstInvoice: "First invoice",
  phaseTotal: "Phase total",
  chooseStartDate: "Choose a start date",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  weekdays: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  discount: "Discount",
  discountScope: "Whole phase",
  discountPercent: "Discount percent",
  off: "off",
  removeDiscount: "Remove discount",
  minimum: "Minimum commitment",
  minimumScope: "Per phase",
  minimumAmount: "Minimum amount",
  minimumWord: "minimum",
  removeMinimum: "Remove minimum",
  minimumApplies: "Minimum applies",
  catalogDetail: (price, repeats) => `${price} · ${repeats}`,
};

function PriceInput({
  value,
  label,
  locale,
  disabled,
  digits = 2,
  onCommit,
}: {
  value: number;
  label: string;
  locale?: string;
  disabled?: boolean;
  digits?: number;
  onCommit?: (price: number) => void;
}) {
  const format = (n: number) => new Intl.NumberFormat(locale ?? "en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  const [text, setText] = useState(format(value));
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setText(format(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editing, locale]);
  const commit = () => {
    setEditing(false);
    const n = Number.parseFloat(text.replace(/[^0-9.-]/g, ""));
    if (Number.isFinite(n) && n !== value) onCommit?.(n);
    else setText(format(value));
  };
  return (
    <input
      aria-label={label}
      disabled={disabled}
      inputMode="decimal"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onFocus={(e) => {
        setEditing(true);
        setText(String(value));
        e.target.select();
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className="h-6 rounded-[4px] bg-transparent px-[1.6px] text-[13px] font-medium text-white/90 outline-none [field-sizing:content] [transition:background-color_0.12s_ease,box-shadow_0.12s_ease] hover:bg-white/8 focus:bg-surface focus:shadow-[0_0_0_0.5px_rgb(255_255_255/0.18)] disabled:opacity-45"
    />
  );
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Month grid of the start date popover: Monday first, always six weeks. */
function StartDateCalendar({
  value,
  locale,
  labels: t,
  onPick,
}: {
  value: string;
  locale?: string;
  labels: BillingScheduleLabels;
  onPick: (date: string) => void;
}) {
  const parsed = new Date(`${value}T00:00:00`);
  const selected = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const [view, setView] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1));
  const grid = useRef<HTMLDivElement>(null);
  const loc = locale ?? "en-GB";
  const title = new Intl.DateTimeFormat(loc, { month: "long", year: "numeric" }).format(view);
  const first = new Date(view.getFullYear(), view.getMonth(), 1 - ((view.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i));
  const names = t.weekdayNames ?? days.slice(0, 7).map((d) => new Intl.DateTimeFormat(loc, { weekday: "long" }).format(d));
  const dayLabel =
    t.dayLabel ??
    ((d: Date) =>
      `${new Intl.DateTimeFormat(loc, { weekday: "long" }).format(d)}, ${new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", year: "numeric" }).format(d)}`);
  const shift = (n: number) => setView((v) => new Date(v.getFullYear(), v.getMonth() + n, 1));
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    const buttons = [...(grid.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = buttons[at + step];
    if (at < 0 || !next) return;
    e.preventDefault();
    next.focus();
  };
  const nav = "grid size-7 place-items-center rounded-[6px] text-white/50 transition-colors hover:bg-white/6 hover:text-fg [&_svg]:size-4";
  return (
    <>
      <div className="flex h-7 items-center justify-between pl-1.5">
        <span className="text-[13px] font-medium text-fg">{title}</span>
        <span className="flex gap-0.5">
          <button type="button" aria-label={t.previousMonth} onClick={() => shift(-1)} className={nav}>
            <ChevronLeft strokeWidth={1.5} />
          </button>
          <button type="button" aria-label={t.nextMonth} onClick={() => shift(1)} className={nav}>
            <ChevronRight strokeWidth={1.5} />
          </button>
        </span>
      </div>
      <div ref={grid} role="grid" aria-label={title} onKeyDown={move} className="mt-1.5">
        <div role="row" className="grid h-[25.9px] grid-cols-7 items-center">
          {t.weekdays.map((w, i) => (
            <span key={i} role="columnheader" aria-label={names[i]} className="text-center text-[11px] text-muted">
              {w}
            </span>
          ))}
        </div>
        {Array.from({ length: 6 }, (_, r) => (
          <div key={r} role="row" className="grid h-[31.94px] grid-cols-7">
            {days.slice(r * 7, r * 7 + 7).map((d) => {
              const on = iso(d) === iso(selected);
              const inMonth = d.getMonth() === view.getMonth();
              return (
                <span key={iso(d)} role="gridcell" aria-selected={on} className="p-px">
                  <button
                    type="button"
                    aria-label={dayLabel(d)}
                    aria-current={on ? "date" : undefined}
                    onClick={() => onPick(iso(d))}
                    className={cn(
                      "size-full rounded-[7px] text-[12.5px] tabular-nums transition-colors",
                      on ? "bg-white/90 text-surface" : cn("hover:bg-white/6", inMonth ? "text-fg" : "text-muted opacity-60"),
                    )}
                  >
                    {d.getDate()}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}

/** Editor for one phase of a billing schedule: dates, line items and totals. */
export function BillingSchedule({
  title,
  phaseName,
  onPhaseNameChange,
  startDate,
  onStartDateChange,
  startDateLabel,
  duration,
  durationOptions,
  onDurationChange,
  durationLabel,
  products,
  repeatOptions,
  timingOptions,
  onProductChange,
  onPriceChange,
  onRemoveProduct,
  onAddProduct,
  onAddDiscount,
  onAddMinimum,
  catalog,
  discount: discountProp,
  defaultDiscount = null,
  onDiscountChange,
  newDiscount,
  minimum: minimumProp,
  defaultMinimum = null,
  onMinimumChange,
  newMinimum,
  firstInvoice,
  phaseTotal,
  currency = "USD",
  locale,
  formatMoney,
  labels,
  demo = false,
  disabled,
  className,
  ...rest
}: BillingScheduleProps) {
  const id = useId();
  const t = { ...defaultLabels, ...labels };
  const [dateOpen, setDateOpen] = useState(false);
  const [discount, setDiscount] = useControllableState<number | null>({ value: discountProp, defaultValue: defaultDiscount, onChange: onDiscountChange });
  const [minimum, setMinimum] = useControllableState<number | null>({ value: minimumProp, defaultValue: defaultMinimum, onChange: onMinimumChange });
  const [name, setName] = useControllableState<string>({
    value: onPhaseNameChange ? phaseName : undefined,
    defaultValue: phaseName,
    onChange: onPhaseNameChange,
  });
  const initialIds = useRef(new Set(products.map((p) => p.id)));
  const added = useRef(new Set<string>());

  // api-audit-ignore format the two literals are the fallback locales used when `locale` is not passed (keeps the original output)
  const money =
    formatMoney ??
    ((n: number) => new Intl.NumberFormat(locale ?? "en-US", { style: "currency", currency, minimumFractionDigits: 2 }).format(n));
  const symbol = (() => {
    const parts = new Intl.NumberFormat(locale ?? "en-US", { style: "currency", currency }).formatToParts(1234.5);
    const at = parts.findIndex((p) => p.type === "currency");
    return { text: parts[at]?.value ?? "", after: at > parts.findIndex((p) => p.type === "integer") };
  })();
  const parsed = new Date(`${startDate}T00:00:00`);
  const dateText = Number.isNaN(parsed.getTime())
    ? startDate
    : new Intl.DateTimeFormat(locale ?? "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(parsed);
  const durationText = durationOptions.find((o) => o.value === duration)?.label ?? duration;
  const sum = products.reduce((t, p) => t + p.price, 0);
  const net = discount == null ? sum : Math.round(sum * (100 - discount)) / 100;
  const raised = minimum != null && minimum > net;

  const grid = "grid grid-cols-[170.5px_126px_minmax(0,1fr)] gap-x-3 pl-3.5 pr-2.5";
  const enter = "animate-[ui-in_0.32s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:-4px] motion-reduce:animate-none";

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("@container w-[560px] max-w-full overflow-x-auto rounded-[10px] bg-surface text-[13px] text-white ring-card [zoom:1.08]", className)}
      {...rest}
    >
      <div className="px-3.5 pt-4">
        <h3 id={`${id}-title`} className="text-[15px] font-medium leading-[18.5px] text-white">
          {title}
        </h3>
        <div className="mt-[5.5px] flex items-center gap-1.5 text-[13px] leading-4 text-fg-soft @max-[37rem]:flex-wrap">
          <input
            aria-label={t.phaseName}
            value={name}
            disabled={disabled}
            onChange={(e) => setName(e.target.value)}
            className="-ml-1 h-5 rounded-[4px] bg-transparent px-1 text-[13px] font-medium text-white outline-none [field-sizing:content] [transition:background-color_0.12s_ease,box-shadow_0.12s_ease] hover:bg-white/4 focus:bg-surface focus:shadow-[0_0_0_0.5px_rgb(255_255_255/0.18)] disabled:opacity-45"
          />
          <span aria-hidden className="text-subtle">·</span>
          <span>{dateText}</span>
          <ArrowRight aria-hidden className="size-3.5 text-faint" strokeWidth={1.5} />
          <span className="sr-only"> {t.to} </span>
          <span key={durationText} className={cn(demo && "animate-[ui-fade_0.26s_ease_both] motion-reduce:animate-none")}>{durationText}</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-2.5">
          <div>
            <label htmlFor={`${id}-date`} className="block text-[12px] leading-[15px] text-fg-soft">
              {startDateLabel ?? t.startDate}
            </label>
            <div className="mt-[7px]">
              <Popover.Root open={dateOpen} onOpenChange={setDateOpen}>
                <Popover.Trigger
                  id={`${id}-date`}
                  disabled={disabled}
                  className={cn(field, "focus-visible:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.18),0_1px_2px_0_rgb(0_0_0/0.4)]!")}
                >
                  <span className="tabular-nums">{dateText}</span>
                  <Calendar strokeWidth={1.5} />
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="start"
                    sideOffset={6.5}
                    aria-label={t.chooseStartDate}
                    className={cn(popoverContent, "w-[252px] outline-none")}
                  >
                    <StartDateCalendar
                      value={startDate}
                      locale={locale}
                      labels={t}
                      onPick={(d) => {
                        setDateOpen(false);
                        if (d !== startDate) onStartDateChange?.(d);
                      }}
                    />
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            </div>
          </div>
          <div>
            <label htmlFor={`${id}-duration`} className="block text-[12px] leading-[15px] text-fg-soft">
              {durationLabel ?? t.duration}
            </label>
            <div className="mt-[7px]">
              <OptionMenu value={duration} options={durationOptions} onChange={onDurationChange}>
                <DropdownMenu.Trigger id={`${id}-duration`} disabled={disabled} className={cn(field, "group/trigger")}>
                  <span>{durationText}</span>
                  <ChevronDown strokeWidth={1.5} className="transition-transform duration-[220ms] ease-out-quint group-data-[state=open]/trigger:[transform:rotate(180deg)]" />
                </DropdownMenu.Trigger>
              </OptionMenu>
            </div>
          </div>
        </div>
      </div>

      <div role="table" aria-label={t.billingLines} className="mt-3.5 overflow-hidden border-y border-white/8 @max-[37rem]:min-w-[34rem]">
        <div role="row" className={cn(grid, "h-[33px] items-center text-[10px] font-medium uppercase tracking-[0.05em] text-muted")}>
          <span role="columnheader">{t.name}</span>
          <span role="columnheader">{t.repeats}</span>
          <span role="columnheader" className="pr-[36.5px] text-right">{t.price}</span>
        </div>
        {products.length === 0 && (
          <div role="row" className="flex h-[49px] items-center px-3.5 text-[13px] text-muted">
            {t.noProducts}
          </div>
        )}
        {products.map((p) => {
          const repeat = repeatOptions.find((o) => o.value === p.repeats);
          const timing = timingOptions.find((o) => o.value === p.timing);
          return (
            <div
              key={p.id}
              role="row"
              className={cn(grid, "group/row h-[61.5px] items-center [transition:background-color_0.12s_ease] has-[[data-state=open]]:bg-white/4 hover:bg-white/4", (demo || !initialIds.current.has(p.id)) && enter)}
            >
              <span role="rowheader" className="block h-5 truncate">
                <span className="text-[13px] font-medium leading-5 text-white/90">{p.name}</span>
              </span>
              <span role="cell">
                <OptionMenu wide alignOffset={7} value={p.repeats} options={repeatOptions} onChange={(v) => onProductChange?.(p.id, { repeats: v }, p)}>
                  <DropdownMenu.Trigger
                    disabled={disabled}
                    aria-label={t.repeatsOf(p.name, repeat?.label ?? p.repeats)}
                    className={cn(hoverFill, "group/rep -ml-1.5 inline-flex h-6 items-center gap-1 rounded-[6px] pl-1.5 pr-1 text-[13px] text-fg-soft")}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Repeat className="size-3.5 text-white/50" strokeWidth={1.5} />
                      {repeat?.label ?? p.repeats}
                    </span>
                    <ChevronDown className="size-3 text-white/50 transition-transform duration-[220ms] ease-out-quint group-data-[state=open]/rep:[transform:rotate(180deg)]" strokeWidth={1.5} />
                  </DropdownMenu.Trigger>
                </OptionMenu>
              </span>
              <span role="cell" className="flex items-start justify-end gap-[2.3px]">
                <span className="flex flex-col items-end gap-px">
                  <span className="flex h-7 items-center pr-1">
                    {!symbol.after && <span className="text-[13px] font-medium tabular-nums text-white/90">{symbol.text}</span>}
                    <PriceInput value={p.price} label={t.priceOf(p.name)} locale={locale} disabled={disabled} onCommit={(n) => onPriceChange?.(p.id, n, p)} />
                    {symbol.after && <span className="text-[13px] font-medium tabular-nums text-white/90">{symbol.text}</span>}
                    <span className="ml-[3.5px] text-[12px] text-muted">/ {repeat?.unit ?? repeat?.label.toLowerCase()}</span>
                  </span>
                  <OptionMenu wide align="end" value={p.timing} options={timingOptions} onChange={(v) => onProductChange?.(p.id, { timing: v }, p)}>
                    <DropdownMenu.Trigger
                      disabled={disabled}
                      aria-label={t.timingOf(p.name, timing?.label ?? p.timing)}
                      className={cn(hoverBg, "group/timing inline-flex h-5 items-center gap-1 rounded-[6px] pl-1 pr-[2px] text-[12px] text-muted")}
                    >
                      <span>{timing?.label ?? p.timing}</span>
                      <ChevronDown className="size-3 text-white/50 transition-transform duration-[220ms] ease-out-quint group-data-[state=open]/timing:[transform:rotate(180deg)]" strokeWidth={1.5} />
                    </DropdownMenu.Trigger>
                  </OptionMenu>
                </span>
                {onRemoveProduct && (
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={t.removeProduct(p.name)}
                    onClick={() => onRemoveProduct(p.id, p)}
                    className={removeButton}
                  >
                    <Trash2 className="size-3.5" strokeWidth={1.5} />
                  </button>
                )}
              </span>
            </div>
          );
        })}
        {discount != null && (
          <div role="row" className={cn(grid, "group/row h-12 items-center [transition:background-color_0.12s_ease] hover:bg-white/4", added.current.has("discount") && enter)}>
            <span role="rowheader" className="block h-5 truncate text-[13px] font-medium leading-5 text-white/90">
              {t.discount}
            </span>
            <span role="cell" className="text-[13px] text-fg-soft">
              {t.discountScope}
            </span>
            <span role="cell" className="flex items-center justify-end gap-[2.3px]">
              <span className="flex h-7 items-center pr-1">
                <PriceInput value={discount} digits={0} label={t.discountPercent} locale={locale} disabled={disabled} onCommit={(n) => setDiscount(Math.min(100, Math.max(0, n)))} />
                <span className="text-[13px] font-medium text-white/90">%</span>
                <span className="ml-[3.5px] text-[12px] text-muted">{t.off}</span>
              </span>
              <button type="button" disabled={disabled} aria-label={t.removeDiscount} onClick={() => setDiscount(null)} className={removeButton}>
                <Trash2 className="size-3.5" strokeWidth={1.5} />
              </button>
            </span>
          </div>
        )}
        {minimum != null && (
          <div role="row" className={cn(grid, "group/row h-12 items-center [transition:background-color_0.12s_ease] hover:bg-white/4", added.current.has("minimum") && enter)}>
            <span role="rowheader" className="block h-5 truncate text-[13px] font-medium leading-5 text-white/90">
              {t.minimum}
            </span>
            <span role="cell" className="text-[13px] text-fg-soft">
              {t.minimumScope}
            </span>
            <span role="cell" className="flex items-center justify-end gap-[2.3px]">
              <span className="flex h-7 items-center pr-1">
                {!symbol.after && <span className="text-[13px] font-medium tabular-nums text-white/90">{symbol.text}</span>}
                <PriceInput value={minimum} label={t.minimumAmount} locale={locale} disabled={disabled} onCommit={(n) => setMinimum(Math.max(0, n))} />
                {symbol.after && <span className="text-[13px] font-medium tabular-nums text-white/90">{symbol.text}</span>}
                <span className="ml-[3.5px] text-[12px] text-muted">{t.minimumWord}</span>
              </span>
              <button type="button" disabled={disabled} aria-label={t.removeMinimum} onClick={() => setMinimum(null)} className={removeButton}>
                <Trash2 className="size-3.5" strokeWidth={1.5} />
              </button>
            </span>
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-center gap-2 px-3.5">
        {catalog ? (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger disabled={disabled} className={cn(actionButton, disabled && "pointer-events-none")}>
              <Plus strokeWidth={1.5} />
              <span>{t.addProduct}</span>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="start" sideOffset={6.5} tabIndex={-1} className={cn(menuContent, "w-[220px]")}>
                {catalog.map((c) => {
                  const rep = repeatOptions.find((o) => o.value === c.repeats);
                  return (
                    <DropdownMenu.Item
                      key={c.id}
                      onSelect={() => onAddProduct?.(c)}
                      className="flex h-[44.8px] cursor-default select-none flex-col items-start justify-center gap-px rounded-[6px] px-[7px] outline-none data-[highlighted]:bg-white/6"
                    >
                      <span className="text-[13px] leading-[18px] text-white/90">{c.name}</span>
                      <span className="text-[12px] leading-4 tabular-nums text-muted">
                        {t.catalogDetail(money(c.price), (rep?.label ?? c.repeats).toLowerCase())}
                      </span>
                    </DropdownMenu.Item>
                  );
                })}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        ) : (
          <button type="button" disabled={disabled} onClick={() => onAddProduct?.()} className={cn(actionButton, disabled && "pointer-events-none")}>
            <Plus strokeWidth={1.5} />
            <span>{t.addProduct}</span>
          </button>
        )}
        <span className="flex-1" />
        <button
          type="button"
          disabled={disabled || discount != null}
          onClick={() => {
            added.current.add("discount");
            onAddDiscount?.();
            if (newDiscount != null) setDiscount(newDiscount);
          }}
          className={cn(actionButton, "gap-[6.43px]", disabled && "pointer-events-none")}
        >
          <BadgePercent strokeWidth={1.5} />
          {t.addDiscount}
        </button>
        <button
          type="button"
          disabled={disabled || minimum != null}
          onClick={() => {
            added.current.add("minimum");
            onAddMinimum?.();
            if (newMinimum != null) setMinimum(newMinimum);
          }}
          className={cn(actionButton, disabled && "pointer-events-none")}
        >
          <MinimumIcon />
          {t.addMinimum}
        </button>
      </div>

      <dl className="m-0 mt-3 flex h-[45px] items-center justify-between border-t border-white/8 px-3.5 @max-[37rem]:h-auto @max-[37rem]:flex-wrap @max-[37rem]:gap-x-4 @max-[37rem]:py-3">
        <div className="flex items-center gap-2">
          <dt className="text-[12px] text-muted">{t.firstInvoice}</dt>
          <dd className="m-0 text-[15px] font-medium tabular-nums text-white">{money(firstInvoice ?? net)}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="text-[12px] text-muted">
            {raised && phaseTotal == null && (
              <em className="mr-2 inline-block h-5 animate-[ui-fade_0.22s_ease_both] rounded-[5px] bg-fill px-1.5 align-middle text-[11.5px] leading-5 not-italic text-fg-soft motion-reduce:animate-none">
                {t.minimumApplies}
              </em>
            )}
            {t.phaseTotal}
          </dt>
          <dd className="m-0 text-[15px] font-medium tabular-nums text-white">{money(phaseTotal ?? (raised ? minimum : net))}</dd>
        </div>
      </dl>
    </section>
  );
}
