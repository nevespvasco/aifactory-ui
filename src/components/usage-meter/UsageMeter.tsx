import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface UsageBreakdownItem {
  /** Category name. */
  label: string;
  /** Units used. */
  value: number;
  /** Segment / swatch colour. */
  color: string;
}

export interface UsageQuota {
  /** Quota name. */
  label: string;
  /** Amount used. */
  used: number;
  /** Limit; `null` renders an unlimited (∞) striped track. */
  limit: number | null;
  /** Unit appended after the limit (e.g. `GB`). */
  unit?: string;
  /** Fraction digits for `used`. */
  precision?: number;
}

export interface UsagePeriod {
  /** Unique id. */
  id: string;
  /** Tab label. */
  label: string;
  /** Units used in the period. */
  used: number;
  /** Plan limit for the period. */
  limit: number;
  /** Usage by category. */
  breakdown: UsageBreakdownItem[];
  /** Per-day usage; `null` marks days that have not happened yet. */
  daily: (number | null)[];
  /** Name of each day (e.g. "Dec 8"), shown when a bar is read. Defaults to "Day N". */
  dayLabels?: string[];
  /** Secondary quotas shown under the chart. */
  quotas?: UsageQuota[];
}

/** Every piece of UI text, so the meter can be translated. Numbers arrive already formatted (see `locale` / `formatNumber`). */
export interface UsageMeterLabels {
  /** Accessible name of the period selector. */
  period: string;
  /** Accessible name of the meter, e.g. "credits used". */
  used: (unit: string) => string;
  /** Accessible name of the category bar. Numbers arrive formatted. */
  categories: (used: string, limit: string, unit: string) => string;
  /** Headline caption after the used amount, e.g. "of 10,000 credits". */
  ofLimit: (limit: string, unit: string) => string;
  /** Caption above the per-day bars. */
  perDay: string;
  /** Average line next to the caption, e.g. "Avg 247 / day"; `value` is the formatted average. */
  average: (value: ReactNode) => ReactNode;
  /** Accessible name of the per-day bars. */
  dailyUsage: (average: string, name: string, unit: string) => string;
  /** Amount with its unit in the readouts, e.g. "531 credits". */
  amount: (value: string, unit: string) => string;
  /** Accessible name of the list of secondary quotas. */
  quotas: string;
  /** Joins a quota's used amount and its limit, e.g. "3.2 of 5 GB". */
  quotaOf: string;
  /** Limit text of a quota without a limit. */
  unlimited: string;
  /** Accessible name of an unlimited quota's track. */
  unlimitedQuota: (label: string, used: string) => string;
  /** Footer text and screen reader announcement once the limit is reached. */
  limitReached: string;
  /** Announcement once the limit is reached; numbers arrive formatted. */
  limitAnnouncement: (name: string, used: string, limit: string, unit: string) => string;
  /** Quota marker when close to the limit. */
  nearLimit: string;
  /** Quota marker at the limit. */
  atLimit: string;
  /** Footer text under the limit, e.g. "2,580 credits left". */
  left: (amount: string, unit: string) => string;
  /** Footer action under the limit (the `upgradeLabel` prop wins when set). */
  upgrade: ReactNode;
  /** Footer action at the limit (the `addCreditsLabel` prop wins when set). */
  addCredits: ReactNode;
}

const defaultLabels: UsageMeterLabels = {
  period: "Period",
  used: (unit) => `${unit} used`,
  categories: (used, limit, unit) => `${used} of ${limit} ${unit} used – arrow keys read each category`,
  ofLimit: (limit, unit) => `of ${limit} ${unit}`,
  perDay: "Per day",
  average: (value) => <>Avg {value} / day</>,
  dailyUsage: (avg, name, unit) => `${name ? `${name} per day, ` : "Per day, "}${avg} ${unit} on average – arrow keys read each day`,
  amount: (value, unit) => `${value} ${unit}`,
  quotas: "Plan limits",
  quotaOf: "of",
  unlimited: "∞",
  unlimitedQuota: (label, used) => `${label}: ${used}, unlimited`,
  limitReached: "Limit reached",
  limitAnnouncement: (name, used, limit, unit) => `${name ? `${name}: ` : ""}limit reached, ${used} of ${limit} ${unit} used`,
  nearLimit: "Close to the limit",
  atLimit: "At the limit",
  left: (amount, unit) => `${amount} ${unit} left`,
  upgrade: "Upgrade",
  addCredits: "Add credits",
};

