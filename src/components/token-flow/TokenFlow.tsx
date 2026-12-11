import { useEffect, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export type TokenFlowUnit = "tokens" | "cost";

export interface TokenFlowNode {
  /** Key referenced by `TokenFlowLink.from` / `to`. */
  id: string;
  /** Card title. */
  label: ReactNode;
  /** Icon at the left of the card (models render it on a white tile). */
  icon?: ReactNode;
  /** Ribbon colour for links leaving a source or entering an outcome. */
  color?: string;
  /** Final fill of the card's bar (0..1); it grows with the node's tokens. Omit for an empty track. */
  bar?: number;
  /** Share of the node's final tokens over which the bar fills, `[from, to]` (default `[0, 0.33]`). */
  barRamp?: [number, number];
  /** Bar colour (defaults to `color`). */
  barColor?: string;
  /** Small logos stacked next to the count (hides the cost). */
  badges?: ReactNode[];
  /** Number shown as `+N` after `badges`. */
  moreBadges?: number;
}

export interface TokenFlowModel extends TokenFlowNode {
  /** Price in dollars per 1K tokens; costs every link that passes through the model. */
  pricePer1K: number;
}

export interface TokenFlowLink {
  /** Source id (source → model) or model id (model → outcome). */
  from: string;
  /** Model id or outcome id. */
  to: string;
  /** Tokens carried once the run is complete. */
  tokens: number;
  /** Ms into the run when the link starts filling. */
  start?: number;
  /** Ms into the run when the link is full. */
  end?: number;
}

/** Every UI text of the diagram that is not a prop of its own (title and toggle options have props). Entries with values are functions. */
export interface TokenFlowLabels {
  /** Accessible name of the Tokens / cost toggle. */
  unit: string;
  /** The word after the token headline, e.g. "tokens". */
  tokens: string;
  /** A token count with its unit, e.g. "90K tokens". The count arrives formatted. */
  tokensCount: (count: string) => string;
  /** Prefix of the previous-run chip, e.g. "Last run". The count follows it. */
  lastRun: string;
  /** Accessible name of a card, e.g. "System prompt: 12.4K tokens, $0.07". Numbers arrive formatted. */
  cardSummary: (name: string, tokens: string, cost: string) => string;
  /** Share of a card in the whole run, e.g. "35% of all". The percentage arrives formatted. */
  shareOfAll: (percent: string) => string;
  /** Price of a model, e.g. "$0.0060 / 1K". The price arrives formatted. */
  pricePer1K: (price: string) => string;
}

const defaultLabels: TokenFlowLabels = {
  unit: "Unit",
  tokens: "tokens",
  tokensCount: (count) => `${count} tokens`,
  lastRun: "Last run",
  cardSummary: (name, tokens, cost) => `${name}: ${tokens} tokens, ${cost}`,
  shareOfAll: (percent) => `${percent} of all`,
  pricePer1K: (price) => `${price} / 1K`,
};

export interface TokenFlowProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Run title. */
  title: ReactNode;
  /** Icon before the title. */
  icon?: ReactNode;
  /** Left column: where tokens come from. */
  sources: TokenFlowNode[];
  /** Middle column: models that consume the tokens. */
  models: TokenFlowModel[];
  /** Right column: what the model output turned into. */
  outcomes: TokenFlowNode[];
  /** Flows between columns. */
  links: TokenFlowLink[];
  /** Tokens of the previous run, shown as a chip. */
  lastRunTokens?: number;
  /** Plays the run from zero (`start`/`end` of each link) when mounted. */
  autoPlay?: boolean;
  /** Fixed run position 0..1; overrides `autoPlay`. */
  progress?: number;
  /** Ribbon colour for model → outcome links without an outcome colour. */
  outputColor?: string;
  /** Selected unit (controlled). Weights the headline and ribbons. */
  unit?: TokenFlowUnit;
  /** Initial unit when uncontrolled. */
  defaultUnit?: TokenFlowUnit;
  /** Called when the Tokens / $ toggle changes. */
  onUnitChange?: (unit: TokenFlowUnit) => void;
  /** Label of the tokens toggle option. */
  tokensLabel?: ReactNode;
  /** Label of the cost toggle option. Defaults to the symbol of `currency`. */
  costLabel?: ReactNode;
  /** ISO 4217 code of the money (prices are given per 1K tokens in this currency). */
  currency?: string;
  /** BCP 47 locale of the default money formatters. Without it money renders as `en-US` (the original look). */
  locale?: string;
  /** Formats a cost on the cards and in the headline. Defaults to `Intl.NumberFormat` with `currency` and `locale` (headline: `$0` for none, `<$0.01` below one cent). */
  formatCost?: (value: number) => string;
  /** Formats a model's price per 1K tokens. Defaults to four decimals in `currency`. */
  formatPrice?: (value: number) => string;
  /** Formats a token count on the cards (`12.3K`). */
  formatTokens?: (value: number) => string;
  /** Formats the token count in the headline and the last-run chip (`90K`). */
  formatHeadTokens?: (value: number) => string;
  /** Override any UI text. */
  labels?: Partial<TokenFlowLabels>;
  className?: string;
}

