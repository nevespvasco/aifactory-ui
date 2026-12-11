import { useEffect, useRef, useState, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import { cn } from "@/lib/cn";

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
  /** Secondary quotas shown under the chart. */
  quotas?: UsageQuota[];
}

export interface UsageMeterProps {
  /** Workspace / account name. */
  name: ReactNode;
  /** Muted line under the name (plan, reset date). */
  description?: ReactNode;
  /** Unit noun, e.g. `credits`. */
  unit?: string;
  /** Periods, one tab each. */
  periods: UsagePeriod[];
  /** Controlled period id. */
  period?: string;
  /** Initial period id (uncontrolled). */
  defaultPeriod?: string;
  /** Called when the period tab changes. */
  onPeriodChange?: (id: string) => void;
  /** Fraction of the limit from which the meter turns critical. */
  criticalAt?: number;
  /** Footer action while under the limit. */
  onUpgrade?: () => void;
  /** Footer action when the limit is reached. */
  onAddCredits?: () => void;
  /** Label of the under-limit action. */
  upgradeLabel?: ReactNode;
  /** Label of the limit-reached action. */
  addCreditsLabel?: ReactNode;
  /** Count-up / transition duration in ms (0 disables). */
  duration?: number;
  className?: string;
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const ease = (t: number) => 1 - Math.pow(1 - t, 4);

/** Tweens 0→1 every time `key` changes (and on mount). */
function useProgress(key: string, duration: number) {
  const [t, setT] = useState(duration > 0 ? 0 : 1);
  useEffect(() => {
    if (duration <= 0 || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setT(1);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setT(ease(p));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    setT(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key, duration]);
  return t;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Plan usage card: headline meter with category breakdown, per-day bars and secondary quotas, switchable by period. */
export function UsageMeter({
  name,
  description,
  unit = "credits",
  periods,
  period: periodProp,
  defaultPeriod,
  onPeriodChange,
  criticalAt = 0.95,
  onUpgrade,
  onAddCredits,
  upgradeLabel = "Upgrade",
  addCreditsLabel = "Add credits",
  duration = 1100,
  className,
}: UsageMeterProps) {
  const [state, setState] = useState(defaultPeriod ?? periods[0]?.id);
  const id = periodProp ?? state;
  const cur = periods.find((p) => p.id === id) ?? periods[0];
  const prevRef = useRef<UsagePeriod | null>(null);
  const shownRef = useRef<UsagePeriod | null>(null);
  if (shownRef.current?.id !== cur.id) {
    prevRef.current = shownRef.current;
    shownRef.current = cur;
  }
  const prev = prevRef.current;
  const t = useProgress(cur.id, duration);

  const used = lerp(prev?.used ?? 0, cur.used, t);
  const ratio = cur.limit > 0 ? used / cur.limit : 0;
  const pct = Math.round(ratio * 100);
  const critical = ratio >= criticalAt;
  const reached = cur.used >= cur.limit && t > 0.9;
  const breakdown = cur.breakdown.map((b, i) => ({ ...b, value: lerp(prev?.breakdown[i]?.value ?? 0, b.value, t) }));
  const totalShare = cur.breakdown.reduce((s, b) => s + b.value, 0) || 1;
  const days = cur.daily.filter((d) => d != null).length || 1;
  const avg = lerp(prev ? prev.used / (prev.daily.filter((d) => d != null).length || 1) : cur.used / days, cur.used / days, t);
  const maxDay = Math.max(1, ...cur.daily.map((d) => d ?? 0), ...(prev?.daily.map((d) => d ?? 0) ?? []));

  return (
    <Tabs.Root
      value={cur.id}
      onValueChange={(v) => {
        if (periodProp === undefined) setState(v);
        onPeriodChange?.(v);
      }}
      className={cn("w-[28.75rem] rounded-xl border border-line bg-surface shadow-card", className)}
    >
      <div className="px-4 pt-4">
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <h3 className="mt-0.5 text-[0.9375rem] font-medium leading-5 text-fg">{name}</h3>
            {description != null && <p className="mt-px text-xs leading-[1.125rem] text-subtle">{description}</p>}
          </div>
          <Tabs.List aria-label="Period" className="flex shrink-0 gap-2">
            {periods.map((p) => (
              <Tabs.Trigger
                key={p.id}
                value={p.id}
                className="h-7 rounded-md border border-line px-[0.5625rem] text-[0.8125rem] font-medium text-muted transition-colors duration-150 hover:text-fg data-[state=active]:bg-hover data-[state=active]:text-fg"
              >
                {p.label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </div>

        <Tabs.Content value={cur.id} forceMount className="outline-none">
          <div className="mt-[0.8125rem] flex items-end justify-between">
            <p className="flex items-baseline gap-2">
              <span className="text-[1.5625rem] font-medium leading-8 tabular-nums text-fg">{fmt(used)}</span>
              <span className="text-[0.78125rem] text-muted">of {fmt(cur.limit)} {unit}</span>
            </p>
            <span
              className={cn(
                "mb-1.5 flex h-5 items-center gap-1.5 rounded-xs px-1.5 text-xs font-medium tabular-nums tracking-wide transition-colors duration-300",
                critical ? "bg-danger-bg text-[#f0655a]" : "bg-hover text-fg-soft",
              )}
            >
              {critical && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
              {pct}%
            </span>
          </div>

          <div
            role="meter"
            aria-label={`${unit} used`}
            aria-valuemin={0}
            aria-valuemax={cur.limit}
            aria-valuenow={Math.round(used)}
            className="mt-[0.875rem] flex h-2 gap-0.5 overflow-hidden rounded-full bg-hover"
          >
            {breakdown.map((b) => (
              <span key={b.label} className="h-full first:rounded-l-full" style={{ width: `${(b.value / cur.limit) * 100}%`, background: b.color }} />
            ))}
          </div>

          <ul className="mt-[0.875rem]">
            {breakdown.map((b, i) => (
              <li key={b.label} className="flex h-8 items-center text-[0.84375rem]">
                <span aria-hidden className="size-2 rounded-[0.125rem]" style={{ background: b.color }} />
                <span className="ml-2.5 flex-1 text-fg">{b.label}</span>
                <span className="font-medium tabular-nums text-fg">{fmt(b.value)}</span>
                <span className="w-[3.125rem] text-right text-[0.78125rem] tabular-nums text-subtle">
                  {Math.round((cur.breakdown[i].value / totalShare) * 100)}%
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex items-center justify-between">
            <span className="text-[0.65625rem] font-medium uppercase tracking-[0.05em] text-subtle">Per day</span>
            <span className="text-[0.78125rem] text-muted">
              Avg <span className="font-medium tabular-nums text-fg">{fmt(avg)}</span> / day
            </span>
          </div>
          <div className="mt-[0.4375rem] flex h-8 items-end gap-[1.8px]" role="img" aria-label={`Daily usage, average ${fmt(avg)} per day`}>
            {cur.daily.map((d, i) => {
              const from = prev?.daily[i] ?? 0;
              const v = lerp(from, d ?? 0, t);
              return (
                <span
                  key={i}
                  className={cn("flex-1 rounded-[0.125rem]", d == null && v < 1 ? "bg-hover" : "bg-[#3a3a3d]")}
                  style={{ height: Math.max(1, (v / maxDay) * 32) }}
                />
              );
            })}
          </div>

          {cur.quotas && cur.quotas.length > 0 && (
            <dl className="mt-4 grid gap-[1.125rem] border-t border-line pb-4 pt-[0.8125rem]" style={{ gridTemplateColumns: `repeat(${cur.quotas.length}, minmax(0, 1fr))` }}>
              {cur.quotas.map((q, i) => {
                const u = lerp(prev?.quotas?.[i]?.used ?? 0, q.used, t);
                const r = q.limit ? u / q.limit : 0;
                const tone = q.limit == null ? "none" : r >= 1 ? "danger" : r >= 0.75 ? "warning" : "ok";
                const color = tone === "danger" ? "#f0655a" : tone === "warning" ? "#e8b93d" : "#4aa3f5";
                return (
                  <div key={q.label}>
                    <dt className="flex items-center gap-2 text-[0.78125rem] leading-[1.125rem] text-muted">
                      {q.label}
                      {(tone === "danger" || tone === "warning") && (
                        <span className="size-1.5 rounded-full" style={{ background: color }} role="img" aria-label={tone === "danger" ? "Limit reached" : "Near limit"} />
                      )}
                    </dt>
                    <dd className="text-[0.84375rem] leading-[1.125rem] text-muted">
                      <span className="font-medium tabular-nums text-fg">{u.toFixed(q.precision ?? 0)}</span> of{" "}
                      {q.limit == null ? "∞" : `${q.limit}${q.unit ? ` ${q.unit}` : ""}`}
                    </dd>
                    <div
                      aria-hidden
                      className="mt-[0.5625rem] h-[0.1875rem] overflow-hidden rounded-full bg-hover"
                      style={q.limit == null ? { background: "repeating-linear-gradient(-55deg,#333336 0 3px,transparent 3px 6px)" } : undefined}
                    >
                      {q.limit != null && <span className="block h-full rounded-full" style={{ width: `${Math.min(1, r) * 100}%`, background: color }} />}
                    </div>
                  </div>
                );
              })}
            </dl>
          )}
        </Tabs.Content>
      </div>

      <footer className="flex h-11 items-center justify-between border-t border-line pl-4 pr-2">
        <p className="flex items-center gap-2 text-[0.78125rem]" aria-live="polite">
          {reached ? (
            <>
              <span aria-hidden className="size-1.5 rounded-full bg-[#f0655a]" />
              <span className="font-medium text-fg">Limit reached</span>
            </>
          ) : (
            <span className="tabular-nums text-subtle">{fmt(Math.max(0, cur.limit - used))} {unit} left</span>
          )}
        </p>
        {reached
          ? onAddCredits && (
              <button type="button" onClick={onAddCredits} className="h-7 rounded-md bg-solid px-2.5 text-[0.84375rem] font-medium text-solid-fg shadow-button transition-[background-color,transform] duration-150 hover:bg-solid-hover active:scale-[0.97]">
                {addCreditsLabel}
              </button>
            )
          : onUpgrade && (
              <button type="button" onClick={onUpgrade} className="h-7 rounded-md border border-line bg-surface px-2.5 text-[0.84375rem] font-medium text-fg transition-[background-color,transform] duration-150 hover:bg-hover active:scale-[0.97]">
                {upgradeLabel}
              </button>
            )}
      </footer>
    </Tabs.Root>
  );
}
