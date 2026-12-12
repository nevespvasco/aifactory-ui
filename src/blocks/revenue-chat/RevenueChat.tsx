/**
 * Reuses: Badge (growth chip, source chips), lucide icons. Charts are hand-written SVG.
 * Gaps: no existing chat-message or line/stacked-bar chart component fits (KpiChart is a fixed 408px card), so the
 * thread, the weekly line chart and the stacked bar chart are written here; a `MessageActions` variant with a
 * download action would help.
 */
import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowUpRight, Copy, Download, RotateCw, ThumbsUp } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { Badge } from "@/components/badge";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface StatTile {
  /** Metric name. */
  label: string;
  /** Formatted value. */
  value: string;
  /** Change line. */
  delta: string;
  /** Colours the change line. */
  tone?: "good" | "bad";
}

export interface WeeklyLineChart {
  /** Caption above the plot. */
  title: string;
  /** Labels of the two series. */
  series: [string, string];
  /** Week labels, one per point. */
  labels: string[];
  /** Current-period values (in thousands). */
  current: number[];
  /** Previous-period values (in thousands). */
  previous: number[];
  /** Y-axis ticks, descending, e.g. [150, 100, 50]. */
  yTicks: number[];
  /** Indices of `labels` shown on the x axis. */
  xTicks: number[];
  /** Index highlighted initially. */
  activeIndex?: number;
  /** Formats values in the axis and tooltip. */
  format?: (v: number) => string;
  /** Hint under the plot. */
  hint: string;
}

export interface StackedBarChart {
  /** Left of the header, e.g. "Q3 2026". */
  period: string;
  /** Headline total. */
  total: string;
  /** Growth chip. */
  growth: string;
  /** Y ticks, descending (in thousands), e.g. [800, 400, 0]. */
  yTicks: number[];
  /** Bars; `segments` are stacked bottom to top. */
  bars: { label: string; total: string; segments: number[]; colors: string[] }[];
  /** Formats y ticks. */
  format?: (v: number) => string;
  /** Hint under the card. */
  hint: string;
}

export type ChatItem =
  | { id: string; kind: "user"; text: string; at?: number }
  | { id: string; kind: "status"; text: ReactNode; at?: number; until?: number }
  | {
      id: string;
      kind: "assistant";
      text: string;
      at?: number;
      stats?: StatTile[];
      line?: WeeklyLineChart;
      bars?: StackedBarChart;
      sources: string[];
      followUps: string[];
    };

/** The assistant message variant of {@link ChatItem}. */
export type AssistantChatItem = Extract<ChatItem, { kind: "assistant" }>;

/** Buttons under an assistant message. */
export type MessageAction = "copy" | "download" | "like" | "regenerate";

/** Fixed UI texts of the chat. `fromLabel` stays a separate prop. */
export interface RevenueChatLabels {
  /** Accessible name of the copy button. */
  copy: string;
  /** Accessible name of the download button. */
  download: string;
  /** Accessible name of the thumbs-up button. */
  goodAnswer: string;
  /** Accessible name of the regenerate button. */
  regenerate: string;
  /** Accessible name of the weekly chart (the caption is passed in). */
  lineChart: (title: string) => string;
}

const defaultLabels: RevenueChatLabels = {
  copy: "Copy",
  download: "Download",
  goodAnswer: "Good answer",
  regenerate: "Regenerate",
  lineChart: (title) => `${title}. Use the arrow keys to move between weeks.`,
};

type ValueFormat = (thousands: number, kind: "line" | "bar") => string;

