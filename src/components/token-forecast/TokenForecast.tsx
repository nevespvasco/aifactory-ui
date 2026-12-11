import { useId, useMemo, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { motion, useReducedMotion, type Transition } from "motion/react";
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
  /** Index into the combined series (actual + forecast) where the marker sits. */
  index: number;
  /** Icon shown in the tile above the plot. */
  icon: ReactNode;
  /** Accessible name / tooltip for the marker. */
  label: string;
}

/** An x-axis tick. */
export interface TokenForecastTick {
  /** Index into the combined series. */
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

/** A range option for the header toggle. */
export interface TokenForecastRange {
  /** Value reported by `onRangeChange`. */
  value: string;
  /** Visible label. */
  label: string;
}

/** Every UI text of the card that is not a prop of its own (title, `nowLabel`, ticks, markers, stats and ranges have props). Entries with values are functions. */
export interface TokenForecastLabels {
  /** Accessible name of the range toggle. */
  range: string;
  /** Accessible name of the chart. The values arrive formatted with `formatValue`. */
  summary: (info: { title: string; now: string; forecast: string }) => string;
}

const defaultLabels: TokenForecastLabels = {
  range: "Range",
  summary: ({ title, now, forecast }) => `${title}: ${now} now, forecast ${forecast}`,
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
  /** Formats y-axis values. Defaults to compact millions ("14M", "0"). */
  formatValue?: (value: number) => string;
  /** KPI tiles under the chart. */
  stats?: TokenForecastStat[];
  /** Range toggle options. Hidden when empty. */
  ranges?: TokenForecastRange[];
  /** Controlled selected range. */
  range?: string;
  /** Initial range when uncontrolled. */
  defaultRange?: string;
  /** Called when the user picks another range. */
  onRangeChange?: (value: string) => void;
  /** Play the build-up animation on mount and whenever the range changes. */
  autoPlay?: boolean;
  /** Override any UI text. */
  labels?: Partial<TokenForecastLabels>;
  className?: string;
}

const defaultFormat = (v: number) => (v === 0 ? "0" : `${+(v / 1_000_000).toFixed(1)}M`);

/* Plot geometry in CSS px (SVG user units). */
const W = 536;
const H = 336;
const PL = 44;
const PR = 530;
const PT = 57.5;
const PB = 305;
const LABEL_Y = 320.5;
const TILE_Y = 42;
const NOW_Y = 48;

const PINK = "#f774bf";
/* A no-op onUpdate keeps opacity tweens on the JS driver (not WAAPI) so they follow the page clock. */
const jsDriven = () => {};
const LAVENDER = "#bab5de";
const DASH = "#a890f2";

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
 * plus KPI tiles. Hand-written SVG; builds up on mount when `autoPlay` is set.
 */
export function TokenForecast({
  title,
  actual,
  forecast,
  highlightFrom,
  ticks,
  markers = [],
  nowLabel = "Now",
  yMax,
  yStep,
  formatValue = defaultFormat,
  stats = [],
  ranges = [],
  range,
  defaultRange,
  onRangeChange,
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
    return {
      x,
      y,
      nowI,
      hl,
      now,
      grid,
      basePath: smoothPath(base),
      hiPath: linePath(hi),
      dots: hi.slice(1, -1),
      area,
      inner: band("inner"),
      outer: band("outer"),
      dash: linePath([now, ...forecast.map((p, i) => [fx(i), y(p.value)] as [number, number])]),
    };
  }, [actual, forecast, highlightFrom, yMax, yStep]);

  const t = (delay: number, duration: number, ease: Transition["ease"] = [0.33, 0, 0.2, 1]): Transition =>
    animate ? { delay, duration, ease } : { duration: 0 };
  const from = <T,>(v: T, to: T) => (animate ? v : to);

  const nowX = geo.now[0];

