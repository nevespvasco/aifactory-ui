import { useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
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
  /** Ribbon colour for links leaving a source or entering an outcome; also the colour of the card's icon and share bar. */
  color?: string;
  /** `color` in the light theme (defaults to `color`). */
  colorLight?: string;
  /** Not used any more: the bar shows the node's share of the run. Kept so existing data still type-checks. */
  bar?: number;
  /** Not used any more (see `bar`). */
  barRamp?: [number, number];
  /** Share bar colour (defaults to `color`). */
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
  /** Shape of the fill between `start` and `end`: 1 is linear, above 1 starts slow, below 1 starts fast. */
  ease?: number;
}

/** Every UI text of the diagram that is not a prop of its own (title and toggle options have props). Entries with values are functions. */
export interface TokenFlowLabels {
  /** Accessible name of the Tokens / cost toggle. */
  unit: string;
  /** Accessible name of the cost option of the toggle. */
  costToggle: string;
  /** The word after the token headline, e.g. "tokens". */
  tokens: string;
  /** The word after the cost headline, e.g. "spent". */
  spent: string;
  /** A token count with its unit, e.g. "90K tokens". The count arrives formatted. */
  tokensCount: (count: string) => string;
  /** Prefix of the previous-run chip, e.g. "Last run". The count follows it. */
  lastRun: string;
  /** Accessible name of the diagram. */
  diagram: (title: string) => string;
  /**
   * Accessible name of a card. Numbers arrive formatted; `suffix` already carries its own punctuation. `shown` is the text
   * the card displays under its name, in order: the name must contain it contiguously after the card name.
   */
  cardSummary: (name: string, tokens: string, cost: string, share?: string, suffix?: string, shown?: string[]) => string;
  /** Share of a card in the whole run, e.g. "35% of all". The percentage arrives formatted. */
  shareOfAll: (percent: string) => string;
  /** Price of a model, e.g. "$0.0060 / 1K". The price arrives formatted. */
  pricePer1K: (price: string) => string;
  /** The price in a card's accessible name, e.g. "$0.0060 per 1K tokens". */
  pricePerThousand: (price: string) => string;
  /** The destinations in a card's accessible name, e.g. "to Claude 9.0K, GPT 1.2K". */
  flowTo: (list: string) => string;
  /** Accessible name of the details panel of a node. */
  details: (name: string) => string;
  /** Column headings of the details panel. */
  tokensTerm: string;
  costTerm: string;
  shareTerm: string;
  /** Headings of the lists in the details panel. */
  to: string;
  from: string;
}

const defaultLabels: TokenFlowLabels = {
  unit: "Show",
  costToggle: "Cost in dollars",
  tokens: "tokens",
  spent: "spent",
  tokensCount: (count) => `${count} tokens`,
  lastRun: "Last run",
  diagram: (title) => `${title}: sources, models and outcomes`,
  cardSummary: (name, tokens, cost, share, suffix, shown) =>
    shown ? `${name} ${shown.join(" ")}${suffix ?? ""}` : `${name}, ${tokens} tokens, ${cost}${share ? `, ${share}` : ""}${suffix ?? ""}`,
  shareOfAll: (percent) => `${percent} of all`,
  pricePer1K: (price) => `${price} / 1K`,
  pricePerThousand: (price) => `${price} per 1K tokens`,
  flowTo: (list) => `to ${list}`,
  details: (name) => `${name} details`,
  tokensTerm: "Tokens",
  costTerm: "Cost",
  shareTerm: "Share",
  to: "To",
  from: "From",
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
  /** Cost of the previous run, shown in the chip while the unit is cost. Without it the chip keeps the token count. */
  lastRunCost?: number;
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
  /** Id of the node whose details panel is open, `null` for none (controlled). */
  selected?: string | null;
  /** Initially open node when uncontrolled. */
  defaultSelected?: string | null;
  /** Called when a card is clicked (its id) or the panel is dismissed (`null`). */
  onSelectedChange?: (id: string | null) => void;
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
const PAD_Y = 6;
const WIDTH = SRC_W + GAP_X + MID_W + GAP_X + OUT_W;
const X_MID = SRC_W + GAP_X;
const X_OUT = X_MID + MID_W + GAP_X;
const RIBBON_INSET = 10;
const PANEL_W = 256;
const PANEL_GAP = 12;
const PX_PER_TOKEN = 0.15 / 1000;
const PX_PER_DOLLAR = 25;
const MIN_W = 1.2;
const TICK_MS = 48;
const CATCH_UP = 0.13;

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
  return l.tokens * Math.pow((t - s) / (e - s), l.ease ?? 1);
}