export interface RevenueChatProps extends HTMLAttributes<HTMLDivElement> {
  /** Thread. Items with `at` (ms) appear after that delay when `autoPlay` is on. */
  items: ChatItem[];
  /** Reveal timed items and scroll to follow them. Under `prefers-reduced-motion: reduce` the full thread is shown at once instead. */
  autoPlay?: boolean;
  /** Viewport height in px. */
  height?: number;
  /** Called with the text of a follow-up suggestion. */
  onAsk?: (question: string) => void;
  /** Called when a chart selection asks about a week or a bar. */
  onChartAsk?: (label: string) => void;
  /** Label before the source chips. */
  fromLabel?: string;
  /**
   * Called when a button under an assistant message is pressed (copy, download, thumbs-up, regenerate).
   * The block does not copy or download anything itself.
   */
  onMessageAction?: (id: string, action: MessageAction, item: AssistantChatItem) => void;
  /** Override any fixed UI text. */
  labels?: Partial<RevenueChatLabels>;
  /** ISO 4217 currency code of the chart values. */
  currency?: string;
  /** Locale of the currency symbol. */
  locale?: string;
  /** Formats a chart value given in thousands, for charts without their own `format`. Defaults to `$150K` (lines) and `$400k` (bars). */
  formatValue?: ValueFormat;
}

const COL = 732;
const GRID = [0.12, 0.12, 0.12, 1, 0.12, 0.35, 1, 1, 1];

function Glyph() {
  return (
    <span aria-hidden className="mt-[0.4375rem] grid size-3.5 shrink-0 grid-cols-3 gap-[1.5px]">
      {GRID.map((o, i) => (
        <span key={i} className="rounded-[1px] bg-[#4a7fe0]" style={{ opacity: o === 0.12 ? 0.9 : o }} />
      ))}
    </span>
  );
}

function Stats({ tiles }: { tiles: StatTile[] }) {
  return (
    <ul className="mt-4 grid grid-cols-3 gap-[0.65625rem]">
      {tiles.map((t) => (
        <li key={t.label} className="h-[5.25rem] rounded-xl border border-line bg-[#1b1b1d] px-3 pb-3 pt-[0.5625rem]">
          <p className="text-[0.75rem] leading-[1.125rem] text-muted">{t.label}</p>
          <p className="text-[1.3125rem] font-medium leading-7 text-fg">{t.value}</p>
          <p className={cn("text-[0.75rem] leading-[1.125rem]", t.tone === "bad" ? "text-danger" : "text-[#6fcf97]")}>{t.delta}</p>
        </li>
      ))}
    </ul>
  );
}

