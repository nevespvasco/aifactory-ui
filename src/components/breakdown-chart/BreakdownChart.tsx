import { useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { Select } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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
  /** Legend / column label (rendered uppercase in the table header). */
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
  /** Accessible summary of the chart; `rows` carries each row's label and total. */
  chart: (title: string, rows: { label: string; total: number }[]) => string;
  /** Accessible name of the breakdown table. */
  table: (title: string) => string;
  /** Accessible name of one bar, e.g. "Backlog: 26 tasks". */
  bar: (label: string, total: number, unit?: string) => string;
  /** Accessible name of the legend group; `name` is `segmentTitle`. */
  legend: (name: string) => string;
  /** Button that shows every hidden segment again. */
  showAll: string;
}

export interface BreakdownChartProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Card title. */
  title: string;
  /** Headline total, top right. Defaults to the sum of the visible values. */
  total?: number;
  /** Unit after the total, e.g. "tasks". */
  unit?: string;
  /** Select controls rendered above the chart. */
  controls?: BreakdownControl[];
  /** Fired when a control's value changes. */
  onControlChange?: (id: string, value: string) => void;
  /** Stack segments, bottom first. */
  segments: BreakdownSegment[];
  /** What the segments are (e.g. "Priority"); names the legend. */
  segmentTitle?: string;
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
  /** Fired when a bar is activated. */
  onRowSelect?: (id: string) => void;
  /** Pinned row (controlled); its bar shows the breakdown popover. `null` pins none. */
  selectedRow?: string | null;
  /** Initially pinned row (uncontrolled). */
  defaultSelectedRow?: string | null;
  /** Fired when a bar click pins or unpins a row. */
  onSelectedRowChange?: (id: string | null) => void;
  /** Ids of the segments hidden through the legend (controlled). */
  hiddenSegments?: string[];
  /** Initially hidden segment ids (uncontrolled). */
  defaultHiddenSegments?: string[];
  /** Fired when the legend hides or shows segments. */
  onHiddenSegmentsChange?: (ids: string[]) => void;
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
  bar: (label, total, unit) => `${label}: ${total}${unit ? ` ${unit}` : ""}`,
  legend: (name) => `${name} – click to show or hide`,
  showAll: "Show all",
};

const CHART_H = 196;
const GROW = "0.52s cubic-bezier(0.22,1,0.36,1)";

const KEYFRAMES =
  "@keyframes ui-breakdown-chart-pop{from{opacity:0}}" +
  "@keyframes ui-breakdown-chart-pill{from{opacity:0;transform:translate(-50%,-50%) scale(.92)}}" +
  "@keyframes ui-breakdown-chart-drop{from{opacity:0;transform:translateY(-4px) scale(.98)}}";

