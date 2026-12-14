import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface TokenBudgetModel {
  /** Key referenced by `TokenBudgetRun.model`. */
  id: string;
  /** Legend label. */
  label: string;
  /** Legend swatch colour. */
  color: string;
  /** Swatch colour in the light theme (defaults to `color`). */
  lightColor?: string;
  /** Bar colour (defaults to `color` at reduced opacity). */
  barColor?: string;
  /** Bar colour in the light theme (defaults to `lightColor` at reduced opacity, else `barColor`). */
  lightBarColor?: string;
}

export interface TokenBudgetRun {
  /** Stable id (used for the slide animation). */
  id: string;
  /** Model id. */
  model: string;
  /** Tokens used by the run. */
  tokens: number;
  /** Name shown in the tooltip, e.g. "Run #1212". Defaults to `labels.run(position)`. */
  label?: string;
}

/** Every UI text of the card that is not a prop of its own (title, action label and model labels have props). Entries with values are functions. */
export interface TokenBudgetLabels {
  /** Unit after the average, e.g. "avg / run". */
  avgPerRun: string;
  /** Name of the limit marker. */
  limit: string;
  /** Status while no run is over the limit. */
  withinBudget: string;
  /** Status when runs are over the limit, e.g. "3 over budget". */
  overBudget: (count: number) => string;
  /** Accessible name of the chart. The numbers arrive formatted with `formatTokens`. */
  summary: (info: { runs: number; average: string; limit: string; over: number }) => string;
  /** Name of a run without a `label`, from its 1-based position in the chart. */
  run: (position: number) => string;
  /** Row label of the token count in the run tooltip. */
  tokens: string;
}

const defaultLabels: TokenBudgetLabels = {
  avgPerRun: "avg / run",
  limit: "Limit",
  withinBudget: "Within budget",
  overBudget: (count) => `${count} over budget`,
  summary: ({ runs, over }) => `Tokens per run, ${runs} runs, ${over} over the limit – arrow keys show each one`,
  run: (position) => `Run #${position}`,
  tokens: "Tokens",
};

export interface TokenBudgetProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card title. */
  title: ReactNode;
  /** Icon in the header tile. */
  icon?: ReactNode;
  /** Per-run token budget. */
  limit: number;
  /** Models for colours and the legend. */
  models: TokenBudgetModel[];
  /** Runs initially on the chart, oldest first. */
  runs: TokenBudgetRun[];
  /** Runs that arrive one at a time while `live` (cycled when exhausted). */
  incoming?: TokenBudgetRun[];
  /** Stream `incoming` runs into the chart. */
  live?: boolean;
  /** Ms between incoming runs. */
  interval?: number;
  /** Ms before the bars appear and the stream starts. */
  startDelay?: number;
  /** Number of bars kept on screen. */
  maxBars?: number;
  /** Label of the header action. */
  actionLabel?: ReactNode;
  /** Header action handler; the action is hidden when omitted. */
  onAction?: () => void;
  /** Disables the header action. */
  disabled?: boolean;
  /** Formats token counts (`166k`). */
  formatTokens?: (n: number) => string;
  /** Override any UI text. */
  labels?: Partial<TokenBudgetLabels>;
  className?: string;
}

const defaultFormat = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));

const STEP = 16.5;
const BAR_W = 5;
const PLOT_H = 46; // px between 0 and the limit line
const BAR_SCALE = 44; // px of bar height at the limit
const HEAD = 10; // px above the limit line for over-budget bars
const PLOT_LEFT = 32;
const PLOT_W = 428;
const DESIGN_W = 460;
const PINK = "var(--tb-pink)";

