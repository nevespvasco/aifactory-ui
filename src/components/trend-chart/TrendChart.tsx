import { useId, useMemo, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type TrendChartType = "line" | "area" | "bar";

export interface TrendPoint {
  /** X-axis label (e.g. `Mar 3`). */
  label: string;
  /** Value in the current period. */
  value: number;
  /** Value in the comparison period (dashed line). */
  previous?: number;
}

export interface TrendRange {
  /** Unique id. */
  id: string;
  /** Toggle label (e.g. `7D`). */
  label: string;
  /** Headline value for the range. */
  total: ReactNode;
  /** Change badge text (e.g. `+16.5%`). */
  delta?: string;
  /** Badge tone; inferred from the sign of `delta` when omitted. */
  deltaTone?: "positive" | "negative" | "neutral";
  /** Data points, oldest first. */
  points: TrendPoint[];
  /** Top of the y axis; defaults to a rounded maximum. */
  yMax?: number;
}

export interface TrendMetric {
  /** Metric name. */
  label: string;
  /** Formatted value. */
  value: ReactNode;
  /** Sparkline values. */
  data: number[];
}

/** Every UI text of the chart that is not a prop of its own (title, range labels and metrics have props). Entries with values are functions. */
export interface TrendChartLabels {
  /** Accessible name of the chart-type toggle. */
  chartType: string;
  /** Accessible name of the range toggle. */
  range: string;
  /** Toggle label of the line type. */
  line: string;
  /** Toggle label of the area type. */
  area: string;
  /** Toggle label of the bar type. */
  bar: string;
  /** Name of the chart in its accessible label when `title` is not text. */
  trend: string;
  /** Word before the comparison value in the tooltip; the value follows it. */
  previous: string;
  /** Accessible name of the chart. Values arrive formatted with `formatValue`. */
  summary: (info: { title: string; points: { label: string; value: string }[] }) => string;
  /** Shown instead of the chart when `ranges` is empty. */
  empty: string;
}

const defaultLabels: TrendChartLabels = {
  chartType: "Chart type",
  range: "Range",
  line: "Line",
  area: "Area",
  bar: "Bar",
  trend: "Trend",
  previous: "prev",
  summary: ({ title, points }) => `${title}: ${points.map((p) => `${p.label} ${p.value}`).join(", ")}`,
  empty: "No data",
};

export interface TrendChartProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "color"> {
  /** Chart title. */
  title: ReactNode;
  /** Ranges, one toggle each. */
  ranges: TrendRange[];
  /** Controlled range id. */
  range?: string;
  /** Initial range id. */
  defaultRange?: string;
  /** Called when the range changes. */
  onRangeChange?: (id: string) => void;
  /** Controlled chart type. */
  type?: TrendChartType;
  /** Initial chart type. */
  defaultType?: TrendChartType;
  /** Called when the chart type changes. */
  onTypeChange?: (type: TrendChartType) => void;
  /** Formats axis and tooltip values. Defaults to whole amounts in `currency`, formatted with `locale`. */
  formatValue?: (n: number) => string;
  /** ISO 4217 code of the default `formatValue`. */
  currency?: string;
  /** BCP 47 locale of the default `formatValue` (defaults to English). */
  locale?: string;
  /** Series colour. */
  color?: string;
  /** Small metric cards under the chart. */
  metrics?: TrendMetric[];
  /** Override any UI text. */
  labels?: Partial<TrendChartLabels>;
  className?: string;
}

const W = 510.5;
const H = 152;
const TYPES: TrendChartType[] = ["line", "area", "bar"];
// api-audit-ignore format the default locale is a single named constant, kept so values render as before
const DEFAULT_LOCALE = "en-US";

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v || 1)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