/* geometry (CSS px), measured from the recording */
const SRC_W = 164;
const MID_W = 188;
const OUT_W = 164;
const GAP_X = 104;
const CARD_H = 64;
const MODEL_H = 72;
const GAP_Y = 8;
const WIDTH = SRC_W + GAP_X + MID_W + GAP_X + OUT_W;
const X_MID = SRC_W + GAP_X;
const X_OUT = X_MID + MID_W + GAP_X;
const PX_PER_TOKEN = 0.15 / 1000;
const PX_PER_DOLLAR = 25;
const MIN_W = 1.2;

// api-audit-ignore format the default locale is a single named constant, kept so money renders as before
const DEFAULT_LOCALE = "en-US";
const defaultTokens = (n: number) => (n < 1000 ? String(Math.round(n)) : `${(n / 1000).toFixed(1)}K`);
const defaultHeadTokens = (n: number) => (n < 1000 ? String(Math.round(n)) : `${Math.round(n / 1000)}K`);
const fmtPct = (p: number) => (p <= 0 ? "0%" : p < 0.01 ? "<1%" : `${Math.round(p * 100)}%`);

function linkAt(l: TokenFlowLink, t: number) {
  const s = l.start ?? 0;
  const e = l.end ?? s;
  if (t >= e) return l.tokens;
  if (t <= s) return 0;
  return (l.tokens * (t - s)) / (e - s);
}

function useRunClock(runEnd: number, playing: boolean) {
  const [t, setT] = useState(playing ? 0 : runEnd);
  useEffect(() => {
    if (!playing) {
      setT(runEnd);
      return;
    }
    // timer-driven (not rAF) so the run also advances in background tabs and headless captures
    let id = 0;
    const t0 = performance.now();
    const tick = () => {
      const el = performance.now() - t0;
      setT(Math.min(el, runEnd));
      if (el < runEnd) id = window.setTimeout(tick, 16);
    };
    id = window.setTimeout(tick, 16);
    return () => window.clearTimeout(id);
  }, [runEnd, playing]);
  return t;
}

const colTops = (count: number, h: number, body: number) => {
  const total = count * h + (count - 1) * GAP_Y;
  const top = (body - total) / 2;
  return Array.from({ length: count }, (_, i) => top + i * (h + GAP_Y));
};

function ribbon(x0: number, y0: number, x1: number, y1: number) {
  const dx = (x1 - x0) / 2;
  return `M${x0} ${y0}C${x0 + dx} ${y0} ${x1 - dx} ${y1} ${x1} ${y1}`;
}

const Sep = () => <span aria-hidden className="mx-[0.3125rem] inline-block h-2.5 w-px bg-white/15 align-[-1px]" />;