const POPOVER =
  "rounded-lg bg-overlay shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_12%,transparent),0_12px_28px_-10px_rgb(0_0_0/0.6)]";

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
    <div className="flex min-w-0 flex-1 flex-col gap-[5px]">
      <label id={id} className="px-0.5 text-[12px] leading-[15px] text-white/50 light:text-black/60">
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
          className="group flex h-7 w-full items-center justify-between rounded-sm bg-overlay pl-2.5 pr-1.5 text-[13px] font-medium text-white ring-card outline-none transition-[box-shadow] duration-[160ms] hover:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_16%,transparent),0_1px_2px_0_rgb(0_0_0/0.4)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=open]:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_16%,transparent),0_1px_2px_0_rgb(0_0_0/0.4)]"
        >
          <Select.Value />
          <Select.Icon asChild>
            <ChevronDown
              className="size-4 text-white/50 transition-[transform] duration-[220ms] ease-out-quint group-data-[state=open]:[transform:rotate(180deg)]"
              strokeWidth={1.75}
            />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={4}
            className={cn(
              "z-50 w-[var(--radix-select-trigger-width)] p-1 animate-[ui-breakdown-chart-drop_0.18s_cubic-bezier(0.22,1,0.36,1)]",
              POPOVER,
            )}
          >
            <Select.Viewport role={undefined} className="!overflow-visible">
              {control.options.map((o) => (
                <Select.Item
                  key={o.value}
                  value={o.value}
                  className="flex h-7 cursor-default select-none items-center justify-between gap-3 rounded-sm pl-2 pr-1.5 text-[13px] text-white/90 outline-none data-[highlighted]:outline-1 data-[highlighted]:-outline-offset-1 data-[highlighted]:outline-white/12"
                >
                  <Select.ItemText>{o.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check className="size-4 text-[#4fb0fe] light:text-[#005bb0]" strokeWidth={2} />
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

/** Stacked bar chart with a matching breakdown table and a legend that hides segments. */
export function BreakdownChart({
  title,
  total,
  unit,
  controls = [],
  onControlChange,
  segments,
  segmentTitle,
  rows,
  rowHeader = "Status",
  totalHeader = "Total",
  max,
  ticks = 5,
  onRowSelect,
  selectedRow,
  defaultSelectedRow = null,
  onSelectedRowChange,
  hiddenSegments,
  defaultHiddenSegments = [],
  onHiddenSegmentsChange,
  labels: labelOverrides,
  locale = DEFAULT_LOCALE,
  formatNumber,
  className,
  ...rest
}: BreakdownChartProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useControllableState<string | null>({
    value: selectedRow,
    defaultValue: defaultSelectedRow,
    onChange: onSelectedRowChange,
  });
  const [hidden, setHidden] = useControllableState<string[]>({
    value: hiddenSegments,
    defaultValue: defaultHiddenSegments,
    onChange: onHiddenSegmentsChange,
  });
  const active = hovered ?? pinned;
  const shown = segments.map((s) => !hidden.includes(s.id));
  const sums = rows.map((r) => r.values.reduce((a, v, i) => a + (shown[i] ? v : 0), 0));
  const grand = total ?? sums.reduce((a, b) => a + b, 0);
  const top = max ?? niceMax(Math.max(...sums, 1), ticks);
  const tickValues = Array.from({ length: ticks + 1 }, (_, i) => (top / ticks) * (ticks - i));
  const activeIndex = rows.findIndex((r) => r.id === active);
  const activeRow = activeIndex >= 0 ? rows[activeIndex] : undefined;
  const toggle = (id: string) =>
    setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]));

  return (
    <section
      {...rest}
      aria-label={title}
      aria-description={t.chart(title, rows.map((r, i) => ({ label: r.label, total: sums[i]! })))}
      className={cn("@container w-full max-w-[35rem] overflow-hidden rounded-lg bg-surface text-white tabular-nums ring-card", className)}
    >
      <style href="ui-breakdown-chart" precedence="default">{KEYFRAMES}</style>
      <div className="px-4 pt-4">
        <header className="flex items-baseline justify-between">
          <h3 className="text-[15px] font-medium leading-5 text-white">{title}</h3>
          <span className="text-[12px] text-white/50 light:text-black/60">
            <strong className={cn("text-[15px] font-medium leading-5 text-white/90", unit && "mr-1")}>
              {formatNumber ? formatNumber(grand) : grand.toLocaleString(locale)}
            </strong>
            {unit}
          </span>
        </header>
        {controls.length > 0 && (
          <div className="mt-[13px] flex gap-2">
            {controls.map((c) => (
              <ControlSelect key={c.id} control={c} onChange={onControlChange ? (v) => onControlChange(c.id, v) : undefined} />
            ))}
          </div>
        )}

        <div className="relative mr-7 mt-5" style={{ height: CHART_H }}>
          {tickValues.map((v, i) => (
            <span
              key={v}
              className={cn("absolute inset-x-0 h-0 border-t", i === ticks ? "border-white/16" : "border-white/8")}
              style={{ bottom: `${((ticks - i) / ticks) * 100}%` }}
            >
              <span className="absolute left-full top-0 w-7 -translate-y-1/2 text-right text-[11px] leading-[14px] text-white/50 light:text-black/60">
                {v}
              </span>
            </span>
          ))}
          <div className="absolute inset-0 flex gap-1">
            {rows.map((r, ri) => {
              const h = (sums[ri]! / top) * CHART_H;
              const on = active === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-label={t.bar(r.label, sums[ri]!, unit)}
                  aria-pressed={pinned === r.id}
                  onMouseEnter={() => setHovered(r.id)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(r.id)}
                  onBlur={() => setHovered(null)}
                  onClick={() => {
                    setPinned((p) => (p === r.id ? null : r.id));
                    onRowSelect?.(r.id);
                  }}
                  className={cn(
                    "relative min-w-0 flex-1 rounded-sm outline-none transition-opacity duration-200 focus-visible:outline-2 focus-visible:outline-accent",
                    active && !on && "opacity-35",
                  )}
                >
                  <span
                    className={cn("absolute left-1/2 top-0 -ml-1.5 w-3 rounded-[3px] bg-white/5", on ? "opacity-100" : "opacity-0")}
                    style={{ bottom: h, transition: `opacity 0.18s ease, bottom ${GROW}` }}
                  />
                  <span
                    className="absolute bottom-0 left-1/2 -ml-1.5 flex w-3 flex-col-reverse gap-px overflow-hidden rounded-t-[3px]"
                    style={{ height: h, transition: `height ${GROW}` }}
                  >
                    {r.values.map((v, si) =>
                      v > 0 && shown[si] ? (
                        <span key={segments[si]?.id ?? si} style={{ flexGrow: v, flexBasis: 0, background: segments[si]?.color }} />
                      ) : null,
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          {activeRow && (
            <div
              role="status"
              key={activeRow.id}
              className={cn(
                "pointer-events-none absolute top-0 z-10 w-38 px-2.5 pb-2 pt-2 animate-[ui-breakdown-chart-pop_0.16s_cubic-bezier(0.22,1,0.36,1)]",
                POPOVER,
              )}
              style={
                activeIndex < rows.length / 2
                  ? { left: `calc(${((activeIndex + 0.5) / rows.length) * 100}% + 18px)` }
                  : { right: `calc(${(1 - (activeIndex + 0.5) / rows.length) * 100}% + 18px)` }
              }
            >
              <div className="flex h-4 items-center gap-1.5 text-[13px] font-medium leading-4 text-white [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]">
                {activeRow.icon}
                <span className="min-w-0 truncate">{activeRow.label}</span>
                <strong className="ml-auto font-medium">{sums[activeIndex]}</strong>
              </div>
              <ul className="mt-1.5 border-t border-white/8 pt-1">
                {activeRow.values
                  .map((v, si) => ({ v, si }))
                  .filter(({ v, si }) => v > 0 && shown[si])
                  .sort((a, b) => b.v - a.v)
                  .map(({ v, si }) => (
                    <li key={segments[si]?.id ?? si} className="flex h-5 items-center gap-2 text-[12px] text-white/62">
                      <span className="size-2 shrink-0 rounded-[2px]" style={{ background: segments[si]?.color }} />
                      <span className="min-w-0 truncate">{segments[si]?.label}</span>
                      <span className="ml-auto text-white/90">{v}</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
        <div className="mb-2.5 mr-7 mt-2 flex gap-1" aria-hidden>
          {rows.map((r) => (
            <div key={r.id} className="relative flex h-6 min-w-0 flex-1 items-center justify-center text-white/50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]">
              {active === r.id ? (
                <span className="absolute left-1/2 top-1/2 flex h-6 items-center gap-1.5 whitespace-nowrap rounded-sm bg-overlay pl-1.5 pr-2 text-[12px] font-medium text-white/90 ring-card [transform:translate(-50%,-50%)] animate-[ui-breakdown-chart-pill_0.2s_cubic-bezier(0.22,1,0.36,1)]">
                  {r.icon}
                  <span>{r.label}</span>
                </span>
              ) : (
                r.icon
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border-t border-white/8">
        <table aria-label={t.table(title)} className="w-full border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr className="text-[10px] font-medium uppercase tracking-[0.5px] text-white/50 light:text-black/60">
              <th scope="col" className="h-8 bg-surface pl-4 pr-2.5 text-left font-medium">
                {rowHeader}
              </th>
              <th scope="col" className="w-px whitespace-nowrap bg-surface pl-[10.5px] pr-2.5 text-right font-medium">
                {totalHeader}
              </th>
              {segments.map((s, si) => (
                <th
                  scope="col"
                  key={s.id}
                  className={cn(
                    "w-px whitespace-nowrap bg-surface pl-[10.5px] text-right font-medium",
                    si === segments.length - 1 ? "pr-4" : "pr-2.5",
                    !shown[si] && "opacity-35",
                  )}
                >
                  <span className="mr-1.5 inline-block size-2 rounded-[2px] align-[-0.5px]" style={{ background: s.color }} />
                  <span>{s.label}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => {
              const cell = cn(
                "h-9 border-t border-white/8 bg-surface",
                active === r.id && "bg-[linear-gradient(color-mix(in_srgb,var(--color-white)_4%,transparent),color-mix(in_srgb,var(--color-white)_4%,transparent))]",
              );
              return (
                <tr key={r.id}>
                  <th scope="row" className={cn(cell, "pl-4 pr-2.5 pt-[7.5px] text-left align-top font-normal text-white/90")}>
                    <span className="flex h-4 min-w-0 leading-4 items-center gap-2 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5] [&_svg]:text-white/50">
                      {r.icon}
                      <span className="truncate">{r.label}</span>
                    </span>
                  </th>
                  <td className={cn(cell, "pl-[10.5px] pr-2.5 text-right text-white/90")}>{sums[ri]}</td>
                  {r.values.map((v, si) => (
                    <td
                      key={segments[si]?.id ?? si}
                      className={cn(
                        cell,
                        "pl-[10.5px] text-right text-white/62",
                        si === segments.length - 1 ? "pr-4" : "pr-2.5",
                        !shown[si] && "opacity-35",
                      )}
                    >
                      {v}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-white/8 p-2">
        <div role="group" aria-label={t.legend(segmentTitle ?? rowHeader)} className="flex flex-wrap gap-0.5">
          {segments.map((s, si) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={shown[si]}
              onClick={() => toggle(s.id)}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-sm px-2 text-[12px] font-medium text-white/62 outline-none [transition:color_0.14s_ease,background-color_0.14s_ease,border-color_0.14s_ease,opacity_0.16s_ease] hover:bg-white/4 hover:text-white/90 focus-visible:outline-2 focus-visible:outline-accent",
                !shown[si] && "opacity-45",
              )}
            >
              <span className="size-2 rounded-[2px]" style={{ background: s.color }} />
              <span>{s.label}</span>
            </button>
          ))}
        </div>
        {hidden.length > 0 && (
          <button
            type="button"
            onClick={() => setHidden([])}
            className="flex h-7 shrink-0 items-center rounded-sm px-3 text-[12px] font-medium text-white/62 outline-none transition-colors hover:bg-white/4 hover:text-white/90 focus-visible:outline-2 focus-visible:outline-accent animate-[ui-breakdown-chart-pop_0.16s_cubic-bezier(0.22,1,0.36,1)]"
          >
            {t.showAll}
          </button>
        )}
      </footer>
    </section>
  );
}