/** Plays the run on 48 ms ticks: `live` follows the schedule, `shown` is what the screen counts up to it. */
function useRunClock(links: TokenFlowLink[], runEnd: number, playing: boolean, fixedT: number | undefined) {
  const live = (t: number) => links.map((l) => linkAt(l, t));
  const [state, setState] = useState(() => {
    const t = playing ? 0 : (fixedT ?? runEnd);
    const now = live(t);
    return { live: now, shown: playing ? now.map(() => 0) : now };
  });
  const shownRef = useRef(state.shown);
  useEffect(() => {
    if (!playing) {
      const t = fixedT ?? runEnd;
      const now = links.map((l) => linkAt(l, t));
      shownRef.current = now;
      setState({ live: now, shown: now });
      return;
    }
    // timer-driven (not rAF) so the run also advances in background tabs and headless captures
    let id = 0;
    const t0 = performance.now();
    shownRef.current = links.map(() => 0);
    const tick = () => {
      const t = performance.now() - t0;
      const now = links.map((l) => linkAt(l, t));
      let settled = t >= runEnd;
      const next = now.map((target, i) => {
        const cur = shownRef.current[i] ?? 0;
        const v = cur + (target - cur) * CATCH_UP;
        if (Math.abs(target - v) < 0.5) return target;
        settled = false;
        return v;
      });
      shownRef.current = next;
      setState({ live: now, shown: next });
      if (!settled) id = window.setTimeout(tick, TICK_MS);
    };
    id = window.setTimeout(tick, TICK_MS);
    return () => window.clearTimeout(id);
  }, [links, runEnd, playing, fixedT]);
  return state;
}

const colTops = (count: number, h: number, body: number) => {
  const total = count * h + (count - 1) * GAP_Y;
  const top = (body - total) / 2 + PAD_Y;
  return Array.from({ length: count }, (_, i) => top + i * (h + GAP_Y));
};

function ribbon(x0: number, y0: number, x1: number, y1: number) {
  const dx = (x1 - x0) / 2;
  return `M${x0} ${y0}C${x0 + dx} ${y0} ${x1 - dx} ${y1} ${x1} ${y1}`;
}

const Sep = () => (
  <i aria-hidden className="mx-1.5 inline-block h-2.5 w-px bg-white/20 align-[-1px]">
    {" "}
  </i>
);

const RING_ACTIVE =
  "[box-shadow:0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_14%,transparent),0_2px_6px_-2px_rgb(0_0_0/0.5)]";
const RING_HOVER =
  "hover:[box-shadow:0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_14%,transparent),0_2px_6px_-2px_rgb(0_0_0/0.5)]";
const accent = (n: TokenFlowNode) => ({ "--tf-c": n.color, "--tf-cl": n.colorLight ?? n.color }) as CSSProperties;
const TILE = "bg-white light:bg-[#fff] [box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.12),0_1px_1px_0_rgb(0_0_0/0.04)]";

type NodeKind = "source" | "model" | "outcome";