/** Sankey-style run diagram: tokens flow from sources through models to outcomes, switchable between token counts and cost, with a chip for the previous run. */
export function TokenFlow({
  title,
  icon,
  sources,
  models,
  outcomes,
  links,
  lastRunTokens,
  autoPlay = true,
  progress,
  outputColor = "#d08c58",
  unit: unitProp,
  defaultUnit = "tokens",
  onUnitChange,
  tokensLabel = "Tokens",
  costLabel,
  currency = "USD",
  locale,
  formatCost,
  formatPrice,
  formatTokens: formatTokensProp,
  formatHeadTokens: formatHeadTokensProp,
  labels: labelOverrides,
  className,
  style,
  ...rest
}: TokenFlowProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const reduced = useReducedMotion();
  const [unit, setUnitValue] = useControllableState<TokenFlowUnit>({ value: unitProp, defaultValue: defaultUnit, onChange: onUnitChange });
  const money = useMemo(() => {
    const nf = (digits: number) =>
      new Intl.NumberFormat(locale ?? DEFAULT_LOCALE, {
        style: "currency",
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        useGrouping: locale !== undefined,
      });
    const two = nf(2);
    const zero = nf(0);
    const four = nf(4);
    return {
      symbol: two.formatToParts(0).find((p) => p.type === "currency")?.value ?? currency,
      cost: (n: number) => two.format(n),
      headCost: (n: number) => (n <= 0 ? zero.format(0) : n < 0.01 ? `<${two.format(0.01)}` : two.format(n)),
      price: (n: number) => four.format(n),
    };
  }, [locale, currency]);
  const fmtTokens = formatTokensProp ?? defaultTokens;
  const fmtHeadTokens = formatHeadTokensProp ?? defaultHeadTokens;
  const fmtCost = formatCost ?? money.cost;
  const fmtHeadCost = formatCost ?? money.headCost;
  const fmtPrice = formatPrice ?? money.price;
  const [hover, setHover] = useState<string | null>(null);
  const fit = useFitScale<HTMLDivElement>(WIDTH);

  const runEnd = useMemo(() => Math.max(0, ...links.map((l) => l.end ?? l.start ?? 0)), [links]);
  const clock = useRunClock(runEnd, autoPlay && progress === undefined && !reduced);
  const t = progress !== undefined ? progress * runEnd : clock;

  const modelById = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const srcIds = useMemo(() => new Set(sources.map((s) => s.id)), [sources]);
  const outById = useMemo(() => new Map(outcomes.map((o) => [o.id, o])), [outcomes]);
  const srcById = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);

  const live = links.map((l) => {
    const tokens = linkAt(l, t);
    const model = modelById.get(srcIds.has(l.from) ? l.to : l.from);
    const cost = (tokens / 1000) * (model?.pricePer1K ?? 0);
    return { ...l, now: tokens, cost, input: srcIds.has(l.from) };
  });

  const finals = new Map<string, number>();
  const tokensOf = new Map<string, number>();
  const costOf = new Map<string, number>();
  const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  for (const l of live) {
    if (l.input) {
      add(tokensOf, l.from, l.now);
      add(costOf, l.from, l.cost);
      add(finals, l.from, l.tokens);
    }
    add(tokensOf, l.to, l.now);
    add(costOf, l.to, l.cost);
    add(finals, l.to, l.tokens);
  }
  const total = live.filter((l) => l.input).reduce((s, l) => s + l.now, 0);
  const totalCost = live.filter((l) => l.input).reduce((s, l) => s + l.cost, 0);

  const bodyH = Math.max(
    sources.length * CARD_H + (sources.length - 1) * GAP_Y,
    models.length * MODEL_H + (models.length - 1) * GAP_Y,
    outcomes.length * CARD_H + (outcomes.length - 1) * GAP_Y,
  );
  const srcTop = colTops(sources.length, CARD_H, bodyH);
  const midTop = colTops(models.length, MODEL_H, bodyH);
  const outTop = colTops(outcomes.length, CARD_H, bodyH);

  // ribbon widths & stacked endpoints
  const weight = (l: (typeof live)[number]) =>
    l.now <= 0 ? 0 : Math.max(MIN_W, unit === "cost" ? l.cost * PX_PER_DOLLAR : l.now * PX_PER_TOKEN);
  const centerOf = (id: string, side: "left" | "right") => {
    const si = sources.findIndex((s) => s.id === id);
    if (si >= 0) return srcTop[si] + CARD_H / 2;
    const mi = models.findIndex((m) => m.id === id);
    if (mi >= 0) return midTop[mi] + MODEL_H / 2;
    const oi = outcomes.findIndex((o) => o.id === id);
    void side;
    return outTop[oi] + CARD_H / 2;
  };
  const order = (id: string) => {
    const lists = [sources, models, outcomes];
    for (const list of lists) {
      const i = list.findIndex((n) => n.id === id);
      if (i >= 0) return i;
    }
    return 0;
  };
  const ribbons = (() => {
    const outStack = new Map<string, number>();
    const inStack = new Map<string, number>();
    const outTotal = new Map<string, number>();
    const inTotal = new Map<string, number>();
    const ws = live.map(weight);
    live.forEach((l, i) => {
      add(outTotal, l.from, ws[i]);
      add(inTotal, l.to, ws[i]);
    });
    const byOut = live.map((l, i) => ({ l, i })).sort((a, b) => order(a.l.to) - order(b.l.to));
    const y0 = new Array<number>(live.length);
    for (const { l, i } of byOut) {
      const used = outStack.get(l.from) ?? 0;
      y0[i] = centerOf(l.from, "right") - (outTotal.get(l.from) ?? 0) / 2 + used + ws[i] / 2;
      outStack.set(l.from, used + ws[i]);
    }
    const byIn = live.map((l, i) => ({ l, i })).sort((a, b) => order(a.l.from) - order(b.l.from));
    const y1 = new Array<number>(live.length);
    for (const { l, i } of byIn) {
      const used = inStack.get(l.to) ?? 0;
      y1[i] = centerOf(l.to, "left") - (inTotal.get(l.to) ?? 0) / 2 + used + ws[i] / 2;
      inStack.set(l.to, used + ws[i]);
    }
    return live
      .map((l, i) => {
        if (ws[i] <= 0) return null;
        const color = l.input
          ? (srcById.get(l.from)?.color ?? outputColor)
          : (outById.get(l.to)?.color ?? outputColor);
        const x0 = l.input ? SRC_W : X_MID + MID_W;
        const x1 = l.input ? X_MID : X_OUT;
        return { key: `${l.from}>${l.to}`, d: ribbon(x0, y0[i], x1, y1[i]), w: ws[i], color: l.input ? color : outputColor, from: l.from, to: l.to };
      })
      .filter((r) => r !== null);
  })();

  const isLit = (from: string, to: string) => !hover || hover === from || hover === to;

  const setUnit = (v: string) => {
    if (v !== "tokens" && v !== "cost") return;
    setUnitValue(v);
  };

  const renderCard = (node: TokenFlowNode, kind: "source" | "model" | "outcome", top: number) => {
    const tk = tokensOf.get(node.id) ?? 0;
    const cost = costOf.get(node.id) ?? 0;
    const fin = finals.get(node.id) ?? 0;
    const [r0, r1] = node.barRamp ?? [0, 0.33];
    const share = fin > 0 ? tk / fin : 0;
    const fill = node.bar ? node.bar * Math.min(1, Math.max(0, (share - r0) / Math.max(1e-6, r1 - r0))) : 0;
    const model = kind === "model" ? (node as TokenFlowModel) : null;
    const left = kind === "source" ? 0 : kind === "model" ? X_MID : X_OUT;
    const w = kind === "source" ? SRC_W : kind === "model" ? MID_W : OUT_W;
    const barColor = node.barColor ?? (model ? outputColor : node.color);
    const dim = hover !== null && hover !== node.id && !live.some((l) => l.now > 0 && ((l.from === hover && l.to === node.id) || (l.to === hover && l.from === node.id)));
    return (
      <div
        key={node.id}
        tabIndex={0}
        role="group"
        aria-label={text.cardSummary(typeof node.label === "string" ? node.label : node.id, fmtTokens(tk), fmtCost(cost))}
        onPointerEnter={() => setHover(node.id)}
        onPointerLeave={() => setHover(null)}
        onFocus={() => setHover(node.id)}
        onBlur={() => setHover(null)}
        className={cn(
          "absolute flex items-center rounded-lg bg-[#2f2f31] transition-[opacity,background-color] duration-200 ease-out-quint hover:bg-[#343437] outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
          dim && "opacity-55",
        )}
        style={{ left, top, width: w, height: kind === "model" ? MODEL_H : CARD_H }}
      >
        {model ? (
          <span className="ml-3 flex size-6 shrink-0 items-center justify-center rounded-md bg-white text-[0.875rem] text-[#1f1f21] shadow-sm">
            {node.icon}
          </span>
        ) : (
          <span className="flex w-9 shrink-0 items-center justify-center text-[0.9375rem] [&_svg]:size-[0.9375rem]" style={{ color: node.color }}>
            {node.icon}
          </span>
        )}
        <div className={cn("min-w-0 flex-1", model ? "pl-2 pr-3 pt-px" : "pr-2.5")}>
          <div className="truncate text-[0.8125rem] leading-[1.0625rem] text-fg">{node.label}</div>
          <div className="flex items-center text-[0.6875rem] leading-[1.0625rem] text-muted tabular-nums">
            <span>{fmtTokens(tk)}</span>
            {node.badges?.length ? (
              <span className="ml-auto flex items-center">
                {node.badges.map((b, i) => (
                  <span
                    key={i}
                    className="-ml-1 flex size-4 items-center justify-center rounded-[0.25rem] bg-white text-[0.6875rem] ring-1 ring-[#2f2f31] first:ml-0"
                  >
                    {b}
                  </span>
                ))}
                {node.moreBadges ? <span className="ml-1 text-fg-soft">+{node.moreBadges}</span> : null}
              </span>
            ) : (
              <>
                <Sep />
                <span>{fmtCost(cost)}</span>
              </>
            )}
          </div>
          <div className={cn("flex items-center gap-2 text-[0.75rem] leading-[1.0625rem] text-muted tabular-nums", model ? "mt-[0.1875rem]" : "mt-1")}>
            <span className="relative h-1 w-[3.4375rem] shrink-0 overflow-hidden rounded-full bg-white/[0.07]">
              <span
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ width: `${Math.min(1, fill) * 100}%`, background: barColor }}
              />
            </span>
            <span className="ml-auto whitespace-nowrap">
              {model ? text.pricePer1K(fmtPrice(model.pricePer1K)) : text.shareOfAll(fmtPct(total > 0 ? tk / total : 0))}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div {...rest} ref={fit.ref} className={cn("flex flex-col text-fg", className)} style={{ width: WIDTH, ...style, ...fit.style }}>
      <div className="flex h-6 items-center">
        {icon ? <span className="mr-2 flex w-4 justify-center text-[0.8125rem] [&_svg]:size-[0.8125rem]">{icon}</span> : null}
        <h3 className="text-[0.8125rem] font-medium">{title}</h3>
        <ToggleGroup.Root
          type="single"
          value={unit}
          onValueChange={setUnit}
          aria-label={text.unit}
          className="ml-auto flex items-center gap-0.5"
        >
          {(
            [
              ["tokens", tokensLabel],
              ["cost", costLabel ?? money.symbol],
            ] as const
          ).map(([v, label]) => (
            <ToggleGroup.Item
              key={v}
              value={v}
              className="h-6 min-w-6 rounded-md px-2 text-[0.8125rem] font-medium text-muted transition-colors duration-150 hover:text-fg data-[state=on]:bg-[#303032] data-[state=on]:text-fg"
            >
              {label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>
      <div className="mt-2 flex h-[1.875rem] items-center tabular-nums" aria-live="off">
        <span className="text-[1.375rem] font-medium leading-none tracking-[-0.01em]">
          {unit === "cost" ? fmtHeadCost(totalCost) : fmtHeadTokens(total)}
        </span>
        <span className="ml-1 mt-1.5 text-[0.75rem] text-muted">
          {unit === "cost" ? "" : text.tokens}
        </span>
        <span aria-hidden className="mx-2 mt-1.5 h-3 w-px bg-white/15" />
        <span className="mt-1.5 text-[0.75rem] text-muted">
          {unit === "cost" ? text.tokensCount(fmtHeadTokens(total)) : fmtHeadCost(totalCost)}
        </span>
        {lastRunTokens !== undefined ? (
          <span className="ml-2.5 mt-1 rounded-md bg-[#303032] px-[0.4375rem] py-[0.125rem] text-[0.75rem] leading-[1rem] text-fg-soft">
            {`${text.lastRun} `}{fmtHeadTokens(lastRunTokens)}
          </span>
        ) : null}
      </div>
      <div className="relative mt-[1.125rem]" style={{ height: bodyH }}>
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={WIDTH} height={bodyH} aria-hidden>
          {ribbons.map((r) => {
            const lit = isLit(r.from, r.to);
            return (
              <g key={r.key} style={{ opacity: lit ? 1 : 0.15, transition: "opacity 200ms" }}>
                <path d={r.d} fill="none" stroke={r.color} strokeOpacity={0.55} strokeWidth={r.w + 1} />
                {r.w > 2.5 ? (
                  <path d={r.d} fill="none" stroke="#1f1f21" strokeOpacity={0.55} strokeWidth={r.w - 1} />
                ) : null}
                {r.w > 2.5 ? <path d={r.d} fill="none" stroke={r.color} strokeOpacity={0.22} strokeWidth={r.w - 1} /> : null}
              </g>
            );
          })}
        </svg>
        {sources.map((n, i) => renderCard(n, "source", srcTop[i]))}
        {models.map((n, i) => renderCard(n, "model", midTop[i]))}
        {outcomes.map((n, i) => renderCard(n, "outcome", outTop[i]))}
      </div>
    </div>
  );
}