function LineCard({ c, onAsk, fmtValue, ariaLabel }: { c: WeeklyLineChart; onAsk?: (label: string) => void; fmtValue: ValueFormat; ariaLabel: string }) {
  const fmt = c.format ?? ((v: number) => fmtValue(v, "line"));
  const area = useId();
  const [active, setActive] = useState(c.activeIndex ?? c.labels.length - 1);
  const L = 57.5, R = COL - 15, n = c.labels.length;
  const hi = c.yTicks[0]!, lo = c.yTicks[c.yTicks.length - 1]!;
  const top = 40.5, bottom = 222.5;
  const x = (i: number) => L + (i / (n - 1)) * (R - L);
  const y = (v: number) => top + ((hi - v) / (hi - lo)) * (bottom - top);
  const path = (d: number[]) => d.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * COL;
    setActive(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (R - L)) * (n - 1)))));
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") setActive((a) => Math.max(0, a - 1));
    if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, a + 1));
    if (e.key === "Enter") onAsk?.(c.labels[active]!);
  };
  const ax = x(active);
  return (
    <figure className="relative mt-[0.9375rem] h-[17.6875rem] rounded-xl border border-line bg-[#1b1b1d]">
      <figcaption className="absolute left-3.5 top-[0.65625rem] text-[0.75rem] leading-5 text-muted">{c.title}</figcaption>
      <div className="absolute right-[0.9375rem] top-[0.65625rem] flex items-center gap-4 text-[0.75rem] leading-5 text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded-full bg-[#4aa3ff]" />
          {c.series[0]}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 border-t border-dashed border-subtle" />
          {c.series[1]}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${COL} 283`}
        className="absolute inset-0 size-full outline-none"
        tabIndex={0}
        role="img"
        aria-label={ariaLabel}
        onPointerMove={move}
        onClick={() => onAsk?.(c.labels[active]!)}
        onKeyDown={key}
      >
        <defs>
          <linearGradient id={area} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4aa3ff" stopOpacity="0.2" />
            <stop offset="1" stopColor="#4aa3ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {c.yTicks.map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="#2c2c2f" strokeWidth="1" />
            <text x="14" y={y(v) + 4} fontSize="12" fill="#6f6f75">{fmt(v)}</text>
          </g>
        ))}
        <path d={`${path(c.current)} L${R} ${bottom} L${L} ${bottom} Z`} fill={`url(#${area})`} />
        <path d={path(c.previous)} fill="none" stroke="#6f6f75" strokeWidth="1.3" strokeDasharray="4 3" />
        <path d={path(c.current)} fill="none" stroke="#4aa3ff" strokeWidth="1.8" strokeLinejoin="round" />
        {c.xTicks.map((i) => (
          <text key={i} x={x(i)} y="242" fontSize="12" fill="#6f6f75" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>
            {c.labels[i]}
          </text>
        ))}
        <line x1={ax} x2={ax} y1={top} y2={bottom} stroke="#4d4d52" strokeWidth="1" />
        <circle cx={ax} cy={y(c.previous[active]!)} r="3" fill="#8a8a90" />
        <circle cx={ax} cy={y(c.current[active]!)} r="4" fill="#4aa3ff" stroke="#1b1b1d" strokeWidth="1.5" />
      </svg>
      <div
        role="status"
        className="pointer-events-none absolute w-[9.1875rem] rounded-lg border border-line-strong bg-[#232325] px-[0.5625rem] pb-1.5 pt-1 shadow-overlay"
        style={{ left: Math.max(8, ax - 12 - 147), top: 32 }}
      >
        <p className="border-b border-line pb-[0.3125rem] text-[0.8125rem] font-medium leading-[1.125rem] text-fg">{c.labels[active]}</p>
        <p className="mt-1 flex items-center gap-2 text-[0.75rem] leading-[1.21875rem] text-muted">
          <span className="size-2 rounded-[0.125rem] bg-[#4aa3ff]" />
          {c.series[0]}
          <span className="ml-auto font-medium text-fg">{fmt(c.current[active]!)}</span>
        </p>
        <p className="flex items-center gap-2 text-[0.75rem] leading-[1.21875rem] text-muted">
          <span className="w-2 border-t border-dashed border-muted" />
          {c.series[1]}
          <span className="ml-auto font-medium text-fg">{fmt(c.previous[active]!)}</span>
        </p>
      </div>
      <p className="absolute bottom-[0.5rem] left-3.5 text-[0.71875rem] leading-5 text-subtle">{c.hint}</p>
    </figure>
  );
}