const itemCls =
  "h-6 rounded-md px-2 text-[0.78125rem] font-medium text-muted transition-colors duration-150 hover:text-fg data-[state=on]:bg-hover data-[state=on]:text-fg";

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const id = useId();
  const w = 158;
  const h = 34;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pts = data.map((v, i) => [(i / Math.max(1, data.length - 1)) * w, 1 + (1 - (v - min) / (max - min || 1)) * (h - 3)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-[0.8125rem] block h-[2.125rem] w-full" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${w} ${h}L0 ${h}Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Spend-over-time chart with line / area / bar modes, a range switch, a previous-period overlay and metric sparklines. */
export function TrendChart({
  title,
  ranges,
  range: rangeProp,
  defaultRange,
  onRangeChange,
  type: typeProp,
  defaultType = "area",
  onTypeChange,
  formatValue: formatValueProp,
  currency = "USD",
  locale = DEFAULT_LOCALE,
  color = "#1b8fef",
  metrics,
  labels: labelOverrides,
  className,
  ...rest
}: TrendChartProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const gid = useId();
  const money = useMemo(
    () => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }),
    [locale, currency],
  );
  const formatValue = formatValueProp ?? ((n: number) => money.format(Math.round(n)));
  const [rangeId, setRangeId] = useControllableState<string | undefined>({
    value: rangeProp,
    defaultValue: defaultRange ?? ranges[0]?.id,
    onChange: (id) => {
      if (id !== undefined) onRangeChange?.(id);
    },
  });
  const [type, setType] = useControllableState<TrendChartType>({ value: typeProp, defaultValue: defaultType, onChange: onTypeChange });
  const [active, setActive] = useState<number | null>(null);
  const cur = ranges.find((r) => r.id === rangeId) ?? ranges[0];
  if (!cur) {
    return (
      <div {...rest} className={cn("@container flex w-full max-w-[36.25rem] flex-col gap-3", className)}>
        <section className="rounded-xl border border-line bg-surface px-4 pb-[0.8125rem] pt-[0.875rem] shadow-card">
          <h3 className="text-[0.8125rem] font-normal leading-5 text-muted">{title}</h3>
          <p className="mt-1.5 text-[0.8125rem] text-subtle">{text.empty}</p>
        </section>
      </div>
    );
  }
  const pts = cur.points;
  const n = pts.length;
  const yMax = cur.yMax ?? niceMax(Math.max(...pts.map((p) => Math.max(p.value, p.previous ?? 0))));
  const isBar = type === "bar";
  const band = W / n;
  const x = (i: number) => (isBar ? band * (i + 0.5) : n > 1 ? (i / (n - 1)) * W : W / 2);
  const y = (v: number) => H - (v / yMax) * H;
  const path = (get: (p: TrendPoint) => number | undefined) =>
    pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(get(p) ?? 0).toFixed(1)}`).join("");
  const line = path((p) => p.value);
  const hasPrev = pts.some((p) => p.previous != null);
  const tone = cur.deltaTone ?? (cur.delta?.trim().startsWith("-") ? "negative" : cur.delta ? "positive" : "neutral");
  const ticks = [yMax, yMax / 2, 0];
  const labelIdx = n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : pts.map((_, i) => i);

  const onKey = (e: KeyboardEvent) => {
    const i = active ?? -1;
    if (e.key === "ArrowRight") setActive(Math.min(n - 1, i + 1));
    else if (e.key === "ArrowLeft") setActive(Math.max(0, i < 0 ? n - 1 : i - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n - 1);
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  };

  const a = active != null ? pts[active] : null;

  return (
    <div {...rest} className={cn("@container flex w-full max-w-[36.25rem] flex-col gap-3", className)}>
      <section className="rounded-xl border border-line bg-surface px-4 pb-[0.8125rem] pt-[0.875rem] shadow-card">
        <div className="flex items-start justify-between @max-[34rem]:flex-wrap @max-[34rem]:gap-y-3">
          <div>
            <h3 className="text-[0.8125rem] font-normal leading-5 text-muted">{title}</h3>
            <p className="mt-1.5 flex items-center gap-2">
              <span className="text-[1.5rem] font-medium leading-7 tabular-nums text-fg">{cur.total}</span>
              {cur.delta && (
                <span
                  className={cn(
                    "flex h-[1.1875rem] items-center rounded-xs px-1.5 text-xs tabular-nums tracking-wide",
                    tone === "positive" && "bg-success-bg text-success",
                    tone === "negative" && "bg-danger-bg text-danger",
                    tone === "neutral" && "bg-hover text-fg-soft",
                  )}
                >
                  {cur.delta}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3 @max-[34rem]:flex-wrap">
            <ToggleGroup.Root
              type="single"
              aria-label={text.chartType}
              value={type}
              onValueChange={(v) => {
                if (!v) return;
                setType(v as TrendChartType);
              }}
              className="flex gap-0.5"
            >
              {TYPES.map((t) => (
                <ToggleGroup.Item key={t} value={t} className={itemCls}>{text[t]}</ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
            {ranges.length > 1 && (
              <ToggleGroup.Root
                type="single"
                aria-label={text.range}
                value={cur.id}
                onValueChange={(v) => {
                  if (!v) return;
                  setRangeId(v);
                  setActive(null);
                }}
                className="flex gap-0.5"
              >
                {ranges.map((r) => (
                  <ToggleGroup.Item key={r.id} value={r.id} className={itemCls}>{r.label}</ToggleGroup.Item>
                ))}
              </ToggleGroup.Root>
            )}
          </div>
        </div>

        <div className="relative mt-[1.5625rem] pl-[2.375rem]">
          {ticks.map((t, i) => (
            <span key={i} className="absolute left-0 -translate-y-1/2 text-[0.71875rem] leading-none tabular-nums text-subtle" style={{ top: (i / 2) * H }}>
              <span className="block w-[1.75rem] text-right">{formatValue(t)}</span>
            </span>
          ))}
          <div
            className="relative rounded-xs"
            style={{ height: H }}
            tabIndex={0}
            role="img"
            aria-label={text.summary({ title: typeof title === "string" ? title : text.trend, points: pts.map((p) => ({ label: p.label, value: formatValue(p.value) })) })}
            onKeyDown={onKey}
            onBlur={() => setActive(null)}
            onPointerLeave={() => setActive(null)}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const f = (e.clientX - r.left) / r.width;
              setActive(Math.max(0, Math.min(n - 1, isBar ? Math.floor(f * n) : Math.round(f * (n - 1)))));
            }}
          >
            <svg key={`${cur.id}-${type}`} viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible" preserveAspectRatio="none" aria-hidden>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={color} stopOpacity="0.24" />
                  <stop offset="1" stopColor={color} stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {ticks.map((_, i) => (
                <line key={i} x1="0" x2={W} y1={(i / 2) * H} y2={(i / 2) * H} stroke="var(--color-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              ))}
              <g className="animate-fade-in">
                {type === "area" && <path d={`${line}L${x(n - 1)} ${H}L${x(0)} ${H}Z`} fill={`url(#${gid})`} />}
                {isBar &&
                  pts.map((p, i) => {
                    const bw = Math.min(40, band * 0.62);
                    return (
                      <rect key={i} x={x(i) - bw / 2} width={bw} y={y(p.value)} height={H - y(p.value)} rx={Math.min(3, bw / 3)} fill={color} opacity={active == null || active === i ? 0.9 : 0.5} />
                    );
                  })}
                {hasPrev && (
                  <path d={path((p) => p.previous)} fill="none" stroke="#7a7f8a" strokeWidth="1" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
                )}
                {!isBar && <path d={line} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
              </g>
            </svg>
            {a && active != null && (
              <>
                <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-line-strong" style={{ left: `${(x(active) / W) * 100}%` }} />
                {!isBar && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute size-[0.4375rem] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-surface"
                    style={{ left: `${(x(active) / W) * 100}%`, top: y(a.value), background: color }}
                  />
                )}
                <div
                  role="status"
                  className={cn(
                    "pointer-events-none absolute top-1 z-10 whitespace-nowrap rounded-md border border-line bg-overlay px-2 py-1.5 text-xs shadow-overlay",
                    x(active) > W / 2 ? "-translate-x-[calc(100%+8px)]" : "translate-x-2",
                  )}
                  style={{ left: `${(x(active) / W) * 100}%` }}
                >
                  <p className="text-subtle">{a.label}</p>
                  <p className="font-medium tabular-nums text-fg">{formatValue(a.value)}</p>
                  {a.previous != null && <p className="tabular-nums text-muted">{`${text.previous} `}{formatValue(a.previous)}</p>}
                </div>
              </>
            )}
          </div>
          <div className="mt-[0.5625rem] flex justify-between text-[0.71875rem] leading-[0.875rem] text-subtle">
            {labelIdx.map((i) => (
              <span key={i}>{pts[i].label}</span>
            ))}
          </div>
        </div>
      </section>

      {metrics && metrics.length > 0 && (
        <div className="grid gap-[0.6875rem]" style={{ gridTemplateColumns: `repeat(${metrics.length}, minmax(0, 1fr))` }}>
          {metrics.map((m) => (
            <section key={m.label} className="h-[7.5rem] rounded-xl border border-line bg-surface px-[0.875rem] pt-[0.625rem] shadow-card @max-[34rem]:h-auto @max-[34rem]:pb-[0.625rem]">
              <h4 className="text-[0.78125rem] font-normal leading-5 text-muted">{m.label}</h4>
              <p className="text-[0.9375rem] font-medium leading-6 tabular-nums text-fg">{m.value}</p>
              <Sparkline data={m.data} color={color} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