  return (
    <section
      {...rest}
      className={cn(
        "w-[35.625rem] max-w-full rounded-xl border border-line bg-surface p-4 pt-3 shadow-card",
        className,
      )}
      aria-label={title}
    >
      <header className="flex h-[1.625rem] items-center justify-between">
        <h3 className="ml-0.5 text-base font-medium tracking-[-0.005em] text-fg">{title}</h3>
        {ranges.length > 0 && (
          <ToggleGroup.Root
            type="single"
            value={current}
            onValueChange={(v) => {
              if (!v) return;
              setCurrent(v);
            }}
            aria-label={text.range}
            className="flex items-center gap-0.5"
          >
            {ranges.map((r) => (
              <ToggleGroup.Item
                key={r.value}
                value={r.value}
                className="h-[1.625rem] rounded-md px-2.5 text-[0.8125rem] text-muted transition-colors duration-150 hover:text-fg-soft disabled:opacity-45 data-[state=on]:bg-[#303032] data-[state=on]:font-medium data-[state=on]:text-fg"
              >
                {r.label}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        )}
      </header>

      <svg
        key={current}
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        className="mt-1 block overflow-visible"
        role="img"
        aria-label={text.summary({
          title,
          now: formatValue(actual[geo.nowI]),
          forecast: formatValue(forecast[forecast.length - 1]?.value ?? actual[geo.nowI]),
        })}
      >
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
          <clipPath id={`${uid}-areaclip`}>
            <motion.rect
              x={PL - 1}
              y={0}
              height={H}
              initial={{ width: from(0, nowX - PL + 1) }}
              animate={{ width: nowX - PL + 1 }}
              transition={t(0.3, 0.55, [0.45, 0, 0.3, 1])}
            />
          </clipPath>
          <clipPath id={`${uid}-fcclip`}>
            <motion.rect
              x={nowX - 4}
              y={0}
              height={H}
              initial={{ width: from(0, PR - nowX + 8) }}
              animate={{ width: PR - nowX + 8 }}
              transition={t(1.72, 0.4, [0.2, 0, 0, 1])}
            />
          </clipPath>
        </defs>

        {/* Grid + y labels */}
        {geo.grid.map((v) => (
          <g key={v}>
            <line x1={PL} x2={PR} y1={geo.y(v)} y2={geo.y(v)} stroke="#fff" strokeOpacity={0.09} strokeWidth={0.5} />
            <text x={33} y={geo.y(v)} dy="0.35em" textAnchor="end" className="fill-muted text-[0.6875rem]">
              {formatValue(v)}
            </text>
          </g>
        ))}
        {ticks.map((tk) => (
          <text
            key={tk.index}
            x={geo.x(tk.index)}
            y={LABEL_Y}
            dy="0.35em"
            textAnchor="middle"
            className="fill-muted text-[0.6875rem]"
          >
            {tk.label}
          </text>
        ))}

        {/* Area under observed line */}
        <g clipPath={`url(#${uid}-areaclip)`}>
          <path d={geo.area} fill={`url(#${uid}-area)`} />
          <path d={geo.area} fill={`url(#${uid}-hatch)`} />
        </g>

        {/* Markers */}
        <motion.g
          onUpdate={jsDriven}
          initial={{ opacity: from(0, 1) }}
          animate={{ opacity: 1 }}
          transition={t(0.82, 0.4, "easeOut")}
        >
          {markers.map((m) => {
            const mx = geo.x(m.index);
            return (
              <g key={m.index}>
                <title>{m.label}</title>
                <line x1={mx} x2={mx} y1={TILE_Y + 12} y2={PB} stroke="#b4aae6" strokeOpacity={0.17} />
                <rect x={mx - 12} y={TILE_Y - 12} width={24} height={24} rx={6} className="fill-hover" />
                <foreignObject x={mx - 7} y={TILE_Y - 7} width={14} height={14}>
                  <div className="flex size-3.5 items-center justify-center [&_svg]:size-3.5">{m.icon}</div>
                </foreignObject>
              </g>
            );
          })}
          <g>
            <title>{nowLabel}</title>
            <line x1={nowX} x2={nowX} y1={NOW_Y + 6} y2={PB} stroke="#b4aae6" strokeOpacity={0.24} />
            <path
              d={`M${nowX - 4.6},${NOW_Y - 4} L${nowX + 4.6},${NOW_Y - 4} L${nowX},${NOW_Y + 4} Z`}
              fill="none"
              stroke="#c5bef4"
              strokeWidth={1.2}
              strokeLinejoin="round"
            />
          </g>
        </motion.g>

        {/* Forecast band */}
        <g clipPath={`url(#${uid}-fcclip)`}>
          <g mask={`url(#${uid}-fademask)`}>
            <path d={geo.outer} fill="#c8509f" fillOpacity={0.11} />
            <path d={geo.inner} fill="#b482e6" fillOpacity={0.22} />
          </g>
          <path d={geo.dash} fill="none" stroke={DASH} strokeWidth={1.5} strokeDasharray="4 3" />
        </g>

        {/* Observed line */}
        <motion.path
          d={geo.basePath}
          fill="none"
          stroke={`url(#${uid}-line)`}
          strokeWidth={1.75}
          strokeLinecap="round"
          initial={{ pathLength: from(0, 1) }}
          animate={{ pathLength: 1 }}
          transition={t(0.05, 0.72)}
        />
        <motion.path
          d={geo.hiPath}
          fill="none"
          stroke={PINK}
          strokeWidth={2}
          onUpdate={jsDriven}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: from(0, 1), opacity: from(0, 1) }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ ...t(1.12, 0.4, [0.4, 0, 0.6, 1]), opacity: { duration: 0, delay: animate ? 1.12 : 0 } }}
        />

        {/* Now dot: faint placeholder first, then solid */}
        <circle cx={geo.now[0]} cy={geo.now[1]} r={3.5} fill={PINK} fillOpacity={0.22} />
        {geo.dots.map(([cx, cy], i) => (
          <motion.circle
            key={i}
            cx={cx}
            cy={cy}
            r={2.6}
            fill="#1c1c1e"
            stroke={PINK}
            strokeWidth={1.5}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
            initial={{ scale: from(0, 1) }}
            animate={{ scale: 1 }}
            transition={t(1.45 + i * 0.05, 0.25, [0.34, 1.56, 0.64, 1])}
          />
        ))}
        <motion.circle
          cx={geo.now[0]}
          cy={geo.now[1]}
          r={3.6}
          fill={PINK}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          initial={{ scale: from(0, 1) }}
          animate={{ scale: 1 }}
          transition={t(1.5, 0.25, [0.34, 1.56, 0.64, 1])}
        />
      </svg>

      {stats.length > 0 && (
        <dl className="mt-[1.15625rem] grid gap-2" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
          {stats.map((s) => (
            <div key={s.label} className="rounded-lg bg-raised px-3 py-2.5">
              <dt className="text-[0.8125rem] leading-[1.125rem] text-fg-soft">{s.label}</dt>
              <dd className="flex items-baseline gap-1.5 leading-7">
                <span
                  className={cn(
                    "text-xl font-medium tracking-[-0.01em]",
                    s.tone === "highlight" ? "text-[#f774bf]" : "text-fg",
                  )}
                >
                  {s.value}
                </span>
                {s.unit && <span className="text-xs text-muted">{s.unit}</span>}
                {s.badge && (
                  <span className="ml-0.5 self-center rounded-[0.3125rem] bg-[#463426] px-1.5 text-xs leading-[1.1875rem] text-[#f7a967]">
                    {s.badge}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
