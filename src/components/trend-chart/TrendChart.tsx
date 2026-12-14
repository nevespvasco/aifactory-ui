import {
  useEffect,
  useLayoutEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type TrendChartType = "line" | "area" | "bar";

export interface TrendPoint {
  /** X-axis label (e.g. `Mar 3`). */
  label: string;
  /** Heading of the tooltip (e.g. `Fri, Mar 6`); defaults to `label`. */
  fullLabel?: string;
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
  /** Metric cards of this range (replace `metrics` while the range is selected). */
  metrics?: TrendMetric[];
}

export interface TrendMetric {
  /** Metric name. */
  label: string;
  /** Formatted value. */
  value: ReactNode;
  /** Sparkline values, one per point of the range. */
  data: number[];
  /** Formats one sparkline value for its tooltip. Defaults to `String`. */
  format?: (n: number) => string;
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
  /** @deprecated Use `lastPeriod`. */
  previous: string;
  /** Tooltip row of the current period. */
  thisPeriod: string;
  /** Tooltip row of the comparison period. */
  lastPeriod: string;
  /** Accessible name of a chart (the main one and each metric's sparkline). */
  group: (name: string) => string;
  /** Accessible description of the main chart. Values arrive formatted with `formatValue`. */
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
  thisPeriod: "This period",
  lastPeriod: "Last period",
  group: (name) => `${name} per day – use the arrow keys to read the values`,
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
  /** Controlled index of the point shown in the tooltips (`null` for none). */
  activeIndex?: number | null;
  /** Called when the hovered or keyboard-selected point changes. */
  onActiveIndexChange?: (index: number | null) => void;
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
  /** Draw the series left to right once the chart has been laid out, instead of showing them at once. */
  intro?: boolean;
  /** Override any UI text. */
  labels?: Partial<TrendChartLabels>;
  className?: string;
}

const W = 509.5;
const H = 152;
const SW = 157.5;
const SH = 40;
const TYPES: TrendChartType[] = ["line", "area", "bar"];
const QUINT = "cubic-bezier(0.22,1,0.36,1)";
// api-audit-ignore format the default locale is a single named constant, kept so values render as before
const DEFAULT_LOCALE = "en-US";

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v || 1)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (from: number, key: string) => {
    const last = options.length - 1;
    const next = key === "ArrowRight" || key === "ArrowDown" ? (from + 1) % options.length : key === "ArrowLeft" || key === "ArrowUp" ? (from + last) % options.length : key === "Home" ? 0 : key === "End" ? last : -1;
    if (next < 0) return false;
    buttons.current[next]?.focus();
    onChange(options[next].value);
    return true;
  };
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5">
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            buttons.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            if (move(i, e.key)) e.preventDefault();
          }}
          className="h-6 rounded-[6px] px-2 text-xs font-medium text-white/62 [background-position:0px_0px] hover:text-white/90 aria-checked:bg-white/10 light:aria-checked:bg-white/6 aria-checked:text-white/90 aria-checked:[background-position:0%_0%]"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const HIDDEN_CLIP = "inset(-10% 100% -10% 0px)";
const SHOWN_CLIP = "inset(-10% -2% -10% 0px)";

/** Mounts the series after a beat when `intro` is on, then lets the clip-path reveal run. */
function useDraw(intro: boolean) {
  const [ready, setReady] = useState(!intro);
  const [drawn, setDrawn] = useState(!intro);
  useEffect(() => {
    if (!intro) return;
    const mount = setTimeout(() => setReady(true), 300);
    return () => clearTimeout(mount);
  }, [intro]);
  useEffect(() => {
    if (!intro || !ready) return;
    const draw = setTimeout(() => setDrawn(true), 20);
    return () => clearTimeout(draw);
  }, [intro, ready]);
  const style: CSSProperties = intro ? { clipPath: drawn ? SHOWN_CLIP : HIDDEN_CLIP, transition: `clip-path 1.1s ${QUINT}` } : {};
  return { ready, style };
}

interface ChartHandlers {
  onKeyDown: (e: KeyboardEvent) => void;
  onBlur: () => void;
  onPointerLeave: () => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
}

function useHandlers(n: number, bar: boolean, active: number | null, setActive: (i: number | null) => void): ChartHandlers {
  return {
    onKeyDown: (e) => {
      const i = active ?? -1;
      if (e.key === "ArrowRight") setActive(Math.min(n - 1, i + 1));
      else if (e.key === "ArrowLeft") setActive(Math.max(0, i < 0 ? n - 1 : i - 1));
      else if (e.key === "Home") setActive(0);
      else if (e.key === "End") setActive(n - 1);
      else if (e.key === "Escape") setActive(null);
      else return;
      e.preventDefault();
    },
    onBlur: () => setActive(null),
    onPointerLeave: () => setActive(null),
    onPointerMove: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      const f = (e.clientX - r.left) / r.width;
      setActive(Math.max(0, Math.min(n - 1, bar ? Math.floor(f * n) : Math.round(f * (n - 1)))));
    },
  };
}

