import { useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { ArrowRight, BadgePercent, Calendar, Check, ChevronDown, Plus, Repeat2, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";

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
  /** Disables every control. */
  disabled?: boolean;
}

const menuContent =
  "z-50 min-w-[var(--radix-dropdown-menu-trigger-width)] animate-pop-in rounded-lg border border-line bg-overlay p-1 shadow-overlay";
const menuItem =
  "relative flex h-7 cursor-default select-none items-center justify-between gap-4 rounded-sm px-2 text-[0.8125rem] text-fg-soft outline-none " +
  "data-[highlighted]:bg-hover data-[highlighted]:text-fg";

function OptionMenu({
  value,
  options,
  onChange,
  children,
  align = "start",
}: {
  value: string;
  options: BillingOption[];
  onChange?: (value: string) => void;
  children: ReactNode;
  align?: "start" | "end";
}) {
  return (
    <DropdownMenu.Root>
      {children}
      <DropdownMenu.Portal>
        <DropdownMenu.Content align={align} sideOffset={4} className={menuContent}>
          <DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
            {options.map((o) => (
              <DropdownMenu.RadioItem key={o.value} value={o.value} className={menuItem}>
                {o.label}
                <DropdownMenu.ItemIndicator>
                  <Check className="size-3.5" strokeWidth={1.75} />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const field =
  "flex h-[2.1875rem] w-full items-center justify-between rounded-md border border-[#2d2d2f] bg-surface px-[0.6875rem] text-[0.875rem] text-fg shadow-card " +
  "transition-colors duration-150 ease-out-quint hover:border-[#3a3a3d] hover:bg-[#202022] disabled:pointer-events-none disabled:opacity-45 " +
  "data-[state=open]:border-[#3a3a3d] [&_svg]:size-[0.875rem] [&_svg]:text-[#8f8f91] [&_svg]:stroke-[1.5]";

const inlineTrigger =
  "inline-flex items-center gap-1 rounded-sm text-[#b1b1b3] transition-colors duration-150 ease-out-quint hover:text-fg " +
  "data-[state=open]:text-fg disabled:pointer-events-none disabled:opacity-45";

const actionButton =
  "inline-flex h-[1.9375rem] items-center gap-2 rounded-md border border-[#2a2a2c] bg-surface px-[0.6875rem] text-[0.875rem] font-medium text-fg shadow-button " +
  "transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97] " +
  "disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[0.875rem] [&_svg]:text-[#8f8f91] [&_svg]:stroke-[1.5]";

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
  to: "to",
  name: "Name",
  repeats: "Repeats",
  price: "Price",
  repeatsOf: (product, option) => `${product} repeats: ${option}`,
  timingOf: (product, option) => `${product}: ${option}`,
  removeProduct: (product) => `Remove ${product}`,
  addProduct: "Add product",
  addDiscount: "Add discount",
  addMinimum: "Add minimum",
  firstInvoice: "First invoice",
  phaseTotal: "Phase total",
};

/** Editor for one phase of a billing schedule: dates, line items and totals. */
export function BillingSchedule({
  title,
  phaseName,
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
  disabled,
  className,
  ...rest
}: BillingScheduleProps) {
  const id = useId();
  const t = { ...defaultLabels, ...labels };
  const dateRef = useRef<HTMLInputElement>(null);
  const [dateFocused, setDateFocused] = useState(false);

  // api-audit-ignore format the two literals are the fallback locales used when `locale` is not passed (keeps the original output)
  const money =
    formatMoney ??
    ((n: number) => new Intl.NumberFormat(locale ?? "en-US", { style: "currency", currency, minimumFractionDigits: 2 }).format(n));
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

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("@container w-[37.9375rem] max-w-full overflow-x-auto rounded-xl border border-line bg-surface shadow-card", className)}
      {...rest}
    >
      <div className="px-[0.9375rem] pb-[0.9375rem] pt-[1.125rem]">
        <h3 id={`${id}-title`} className="text-[1rem] font-medium leading-[1.375rem] text-fg">
          {title}
        </h3>
        <p className="mt-[0.1875rem] flex items-center text-[0.875rem] leading-[1.375rem] text-[#b5b5b7] @max-[37rem]:flex-wrap">
          <span className="font-medium text-fg">{phaseName}</span>
          <span aria-hidden className="ml-3 mr-2 text-[#6f6f75]">·</span>
          {dateText}
          <ArrowRight aria-label={t.to} className="mx-2 size-3 text-[#6f6f75]" strokeWidth={1.5} />
          {durationText}
        </p>

        <div className="mt-[0.6875rem] grid grid-cols-2 gap-[0.6875rem]">
          <div>
            <label htmlFor={`${id}-date`} className="block text-[0.8125rem] leading-5 text-[#b6b6b8]">
              {startDateLabel ?? t.startDate}
            </label>
            <div className="relative mt-[0.3125rem]">
              <button
                type="button"
                id={`${id}-date`}
                disabled={disabled}
                onClick={openPicker}
                className={cn(field, dateFocused && "border-[#3a3a3d]")}
              >
                <span className="tabular-nums">{dateText}</span>
                <Calendar />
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
            <label htmlFor={`${id}-duration`} className="block text-[0.8125rem] leading-5 text-[#b6b6b8]">
              {durationLabel ?? t.duration}
            </label>
            <div className="mt-[0.3125rem]">
              <OptionMenu value={duration} options={durationOptions} onChange={onDurationChange}>
                <DropdownMenu.Trigger id={`${id}-duration`} disabled={disabled} className={field}>
                  {durationText}
                  <ChevronDown />
                </DropdownMenu.Trigger>
              </OptionMenu>
            </div>
          </div>
        </div>
      </div>

      <table className="w-full table-fixed border-collapse @max-[37rem]:min-w-[36rem]">
        <thead>
          <tr className="h-[2.1875rem] border-y border-line text-left text-[0.6875rem] font-medium uppercase tracking-[0.06em] text-[#8f8f91]">
            <th scope="col" className="w-[13.25rem] pl-[0.9375rem] font-medium">{t.name}</th>
            <th scope="col" className="font-medium">{t.repeats}</th>
            <th scope="col" className="w-[14.375rem] pr-[3.125rem] text-right font-medium">{t.price}</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => {
            const repeat = repeatOptions.find((o) => o.value === p.repeats);
            const timing = timingOptions.find((o) => o.value === p.timing);
            return (
              <tr key={p.id} className="group h-[4.0625rem] border-b border-line">
                <th scope="row" className="truncate pl-[0.9375rem] text-left text-[0.875rem] font-medium text-fg">
                  {p.name}
                </th>
                <td>
                  <OptionMenu
                    value={p.repeats}
                    options={repeatOptions}
                    onChange={(v) => onProductChange?.(p.id, { repeats: v }, p)}
                  >
                    <DropdownMenu.Trigger
                      disabled={disabled}
                      aria-label={t.repeatsOf(p.name, repeat?.label ?? p.repeats)}
                      className={cn(inlineTrigger, "h-7 gap-1.5 text-[0.875rem]")}
                    >
                      <Repeat2 className="size-[0.875rem] text-[#8f8f91]" strokeWidth={1.5} />
                      {repeat?.label ?? p.repeats}
                      <ChevronDown className="size-[0.6875rem] text-[#8f8f91]" strokeWidth={1.75} />
                    </DropdownMenu.Trigger>
                  </OptionMenu>
                </td>
                <td className="pr-[0.9375rem]">
                  <div className="flex items-center justify-end gap-1">
                    <div className="flex flex-col items-end gap-[0.375rem] pr-[2rem] pt-[0.25rem]">
                      <p className="text-[0.875rem] leading-5 text-fg">
                        <span className="font-medium tabular-nums">{money(p.price)}</span>
                        <span className="ml-1.5 text-[0.8125rem] text-[#909092]">/ {repeat?.unit ?? repeat?.label.toLowerCase()}</span>
                      </p>
                      <OptionMenu
                        align="end"
                        value={p.timing}
                        options={timingOptions}
                        onChange={(v) => onProductChange?.(p.id, { timing: v }, p)}
                      >
                        <DropdownMenu.Trigger
                          disabled={disabled}
                          aria-label={t.timingOf(p.name, timing?.label ?? p.timing)}
                          className={cn(inlineTrigger, "-mr-[1px] gap-2 text-[0.8125rem] leading-5 text-[#939395]")}
                        >
                          {timing?.label ?? p.timing}
                          <ChevronDown className="size-[0.6875rem]" strokeWidth={1.75} />
                        </DropdownMenu.Trigger>
                      </OptionMenu>
                    </div>
                    {onRemoveProduct && (
                      <button
                        type="button"
                        disabled={disabled}
                        aria-label={t.removeProduct(p.name)}
                        onClick={() => onRemoveProduct(p.id, p)}
                        className="absolute -ml-7 inline-flex size-6 translate-x-[calc(100%+4px)] items-center justify-center rounded-sm text-[#8f8f91] opacity-0 transition-[opacity,color,background-color] duration-150 hover:bg-raised hover:text-danger focus-visible:opacity-100 group-hover:opacity-100 disabled:pointer-events-none"
                      >
                        <Trash2 className="size-[0.875rem]" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="flex h-[3.4375rem] items-center gap-2 border-b border-line px-[0.9375rem] @max-[37rem]:h-auto @max-[37rem]:flex-wrap @max-[37rem]:py-2">
        <button type="button" disabled={disabled} onClick={onAddProduct} className={actionButton}>
          <Plus />
          {t.addProduct}
        </button>
        <span className="flex-1" />
        <button type="button" disabled={disabled} onClick={onAddDiscount} className={actionButton}>
          <BadgePercent />
          {t.addDiscount}
        </button>
        <button type="button" disabled={disabled} onClick={onAddMinimum} className={actionButton}>
          <MinimumIcon />
          {t.addMinimum}
        </button>
      </div>

      <dl className="flex h-[3rem] items-center justify-between px-[0.9375rem] @max-[37rem]:h-auto @max-[37rem]:flex-wrap @max-[37rem]:gap-x-4 @max-[37rem]:py-3">
        <div className="flex items-baseline gap-[0.5625rem]">
          <dt className="text-[0.8125rem] text-[#8f8f91]">{t.firstInvoice}</dt>
          <dd className="text-[1.0625rem] font-medium tabular-nums text-fg">{money(firstInvoice ?? sum)}</dd>
        </div>
        <div className="flex items-baseline gap-[0.5625rem]">
          <dt className="text-[0.8125rem] text-[#8f8f91]">{t.phaseTotal}</dt>
          <dd className="text-[1.0625rem] font-medium tabular-nums text-fg">{money(phaseTotal ?? sum)}</dd>
        </div>
      </dl>
    </section>
  );
}