function BarCard({ c, onAsk, fmtValue }: { c: StackedBarChart; onAsk?: (label: string) => void; fmtValue: ValueFormat }) {
  const fmt = c.format ?? ((v: number) => fmtValue(v, "bar"));
  const [hover, setHover] = useState<number | null>(null);
  const hi = c.yTicks[0]!, lo = c.yTicks[c.yTicks.length - 1]!;
  const top = 65, bottom = 257.7, L = 61, R = COL - 15;
  const y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const slot = (R - L) / c.bars.length;
  return (
    <>
      <figure className="relative mt-[0.9375rem] h-[18.625rem] rounded-xl border border-line bg-[#1b1b1d]">
        <figcaption className="absolute left-[0.875rem] top-[0.875rem] flex h-6 items-center gap-2 text-[0.875rem] text-muted">
          {c.period}
          <span className="font-medium text-fg">{c.total}</span>
          <Badge variant="success" size="md">
            {c.growth}
          </Badge>
        </figcaption>
        <svg viewBox={`0 0 ${COL} 298`} className="absolute inset-0 size-full" role="group" aria-label={c.hint}>
          {c.yTicks.map((v) => (
            <g key={v}>
              <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="#2c2c2f" />
              <text x="14" y={y(v) + 4} fontSize="12" fill="#6f6f75">{fmt(v)}</text>
            </g>
          ))}
          {c.bars.map((b, i) => {
            const cx = L + slot * i + slot / 2;
            const sum = b.segments.reduce((a, s) => a + s, 0);
            let acc = 0;
            return (
              <g
                key={b.label}
                role="button"
                tabIndex={0}
                aria-label={`${b.label}, ${b.total}`}
                className="cursor-pointer outline-none"
                opacity={hover === null || hover === i ? 1 : 0.55}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onClick={() => onAsk?.(b.label)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onAsk?.(b.label)}
              >
                {b.segments.map((s, k) => {
                  const y1 = y(acc + s), y0 = y(acc);
                  acc += s;
                  const h = Math.max(1.5, y0 - y1 - 1.5);
                  if (k < b.segments.length - 1 || h < 6) return <rect key={k} x={cx - 31} width="62" y={y1} height={h} fill={b.colors[k]} />;
                  const r = 4, x0 = cx - 31;
                  return <path key={k} d={`M${x0} ${y1 + h}V${y1 + r}Q${x0} ${y1} ${x0 + r} ${y1}H${x0 + 62 - r}Q${x0 + 62} ${y1} ${x0 + 62} ${y1 + r}V${y1 + h}Z`} fill={b.colors[k]} />;
                })}
                {/* Label first in the DOM so the visible text reads like the accessible name ("Europe, $613k"). */}
                <text x={cx} y="284.7" fontSize="13.5" fill="#9b9ba0" textAnchor="middle">{b.label}</text>
                <text x={cx} y={y(sum) - 14} fontSize="13" fill="#8a8a90" textAnchor="middle">{b.total}</text>
              </g>
            );
          })}
        </svg>
      </figure>
      <p className="mt-2 text-[0.8125rem] leading-5 text-subtle">{c.hint}</p>
    </>
  );
}

function Actions({ text, onAction }: { text: RevenueChatLabels; onAction: (action: MessageAction) => void }) {
  const b = "flex size-7 items-center justify-center rounded-md text-subtle transition-colors hover:bg-white/[0.06] hover:text-fg [&_svg]:size-[0.9375rem] [&_svg]:stroke-[1.6]";
  const actions: [MessageAction, string, ReactNode][] = [
    ["copy", text.copy, <Copy key="c" />],
    ["download", text.download, <Download key="d" />],
    ["like", text.goodAnswer, <ThumbsUp key="t" />],
    ["regenerate", text.regenerate, <RotateCw key="r" />],
  ];
  return (
    <div className="ml-auto flex gap-2.5">
      {actions.map(([action, l, i]) => (
        <button key={action} type="button" aria-label={l} onClick={() => onAction(action)} className={b}>
          {i}
        </button>
      ))}
    </div>
  );
}

