import { useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { Select } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface BreakdownOption {
  /** Option value. */
  value: string;
  /** Visible label. */
  label: string;
}

export interface BreakdownControl {
  /** Stable id, passed back to `onControlChange`. */
  id: string;
  /** Small label above the select (e.g. "Measure"). */
  label: string;
  /** Selected value (controlled) or initial value. */
  value: string;
  /** Available options. */
  options: BreakdownOption[];
}

export interface BreakdownSegment {
  /** Stable id. */
  id: string;
  /** Legend / column label (rendered uppercase). */
  label: string;
  /** CSS colour of the stacked bar segment and legend swatch. */
  color: string;
}

export interface BreakdownRow {
  /** Stable id. */
  id: string;
  /** Row label, e.g. "Backlog". */
  label: string;
  /** Icon shown under the bar and before the label. */
  icon?: ReactNode;
  /** One value per segment, in `segments` order (bottom of the stack first). */
  values: number[];
}

/** Every piece of UI text, so the chart can be translated. */
export interface BreakdownChartLabels {
  /** Accessible name of the chart image; `rows` carries each row's label and total. */
  chart: (title: string, rows: { label: string; total: number }[]) => string;
  /** Accessible name of the breakdown table. */
  table: (title: string) => string;
}

export interface BreakdownChartProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Card title. */
  title: string;
  /** Headline total, top right. Defaults to the sum of all values. */
  total?: number;
  /** Unit after the total, e.g. "tasks". */
  unit?: string;
  /** Select controls rendered above the chart. */
  controls?: BreakdownControl[];
  /** Fired when a control's value changes. */
  onControlChange?: (id: string, value: string) => void;
  /** Stack segments, bottom first. */
  segments: BreakdownSegment[];
  /** One bar + table row per entry. */
  rows: BreakdownRow[];
  /** Header of the first table column. */
  rowHeader?: string;
  /** Header of the totals column. */
  totalHeader?: string;
  /** Upper bound of the y axis. Defaults to a rounded maximum. */
  max?: number;
  /** Number of y-axis intervals. */
  ticks?: number;
  /** Fired when a row or bar is activated. */
  onRowSelect?: (id: string) => void;
  /** Override any UI text. */
  labels?: Partial<BreakdownChartLabels>;
  /** BCP-47 locale for the headline total (defaults to English). */
  locale?: string;
  /** Formats the headline total; overrides `locale`. */
  formatNumber?: (n: number) => string;
}

// api-audit-ignore format the default locale is a single named constant, kept so the headline total renders as before
const DEFAULT_LOCALE = "en-US";

const defaultLabels: BreakdownChartLabels = {
  chart: (title, rows) => `${title}: ${rows.map((r) => `${r.label} ${r.total}`).join(", ")}`,
  table: (title) => `${title} breakdown`,
};

const CHART_H = 196;

function niceMax(v: number, ticks: number) {
  const raw = v / ticks;
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-9)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  return step * ticks;
}