const EMPTY_PERIOD: UsagePeriod = { id: "", label: "", used: 0, limit: 0, breakdown: [], daily: [] };

export interface UsageMeterProps extends Omit<ComponentPropsWithoutRef<"section">, "title" | "children" | "defaultValue" | "dir"> {
  /** Workspace / account name. */
  name: ReactNode;
  /** Muted line under the name (plan, reset date). An array is shown as items separated by a dot. */
  description?: ReactNode | ReactNode[];
  /** Unit noun, e.g. `credits`. */
  unit?: string;
  /** Periods, one option each. */
  periods: UsagePeriod[];
  /** Controlled period id. */
  period?: string;
  /** Initial period id (uncontrolled). */
  defaultPeriod?: string;
  /** Called when the period changes. */
  onPeriodChange?: (id: string) => void;
  /** Controlled index of the category read from the meter (`null` for none). */
  activeCategory?: number | null;
  /** Initial category read from the meter (uncontrolled). */
  defaultActiveCategory?: number | null;
  /** Called when the category read from the meter changes (hover or arrow keys). */
  onActiveCategoryChange?: (index: number | null) => void;
  /** Controlled index of the day read from the per-day bars (`null` for none). */
  activeDay?: number | null;
  /** Initial day read from the bars (uncontrolled). */
  defaultActiveDay?: number | null;
  /** Called when the day read from the bars changes (hover or arrow keys). */
  onActiveDayChange?: (index: number | null) => void;
  /** Fraction of the limit from which the meter turns critical. */
  criticalAt?: number;
  /** Footer action while under the limit. */
  onUpgrade?: () => void;
  /** Footer action when the limit is reached. */
  onAddCredits?: () => void;
  /** Locale of the digit grouping. Default `en`. */
  locale?: string;
  /** Formats every whole number (used, limits, averages); replaces `locale`. */
  formatNumber?: (value: number) => string;
  /** Override any UI text. */
  labels?: Partial<UsageMeterLabels>;
  /** Label of the under-limit action. Same as `labels.upgrade`; wins over it when both are set. */
  upgradeLabel?: ReactNode;
  /** Label of the limit-reached action. Same as `labels.addCredits`; wins over it when both are set. */
  addCreditsLabel?: ReactNode;
  /** Count-up duration in ms (0 disables). */
  duration?: number;
}

const ease = (t: number) => 1 - Math.pow(1 - t, 2);
const TICK = 48;