const overlayMove = "[transition:left_0.09s_ease-out,top_0.09s_ease-out]";

function Sparkline({
  metric,
  labels,
  groupLabel,
  color,
  active,
  setActive,
  intro,
}: {
  metric: TrendMetric;
  labels: string[];
  groupLabel: string;
  color: string;
  active: number | null;
  setActive: (i: number | null) => void;
  intro: boolean;
}) {
  const id = useId();
  const { ready, style } = useDraw(intro);
  const data = metric.data;
  const n = data.length;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pt = (i: number) => [(n > 1 ? i / (n - 1) : 0.5) * SW, 4 + (1 - (data[i] - min) / (max - min || 1)) * (SH - 8)] as const;
  const line = data.map((_, i) => `${i ? "L" : "M"}${pt(i)[0].toFixed(1)} ${pt(i)[1].toFixed(1)}`).join("");
  const handlers = useHandlers(n, false, active, setActive);
  const shown = Math.min(active ?? 0, n - 1);
  const [sx, sy] = pt(Math.max(0, shown));
  const lastShown = useRef<number | null>(null);
  if (active !== null) lastShown.current = shown;
  const tipRef = useRef<HTMLDivElement>(null);
  const [tipShift, setTipShift] = useState(8);
  useLayoutEffect(() => {
    const el = tipRef.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    setTipShift(Math.min(8, parent.clientWidth - (sx / SW) * parent.clientWidth - el.offsetWidth));
  }, [sx, shown, lastShown.current, ready]);
  const format = metric.format ?? String;
  const on = active !== null;
  return (
    <div className="relative mt-3 h-10" role="group" tabIndex={0} aria-label={groupLabel} {...handlers}>
      {ready && (
        <svg viewBox={`0 0 ${SW} ${SH}`} className="absolute inset-0 size-full" preserveAspectRatio="none" aria-hidden style={style}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.22" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line}L${SW} ${SH}L0 ${SH}Z`} fill={`url(#${id})`} />
          <path d={line} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      {ready && (
        <div className="pointer-events-none absolute inset-0 transition-opacity duration-[140ms]" style={{ opacity: on ? 1 : 0 }}>
          <span
            aria-hidden
            className={cn("absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-[50%] shadow-[0_0_0_1.5px_var(--color-surface)]", overlayMove)}
            style={{ left: `${(sx / SW) * 100}%`, top: `${(sy / SH) * 100}%`, background: color }}
          />
          <div
            ref={tipRef}
            role="status"
            className="absolute flex h-5 items-center gap-1.5 whitespace-nowrap rounded-[5px] bg-white/92 px-[7px] text-[11px] leading-4"
            style={{
              left: `${(sx / SW) * 100}%`,
              top: `${(sy / SH) * 100}%`,
              opacity: on ? 1 : 0,
              transform: on ? `translate(${tipShift}px, -50%) scale(1)` : "translate(8px, -50%) scale(0.96)",
              transition: `left 0.09s ease-out, top 0.09s ease-out, transform 0.18s ${QUINT}, opacity 0.14s ease`,
            }}
          >
            {lastShown.current !== null && (
              <>
                <b className="font-medium text-[#111]">{format(data[lastShown.current] ?? 0)}</b>
                <span className="text-[#111]/65">{labels[lastShown.current]}</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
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
  activeIndex,
  onActiveIndexChange,
  formatValue: formatValueProp,
  currency = "USD",
  locale = DEFAULT_LOCALE,
  color = "#0190fe",
  metrics,
  intro = false,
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
  const [active, setActive] = useControllableState<number | null>({ value: activeIndex, defaultValue: null, onChange: onActiveIndexChange });
  const draw = useDraw(intro);
  const cur = ranges.find((r) => r.id === rangeId) ?? ranges[0];
  const pts = cur?.points ?? [];
  const n = pts.length;
  const isBar = type === "bar";
  const handlers = useHandlers(n, isBar, active, setActive);
  if (!cur) {
    return (
      <div {...rest} className={cn("@container flex w-full max-w-[36.25rem] flex-col gap-3 tabular-nums", className)}>
        <section className="rounded-[10px] bg-surface px-4 pb-3 pt-3.5 ring-card">
          <h3 className="text-[0.8125rem] font-medium leading-5 text-white/62">{title}</h3>
          <p className="mt-1.5 text-[0.8125rem] text-white/45">{text.empty}</p>
        </section>
      </div>
    );
  }
  const yMax = cur.yMax ?? niceMax(Math.max(...pts.map((p) => Math.max(p.value, p.previous ?? 0))));
  const band = W / n;
  const x = (i: number) => (isBar ? band * (i + 0.5) : n > 1 ? (i / (n - 1)) * W : W / 2);
  const y = (v: number) => H - (v / yMax) * H;
  const path = (get: (p: TrendPoint) => number | undefined) =>
    pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(get(p) ?? 0).toFixed(1)}`).join("");
  const line = path((p) => p.value);
  const hasPrev = pts.some((p) => p.previous != null);
  const tone = cur.deltaTone ?? (cur.delta?.trim().startsWith("-") ? "negative" : cur.delta ? "positive" : "neutral");
  const ticks = [yMax, yMax / 2, 0];
  const labelIdx = n > 2 ? [0, Math.round((n - 1) / 2), n - 1] : pts.map((_, i) => i);
  const shown = Math.min(active ?? 0, n - 1);
  const a = pts[shown];
  const on = active !== null;
  const titleText = typeof title === "string" ? title : text.trend;
  const cards = cur.metrics ?? metrics ?? [];
  const flip = x(shown) > W / 2;
  const pairLeft = (i: number) => `${((band * (i + 0.5) - 17) / W) * 100}%`;

  return (
    <div {...rest} className={cn("@container flex w-full max-w-[36.25rem] flex-col gap-3 tabular-nums", className)}>
      <section className="rounded-[10px] bg-surface px-4 pb-3 pt-3.5 ring-card">
        <div className="flex items-start justify-between @max-[34rem]:flex-wrap @max-[34rem]:gap-y-3">
          <div>
            <h3 className="text-[0.8125rem] font-medium leading-5 text-white/62">{title}</h3>
            <p className="mt-0.5 flex items-center gap-2 text-2xl font-medium leading-8 tracking-[-0.5px] text-white">
              {cur.total}
              {cur.delta && (
                <span
                  className={cn(
                    "flex h-5 items-center rounded-[5px] px-1.5 text-xs font-medium tracking-normal",
                    tone === "positive" && "bg-[#7dcf9f]/[0.14] text-[#5fc88a] light:text-[#1e8a4f]",
                    tone === "negative" && "bg-danger/[0.14] text-danger",
                    tone === "neutral" && "bg-white/8 text-white/62",
                  )}
                >
                  {cur.delta}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 @max-[34rem]:flex-wrap">
            <Segmented
              label={text.chartType}
              value={type}
              options={TYPES.map((t) => ({ value: t, label: text[t] }))}
              onChange={(v) => setType(v as TrendChartType)}
            />
            {ranges.length > 1 && (
              <Segmented
                label={text.range}
                value={cur.id}
                options={ranges.map((r) => ({ value: r.id, label: r.label }))}
                onChange={(v) => {
                  setRangeId(v);
                  setActive(null);
                }}
              />
            )}
          </div>
        </div>

        <div className="relative mt-5 pl-[38.5px]">
          {ticks.map((t, i) => (
            <span key={i} className="absolute left-0 block w-[28.5px] -translate-y-1/2 text-right text-[11px] leading-4 text-white/46" style={{ top: (i / 2) * H }}>
              {formatValue(t)}
            </span>
          ))}
          <div
            className="relative rounded-xs"
            style={{ height: H }}
            tabIndex={0}
            role="group"
            aria-label={text.group(titleText)}
            aria-description={text.summary({ title: titleText, points: pts.map((p) => ({ label: p.label, value: formatValue(p.value) })) })}
            {...handlers}
          >
            <span aria-hidden className="absolute inset-x-0 top-0 border-t border-white/8" />
            <span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-white/8" />
            <span aria-hidden className="absolute inset-x-0 top-full border-t border-white/8" />
            {draw.ready && !isBar && (
              <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible" preserveAspectRatio="none" aria-hidden style={draw.style}>
                <defs>
                  <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={color} stopOpacity="0.24" />
                    <stop offset="1" stopColor={color} stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {type === "area" && <path d={`${line}L${x(n - 1)} ${H}L${x(0)} ${H}Z`} fill={`url(#${gid})`} />}
                {hasPrev && (
                  <path d={path((p) => p.previous)} fill="none" stroke="#7a7f8a" strokeWidth="1" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
                )}
                <path d={line} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
            )}
            {draw.ready &&
              isBar &&
              pts.map((p, i) => (
                <span
                  key={i}
                  aria-hidden
                  className="absolute bottom-0 flex h-full items-end justify-center gap-0.5"
                  style={{ left: pairLeft(i), width: `${(34 / W) * 100}%` }}
                >
                  <span
                    className="w-4 shrink-0 origin-bottom animate-[ui-grow-y_0.7s_cubic-bezier(0.22,1,0.36,1)_both] rounded-[3px]"
                    style={{ height: `${(p.value / yMax) * 100}%`, background: color, animationDelay: `${i * 18}ms` }}
                  />
                  {hasPrev && (
                    <span
                      className="w-4 shrink-0 origin-bottom animate-[ui-grow-y_0.7s_cubic-bezier(0.22,1,0.36,1)_both] rounded-[3px] bg-white/12"
                      style={{ height: `${((p.previous ?? 0) / yMax) * 100}%`, animationDelay: `${i * 18}ms` }}
                    />
                  )}
                </span>
              ))}
            {draw.ready && a && (
              <div className="pointer-events-none absolute inset-0 transition-opacity duration-[140ms]" style={{ opacity: on ? 1 : 0 }}>
                {!isBar && (
                  <>
                    <span
                      aria-hidden
                      className={cn("absolute -top-1 h-[156px] w-0 border-l border-white/12", overlayMove)}
                      style={{ left: `${(x(shown) / W) * 100}%` }}
                    />
                    <span
                      aria-hidden
                      className={cn("absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-[50%] shadow-[0_0_0_2px_var(--color-surface)]", overlayMove)}
                      style={{ left: `${(x(shown) / W) * 100}%`, top: `${(y(a.value) / H) * 100}%`, background: color }}
                    />
                    {a.previous != null && (
                      <span
                        aria-hidden
                        className={cn("absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-white/36 shadow-[0_0_0_2px_var(--color-surface)]", overlayMove)}
                        style={{ left: `${(x(shown) / W) * 100}%`, top: `${(y(a.previous) / H) * 100}%` }}
                      />
                    )}
                  </>
                )}
                <div
                  role="status"
                  className="absolute -top-2 w-[155px] whitespace-nowrap rounded-[10px] bg-raised px-2.5 pb-2 pt-1.5 shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]"
                  style={{
                    left: `${(x(shown) / W) * 100}%`,
                    opacity: on ? 1 : 0,
                    transform: `translateX(${flip ? "calc(-100% - 14px)" : "14px"}) scale(${on ? 1 : 0.98})`,
                    transition: `left 0.09s ease-out, transform 0.18s ${QUINT}, opacity 0.14s ease`,
                  }}
                >
                  <p className="text-[0.8125rem] font-medium leading-5 text-white">{a.fullLabel ?? a.label}</p>
                  <ul className="mt-1 border-t border-white/8 pt-1 text-xs">
                    <li className="flex h-5 items-center gap-2">
                      <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: color }} />
                      <span className="text-white/62">{text.thisPeriod}</span>
                      <span className="flex-1 text-right text-white/90">{formatValue(a.value)}</span>
                    </li>
                    {a.previous != null && (
                      <li className="flex h-5 items-center gap-2">
                        <span aria-hidden className="mt-1.5 w-2 shrink-0 self-start border-t border-dashed border-white/40" />
                        <span className="text-white/62">{text.lastPeriod}</span>
                        <span className="flex-1 text-right text-white/90">{formatValue(a.previous)}</span>
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            )}
          </div>
          <div className="relative mt-2 h-4 text-[11px] leading-4 text-white/46">
            {labelIdx.map((i) => {
              const edge = i === 0 || i === n - 1;
              const left = `${(x(i) / W) * 100}%`;
              if (!edge) {
                return (
                  <span key={i} className="absolute top-0 flex w-0 justify-center whitespace-nowrap" style={{ left }}>
                    <span>{pts[i].label}</span>
                  </span>
                );
              }
              return (
                <span
                  key={i}
                  className="absolute top-0 whitespace-nowrap"
                  style={{ left, transform: isBar ? "translateX(-50%)" : i === 0 ? undefined : "translateX(-100%)" }}
                >
                  {pts[i].label}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {cards.length > 0 && (
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cards.length}, minmax(0, 1fr))` }}>
          {cards.map((m) => (
            <section key={m.label} className="h-[7.5rem] rounded-[10px] bg-surface px-3.5 pb-3.5 pt-3 ring-card @max-[34rem]:h-auto">
              <h4 className="text-xs font-normal leading-4 text-white/62">{m.label}</h4>
              <p className="mt-0.5 text-[0.9375rem] font-medium leading-6 text-white">{m.value}</p>
              <Sparkline
                metric={m}
                labels={pts.map((p) => p.label)}
                groupLabel={text.group(m.label)}
                color={color}
                active={active}
                setActive={setActive}
                intro={intro}
              />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
