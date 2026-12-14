import { useId, useMemo, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** One forecast step: the expected value plus an inner (likely) and outer (possible) range. */
export interface TokenForecastPoint {
  /** Expected value at this step. */
  value: number;
  /** Likely range `[low, high]` (inner band). */
  inner: [number, number];
  /** Possible range `[low, high]` (outer band). */
  outer: [number, number];
}

/** An event pinned to the time axis, drawn as an icon tile with a vertical rule. */
export interface TokenForecastMarker {
  /** Index into the combined series (actual + forecast) where the marker sits. May be fractional. */
  index: number;
  /** Icon shown in the tile above the plot (13 px). */
  icon: ReactNode;
  /** Accessible name of the marker, e.g. "Claude added". */
  label: string;
}

/** An x-axis tick. */
export interface TokenForecastTick {
  /** Index into the combined series. May be fractional. */
  index: number;
  /** Tick text, e.g. "Jul". */
  label: string;
}

/** A KPI tile under the chart. */
export interface TokenForecastStat {
  /** Small caption, e.g. "Used this week". */
  label: string;
  /** Big value, e.g. "7.4M". */
  value: string;
  /** Muted unit after the value, e.g. "tokens". */
  unit?: string;
  /** Small pill after the value, e.g. "+32%". */
  badge?: string;
  /** Colour of the value: default foreground or the highlight pink. */
  tone?: "default" | "highlight";
}

/** The series of one range: everything that changes when the range changes. */
export interface TokenForecastData {
  /** Observed values, one per step (oldest first). The last one is "now". */
  actual: number[];
  /** Forecast steps after "now" (oldest first). */
  forecast: TokenForecastPoint[];
  /** Index from which the observed line is highlighted (pink, with point markers). */
  highlightFrom?: number;
  /** X-axis ticks. */
  ticks: TokenForecastTick[];
  /** Event markers above the plot. */
  markers?: TokenForecastMarker[];
  /** Top of the y-axis. */
  yMax?: number;
  /** Gridline step of the y-axis. */
  yStep?: number;
  /** Text of one step in the reading tooltip, e.g. "Week of Sep 28". */
  pointLabel?: (index: number) => string;
}

/** A range option for the header toggle. */
export interface TokenForecastRange {
  /** Value reported by `onRangeChange`. */
  value: string;
  /** Visible label. */
  label: string;
  /** Series shown for this range. Falls back to the card's own series. */
  data?: Partial<TokenForecastData>;
}

/** Every UI text of the card that is not a prop of its own (title, `nowLabel`, ticks, markers, stats and ranges have props). Entries with values are functions. */
export interface TokenForecastLabels {
  /** Accessible name of the range toggle. */
  range: string;
  /** Description of the chart for screen readers. The values arrive formatted with `formatValue`. */
  summary: (info: { title: string; now: string; forecast: string }) => string;
  /** Accessible name of the chart. */
  chart: (info: { title: string }) => string;
  /** Accessible name of an event marker. `change` is the growth since the marker, e.g. "+151%". */
  marker: (info: { label: string; point: string; change: string }) => string;
  /** Unit shown next to the value in the reading tooltip. */
  unit: string;
  /** Screen reader announcement of the step being read. */
  reading: (info: { point: string; value: string }) => string;
}

const defaultLabels: TokenForecastLabels = {
  range: "Period",
  summary: ({ title, now, forecast }) => `${title}: ${now} now, forecast ${forecast}`,
  chart: ({ title }) => `${title} – chart. Arrows read the weeks`,
  marker: ({ label, point, change }) => `${label}, ${point}, ${change} since`,
  unit: "tokens",
  reading: ({ point, value }) => `${point}: ${value} tokens`,
};

export interface TokenForecastProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card heading. */
  title: string;
  /** Observed values, one per step (oldest first). The last one is "now". */
  actual: number[];
  /** Forecast steps after "now" (oldest first). */
  forecast: TokenForecastPoint[];
  /** Index from which the observed line is highlighted (pink, with point markers). */
  highlightFrom?: number;
  /** X-axis ticks. */
  ticks: TokenForecastTick[];
  /** Event markers above the plot. */
  markers?: TokenForecastMarker[];
  /** Accessible label for the "now" marker. */
  nowLabel?: string;
  /** Top of the y-axis. */
  yMax: number;
  /** Gridline step of the y-axis. */
  yStep: number;
  /** Text of one step in the reading tooltip and marker names, e.g. "Week of Sep 28". Defaults to "Week N". */
  pointLabel?: (index: number) => string;
  /** Formats y-axis values. Defaults to compact millions ("14M", "0"). */
  formatValue?: (value: number) => string;
  /** KPI tiles under the chart. */
  stats?: TokenForecastStat[];
  /** Range toggle options. Hidden when empty. Each can bring its own series in `data`. */
  ranges?: TokenForecastRange[];
  /** Controlled selected range. */
  range?: string;
  /** Initial range when uncontrolled. */
  defaultRange?: string;
  /** Called when the user picks another range. */
  onRangeChange?: (value: string) => void;
  /** Controlled step being read (hover or arrow keys); `null` for none. */
  activeIndex?: number | null;
  /** Called when the step being read changes. */
  onActiveIndexChange?: (index: number | null) => void;
  /** Play the build-up animation on mount and whenever the range changes. */
  autoPlay?: boolean;
  /** Override any UI text. */
  labels?: Partial<TokenForecastLabels>;
  className?: string;
}