/** Tweens 0→1 every time `key` changes (and on mount), in steps of 48 ms. */
function useProgress(key: string, duration: number) {
  const [t, setT] = useState(() => (duration > 0 ? 0 : 1));
  useEffect(() => {
    if (duration <= 0 || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setT(1);
      return;
    }
    let n = 0;
    setT(0);
    const id = window.setInterval(() => {
      n += 1;
      const p = Math.min(1, (n * TICK) / duration);
      setT(ease(p));
      if (p >= 1) window.clearInterval(id);
    }, TICK);
    return () => window.clearInterval(id);
  }, [key, duration]);
  return t;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const DANGER = "#ff6b5f";
const WARNING = "#e6c24d";
const OK = "#4fb0fe";

const KEYFRAMES =
  "@keyframes ui-umc-grow{from{opacity:0}to{opacity:1}}" +
  "@keyframes ui-umc-pop{from{transform:scale(0.3)}to{transform:scale(1)}}" +
  "@keyframes ui-umc-rise{from{transform:scaleY(0)}to{transform:scaleY(1)}}" +
  "@keyframes ui-umc-nudge{0%{transform:scale(0.9)}100%{transform:scale(1)}}";

const IN = "animate-[ui-in_0.22s_var(--ease-out-quint)_both] [--in-y:3px] [--in-blur:2px]";

/** Plan usage card: headline meter with category breakdown, per-day bars and secondary quotas, switchable by period. */
export function UsageMeter({
  name,
  description,
  unit = "credits",
  periods,
  period: periodProp,
  defaultPeriod,
  onPeriodChange,
  activeCategory: activeCategoryProp,
  defaultActiveCategory = null,
  onActiveCategoryChange,
  activeDay: activeDayProp,
  defaultActiveDay = null,
  onActiveDayChange,
  criticalAt = 0.95,
  onUpgrade,
  onAddCredits,
  upgradeLabel,
  addCreditsLabel,
  locale = "en",
  formatNumber,
  labels: labelOverrides,
  duration = 1100,
  className,
  ...rest
}: UsageMeterProps) {
  const t_ = { ...defaultLabels, ...labelOverrides };
  const fmt = formatNumber ?? ((n: number) => Math.round(n).toLocaleString(locale));
  const [id, setPeriod] = useControllableState<string | undefined>({
    value: periodProp,
    defaultValue: defaultPeriod ?? periods[0]?.id,
    onChange: (v) => v !== undefined && onPeriodChange?.(v),
  });
  const [activeCategory, setActiveCategory] = useControllableState<number | null>({ value: activeCategoryProp, defaultValue: defaultActiveCategory, onChange: onActiveCategoryChange });
  const [activeDay, setActiveDay] = useControllableState<number | null>({ value: activeDayProp, defaultValue: defaultActiveDay, onChange: onActiveDayChange });
  const cur = periods.find((p) => p.id === id) ?? periods[0] ?? EMPTY_PERIOD;
  const prevRef = useRef<UsagePeriod | null>(null);
  const shownRef = useRef<UsagePeriod | null>(null);
  if (shownRef.current?.id !== cur.id) {
    prevRef.current = shownRef.current;
    shownRef.current = cur;
  }
  const prev = prevRef.current;
  const t = useProgress(cur.id, duration);
  const groupId = useId();

  const used = lerp(prev?.used ?? 0, cur.used, t);
  const ratio = cur.limit > 0 ? used / cur.limit : 0;
  const pct = Math.round(ratio * 100);
  const critical = ratio >= criticalAt;
  const reached = cur !== EMPTY_PERIOD && cur.used >= cur.limit && t > 0.9;
  const breakdown = cur.breakdown.map((b) => {
    const before = prev?.breakdown.find((p) => p.label === b.label)?.value ?? 0;
    return { ...b, shown: lerp(before, b.value, t) };
  });
  const totalShare = cur.breakdown.reduce((s, b) => s + b.value, 0) || 1;
  const days = cur.daily.filter((d) => d != null).length || 1;
  const avgOf = (p: UsagePeriod) => p.used / (p.daily.filter((d) => d != null).length || 1);
  const avg = lerp(prev ? avgOf(prev) : avgOf(cur), avgOf(cur), t);
  const maxDay = Math.max(1, ...cur.daily.map((d) => d ?? 0));
  const touched = prev !== null;
  const rise = prev !== null && prev.daily.length !== cur.daily.length;

  const seg = activeCategory != null && activeCategory < cur.breakdown.length ? activeCategory : null;
  const day = activeDay != null && cur.daily[activeDay] != null ? activeDay : null;

  const periodRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [slider, setSlider] = useState<{ x: number; w: number; dur: number } | null>(null);
  const [slid, setSlid] = useState(false);
  const periodIndex = Math.max(0, periods.findIndex((p) => p.id === cur.id));
  const measure = useCallback(() => {
    const b = periodRefs.current[periodIndex];
    if (b) setSlider((s) => (s && s.x === b.offsetLeft && s.w === b.offsetWidth ? s : { x: b.offsetLeft, w: b.offsetWidth, dur: s ? 0.24 + Math.abs(b.offsetLeft - s.x) * 0.000412 : 0.28 }));
  }, [periodIndex]);
  useLayoutEffect(measure, [measure, periods.length]);
  useEffect(() => {
    const el = periodRefs.current[periodIndex]?.parentElement;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, periodIndex]);
  useEffect(() => {
    if (slider && !slid) {
      const raf = requestAnimationFrame(() => setSlid(true));
      return () => cancelAnimationFrame(raf);
    }
  }, [slider, slid]);

  const onPeriodKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step || periods.length === 0) return;
    e.preventDefault();
    const next = (periodIndex + step + periods.length) % periods.length;
    setPeriod(periods[next].id);
    periodRefs.current[next]?.focus();
  };

  const barsRef = useRef<HTMLDivElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [tipW, setTipW] = useState(0);
  const lastSeg = useRef(0);
  if (seg !== null) lastSeg.current = Math.min(seg, Math.max(0, cur.breakdown.length - 1));
  const tipSeg = seg ?? lastSeg.current;
  useLayoutEffect(() => {
    if (tipRef.current) setTipW(tipRef.current.offsetWidth);
  }, [tipSeg, cur.id]);

  const segEdges = (() => {
    let acc = 0;
    return cur.breakdown.map((b) => {
      const from = acc;
      acc += (b.value / (cur.limit || 1)) * 100;
      return { from, to: acc };
    });
  })();

  const onMeterMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const pctX = ((e.clientX - r.left) / r.width) * 100;
    const i = segEdges.findIndex((s) => pctX >= s.from && pctX < s.to);
    setActiveCategory(i >= 0 ? i : null);
  };
  const onMeterKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Escape") return setActiveCategory(null);
    if (!step || cur.breakdown.length === 0) return;
    e.preventDefault();
    setActiveCategory((c) => Math.min(cur.breakdown.length - 1, Math.max(0, (c ?? (step > 0 ? -1 : cur.breakdown.length)) + step)));
  };
  const onBarsMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.min(cur.daily.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * cur.daily.length)));
    setActiveDay(cur.daily[i] != null ? i : null);
  };
  const onBarsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Escape") return setActiveDay(null);
    if (!step) return;
    e.preventDefault();
    const last = cur.daily.reduce<number>((a, d, i) => (d != null ? i : a), -1);
    if (last < 0) return;
    setActiveDay((c) => Math.min(last, Math.max(0, (c ?? (step > 0 ? -1 : last + 1)) + step)));
  };

  const bodyRef = useRef<HTMLDivElement>(null);
  const [bodyH, setBodyH] = useState<number>();
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    setBodyH(el.offsetHeight);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setBodyH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const items = Array.isArray(description) ? description : description != null ? [description] : [];
  const nameText = typeof name === "string" ? name : "";
  const bars = cur.daily.length;
  const tipLeft = (() => {
    const e = segEdges[tipSeg];
    const w = meterRef.current?.offsetWidth ?? 0;
    if (!e || !w) return 0;
    const c = ((e.from + e.to) / 200) * w;
    return Math.min(Math.max(c, tipW * 0.48), Math.max(tipW * 0.48, w - tipW * 0.52));
  })();
  const tipItem = cur.breakdown[tipSeg];

  return (
    <section {...rest} className={cn("@container relative w-[460px] max-w-full rounded-[10px] bg-surface ring-card", className)}>
      <style href="ui-usage-meter" precedence="default">{KEYFRAMES}</style>
      <div className="overflow-hidden rounded-t-[10px] transition-[height] duration-[360ms] ease-out-quint" style={bodyH != null ? { height: bodyH } : undefined}>
        <div ref={bodyRef} className="px-4 pb-4 pt-4">
          <div className="flex items-start justify-between @max-[27rem]:flex-wrap @max-[27rem]:gap-y-2">
            <div className="min-w-0">
              <h3 className="mt-0.5 text-[15px] font-medium leading-[19px] text-white">{name}</h3>
              {items.length > 0 && (
                <p className="mt-[3px] flex items-center gap-1.5 text-xs leading-[15px] text-white/50 light:text-black/60">
                  {items.map((item, i) => (
                    <Fragment key={i}>
                      {i > 0 && <span aria-hidden className="text-white/50 light:text-black/60">·</span>}
                      <span>{item}</span>
                    </Fragment>
                  ))}
                </p>
              )}
            </div>
            <div role="radiogroup" aria-label={t_.period} onKeyDown={onPeriodKey} className="relative flex shrink-0 gap-2">
              {slider && (
                <span
                  aria-hidden
                  className="absolute left-0 top-0 h-7 rounded-[6px] bg-white/8"
                  style={{
                    width: slider.w,
                    transform: `translateX(${slider.x}px)`,
                    transition: slid ? `transform ${slider.dur}s var(--ease-out-quint), width 0.32s var(--ease-out-quint)` : "none",
                  }}
                />
              )}
              {periods.map((p, i) => {
                const on = p.id === cur.id;
                return (
                  <button
                    key={p.id}
                    ref={(el) => {
                      periodRefs.current[i] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    onClick={() => setPeriod(p.id)}
                    className={cn(
                      "relative h-7 rounded-[6px] px-2.5 text-[13px] font-medium ring-inset-soft [transition:color_0.2s_ease,background-color_0.12s_ease] focus-visible:outline-none",
                      on ? "text-white/90" : "text-white/62 hover:bg-white/4 hover:text-white/90",
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-[17px] flex items-end justify-between">
            <p className="flex items-baseline gap-2">
              <span className="text-[24px] font-medium leading-[1.2] tracking-[-0.24px] tabular-nums text-white">{fmt(used)}</span>
              <span className="text-xs tabular-nums text-white/50 light:text-black/60">{t_.ofLimit(fmt(cur.limit), unit)}</span>
            </p>
            <span
              className={cn(
                "mb-[5px] flex h-5 items-center gap-[5px] rounded-[5px] px-1.5 text-xs font-medium tabular-nums [transition:background-color_0.26s_ease,color_0.26s_ease]",
                critical ? "bg-[#ff6b5f]/14 text-[#ff8a7a]" : "bg-white/8 text-white/62",
              )}
            >
              {critical && <span aria-hidden className="size-1.5 animate-[ui-umc-pop_0.42s_cubic-bezier(0.34,1.56,0.64,1)_both] rounded-[50%] bg-[#ff6b5f]" />}
              {pct}%
            </span>
          </div>

          <div
            role="group"
            id={groupId}
            tabIndex={0}
            aria-label={t_.categories(fmt(cur.used), fmt(cur.limit), unit)}
            onPointerMove={onMeterMove}
            onPointerLeave={() => setActiveCategory(null)}
            onKeyDown={onMeterKey}
            onBlur={() => setActiveCategory(null)}
            className="relative mt-[11px] flex h-4 items-center outline-none focus-visible:ring-1 focus-visible:ring-white/20"
          >
            <div
              ref={meterRef}
              role="meter"
              aria-labelledby={groupId}
              aria-valuemin={0}
              aria-valuemax={cur.limit}
              aria-valuenow={Math.round(used)}
              className="flex h-2 w-full overflow-hidden rounded-[4px] bg-white/8"
            >
              {breakdown.map((b, i) => (
                <span
                  key={b.label}
                  className="h-full transition-opacity duration-200"
                  style={{ width: `${(b.shown / (cur.limit || 1)) * 100}%`, background: b.color, opacity: seg !== null && seg !== i ? 0.3 : 1 }}
                />
              ))}
            </div>
            {tipItem && (
              <div
                ref={tipRef}
                aria-hidden
                className="pointer-events-none absolute bottom-[calc(100%+6px)] z-10 rounded-[8px] bg-[#2a2a2d] px-2.5 pb-[7px] pt-1.5 shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_8px_20px_-8px_rgb(0_0_0/0.6)] [transition:left_0.26s_var(--ease-out-quint),transform_0.26s_var(--ease-out-quint),opacity_0.16s_ease]"
                style={{
                  left: tipLeft,
                  opacity: seg !== null ? 1 : 0,
                  transform: `translate(-48%, ${seg !== null ? 0 : 4}px) scale(${seg !== null ? 1 : 0.97})`,
                }}
              >
                <span key={tipSeg} className="flex h-4 items-center gap-1.5 whitespace-nowrap text-xs text-white/50 light:text-black/60">
                  <span className="size-2 rounded-[2px]" style={{ background: tipItem.color }} />
                  <span>{tipItem.label}</span>
                </span>
                <span className="mt-0.5 block whitespace-nowrap text-[13px] font-medium leading-5 tabular-nums text-white/90">
                  {t_.amount(fmt(tipItem.value), unit)}
                  <span className="font-normal text-white/50 light:text-black/60">{` · ${Math.round((tipItem.value / totalShare) * 100)}%`}</span>
                </span>
              </div>
            )}
          </div>

          <ul className="mt-2.5">
            {breakdown.map((b, i) => (
              <li key={b.label} className={touched ? undefined : "animate-[ui-umc-grow_0.38s_var(--ease-out-quint)_both]"}>
                <div
                  className={cn(
                    "-mx-2 flex h-8 items-center rounded-[6px] px-2 text-[13px] [transition:background-color_0.12s_ease-out,opacity_0.2s_ease]",
                    seg === i && "bg-white/4",
                    seg !== null && seg !== i && "opacity-45",
                  )}
                >
                  <span aria-hidden className="size-2 rounded-[2px]" style={{ background: b.color }} />
                  <span className="ml-2.5 flex-1 text-white/90">{b.label}</span>
                  <span className="font-medium tabular-nums text-white/90">{fmt(b.shown)}</span>
                  <span className="w-[50px] text-right text-xs tabular-nums text-white/50 light:text-black/60">{Math.round((cur.breakdown[i].value / totalShare) * 100)}%</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-3.5 flex items-center justify-between text-xs leading-[15px]">
            <span className="relative top-px text-[10px] font-medium uppercase tracking-[0.5px] text-white/50 light:text-black/60">{t_.perDay}</span>
            <span key={day ?? "avg"} className={cn("tabular-nums text-white/50 light:text-black/60", IN)}>
              {day !== null ? (
                <>
                  {cur.dayLabels?.[day] ?? `Day ${day + 1}`} · <b className="font-medium text-white/90">{t_.amount(fmt(cur.daily[day] ?? 0), unit)}</b>
                </>
              ) : (
                t_.average(<b className="font-medium text-white/90">{fmt(avg)}</b>)
              )}
            </span>
          </div>
          <div
            ref={barsRef}
            role="img"
            tabIndex={0}
            aria-label={t_.dailyUsage(fmt(cur.used / days), nameText, unit)}
            onPointerMove={onBarsMove}
            onPointerLeave={() => setActiveDay(null)}
            onKeyDown={onBarsKey}
            onBlur={() => setActiveDay(null)}
            className="mt-[9px] flex h-8 items-end outline-none focus-visible:ring-1 focus-visible:ring-white/20"
            style={{ gap: bars > 14 ? 1.8 : 5 }}
          >
            {cur.daily.map((d, i) => {
              const from = prev?.daily[i] ?? 0;
              const v = d == null ? 0 : lerp(prev && prev.daily.length === bars ? from : 0, d, t);
              const h = d == null ? 2 : Math.max(2, (v / maxDay) * 32);
              return (
                <span
                  key={`${bars}-${i}`}
                  className={cn(
                    "flex-1 origin-bottom rounded-[2px] [transition:background-color_0.16s_ease,opacity_0.16s_ease]",
                    d == null ? "bg-white/8" : day === i ? "bg-[#4fb0fe]" : "bg-white/16",
                    rise && d != null && "animate-[ui-umc-rise_0.52s_var(--ease-out-quint)_both]",
                  )}
                  style={{ height: h, opacity: day !== null && day !== i ? 0.6 : 1, animationDelay: rise ? `${i * 18}ms` : undefined }}
                />
              );
            })}
          </div>

          {cur.quotas && cur.quotas.length > 0 && (
            <ul aria-label={t_.quotas} className="mt-4 grid gap-x-[18px] border-t border-white/8 pt-3.5" style={{ gridTemplateColumns: `repeat(${cur.quotas.length}, minmax(0, 1fr))` }}>
              {cur.quotas.map((q, i) => {
                const prevQuota = prev?.quotas?.find((p) => p.label === q.label);
                const u = lerp(prevQuota?.used ?? 0, q.used, t);
                const r = q.limit ? u / q.limit : 0;
                const rFinal = q.limit ? q.used / q.limit : 0;
                const tone = q.limit == null ? "none" : rFinal >= 1 ? "danger" : rFinal >= 0.75 ? "warning" : "ok";
                const color = tone === "danger" ? DANGER : tone === "warning" ? WARNING : OK;
                const shown = u.toFixed(q.precision ?? 0);
                return (
                  <li key={q.label} className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs leading-[15px] text-white/50 light:text-black/60">
                      {q.label}
                      {(tone === "danger" || tone === "warning") && (
                        <span
                          key={tone}
                          role="img"
                          aria-label={tone === "danger" ? t_.atLimit : t_.nearLimit}
                          className="size-1.5 animate-[ui-umc-pop_0.42s_cubic-bezier(0.34,1.56,0.64,1)_both] rounded-[50%]"
                          style={{ background: color }}
                        />
                      )}
                    </p>
                    <p className="mt-[3px] text-[13px] font-medium leading-4 tabular-nums text-white/90">
                      {shown}
                      <span className="font-normal text-white/50 light:text-black/60">{` ${t_.quotaOf} ${q.limit == null ? t_.unlimited : `${q.limit}${q.unit ? ` ${q.unit}` : ""}`}`}</span>
                    </p>
                    {q.limit == null ? (
                      <span
                        role="img"
                        aria-label={t_.unlimitedQuota(q.label, shown)}
                        className="mt-2 block h-1 rounded-[2px]"
                        style={{ background: "repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.08) 0 4px, transparent 4px 8px)" }}
                      />
                    ) : (
                      <span
                        role="meter"
                        aria-label={q.label}
                        aria-valuemin={0}
                        aria-valuemax={q.limit}
                        aria-valuenow={Number(shown)}
                        className="mt-2 block h-1 overflow-hidden rounded-[2px] bg-white/8"
                      >
                        <span className="block h-full rounded-[2px] [transition:background-color_0.26s_ease]" style={{ width: `${Math.min(1, r) * 100}%`, background: color }} />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <footer className="flex h-11 items-center justify-between border-t border-white/8 pl-4 pr-2">
        <p className="flex items-center gap-2 text-xs" aria-live="polite">
          {reached ? (
            <>
              <span aria-hidden className="size-1.5 animate-[ui-umc-pop_0.42s_cubic-bezier(0.34,1.56,0.64,1)_both] rounded-[50%] bg-[#ff6b5f]" />
              <b className={cn("font-medium tabular-nums text-white/90", IN, "[animation-duration:0.26s]")}>{t_.limitReached}</b>
            </>
          ) : (
            <span className={cn("tabular-nums text-white/50 light:text-black/60", IN, "[animation-duration:0.26s]")}>{t_.left(fmt(Math.max(0, cur.limit - used)), unit)}</span>
          )}
        </p>
        {reached
          ? onAddCredits && (
              <button
                type="button"
                onClick={onAddCredits}
                className="h-7 animate-[ui-umc-nudge_0.52s_cubic-bezier(0.34,1.56,0.64,1)_both] rounded-[6px] bg-white/90 px-2.5 text-[13px] font-medium text-[#111113] shadow-[0_1px_2px_0_rgb(0_0_0/0.12)] active:scale-[0.97]"
              >
                <span className={cn("block", IN, "[animation-duration:0.26s]")}>{addCreditsLabel ?? t_.addCredits}</span>
              </button>
            )
          : onUpgrade && (
              <button
                type="button"
                onClick={onUpgrade}
                className="h-7 rounded-[6px] bg-surface px-2.5 text-[13px] font-medium text-white ring-card [transition:background-color_0.28s_ease,transform_0.14s_ease] hover:bg-[#232326] active:scale-[0.97]"
              >
                <span className={cn("block", IN, "[animation-duration:0.26s]")}>{upgradeLabel ?? t_.upgrade}</span>
              </button>
            )}
      </footer>
      {reached && (
        <p role="status" className="sr-only left-0 top-0.5 m-0 text-[13px] text-white/90">
          {t_.limitAnnouncement(nameText, fmt(cur.used), fmt(cur.limit), unit)}
        </p>
      )}
    </section>
  );
}