function ControlSelect({
  control,
  onChange,
}: {
  control: BreakdownControl;
  onChange?: (value: string) => void;
}) {
  const id = useId();
  const [value, setValue] = useState(control.value);
  const current = control.options.some((o) => o.value === control.value) ? control.value : value;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[0.1875rem]">
      <label id={id} className="px-0.5 text-[0.75rem] leading-4 text-muted">
        {control.label}
      </label>
      <Select.Root
        value={onChange ? current : value}
        onValueChange={(v) => {
          setValue(v);
          onChange?.(v);
        }}
      >
        <Select.Trigger
          aria-labelledby={id}
          className="group flex h-7 w-full items-center justify-between rounded-sm bg-[#232325] pl-2.5 pr-1.5 text-[0.8125rem] font-medium text-fg shadow-[inset_0_0_0_1px_rgb(255_255_255/0.03)] transition-colors duration-150 hover:bg-hover data-[state=open]:bg-hover"
        >
          <Select.Value />
          <Select.Icon>
            <ChevronDown className="size-3.5 text-muted transition-transform duration-200 ease-out-quint group-data-[state=open]:rotate-180" strokeWidth={1.75} />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={4}
            className="z-50 min-w-[var(--radix-select-trigger-width)] animate-pop-in rounded-md border border-line bg-overlay p-1 shadow-overlay"
          >
            <Select.Viewport>
              {control.options.map((o) => (
                <Select.Item
                  key={o.value}
                  value={o.value}
                  className="flex h-7 cursor-default select-none items-center justify-between gap-3 rounded-sm px-2 text-[0.8125rem] text-fg-soft outline-none data-[highlighted]:bg-hover data-[highlighted]:text-fg"
                >
                  <Select.ItemText>{o.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check className="size-3.5" strokeWidth={2} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}

/** Stacked bar chart with a matching breakdown table. */
export function BreakdownChart({
  title,
  total,
  unit,
  controls = [],
  onControlChange,
  segments,
  rows,
  rowHeader = "Status",
  totalHeader = "Total",
  max,
  ticks = 5,
  onRowSelect,
  labels: labelOverrides,
  locale = DEFAULT_LOCALE,
  formatNumber,
  className,
  ...rest
}: BreakdownChartProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [active, setActive] = useState<string | null>(null);
  const sums = rows.map((r) => r.values.reduce((a, b) => a + b, 0));
  const grand = total ?? sums.reduce((a, b) => a + b, 0);
  const top = max ?? niceMax(Math.max(...sums, 1), ticks);
  const tickValues = Array.from({ length: ticks + 1 }, (_, i) => (top / ticks) * (ticks - i));
  const grid = `minmax(108px,1fr) max-content repeat(${segments.length}, max-content)`;

  return (
    <section
      {...rest}
      aria-label={title}
      className={cn("@container w-full max-w-[35rem] overflow-x-auto overflow-y-hidden rounded-lg border border-line bg-[#1c1c1e] text-fg", className)}
    >
      <div className="px-4 pt-4">
        <header className="flex items-baseline justify-between">
          <h3 className="text-[0.9375rem] font-medium leading-5">{title}</h3>
          <p className="text-[0.9375rem] font-medium leading-5 tabular-nums">
            {formatNumber ? formatNumber(grand) : grand.toLocaleString(locale)}
            {unit && <span className="ml-1 text-[0.75rem] font-normal text-muted">{unit}</span>}
          </p>
        </header>
        {controls.length > 0 && (
          <div className="mt-3.5 flex gap-2">
            {controls.map((c) => (
              <ControlSelect key={c.id} control={c} onChange={onControlChange ? (v) => onControlChange(c.id, v) : undefined} />
            ))}
          </div>
        )}

        {/* Chart */}
        <div className="mt-5 flex" role="img" aria-label={t.chart(title, rows.map((r, i) => ({ label: r.label, total: sums[i]! })))}>
          <div className="relative min-w-0 flex-1" style={{ height: CHART_H }}>
            {tickValues.map((t, i) => (
              <div
                key={t}
                className={cn("absolute inset-x-0 h-px", i === ticks ? "bg-line-strong" : "bg-line")}
                style={{ top: (i / ticks) * CHART_H }}
              />
            ))}
            <div className="absolute inset-0 flex">
              {rows.map((r, ri) => (
                <div
                  key={r.id}
                  className="flex flex-1 items-end justify-center"
                  onMouseEnter={() => setActive(r.id)}
                  onMouseLeave={() => setActive(null)}
                >
                  <div
                    className={cn(
                      "flex w-3 flex-col-reverse gap-px overflow-hidden rounded-t-[0.1875rem] transition-[height,opacity] duration-500 ease-out-quint",
                      active && active !== r.id && "opacity-40",
                    )}
                    style={{ height: (sums[ri] / top) * CHART_H }}
                  >
                    {r.values.map((v, si) =>
                      v > 0 ? (
                        <span key={segments[si]?.id ?? si} style={{ flexGrow: v, flexBasis: 0, background: segments[si]?.color }} />
                      ) : null,
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative w-6 shrink-0 text-right text-[0.6875rem] leading-none text-subtle tabular-nums" style={{ height: CHART_H }}>
            {tickValues.map((t, i) => (
              <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: (i / ticks) * CHART_H }}>
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="flex pr-6" aria-hidden>
          {rows.map((r) => (
            <div
              key={r.id}
              className={cn(
                "flex h-10 flex-1 items-center justify-center text-fg-soft transition-opacity duration-150 [&_svg]:size-[0.875rem] [&_svg]:stroke-[1.6]",
                active && active !== r.id && "opacity-40",
              )}
            >
              {r.icon}
            </div>
          ))}
        </div>
      </div>

      {/* Table */}
      <div role="table" aria-label={t.table(title)} className="grid gap-x-5 border-t border-line @max-[34rem]:w-max @max-[34rem]:min-w-full" style={{ gridTemplateColumns: grid }}>
        <div role="row" className="col-span-full grid h-8 grid-cols-subgrid items-center px-4 text-[0.625rem] font-medium uppercase tracking-[0.04em] text-muted">
          <span role="columnheader">{rowHeader}</span>
          <span role="columnheader" className="text-right">{totalHeader}</span>
          {segments.map((s) => (
            <span role="columnheader" key={s.id} className="flex items-center justify-end gap-1.5">
              <span className="size-2 rounded-[0.125rem]" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
        <div role="rowgroup" className="contents">
          {rows.map((r, ri) => (
            <div
              role="row"
              key={r.id}
              tabIndex={0}
              onMouseEnter={() => setActive(r.id)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(r.id)}
              onBlur={() => setActive(null)}
              onClick={() => onRowSelect?.(r.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onRowSelect?.(r.id);
                }
              }}
              className={cn(
                "col-span-full grid h-9 grid-cols-subgrid items-center border-t border-line px-4 text-[0.875rem] text-fg-soft outline-none transition-colors duration-150 focus-visible:bg-raised",
                active === r.id && "bg-[#222224]",
              )}
            >
              <span role="cell" className="flex min-w-0 items-center gap-2.5 [&_svg]:size-[0.875rem] [&_svg]:shrink-0 [&_svg]:stroke-[1.6]">
                {r.icon}
                <span className="truncate">{r.label}</span>
              </span>
              <span role="cell" className="text-right text-fg tabular-nums">{sums[ri]}</span>
              {r.values.map((v, si) => (
                <span role="cell" key={segments[si]?.id ?? si} className="text-right tabular-nums text-muted">
                  {v}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