const defaultFormat = (v: number) => (v === 0 ? "0" : `${+(v / 1_000_000).toFixed(1)}M`);

/* Plot geometry in CSS px (SVG user units). */
const W = 536;
const H = 282;
const PL = 44;
const PR = 530;
const PT = 34;
const PB = 282;
const RULE_Y = 28;
const NOW_Y = 19;

const PINK = "#f774bf";
const LAVENDER = "#bab5de";
const DASH = "#a890f2";
const FILL_BOX = "[transform-box:fill-box] [transform-origin:center]";

/** Monotone cubic path (Fritsch–Carlson) through the points. */
function smoothPath(pts: [number, number][]) {
  const n = pts.length;
  if (n < 2) return "";
  const d: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  let p = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (pts[i + 1][0] - pts[i][0]) / 3;
    p += `C${pts[i][0] + h},${pts[i][1] + m[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - m[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return p;
}

const linePath = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join("");

/**
 * Token usage chart with observed history, event markers and a widening forecast band,
 * plus KPI tiles. Hand-written SVG; builds up on mount when `autoPlay` is set. Hover or arrow keys read a step.
 */
export function TokenForecast({
  title,
  actual: actualProp,
  forecast: forecastProp,
  highlightFrom: highlightProp,
  ticks: ticksProp,
  markers: markersProp = [],
  nowLabel = "Now",
  yMax: yMaxProp,
  yStep: yStepProp,
  pointLabel: pointLabelProp,
  formatValue = defaultFormat,
  stats = [],
  ranges = [],
  range,
  defaultRange,
  onRangeChange,
  activeIndex,
  onActiveIndexChange,
  autoPlay = true,
  labels: labelOverrides,
  className,
  ...rest
}: TokenForecastProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const uid = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const animate = autoPlay && !reduce;
  const [current, setCurrent] = useControllableState<string | undefined>({
    value: range,
    defaultValue: defaultRange ?? ranges[0]?.value,
    onChange: (v) => {
      if (v !== undefined) onRangeChange?.(v);
    },
  });
  const [active, setActive] = useControllableState<number | null>({
    value: activeIndex,
    defaultValue: null,
    onChange: (v) => onActiveIndexChange?.(v),
  });
  const [side, setSide] = useState(0);

  const own = ranges.find((r) => r.value === current)?.data;
  const actual = own?.actual ?? actualProp;
  const forecast = own?.forecast ?? forecastProp;
  const highlightFrom = own?.highlightFrom ?? (own?.actual ? undefined : highlightProp);
  const ticks = own?.ticks ?? ticksProp;
  const markers = own?.markers ?? markersProp;
  const yMax = own?.yMax ?? yMaxProp;
  const yStep = own?.yStep ?? yStepProp;
  const pointLabel = own?.pointLabel ?? pointLabelProp ?? ((i: number) => `Week ${i + 1}`);

  const geo = useMemo(() => {
    const total = actual.length + forecast.length;
    const step = (PR - PL) / Math.max(total - 1, 1);
    const x = (i: number) => PL + i * step;
    const y = (v: number) => PB - (v / yMax) * (PB - PT);
    const nowI = actual.length - 1;
    const hl = Math.min(highlightFrom ?? nowI, nowI);
    const pts = actual.map((v, i) => [x(i), y(v)] as [number, number]);
    const base = pts.slice(0, hl + 1);
    const hi = pts.slice(hl);
    const area = `${smoothPath(base)}${hi.slice(1).map(([px, py]) => `L${px},${py}`).join("")}L${x(nowI)},${PB}L${PL},${PB}Z`;
    const fx = (i: number) => x(nowI + 1 + i);
    const now: [number, number] = [x(nowI), y(actual[nowI])];
    const band = (k: "inner" | "outer") =>
      `M${now[0]},${now[1]}` +
      forecast.map((p, i) => `L${fx(i)},${y(p[k][1])}`).join("") +
      forecast
        .map((p, i) => `L${fx(i)},${y(p[k][0])}`)
        .reverse()
        .join("") +
      "Z";
    const grid: number[] = [];
    for (let v = 0; v <= yMax + 1e-9; v += yStep) grid.push(v);
    const at = (i: number) => (i <= nowI ? actual[i] : (forecast[i - nowI - 1]?.value ?? actual[nowI]));
    const valueAt = (i: number) => {
      const lo = Math.min(Math.max(Math.floor(i), 0), total - 1);
      const hi = Math.min(lo + 1, total - 1);
      return at(lo) + (at(hi) - at(lo)) * (i - lo);
    };
    return {
      total,
      step,
      x,
      y,
      nowI,
      hl,
      now,
      grid,
      valueAt,
      basePath: smoothPath(base),
      hiPath: linePath(hi),
      dots: hi.slice(1, -1),
      area,
      inner: band("inner"),
      outer: band("outer"),
      dash: linePath([now, ...forecast.map((p, i) => [fx(i), y(p.value)] as [number, number])]),
    };
  }, [actual, forecast, highlightFrom, yMax, yStep]);

  const nowX = geo.now[0];
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const anim = (cls: string) => (animate ? cls : undefined);
  const read = active === null ? null : Math.min(Math.max(active, 0), geo.total - 1);
  const readValue = read === null ? 0 : geo.valueAt(read);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.min(Math.max(Math.round((px - PL) / geo.step), 0), geo.total - 1);
    setSide(i > geo.total * 0.6 ? 1 : 0);
    if (i !== read) setActive(i);
  };
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = read ?? geo.nowI;
    const to =
      e.key === "ArrowRight" ? from + 1 : e.key === "ArrowLeft" ? from - 1 : e.key === "Home" ? 0 : e.key === "End" ? geo.total - 1 : null;
    if (e.key === "Escape") {
      setActive(null);
      return;
    }
    if (to === null) return;
    e.preventDefault();
    const i = Math.min(Math.max(to, 0), geo.total - 1);
    setSide(i > geo.total * 0.6 ? 1 : 0);
    setActive(i);
  };

  return (
    <section
      {...rest}
      className={cn("w-[35.5rem] max-w-full rounded-xl bg-surface p-4 pt-3.5 tabular-nums ring-card-soft", className)}
      aria-label={title}
    >
      <header className="flex h-[1.625rem] items-center justify-between">
        <h3 className="ml-0.5 text-base leading-5 font-medium tracking-[-0.18px] text-white">{title}</h3>
        {ranges.length > 0 && (
          <div role="group" aria-label={text.range} className="-mr-0.5 flex items-center gap-0.5">
            {ranges.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={r.value === current}
                onClick={() => setCurrent(r.value)}
                className={cn(
                  "h-[1.625rem] rounded-[7px] px-2.5 text-[12.5px] font-medium transition-colors duration-[160ms] disabled:opacity-45",
                  r.value === current ? "bg-white/9 text-white light:bg-black/5.5" : "text-muted hover:text-white/90",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </header>

      <div
        role="group"
        tabIndex={0}
        aria-label={text.chart({ title })}
        aria-description={text.summary({
          title,
          now: formatValue(actual[geo.nowI]),
          forecast: formatValue(forecast[forecast.length - 1]?.value ?? actual[geo.nowI]),
        })}
        onPointerMove={move}
        onPointerLeave={() => setActive(null)}
        onKeyDown={keys}
        onBlur={() => setActive(null)}
        className="relative mt-7 pb-[26px] outline-none focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        <div key={current} className="relative">
          {animate && (
            <style href="ui-tkfc-keyframes" precedence="default">
              {"@keyframes ui-tkfc-sweep{from{clip-path:inset(-20px 100% -20px 0)}to{clip-path:inset(-20px -20px -20px 0)}}@keyframes ui-tkfc-drop{from{opacity:0;transform:translate(-12px,-28px)}to{opacity:1;transform:translate(-12px,-22px)}}@keyframes ui-tkfc-halo{from{opacity:.9;transform:scale(.5)}to{opacity:0;transform:scale(1.5)}}"}
            </style>
          )}
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block overflow-visible" aria-hidden>
            <defs>
              <linearGradient id={`${uid}-line`} gradientUnits="userSpaceOnUse" x1={PL} x2={geo.x(geo.hl)} y1={0} y2={0}>
                <stop offset="0" stopColor={LAVENDER} stopOpacity={0.32} />
                <stop offset="1" stopColor={LAVENDER} stopOpacity={1} />
              </linearGradient>
              <linearGradient id={`${uid}-area`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#9a8fe0" stopOpacity={0.2} />
                <stop offset="1" stopColor="#9a8fe0" stopOpacity={0.01} />
              </linearGradient>
              <pattern
                id={`${uid}-hatch`}
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-45)"
              >
                <rect width="2.4" height="5" fill="#c4bcff" fillOpacity={0.07} />
              </pattern>
              <linearGradient id={`${uid}-fade`} gradientUnits="userSpaceOnUse" x1={nowX} x2={PR} y1={0} y2={0}>
                <stop offset="0" stopColor="#fff" stopOpacity={1} />
                <stop offset="0.8" stopColor="#fff" stopOpacity={1} />
                <stop offset="1" stopColor="#fff" stopOpacity={0.15} />
              </linearGradient>
              <mask id={`${uid}-fademask`}>
                <rect x={nowX} y={0} width={W - nowX} height={H} fill={`url(#${uid}-fade)`} />
              </mask>
            </defs>

            {geo.grid.map((v) => (
              <line key={v} x1={PL} x2={PR} y1={geo.y(v)} y2={geo.y(v)} stroke="#fff" strokeOpacity={0.09} strokeWidth={0.5} />
            ))}

            <g
              className={anim("animate-[ui-tkfc-sweep_1.3s_var(--ease-grow)_0.2s_backwards]")}
            >
              <path d={geo.area} fill={`url(#${uid}-area)`} />
              <path d={geo.area} fill={`url(#${uid}-hatch)`} />
            </g>

            {markers.map((m) => {
              const mx = geo.x(m.index);
              return (
                <line
                  key={m.index}
                  x1={mx}
                  x2={mx}
                  y1={RULE_Y}
                  y2={PB}
                  stroke="#b4aae6"
                  strokeOpacity={0.17}
                  className={anim("animate-[ui-fade_0.5s_ease_0.9s_backwards]")}
                />
              );
            })}
            <g className={anim("animate-[ui-fade_0.5s_ease_0.9s_backwards]")}>
              <title>{nowLabel}</title>
              <line x1={nowX} x2={nowX} y1={RULE_Y} y2={PB} stroke="#b4aae6" strokeOpacity={0.24} />
              <path
                d={`M${nowX - 4.5},${NOW_Y} L${nowX + 4.5},${NOW_Y} L${nowX},${NOW_Y + 8} Z`}
                fill="none"
                stroke="#c5bef4"
                strokeWidth={1.2}
                strokeLinejoin="round"
              />
            </g>

            <g className={anim("animate-[ui-tkfc-sweep_1s_var(--ease-grow)_1.75s_backwards]")}>
              <g mask={`url(#${uid}-fademask)`}>
                <path d={geo.outer} fill="#c8509f" fillOpacity={0.11} />
                <path d={geo.inner} fill="#b482e6" fillOpacity={0.22} />
              </g>
              <path d={geo.dash} fill="none" stroke={DASH} strokeWidth={1.5} strokeDasharray="4 3" />
            </g>

            {[0, 1].map((k) => (
              <path
                key={`b${k}`}
                d={geo.basePath}
                fill="none"
                stroke={k ? LAVENDER : `url(#${uid}-line)`}
                strokeOpacity={k ? 0.08 : 1}
                strokeWidth={k ? 5 : 1.75}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                className={anim("animate-[ui-draw_1.1s_var(--ease-grow)_0.12s_backwards]")}
              />
            ))}
            {[0, 1].map((k) => (
              <path
                key={`h${k}`}
                d={geo.hiPath}
                fill="none"
                stroke={PINK}
                strokeOpacity={k ? 0.1 : 1}
                strokeWidth={k ? 6 : 2}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray={1}
                className={anim("animate-[ui-draw_0.5s_var(--ease-grow)_1.15s_backwards]")}
              />
            ))}

            {geo.dots.map(([cx, cy], i) => (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={2.5}
                fill="#1c1c1e"
                stroke={PINK}
                strokeWidth={1.5}
                className={cn(
                  FILL_BOX,
                  anim(
                    `[--pop-from:0.2] ${["animate-[ui-pop_0.32s_var(--ease-grow)_1.5s_backwards]", "animate-[ui-pop_0.32s_var(--ease-grow)_1.59s_backwards]", "animate-[ui-pop_0.32s_var(--ease-grow)_1.68s_backwards]"][i] ?? "animate-[ui-pop_0.32s_var(--ease-grow)_1.68s_backwards]"}`,
                  ),
                )}
              />
            ))}
            <circle
              cx={geo.now[0]}
              cy={geo.now[1]}
              r={5.25}
              fill={PINK}
              fillOpacity={0.5}
              className={cn(FILL_BOX, anim("animate-[ui-tkfc-halo_2.4s_ease-out_2s_infinite_backwards]"))}
            />
            <circle
              cx={geo.now[0]}
              cy={geo.now[1]}
              r={4}
              fill={PINK}
              className={cn(FILL_BOX, anim("animate-[ui-pop_0.36s_var(--ease-grow)_1.65s_backwards] [--pop-from:0.2]"))}
            />

            {read !== null && (
              <g pointerEvents="none">
                <line x1={geo.x(read)} x2={geo.x(read)} y1={PT} y2={PB} stroke="#fff" strokeOpacity={0.4} strokeDasharray="1 3" />
                <circle cx={geo.x(read)} cy={geo.y(readValue)} r={4.5} fill="#1c1c1e" stroke={PINK} strokeWidth={1.5} />
              </g>
            )}
          </svg>

          {geo.grid.map((v) => (
            <span
              key={v}
              className="pointer-events-none absolute left-0 w-[34px] text-right text-[11.5px] leading-[14px] text-muted"
              style={{ top: `calc(${pct(geo.y(v), H)} - 7px)` }}
            >
              {formatValue(v)}
            </span>
          ))}
          {ticks.map((tk) => (
            <span
              key={tk.index}
              className="pointer-events-none absolute top-[calc(100%+8px)] -translate-x-1/2 text-[11.5px] leading-[14px] whitespace-nowrap text-muted"
              style={{ left: pct(geo.x(tk.index), W) }}
            >
              {tk.label}
            </span>
          ))}

          {markers.map((m) => {
            const point = pointLabel(m.index);
            const change = `+${Math.round((actual[geo.nowI] / geo.valueAt(m.index) - 1) * 100)}%`;
            return (
              <button
                key={m.index}
                type="button"
                aria-label={text.marker({ label: m.label, point, change })}
                className={cn(
                  "group/marker absolute h-[22px] w-6 p-0 outline-none [transform:translate(-12px,-22px)]",
                  anim("animate-[ui-tkfc-drop_0.42s_var(--ease-grow)_1s_backwards]"),
                )}
                style={{ left: pct(geo.x(m.index), W), top: pct(RULE_Y, H) }}
              >
                <span
                  className="flex size-full items-center justify-center rounded-[6px] bg-hover text-white ring-card light:bg-surface light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.08),0_2px_6px_-2px_rgb(0_0_0/0.08)] group-focus-visible/marker:outline-2 group-focus-visible/marker:outline-accent [&_svg]:size-[13px]"
                >
                  {m.icon}
                </span>
                <span className="pointer-events-none absolute top-full left-1/2 z-10 mt-2 flex h-[77px] w-[120px] flex-col justify-center rounded-[9px] bg-surface px-2.5 text-left opacity-0 [box-shadow:0_0_0_0.5px_rgba(0,0,0,0.08),0_4px_12px_-2px_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.06)] [transform:translate(-50%,-4px)] [transition:opacity_160ms_ease,transform_160ms_var(--ease-grow)] group-hover/marker:opacity-100 group-hover/marker:[transform:translate(-50%,0)] group-focus-visible/marker:opacity-100 group-focus-visible/marker:[transform:translate(-50%,0)]">
                  <span className="text-[13px] leading-[18px] font-medium text-white">{m.label}</span>
                  <span className="text-xs leading-[15px] text-muted">{point}</span>
                  <span className="text-xs leading-[15px] font-medium text-[#f472b6]">{change}</span>
                </span>
              </button>
            );
          })}

          {read !== null && (
            <div
              key={read}
              className="pointer-events-none absolute z-10 w-max rounded-[9px] bg-surface px-2.5 py-2 [box-shadow:0_0_0_0.5px_rgba(0,0,0,0.08),0_4px_12px_-2px_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.06)]"
              style={{
                left: pct(geo.x(read), W),
                top: `calc(${pct(geo.y(readValue), H)} - 43px)`,
                transform: side ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
              }}
            >
              <div className="text-[11.5px] leading-[14px] text-muted">{pointLabel(read)}</div>
              <div className="mt-1 flex items-center gap-1.5 text-[13px] leading-4">
                <span className="h-[3px] w-2 rounded-[2px] bg-[#f472b6]" />
                <span className="font-medium text-white">{formatValue(readValue)}</span>
                <span className="text-muted">{text.unit}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {stats.length > 0 && (
        <div className="mt-6 grid gap-2" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
          {stats.map((s) => (
            <div key={s.label} className="rounded-[9px] bg-white/4 px-3 pt-2.5 pb-3">
              <span className="block text-xs leading-[15px] text-fg-soft">{s.label}</span>
              <div className="mt-[5px] flex items-baseline gap-[5px]">
                <b
                  className={cn(
                    "text-xl leading-6 font-medium tracking-[-0.4px]",
                    s.tone === "highlight" ? "text-[#f472b6] light:text-[#dd0674]" : "text-white",
                  )}
                >
                  {s.value}
                </b>
                {s.unit && <span className="text-xs leading-[15px] text-muted">{s.unit}</span>}
                {s.badge && (
                  <em className="ml-[2.5px] self-center rounded-[5px] bg-[#f28a2e]/16 px-1.5 text-xs leading-[15px] font-medium text-[#f5a25c] not-italic light:text-[#c8641c]">
                    {s.badge}
                  </em>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <span className="sr-only text-[13px] text-fg-soft" aria-live="polite">
        {read !== null && text.reading({ point: pointLabel(read), value: formatValue(readValue) })}
      </span>
    </section>
  );
}