/** Sankey-style run diagram: tokens flow from sources through models to outcomes, switchable between token counts and cost, with a chip for the previous run. */
export function TokenFlow({
  title,
  icon,
  sources,
  models,
  outcomes,
  links,
  lastRunTokens,
  lastRunCost,
  autoPlay = true,
  progress,
  outputColor = "#d08c58",
  unit: unitProp,
  defaultUnit = "tokens",
  onUnitChange,
  selected: selectedProp,
  defaultSelected = null,
  onSelectedChange,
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
  onKeyDown,
  ...rest
}: TokenFlowProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const reduced = useReducedMotion();
  const [unit, setUnitValue] = useControllableState<TokenFlowUnit>({ value: unitProp, defaultValue: defaultUnit, onChange: onUnitChange });
  const [selected, setSelected] = useControllableState<string | null>({
    value: selectedProp,
    defaultValue: defaultSelected,
    onChange: onSelectedChange,
  });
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
  const playing = autoPlay && progress === undefined && !reduced;
  const clock = useRunClock(links, runEnd, playing, progress !== undefined ? progress * runEnd : undefined);

  const modelById = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const srcIds = useMemo(() => new Set(sources.map((s) => s.id)), [sources]);
  const outById = useMemo(() => new Map(outcomes.map((o) => [o.id, o])), [outcomes]);
  const srcById = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);
  const nodeById = useMemo(() => new Map<string, { node: TokenFlowNode; kind: NodeKind }>([
    ...sources.map((n) => [n.id, { node: n, kind: "source" as const }] as const),
    ...models.map((n) => [n.id, { node: n, kind: "model" as const }] as const),
    ...outcomes.map((n) => [n.id, { node: n, kind: "outcome" as const }] as const),
  ]), [sources, models, outcomes]);

  const measure = (values: number[]) => {
    const rows = links.map((l, i) => {
      const now = values[i] ?? 0;
      const model = modelById.get(srcIds.has(l.from) ? l.to : l.from);
      return { ...l, now, cost: (now / 1000) * (model?.pricePer1K ?? 0), input: srcIds.has(l.from) };
    });
    const tokensOf = new Map<string, number>();
    const costOf = new Map<string, number>();
    const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
    for (const l of rows) {
      if (l.input) {
        add(tokensOf, l.from, l.now);
        add(costOf, l.from, l.cost);
      }
      add(tokensOf, l.to, l.now);
      add(costOf, l.to, l.cost);
    }
    const inputs = rows.filter((l) => l.input);
    return {
      rows,
      tokensOf,
      costOf,
      total: inputs.reduce((s, l) => s + l.now, 0),
      totalCost: inputs.reduce((s, l) => s + l.cost, 0),
    };
  };
  const shown = measure(clock.shown);
  const live = measure(clock.live);
  const { rows, tokensOf, costOf, total, totalCost } = shown;

  const bodyH = Math.max(
    sources.length * CARD_H + (sources.length - 1) * GAP_Y,
    models.length * MODEL_H + (models.length - 1) * GAP_Y,
    outcomes.length * CARD_H + (outcomes.length - 1) * GAP_Y,
  );
  const stageH = bodyH + PAD_Y * 2;
  const srcTop = colTops(sources.length, CARD_H, bodyH);
  const midTop = colTops(models.length, MODEL_H, bodyH);
  const outTop = colTops(outcomes.length, CARD_H, bodyH);

  const weight = (l: (typeof rows)[number]) =>
    l.now <= 0 ? 0 : Math.max(MIN_W, unit === "cost" ? l.cost * PX_PER_DOLLAR : l.now * PX_PER_TOKEN);
  const centerOf = (id: string) => {
    const si = sources.findIndex((s) => s.id === id);
    if (si >= 0) return srcTop[si] + CARD_H / 2;
    const mi = models.findIndex((m) => m.id === id);
    if (mi >= 0) return midTop[mi] + MODEL_H / 2;
    const oi = outcomes.findIndex((o) => o.id === id);
    return outTop[oi] + CARD_H / 2;
  };
  const order = (id: string) => {
    for (const list of [sources, models, outcomes]) {
      const i = list.findIndex((n) => n.id === id);
      if (i >= 0) return i;
    }
    return 0;
  };
  const ribbons = (() => {
    const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
    const outStack = new Map<string, number>();
    const inStack = new Map<string, number>();
    const outTotal = new Map<string, number>();
    const inTotal = new Map<string, number>();
    const ws = rows.map(weight);
    rows.forEach((l, i) => {
      add(outTotal, l.from, ws[i]);
      add(inTotal, l.to, ws[i]);
    });
    const byOut = rows.map((l, i) => ({ l, i })).sort((a, b) => order(a.l.to) - order(b.l.to));
    const y0 = new Array<number>(rows.length);
    for (const { l, i } of byOut) {
      const used = outStack.get(l.from) ?? 0;
      y0[i] = centerOf(l.from) - (outTotal.get(l.from) ?? 0) / 2 + used + ws[i] / 2;
      outStack.set(l.from, used + ws[i]);
    }
    const byIn = rows.map((l, i) => ({ l, i })).sort((a, b) => order(a.l.from) - order(b.l.from));
    const y1 = new Array<number>(rows.length);
    for (const { l, i } of byIn) {
      const used = inStack.get(l.to) ?? 0;
      y1[i] = centerOf(l.to) - (inTotal.get(l.to) ?? 0) / 2 + used + ws[i] / 2;
      inStack.set(l.to, used + ws[i]);
    }
    return rows
      .map((l, i) => {
        if (ws[i] <= 0) return null;
        const color = l.input ? (srcById.get(l.from)?.color ?? outputColor) : (outById.get(l.to)?.color ?? outputColor);
        const x0 = (l.input ? SRC_W : X_MID + MID_W) - RIBBON_INSET;
        const x1 = (l.input ? X_MID : X_OUT) + RIBBON_INSET;
        return { key: `${l.from}>${l.to}`, d: ribbon(x0, y0[i], x1, y1[i]), w: ws[i], color: l.input ? color : outputColor, from: l.from, to: l.to };
      })
      .filter((r) => r !== null);
  })();

  const isLit = (from: string, to: string) => !hover || hover === from || hover === to;

  const setUnit = (v: string) => {
    if (v !== "tokens" && v !== "cost") return;
    setUnitValue(v);
  };

  const nameOf = (node: TokenFlowNode) => (typeof node.label === "string" ? node.label : node.id);
  const share = (id: string, from: typeof shown) => (from.total > 0 ? (from.tokensOf.get(id) ?? 0) / from.total : 0);
  const tokenText = (n: number) => (unit === "cost" ? text.tokensCount(fmtTokens(n)) : fmtTokens(n));

  const renderCard = (node: TokenFlowNode, kind: NodeKind, top: number) => {
    const tk = tokensOf.get(node.id) ?? 0;
    const cost = costOf.get(node.id) ?? 0;
    const model = kind === "model" ? (node as TokenFlowModel) : null;
    const left = kind === "source" ? 0 : kind === "model" ? X_MID : X_OUT;
    const w = kind === "source" ? SRC_W : kind === "model" ? MID_W : OUT_W;
    const fill = model ? 0 : share(node.id, shown);
    const barColor = node.barColor ?? node.color ?? outputColor;
    const dim =
      hover !== null &&
      hover !== node.id &&
      !rows.some((l) => l.now > 0 && ((l.from === hover && l.to === node.id) || (l.to === hover && l.from === node.id)));
    const open = selected === node.id;
    const liveTk = live.tokensOf.get(node.id) ?? 0;
    const flows = live.rows
      .filter((l) => l.from === node.id && l.now > 0)
      .map((l) => `${nameOf(nodeById.get(l.to)?.node ?? node)} ${fmtTokens(l.now)}`)
      .join(", ");
    const shownParts = [
      ...(node.badges?.length
        ? [fmtTokens(tk), node.moreBadges ? `+${node.moreBadges}` : ""]
        : unit === "cost"
          ? [fmtCost(cost), text.tokensCount(fmtTokens(tk))]
          : [fmtTokens(tk), fmtCost(cost)]),
      model ? text.pricePer1K(fmtPrice(model.pricePer1K)) : text.shareOfAll(fmtPct(share(node.id, shown))),
    ].filter(Boolean);
    const suffix = model ? `, ${text.pricePerThousand(fmtPrice(model.pricePer1K))}` : flows ? ` – ${text.flowTo(flows)}` : "";
    return (
      <button
        key={node.id}
        type="button"
        aria-expanded={open}
        aria-label={text.cardSummary(
          nameOf(node),
          fmtTokens(liveTk),
          fmtHeadCost(live.costOf.get(node.id) ?? 0),
          text.shareOfAll(fmtPct(share(node.id, live))),
          suffix,
          shownParts,
        )}
        onPointerEnter={() => setHover(node.id)}
        onPointerLeave={() => setHover(null)}
        onFocus={() => setHover(node.id)}
        onBlur={() => setHover(null)}
        onClick={() => setSelected(open ? null : node.id)}
        className={cn(
          "absolute cursor-pointer bg-[#2e2e30] light:bg-[#fff] text-left outline-none ring-card-soft transition-shadow duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#4d8dff]/60",
          kind === "model" ? "rounded-[10px]" : "rounded-[8px]",
          RING_HOVER,
          open && RING_ACTIVE,
        )}
        style={{ left, top, width: w, height: kind === "model" ? MODEL_H : CARD_H }}
      >
        <span
          className={cn(
            "absolute h-[55px] transition-opacity duration-[220ms] ease-[ease]",
            kind === "model" ? "left-3 top-[9px] w-[164px]" : "left-2.5 top-[5px] w-[144px]",
            dim && "opacity-40",
          )}
        >
          {model ? (
            <span
              className={cn(
                "absolute left-0 top-[calc(50%-0.5px)] flex size-6 -translate-y-1/2 items-center justify-center rounded-[6px] text-[14px] text-[#1f1f21]",
                TILE,
              )}
            >
              {node.icon}
            </span>
          ) : (
            <span
              className="absolute left-0 top-[calc(50%-0.5px)] flex w-[18px] -translate-y-1/2 items-center justify-center text-[16px] text-(--tf-c) light:text-(--tf-cl) [&_svg]:size-4"
              style={accent(node)}
            >
              {node.icon}
            </span>
          )}
          <span className={cn("absolute inset-y-0 right-0 flex flex-col pt-[0.5px]", model ? "left-8" : "left-[26px]")}>
            <span className={cn("block h-4 truncate text-[13px] leading-4 text-white/90 light:text-[#1f1f1f]", model && "font-medium")}>{node.label}</span>{" "}
            <span className="mt-0.5 flex h-3.5 items-center text-[11px] leading-[14px] text-white/50 light:text-[#8c8c8c] tabular-nums">
              {node.badges?.length ? (
                <>
                  <span>{fmtTokens(tk)}</span>{" "}
                  <span className="ml-auto flex items-center">
                    {node.badges.map((b, i) => (
                      <span
                        key={i}
                        className={cn(
                          "-ml-1 flex size-4 items-center justify-center rounded-[4.5px] text-[10px] [box-shadow:0_0_0_1.5px_#1c1c1e,inset_0_0_0_0.5px_rgb(0_0_0/0.12)] light:[box-shadow:0_0_0_1.5px_#fff,inset_0_0_0_0.5px_rgb(0_0_0/0.1)] first:ml-0 [&_svg]:size-2.5",
                          "bg-white light:bg-[#fff] text-black",
                        )}
                      >
                        {b}
                      </span>
                    ))}
                    {node.moreBadges ? <span className="ml-[3px] font-medium">+{node.moreBadges}</span> : null}
                  </span>
                </>
              ) : (
                <span className="whitespace-nowrap">
                  {unit === "cost" ? fmtCost(cost) : fmtTokens(tk)}
                  <Sep />
                  {unit === "cost" ? text.tokensCount(fmtTokens(tk)) : fmtCost(cost)}
                </span>
              )}
            </span>{" "}
            <span className="mt-[7px] flex h-3.5 items-center gap-2 text-[11px] leading-[14px] text-white/50 light:text-[#8c8c8c] tabular-nums">
              <span className="relative h-1 flex-1 overflow-hidden rounded-[2px] bg-fill">
                {fill > 0 ? (
                  <i
                    className="absolute inset-y-0 left-0 block rounded-[2px] bg-[color-mix(in_srgb,var(--tf-b)_75%,transparent)] light:bg-[color-mix(in_srgb,var(--tf-bl)_75%,transparent)] transition-[width] duration-500 ease-grow"
                    style={{ width: `${Math.min(1, fill) * 100}%`, "--tf-b": barColor, "--tf-bl": node.barColor ?? node.colorLight ?? barColor } as CSSProperties}
                  />
                ) : null}
              </span>
              <span className="whitespace-nowrap">
                {model ? text.pricePer1K(fmtPrice(model.pricePer1K)) : text.shareOfAll(fmtPct(share(node.id, shown)))}
              </span>
            </span>
          </span>
        </span>
      </button>
    );
  };

  const renderPanel = () => {
    const entry = selected ? nodeById.get(selected) : undefined;
    if (!entry) return null;
    const { node, kind } = entry;
    const model = kind === "model" ? (node as TokenFlowModel) : null;
    const mine = rows.filter((l) => l.from === node.id || l.to === node.id);
    const list = (dir: "to" | "from") => {
      const items = mine
        .filter((l) => (dir === "to" ? l.from === node.id : l.to === node.id))
        .filter((l) => (kind === "model" ? (dir === "to") !== l.input : true))
        .map((l) => ({ node: nodeById.get(dir === "to" ? l.to : l.from), now: l.now }))
        .filter((r): r is { node: { node: TokenFlowNode; kind: NodeKind }; now: number } => r.node !== undefined);
      const max = Math.max(0, ...items.map((r) => r.now));
      return { items, max };
    };
    const lists = (kind === "source" ? ["to"] : kind === "model" ? ["from", "to"] : ["from"]) as ("to" | "from")[];
    const sections = lists.map((dir) => ({ dir, ...list(dir) })).filter((s) => s.items.length > 0);
    const rowsCount = sections.reduce((n, s) => n + s.items.length, 0);
    const height = 132 + rowsCount * 26 + Math.max(0, sections.length - 1) * 31;
    const cardTop = kind === "source" ? srcTop[sources.indexOf(node)] : kind === "model" ? midTop[models.findIndex((m) => m.id === node.id)] : outTop[outcomes.indexOf(node)];
    const panelLeft = kind === "source" ? SRC_W + PANEL_GAP : kind === "model" ? X_MID + MID_W + PANEL_GAP : X_OUT - PANEL_GAP - PANEL_W;
    const panelTop = Math.min(Math.max(cardTop - 24, 4), stageH - height - 4);
    const tk = tokensOf.get(node.id) ?? 0;
    const cost = costOf.get(node.id) ?? 0;
    const cols: [string, string][] = [
      [text.tokensTerm, fmtTokens(tk)],
      [text.costTerm, fmtHeadCost(cost)],
      [text.shareTerm, fmtPct(share(node.id, shown))],
    ];
    return (
      <div
        key={node.id}
        role="dialog"
        aria-label={text.details(nameOf(node))}
        className="absolute z-10 animate-[ui-token-flow-open_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-xl bg-surface px-3 pb-3 pt-3.5 [box-shadow:0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_12%,transparent),0_18px_40px_-12px_rgb(0_0_0/0.6),0_4px_10px_-4px_rgb(0_0_0/0.4)]"
        style={{ left: panelLeft, top: panelTop, width: PANEL_W }}
      >
        <div className="flex h-4 items-center gap-2.5">
          {model ? (
            <span className={cn("flex size-4 items-center justify-center rounded-[4.5px] text-[10px] text-[#1f1f21] [&_svg]:size-2.5", TILE)}>{node.icon}</span>
          ) : (
            <span className="flex w-4 items-center justify-center text-[16px] text-(--tf-c) light:text-(--tf-cl) [&_svg]:size-4" style={accent(node)}>
              {node.icon}
            </span>
          )}
          <span className="text-[13px] font-medium leading-4 text-white">{node.label}</span>
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-x-2 border-y border-white/8 py-2.5">
          {cols.map(([term, value]) => (
            <div key={term}>
              <dt className="h-3 text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-white/50 light:text-black/60">{term}</dt>
              <dd className="mt-1 h-4 text-[13px] font-medium leading-4 text-white/90 tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {sections.map((s) => (
          <div key={s.dir} className="mt-3">
            <div className="h-3 text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-white/50 light:text-black/60">{s.dir === "to" ? text.to : text.from}</div>
            <ul className="mt-[7px] flex flex-col gap-2">
              {s.items.map(({ node: other, now }) => {
                const isModel = other.kind === "model";
                return (
                  <li key={other.node.id} className="grid h-[18px] grid-cols-[18px_1fr_44px_42px] items-center gap-2">
                    {isModel ? (
                      <span className={cn("flex size-[18px] items-center justify-center rounded-[5px] text-[11px] text-[#1f1f21] [&_svg]:size-[11px]", TILE)}>
                        {other.node.icon}
                      </span>
                    ) : (
                      <span className="flex size-[18px] items-center justify-center text-(--tf-c) light:text-(--tf-cl) [&_svg]:size-3.5" style={accent(other.node)}>
                        {other.node.icon}
                      </span>
                    )}
                    <span className="truncate text-[12px] leading-[15px] text-fg">{other.node.label}</span>
                    <span className="relative h-1 overflow-hidden rounded-[2px] bg-fill">
                      <i
                        className="absolute inset-y-0 left-0 block rounded-[2px] bg-white/28"
                        style={{ width: s.max > 0 ? `max(1px, ${(now / s.max) * 100}%)` : 1 }}
                      />
                    </span>
                    <span className="text-right text-[12px] leading-[15px] text-white/50 light:text-black/60 tabular-nums">{fmtTokens(now)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    );
  };

  const headCostText = fmtHeadCost(totalCost);
  const headTokensText = fmtHeadTokens(total);
  const titleText = typeof title === "string" ? title : "";

  return (
    <div
      {...rest}
      ref={fit.ref}
      className={cn("flex flex-col text-fg", className)}
      style={{ width: WIDTH, ...style, ...fit.style }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === "Escape" && selected) setSelected(null);
      }}
    >
      <style href="ui-token-flow-keyframes" precedence="default">
        {
          "@keyframes ui-token-flow-draw{from{opacity:.3;clip-path:inset(-2px 100% -2px 0)}to{opacity:1;clip-path:inset(-2px 0% -2px 0)}}@keyframes ui-token-flow-open{from{opacity:0;transform:translateY(-4px) scale(.98)}to{opacity:1;transform:none}}"
        }
      </style>
      <div className="flex h-6 items-center">
        {icon ? <span className="mr-2 flex w-4 justify-center text-[13px] [&_svg]:size-[13px]">{icon}</span> : null}
        <h3 className="text-[13px] font-medium leading-4 text-white">{title}</h3>
        <ToggleGroup.Root
          type="single"
          value={unit}
          onValueChange={setUnit}
          aria-label={text.unit}
          className="ml-auto flex items-center gap-0.5"
        >
          {(
            [
              ["tokens", tokensLabel, undefined],
              ["cost", costLabel ?? money.symbol, text.costToggle],
            ] as const
          ).map(([v, label, name]) => (
            <ToggleGroup.Item
              key={v}
              value={v}
              aria-label={name}
              className="h-6 min-w-7 rounded-[6px] px-2 text-[12px] font-medium text-white/62 transition-colors duration-[160ms] ease-[ease] hover:text-fg focus-visible:outline-2 focus-visible:outline-[#4d8dff]/60 data-[state=on]:bg-fill data-[state=on]:text-fg"
            >
              {label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>
      <div className="mt-2.5 flex h-[26px] items-baseline whitespace-nowrap tabular-nums" aria-live="off">
        <b className="text-[22px] font-medium leading-[26px] tracking-[-0.44px] text-white">{unit === "cost" ? headCostText : headTokensText}</b>
        <span className="ml-1 text-[12px] leading-[15px] text-white/50 light:text-black/60">{unit === "cost" ? text.spent : text.tokens}</span>
        <span className="ml-[16.5px] text-[12px] leading-[15px] text-white/50 light:text-black/60">
          {unit === "cost" ? text.tokensCount(headTokensText) : headCostText}
        </span>
        {lastRunTokens !== undefined ? (
          <span className="ml-2 animate-[ui-fade_0.24s_ease_both] self-center rounded-[5px] bg-fill px-1.5 py-[2.5px] text-[12px] font-medium leading-[15px] text-white/62">
            {`${text.lastRun} `}
            {unit === "cost" && lastRunCost !== undefined ? fmtHeadCost(lastRunCost) : fmtHeadTokens(lastRunTokens)}
          </span>
        ) : null}
      </div>
      <div role="group" aria-label={text.diagram(titleText)} className="relative mt-3.5" style={{ height: stageH }}>
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={WIDTH} height={stageH} aria-hidden>
          {ribbons.map((r) => {
            const o = isLit(r.from, r.to) ? 1 : 0.22;
            const fade = "transition-opacity duration-[220ms] ease-[ease]";
            return (
              <g
                key={r.key}
                className={playing ? "animate-[ui-token-flow-draw_1.1s_cubic-bezier(0.32,0.72,0.24,1)_both]" : undefined}
              >
                <path className={fade} style={{ opacity: o }} d={r.d} fill="none" stroke={r.color} strokeOpacity={0.55} strokeWidth={r.w + 1} />
                {r.w > 2.5 ? (
                  <path className={fade} style={{ opacity: o }} d={r.d} fill="none" stroke="#1f1f21" strokeOpacity={0.55} strokeWidth={r.w - 1} />
                ) : null}
                {r.w > 2.5 ? (
                  <path className={fade} style={{ opacity: o }} d={r.d} fill="none" stroke={r.color} strokeOpacity={0.22} strokeWidth={r.w - 1} />
                ) : null}
              </g>
            );
          })}
        </svg>
        {sources.map((n, i) => renderCard(n, "source", srcTop[i]))}
        {models.map((n, i) => renderCard(n, "model", midTop[i]))}
        {outcomes.map((n, i) => renderCard(n, "outcome", outTop[i]))}
        {renderPanel()}
      </div>
    </div>
  );
}