/** Analytics chat: user questions, answers with stat tiles and interactive charts, sources and follow-up suggestions. */
export function RevenueChat({
  items,
  autoPlay: autoPlayProp = false,
  height = 643,
  onAsk,
  onChartAsk,
  fromLabel = "From",
  onMessageAction,
  labels,
  currency = "USD",
  locale,
  formatValue,
  className,
  style,
  ...rest
}: RevenueChatProps) {
  const text = { ...defaultLabels, ...labels };
  // Reduced motion: skip the timeline and show the settled thread at once (what `autoPlay={false}` renders), no scrolling.
  const reduced = useReducedMotion();
  const autoPlay = autoPlayProp && !reduced;
  const fit = useFitScale<HTMLDivElement>(COL);
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original "$150K" output).
  const symbol = useMemo(
    () => new Intl.NumberFormat(locale ?? "en-US", { style: "currency", currency }).formatToParts(0).find((p) => p.type === "currency")?.value ?? currency,
    [locale, currency],
  );
  const fmtValue: ValueFormat = formatValue ?? ((v, kind) => (kind === "bar" ? (v === 0 ? `${symbol}0` : `${symbol}${v}k`) : `${symbol}${v}K`));
  const [now, setNow] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!autoPlay) return;
    const t0 = performance.now();
    const id = setInterval(() => setNow(performance.now() - t0), 100);
    const end = Math.max(...items.map((i) => i.at ?? 0), ...items.map((i) => (i.kind === "status" ? (i.until ?? 0) : 0))) + 300;
    const stop = setTimeout(() => clearInterval(id), end);
    return () => {
      clearInterval(id);
      clearTimeout(stop);
    };
  }, [autoPlay, items]);
  const shown = useMemo(
    () =>
      items.filter((i) => {
        if (!autoPlay) return i.kind !== "status";
        if ((i.at ?? 0) > now) return false;
        return !(i.kind === "status" && i.until !== undefined && now >= i.until);
      }),
    [items, autoPlay, now],
  );
  const count = shown.length;
  const shownKey = shown.map((i) => i.id).join();
  useEffect(() => {
    if (!autoPlay || !viewport.current || count < 2) return;
    const v = viewport.current;
    v.scrollTo({ top: v.scrollHeight, behavior: "smooth" });
  }, [count, shownKey, autoPlay]);
  return (
    <div
      {...rest}
      ref={viewport}
      className={cn("w-[55.875rem] max-[54rem]:max-w-full overflow-y-auto rounded-2xl border border-line bg-canvas [scrollbar-width:none]", className)}
      style={{ ...style, height }}
    >
      <div ref={fit.ref} className="mx-auto flex flex-col pb-14 pt-14" style={{ width: COL, ...fit.style }}>
        {shown.map((it) =>
          it.kind === "user" ? (
            <div key={it.id} className="mt-8 flex justify-end first:mt-0">
              <p className="rounded-xl bg-[#2a2a2c] px-4 py-2 text-[0.84375rem] leading-[1.3125rem] text-fg">{it.text}</p>
            </div>
          ) : it.kind === "status" ? (
            <p key={it.id} className="mt-[1.625rem] flex items-center gap-3 text-[0.875rem] leading-6 text-muted">
              <span aria-hidden className="grid size-3.5 grid-cols-3 gap-[1.5px] opacity-70">
                {GRID.map((_, i) => (
                  <span key={i} className="animate-pulse-soft rounded-[1px] bg-[#4a7fe0]" style={{ animationDelay: `${(i % 3) * 0.12 + Math.floor(i / 3) * 0.12}s` }} />
                ))}
              </span>
              {it.text}
            </p>
          ) : (
            <article key={it.id} className="mt-[1.6875rem]">
              <div className="flex gap-3">
                <Glyph />
                <p className="text-[0.84375rem] leading-[1.3125rem] text-fg">{it.text}</p>
              </div>
              {it.stats && <Stats tiles={it.stats} />}
              {it.line && <LineCard c={it.line} onAsk={onChartAsk} fmtValue={fmtValue} ariaLabel={text.lineChart(it.line.title)} />}
              {it.bars && <BarCard c={it.bars} onAsk={onChartAsk} fmtValue={fmtValue} />}
              <div className="mt-[0.9375rem] flex items-center gap-1.5 text-[0.75rem] text-muted">
                {fromLabel}
                {it.sources.map((s) => (
                  <Badge key={s} variant="neutral" size="md" className="h-5 rounded-md px-[0.4375rem] text-[0.71875rem] font-normal">
                    {s}
                  </Badge>
                ))}
                <Actions text={text} onAction={(action) => onMessageAction?.(it.id, action, it)} />
              </div>
              <ul className="mt-3.5 flex flex-wrap gap-2">
                {it.followUps.map((q) => (
                  <li key={q}>
                    <button
                      type="button"
                      onClick={() => onAsk?.(q)}
                      className="flex h-8 items-center gap-2 rounded-lg border border-line px-3 text-[0.78125rem] text-fg-soft transition-colors hover:border-line-strong hover:bg-white/[0.03] hover:text-fg"
                    >
                      {q}
                      <ArrowUpRight className="size-2.5 text-subtle" />
                    </button>
                  </li>
                ))}
              </ul>
            </article>
          ),
        )}
      </div>
    </div>
  );
}
