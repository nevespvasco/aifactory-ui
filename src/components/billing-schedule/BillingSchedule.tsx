import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { ArrowRight, BadgePercent, Calendar, Check, ChevronDown, Plus, Repeat2, Trash2 } from "lucide-react";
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
  /** Accessible name of the arrow between the start date and the duration. */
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
  /** "Add product" button. */
  onAddProduct?: () => void;
  /** "Add discount" button. */
  onAddDiscount?: () => void;
  /** "Add minimum" button. */
  onAddMinimum?: () => void;
  /** Amount of the first invoice. Defaults to the sum of all product prices. */
  firstInvoice?: number;
  /** Total for the phase. Defaults to the sum of all product prices. */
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
          className={cn(menuContent, wide ? "w-[180px]" : "w-[calc(var(--radix-dropdown-menu-trigger-width)/1.08)]")}
        >
          <DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
            {options.map((o) => (
              <DropdownMenu.RadioItem key={o.value} value={o.value} className={menuItem}>
                {o.label}
                <DropdownMenu.ItemIndicator>
                  <Check className="size-4 text-[#4d8dff]" strokeWidth={1.5} />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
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
  "inline-flex h-7 items-center gap-[5.5px] rounded-[6px] bg-surface pl-2 pr-2.5 text-[13px] font-medium text-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 " +
  ringHover +
  " [&_svg]:size-4 [&_svg]:text-white/50";

const hoverBg =
  "[transition:background-color_0.12s_ease] hover:bg-white/8 data-[state=open]:bg-white/8 disabled:pointer-events-none disabled:opacity-45";
const hoverFill =
  "[transition:background-color_0.12s_ease,color_0.12s_ease] hover:bg-white/8 hover:text-white/90 data-[state=open]:bg-white/8 data-[state=open]:text-white/90 disabled:pointer-events-none disabled:opacity-45";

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
};

function PriceInput({
  value,
  label,
  locale,
  disabled,
  onCommit,
}: {
  value: number;
  label: string;
  locale?: string;
  disabled?: boolean;
  onCommit?: (price: number) => void;
}) {
  const format = (n: number) => new Intl.NumberFormat(locale ?? "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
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
  const dateRef = useRef<HTMLInputElement>(null);
  const [dateFocused, setDateFocused] = useState(false);
  const [name, setName] = useControllableState<string>({
    value: onPhaseNameChange ? phaseName : undefined,
    defaultValue: phaseName,
    onChange: onPhaseNameChange,
  });
  const initialIds = useRef(new Set(products.map((p) => p.id)));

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

  const openPicker = () => {
    const el = dateRef.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  };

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
          <span aria-hidden className="text-faint">·</span>
          <span>{dateText}</span>
          <ArrowRight aria-label={t.to} className="size-3.5 text-faint" strokeWidth={1.5} />
          <span key={durationText} className={cn(demo && "animate-[ui-fade_0.26s_ease_both] motion-reduce:animate-none")}>{durationText}</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-2.5">
          <div>
            <label htmlFor={`${id}-date`} className="block text-[12px] leading-[15px] text-fg-soft">
              {startDateLabel ?? t.startDate}
            </label>
            <div className="relative mt-[7px]">
              <button
                type="button"
                id={`${id}-date`}
                disabled={disabled}
                onClick={openPicker}
                className={cn(field, dateFocused && "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.18),0_1px_2px_0_rgb(0_0_0/0.4)]!")}
              >
                <span className="tabular-nums">{dateText}</span>
                <Calendar strokeWidth={1.5} />
              </button>
              <input
                ref={dateRef}
                type="date"
                tabIndex={-1}
                aria-hidden
                value={startDate}
                disabled={disabled}
                onFocus={() => setDateFocused(true)}
                onBlur={() => setDateFocused(false)}
                onChange={(e) => e.target.value && onStartDateChange?.(e.target.value)}
                className="pointer-events-none absolute inset-0 size-full opacity-0"
              />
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
                      <Repeat2 className="size-3.5 text-white/50" strokeWidth={1.5} />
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
                    className="grid size-7 place-items-center rounded-[6px] text-white/50 opacity-0 [transition:opacity_0.12s_ease,color_0.12s_ease,background-color_0.12s_ease] hover:bg-white/4 hover:text-white/90 focus-visible:opacity-100 group-hover/row:opacity-100 group-has-[[data-state=open]]/row:opacity-100 disabled:pointer-events-none"
                  >
                    <Trash2 className="size-3.5" strokeWidth={1.5} />
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-center gap-2 px-3.5">
        <button type="button" disabled={disabled} onClick={onAddProduct} className={actionButton}>
          <Plus strokeWidth={1.5} />
          <span>{t.addProduct}</span>
        </button>
        <span className="flex-1" />
        <button type="button" disabled={disabled} onClick={onAddDiscount} className={actionButton}>
          <BadgePercent strokeWidth={1.5} />
          {t.addDiscount}
        </button>
        <button type="button" disabled={disabled} onClick={onAddMinimum} className={actionButton}>
          <MinimumIcon />
          {t.addMinimum}
        </button>
      </div>

      <dl className="m-0 mt-3 flex h-[45px] items-center justify-between border-t border-white/8 px-3.5 @max-[37rem]:h-auto @max-[37rem]:flex-wrap @max-[37rem]:gap-x-4 @max-[37rem]:py-3">
        <div className="flex items-center gap-2">
          <dt className="text-[12px] text-muted">{t.firstInvoice}</dt>
          <dd className="m-0 text-[15px] font-medium tabular-nums text-white">{money(firstInvoice ?? sum)}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="text-[12px] text-muted">{t.phaseTotal}</dt>
          <dd className="m-0 text-[15px] font-medium tabular-nums text-white">{money(phaseTotal ?? sum)}</dd>
        </div>
      </dl>
    </section>
  );
}