/** Per-run token chart against a budget line; new runs slide in from the right while `live`. Focus the chart (or click a bar) and use the arrow keys to see each run. */
export function TokenBudget({
  title,
  icon,
  limit,
  models,
  runs,
  incoming,
  live = true,
  interval = 800,
  startDelay = 0,
  maxBars = 26,
  actionLabel = "Open",
  onAction,
  disabled,
  formatTokens = defaultFormat,
  labels: labelOverrides,
  className,
  ...rest
}: TokenBudgetProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const uid = useId();
  const [extra, setExtra] = useState<TokenBudgetRun[]>([]);
  const [activeId, setActiveIdState] = useState<string | null>(null);
  const [pointerX, setPointerX] = useState<number | null>(null);
  const setActiveId = (id: string | null) => {
    setPointerX(null);
    setActiveIdState(id);
  };
  const tick = useRef(0);
  const follow = useRef<number | null>(null);
  const [waited, setWaited] = useState(false);
  const ready = startDelay <= 0 || waited;

  useEffect(() => {
    setWaited(false);
    if (startDelay <= 0) return;
    const t = window.setTimeout(() => setWaited(true), startDelay);
    return () => window.clearTimeout(t);
  }, [startDelay]);

  useEffect(() => {
    setExtra([]);
    tick.current = 0;
  }, [runs, incoming]);

  useEffect(() => {
    if (!ready || !live || !incoming?.length) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => {
      const i = tick.current++;
      const src = incoming[i % incoming.length];
      const id = `${src.id}:${i}`;
      setExtra((prev) => [...prev, { ...src, id }].slice(-(maxBars + 1)));
      if (follow.current !== null) {
        setActiveIdState(id);
        setPointerX(follow.current);
      }
    }, interval);
    return () => window.clearInterval(t);
  }, [ready, live, incoming, interval, maxBars]);

  const all = useMemo(() => [...runs, ...extra], [runs, extra]);
  // one extra bar on the left stays mounted so it can fade out while sliding
  const shown = ready ? all.slice(-(maxBars + 1)) : [];
  const visible = all.slice(-maxBars);
  const offset = Math.max(0, all.slice(-(maxBars + 1)).length - visible.length);
  const avg = visible.length ? visible.reduce((s, r) => s + r.tokens, 0) / visible.length : 0;
  const over = visible.filter((r) => r.tokens > limit).length;
  const byId = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const fit = useFitScale<HTMLDivElement>(DESIGN_W);
  const activeIndex = visible.findIndex((r) => r.id === activeId);
  const activeRun = activeIndex >= 0 ? visible[activeIndex] : null;
  const activeModel = activeRun ? byId.get(activeRun.model) : undefined;
  const tipId = `${uid}-tip`;

  const barFill = (m: TokenBudgetModel | undefined) =>
    m?.barColor ?? (m ? `color-mix(in srgb, ${m.color} 70%, transparent)` : "var(--color-muted)");
  const barFillLight = (m: TokenBudgetModel | undefined) =>
    m?.lightBarColor ?? (m?.lightColor ? `color-mix(in srgb, ${m.lightColor} 70%, transparent)` : barFill(m));

  const streaming =
    ready && live && !!incoming?.length && !(typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  const onPlotClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!visible.length || activeId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / fit.scale + 1.5;
    if (streaming) {
      follow.current = x;
      return;
    }
    setActiveIdState(visible[visible.length - 1]!.id);
    setPointerX(x);
  };

  const onPlotKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!visible.length) return;
    const at = activeIndex >= 0 ? activeIndex : visible.length;
    let next: number | null = null;
    if (e.key === "ArrowLeft") next = Math.max(0, at - 1);
    else if (e.key === "ArrowRight") next = Math.min(visible.length - 1, activeIndex < 0 ? 0 : at + 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = visible.length - 1;
    else if (e.key === "Escape") {
      if (activeId) e.stopPropagation();
      follow.current = null;
      setActiveId(null);
      return;
    } else return;
    e.preventDefault();
    follow.current = null;
    setActiveId(visible[next]!.id);
  };

  const tipX = pointerX ?? (activeIndex >= 0 ? PLOT_LEFT + BAR_W + activeIndex * STEP - 4 : 0);

  return (
    <section {...rest} className={cn(
        "@container w-full max-w-[31.25rem] rounded-[12px] bg-white/2 p-0.5 ring-inset-soft [--tb-pink:#f45cae] light:[--tb-pink:#ee3e9e]",
        className,
      )}>
      <style href="ui-token-budget-grow" precedence="default">
        {"@keyframes ui-token-budget-grow{from{opacity:0;transform:scaleY(0.1)}}"}
      </style>
      <header className="flex h-12 items-center gap-2.5 pl-3 pr-2.5">
        {icon != null && (
          <span aria-hidden className="flex size-7 items-center justify-center rounded-[8px] bg-card text-[#6fd398] ring-card [&_svg]:size-4 [&_svg]:stroke-2">
            {icon}
          </span>
        )}
        <h3 className="mr-auto truncate text-sm font-medium text-white">{title}</h3>
        {onAction && (
          <button
            type="button"
            onClick={onAction}
            disabled={disabled}
            className="group inline-flex h-7 items-center gap-1.5 rounded-[6px] bg-card pl-2.5 pr-2 text-[13px] font-medium text-white ring-card transition-[background-color] duration-[160ms] hover:bg-[color-mix(in_srgb,var(--color-card),var(--color-white)_4%)] disabled:pointer-events-none disabled:opacity-45"
          >
            {actionLabel}
            <ArrowRight
              aria-hidden
              className="size-3.5 stroke-[1.5] text-subtle transition-transform duration-200 ease-grow group-hover:[transform:translateX(2px)]"
            />
          </button>
        )}
      </header>

      <div className="rounded-[10px] bg-card px-[18px] pb-3.5 pt-3.5 ring-card">
        <div className="flex h-[26px] items-center @max-[28rem]:h-auto @max-[28rem]:flex-wrap @max-[28rem]:justify-between @max-[28rem]:gap-x-3 @max-[28rem]:gap-y-1">
          <p className="relative -top-px whitespace-nowrap text-[18px]/[26px] font-medium tracking-[-0.2px] tabular-nums text-white">
            {formatTokens(avg)}
            <span className="ml-1 text-xs font-normal tracking-normal text-subtle">{text.avgPerRun}</span>
          </p>
          <span
            aria-hidden
            className="relative h-full flex-1 after:absolute after:inset-x-0 after:top-1/2 after:right-0 after:left-4 after:h-px after:bg-gradient-to-r after:from-transparent after:to-white/10 @max-[28rem]:hidden"
          />
          <span className="inline-flex h-[22px] items-center gap-1 rounded-[6px] bg-card px-2 text-[10px] font-medium tracking-[0.5px] text-fg uppercase ring-card">
            {text.limit}
            <span className="text-white/50 light:text-black/60">·</span>
            <b className="font-medium tabular-nums" style={{ color: PINK }}>
              {formatTokens(limit)}
            </b>
          </span>
          <span
            aria-hidden
            className="relative h-full flex-1 after:absolute after:inset-x-0 after:top-1/2 after:right-3 after:left-0 after:h-px after:bg-gradient-to-r after:from-white/10 after:to-transparent @max-[28rem]:hidden"
          />
          <p className="whitespace-nowrap text-xs leading-4" style={over ? { color: PINK } : undefined} aria-live="polite">
            {over ? text.overBudget(over) : <span className="text-subtle">{text.withinBudget}</span>}
          </p>
        </div>

        <div
          ref={fit.ref}
          role="group"
          tabIndex={0}
          aria-label={text.summary({ runs: visible.length, average: formatTokens(avg), limit: formatTokens(limit), over })}
          aria-describedby={activeRun ? tipId : undefined}
          onClick={onPlotClick}
          onKeyDown={onPlotKey}
          onBlur={() => {
            follow.current = null;
            setActiveId(null);
          }}
          className="relative mt-2 cursor-default outline-none"
          style={{ height: PLOT_H + HEAD, ...fit.style }}
        >
          <span className="absolute left-0 text-[10px] leading-3 tabular-nums" style={{ top: HEAD - 5, color: PINK }}>
            {formatTokens(limit).toLowerCase()}
          </span>
          <span className="absolute left-0 text-[10px] leading-3 tabular-nums text-white/50 light:text-black/60" style={{ top: HEAD + PLOT_H - 6 }}>
            0
          </span>
          <div
            className="absolute top-0 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_24px)]"
            style={{ left: PLOT_LEFT, width: PLOT_W, height: PLOT_H + HEAD }}
          >
            <span className="absolute inset-x-0 h-px bg-[color-mix(in_srgb,var(--tb-pink)_55%,transparent)] light:bg-[color-mix(in_srgb,var(--tb-pink)_50%,transparent)]" style={{ top: HEAD }} />
            {shown.map((run, i) => {
              const slot = i - offset;
              const m = byId.get(run.model);
              const h = Math.max(2, Math.min((run.tokens / limit) * BAR_SCALE, PLOT_H + HEAD));
              const overH = run.tokens > limit ? Math.min(h - PLOT_H, h) : 0;
              const fill = "var(--tb-bar)";
              const dim = activeRun && run.id !== activeRun.id;
              return (
                <span
                  key={run.id}
                  onClick={(e) => {
                    if (slot < 0) return;
                    e.stopPropagation();
                    follow.current = null;
                    setActiveId(run.id);
                  }}
                  className="absolute bottom-0 origin-bottom animate-[ui-token-budget-grow_0.52s_var(--ease-grow)_both] rounded-[2.5px] transition-[left] duration-[620ms] ease-grow [--tb-bar:var(--tb-fill)] light:[--tb-bar:var(--tb-fill-light)]"
                  style={{
                    ["--tb-fill" as string]: barFill(m),
                    ["--tb-fill-light" as string]: barFillLight(m),
                    left: 5.5 + slot * STEP,
                    width: BAR_W,
                    height: h,
                    opacity: dim ? 0.3 : 1,
                    animationDelay: extra.length ? "0ms" : `${Math.max(0, i - 2) * 22}ms`,
                    backgroundImage: overH
                      ? `repeating-linear-gradient(-30deg, ${PINK} 0 3px, transparent 3px 4.5px), linear-gradient(to top, ${fill}, ${fill})`
                      : `linear-gradient(to top, ${fill}, ${fill})`,
                    backgroundSize: overH ? `100% ${overH}px, 100% ${h - overH}px` : undefined,
                    backgroundPosition: overH ? "top, bottom" : undefined,
                    backgroundRepeat: overH ? "no-repeat" : undefined,
                  }}
                />
              );
            })}
          </div>
          {activeRun && (
            <span
              id={tipId}
              role="tooltip"
              className="pointer-events-none absolute z-10 flex w-max animate-[ui-in_0.16s_var(--ease-grow)_both] flex-col gap-0.5 rounded-[8px] bg-card px-2.5 py-2 text-xs leading-4 [--in-y:2px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]"
              style={{ left: Math.min(Math.max(tipX, 0), DESIGN_W - 154), top: -9 }}
            >
              <span className="flex items-center gap-1.5">
                <i aria-hidden className="size-[7px] rounded-[50%] bg-[var(--tb-swatch)] not-italic light:bg-[var(--tb-swatch-light)]" style={{ ["--tb-swatch" as string]: activeModel?.color, ["--tb-swatch-light" as string]: activeModel?.lightColor ?? activeModel?.color }} />
                <span className="font-medium text-fg">{activeRun.label ?? text.run(activeIndex + 1)}</span>
                {activeModel && <span className="text-subtle">· {activeModel.label}</span>}
              </span>
              <span className="flex items-center justify-between gap-4">
                <span className="text-subtle">{text.tokens}</span>
                <b className="font-medium text-fg">{formatTokens(activeRun.tokens)}</b>
              </span>
            </span>
          )}
        </div>

        <ul className="ml-8 mt-4 flex flex-wrap gap-x-4 gap-y-1">
          {models.map((m) => (
            <li key={m.id} className="flex items-center gap-1.5 text-xs leading-4 text-subtle">
              <i
                aria-hidden
                className="size-2 rounded-[2px] bg-[var(--tb-swatch)] light:bg-[var(--tb-swatch-light)]"
                style={{ ["--tb-swatch" as string]: m.color, ["--tb-swatch-light" as string]: m.lightColor ?? m.color }}
              />
              {m.label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
