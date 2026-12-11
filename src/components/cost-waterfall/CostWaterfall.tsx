import { useEffect, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronRight, Search, Sparkle, Sparkles } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type CostStepKind = "llm" | "agent" | "tool";
export type CostWaterfallMode = "cost" | "tokens";

export interface CostStep {
  /** Stable id. */
  id: string;
  /** Step name. */
  name: string;
  /** Dimmed text after the name: the model, or a tool's arguments. */
  detail?: string;
  /** Sets the bar colour. Steps with `children` are drawn as groups. */
  kind: CostStepKind;
  /** Icon tile content. */
  icon?: ReactNode;
  /** Input tokens. */
  tokensIn?: number;
  /** Output tokens. */
  tokensOut?: number;
  /** Cost in dollars. */
  cost?: number;
  /** Wall-clock duration in ms. For groups: defaults to the sum of the children. */
  duration?: number;
  /** Sub-steps, run one after another. */
  children?: CostStep[];
}

/** Every fixed UI text of the waterfall, so it can be translated. Entries with values are functions. */
export interface CostWaterfallLabels {
  /** Accessible name of a running step's spinner. */
  running: string;
  /** Accessible name of the metric toggle. */
  metric: string;
  /** Visible name of each metric in the toggle. */
  modes: Record<CostWaterfallMode, string>;
  /** Live badge while the replay runs. */
  live: string;
  /** Badge once the run is over. */
  done: string;
  /** Marker on the most expensive step. */
  top: string;
  /** Accessible name of a group's button while it is collapsed. */
  expand: (stepName: string) => string;
  /** Accessible name of a group's button while it is expanded. */
  collapse: (stepName: string) => string;
  /** Placeholder for a missing value (tokens, cost, most expensive step). */
  none: string;
  /** Stat label: total cost. */
  totalCost: string;
  /** Stat label: total tokens. */
  totalTokens: string;
  /** Stat label: most expensive step. */
  mostExpensive: string;
  /** Word after the input token total, e.g. "in" in "2.1k in · 1.0k out". */
  tokensIn: string;
  /** Word after the output token total. */
  tokensOut: string;
  /** Column headers of the table. */
  columns: { step: string; in: string; out: string; cost: string; time: string };
}

export interface CostWaterfallProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card title. */
  title?: string;
  /** What is being run. */
  subtitle?: string;
  /** Icon before the title. */
  icon?: ReactNode;
  /** Steps in execution order. */
  steps: CostStep[];
  /** Replays the run: steps appear one after another and their numbers count up. */
  autoPlay?: boolean;
  /** How much faster than real time the replay runs. */
  speed?: number;
  /** Delay before the first step, in real ms. */
  startDelay?: number;
  /** Controlled metric for the bars. */
  mode?: CostWaterfallMode;
  /** Initial metric when uncontrolled. */
  defaultMode?: CostWaterfallMode;
  /** Called when the metric toggle changes. */
  onModeChange?: (mode: CostWaterfallMode) => void;
  /** Forces the live badge on or off. Defaults to on while the replay is running. */
  live?: boolean;
  /** Collapse finished groups automatically during the replay. */
  autoCollapse?: boolean;
  /** Text shown before the first step arrives. */
  emptyLabel?: string;
  /** Called when a group is expanded or collapsed by the user. */
  onToggleStep?: (id: string, expanded: boolean, step: CostStep) => void;
  /** ISO 4217 currency code of every `cost`. */
  currency?: string;
  /** BCP 47 locale of the money. Without it money renders as `en-US` (the original look). */
  locale?: string;
  /** Formats a cost. Defaults to `Intl.NumberFormat` with `currency` and `locale`, two decimals (`$0` below half a cent). */
  formatCost?: (cost: number) => string;
  /** Formats a token count. Defaults to `842` / `1.4k`. */
  formatTokens?: (tokens: number) => string;
  /** Formats a duration in ms. Defaults to `640ms` / `1.3s`. */
  formatDuration?: (ms: number) => string;
  /** Override any fixed UI text. */
  labels?: Partial<CostWaterfallLabels>;
}

const defaultLabels: CostWaterfallLabels = {
  running: "Running",
  metric: "Metric",
  modes: { cost: "cost", tokens: "tokens" },
  live: "Live",
  done: "Done",
  top: "TOP",
  expand: (name) => `Expand ${name}`,
  collapse: (name) => `Collapse ${name}`,
  none: "–",
  totalCost: "Total cost",
  totalTokens: "Total tokens",
  mostExpensive: "Most expensive",
  tokensIn: "in",
  tokensOut: "out",
  columns: { step: "Step", in: "In", out: "Out", cost: "Cost", time: "Time" },
};

interface Node {
  step: CostStep;
  start: number;
  end: number;
  children: Node[];
}
interface Live {
  node: Node;
  running: boolean;
  elapsed: number;
  tin: number | null;
  tout: number | null;
  cost: number;
  children: Live[];
}

function build(steps: CostStep[], t0: number): Node[] {
  let t = t0;
  return steps.map((step) => {
    const children = step.children ? build(step.children, t) : [];
    const inner = children.length ? children[children.length - 1].end - t : 0;
    const node = { step, start: t, end: t + Math.max(step.duration ?? 0, inner), children };
    t = node.end;
    return node;
  });
}

function evaluate(nodes: Node[], T: number): Live[] {
  const out: Live[] = [];
  for (const node of nodes) {
    if (T < node.start) break;
    const span = Math.max(node.end - node.start, 1);
    const p = Math.min(1, (T - node.start) / span);
    const { step } = node;
    const base = { node, running: p < 1, elapsed: Math.min(T, node.end) - node.start };
    if (node.children.length) {
      const children = evaluate(node.children, T);
      const sum = (f: (l: Live) => number | null) => {
        const vals = children.map(f).filter((v): v is number => v !== null);
        return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
      };
      out.push({ ...base, children, tin: sum((c) => c.tin), tout: sum((c) => c.tout), cost: sum((c) => c.cost) ?? 0 });
    } else {
      out.push({
        ...base,
        children: [],
        tin: step.tokensIn ?? null,
        tout: step.tokensOut === undefined ? null : step.tokensOut * p,
        cost: step.kind === "tool" ? (p < 1 ? 0 : (step.cost ?? 0)) : (step.cost ?? 0) * (0.5 + 0.5 * p),
      });
    }
  }
  return out;
}

const fmtTokens = (n: number) => (n < 1000 ? String(Math.round(n)) : (n / 1000).toFixed(1) + "k");
const fmtTime = (ms: number) => (ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`);
const leaves = (ls: Live[]): Live[] => ls.flatMap((l) => (l.children.length || l.node.children.length ? leaves(l.children) : [l]));

const barTone: Record<CostStepKind | "group", string> = {
  llm: "bg-[#392f4e] border-[#56467a]",
  agent: "bg-[#333336] border-[#434347]",
  group: "bg-[#333336] border-[#434347]",
  tool: "bg-[#233b45] border-[#2f5361]",
};
const TICK = 100;
const CHART = 262;

function Spinner({ label }: { label: string }) {
  return (
    <span role="status" aria-label={label} className="relative block size-[0.625rem] shrink-0 rounded-full border-[1.5px] border-[#2e4152]">
      <span className="absolute -inset-[1.5px] animate-spin rounded-full border-[1.5px] border-transparent border-t-[#5aadef]" />
    </span>
  );
}

/** Per-step cost / token waterfall of an agent run, with live totals. */
export function CostWaterfall({
  title = "Run cost",
  subtitle,
  icon,
  steps,
  autoPlay = false,
  speed = 2.7,
  startDelay = 350,
  mode: modeProp,
  defaultMode = "cost",
  onModeChange,
  live: liveProp,
  autoCollapse = true,
  emptyLabel = "Waiting for the first step…",
  onToggleStep,
  currency = "USD",
  locale,
  formatCost: formatCostProp,
  formatTokens: formatTokensProp,
  formatDuration = fmtTime,
  labels: labelOverrides,
  className,
  ...props
}: CostWaterfallProps) {
  const text: CostWaterfallLabels = {
    ...defaultLabels,
    ...labelOverrides,
    modes: { ...defaultLabels.modes, ...labelOverrides?.modes },
    columns: { ...defaultLabels.columns, ...labelOverrides?.columns },
  };
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original output);
  // grouping stays off in that case because the original `toFixed(2)` never grouped.
  const fmtCost =
    formatCostProp ??
    ((n: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: n < 0.005 ? 0 : 2,
        maximumFractionDigits: n < 0.005 ? 0 : 2,
        useGrouping: locale !== undefined,
      }).format(n < 0.005 ? 0 : n));
  const fmtTok = formatTokensProp ?? fmtTokens;
  const reduce = useReducedMotion();
  const nodes = useMemo(() => build(steps, 0), [steps]);
  const total = nodes.length ? nodes[nodes.length - 1].end : 0;
  // api-audit-ignore mirror-state `T` is the replay clock (an animation phase); `autoPlay` only picks its first frame.
  const [T, setT] = useState(autoPlay ? -1 : Infinity);
  const [mode, setMode] = useControllableState<CostWaterfallMode>({ value: modeProp, defaultValue: defaultMode, onChange: onModeChange });
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!autoPlay) { setT(Infinity); return; }
    setT(-1);
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = (now - t0 - startDelay) * speed;
      setT(t);
      if (t < total) raf = requestAnimationFrame(tick);
      else setT(Infinity);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoPlay, speed, startDelay, total]);

  const rows = evaluate(nodes, T);
  const flat = leaves(rows);
  const totalCost = flat.reduce((s, l) => s + l.cost, 0);
  const totalIn = flat.reduce((s, l) => s + (l.tin ?? 0), 0);
  const totalOut = flat.reduce((s, l) => s + (l.tout ?? 0), 0);
  const top = flat.reduce<Live | null>((b, l) => (l.cost > 0.005 && (!b || l.cost > b.cost) ? l : b), null);
  const isLive = liveProp ?? (autoPlay && T !== Infinity);

  const metric = (l: Live) => (mode === "cost" ? l.cost : (l.tin ?? 0) + (l.tout ?? 0));
  const grand = flat.reduce((s, l) => s + metric(l), 0);
  const stepsList = mode === "cost" ? [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50] : [5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6];
  const unit = stepsList.find((s) => grand <= s * 2.4) ?? stepsList[stepsList.length - 1];
  const px = (v: number) => (v / unit) * TICK;
  const tickLabel = (i: number) =>
    mode === "cost"
      ? fmtCost(unit * i)
      : i === 0
        ? "0"
        : formatTokensProp
          ? formatTokensProp(unit * i)
          : fmtTokens(unit * i).replace(".0k", "k");

  const offsets = new Map<string, number>();
  let acc = 0;
  for (const l of flat) { offsets.set(l.node.step.id, acc); acc += metric(l); }
  const firstLeaf = (l: Live): Live => (l.children.length ? firstLeaf(l.children[0]) : l);

  const collapsed = (l: Live) => toggled[l.node.step.id] ?? (autoCollapse && autoPlay && T !== Infinity && T > l.node.end + 1500);
  const ease = [0.22, 1, 0.36, 1] as const;

  const renderRow = (l: Live, depth: number) => {
    const { step } = l.node;
    const group = l.node.children.length > 0;
    const isCollapsed = group && collapsed(l);
    const left = px(offsets.get(firstLeaf(l).node.step.id) ?? 0);
    const width = px(group ? l.children.reduce((s, c) => s + leaves([c]).reduce((a, b) => a + metric(b), 0), 0) : metric(l));
    const isTop = top?.node.step.id === step.id && rows.length > 1;
    return (
      <motion.div
        key={step.id}
        role="row"
        initial={reduce ? false : { height: 0, opacity: 0 }}
        animate={{ height: "auto", opacity: 1 }}
        exit={reduce ? undefined : { height: 0, opacity: 0 }}
        transition={{ duration: 0.3, ease }}
        className="overflow-hidden"
      >
        <div className="flex h-8 items-center pr-4 text-[0.8125rem] tabular-nums">
          <div role="rowheader" className="flex h-full w-[15.625rem] shrink-0 items-center pr-3 font-normal" style={{ paddingLeft: 12 + depth * 12 }}>
            {group ? (
              <button
                type="button"
                aria-expanded={!isCollapsed}
                aria-label={isCollapsed ? text.expand(step.name) : text.collapse(step.name)}
                onClick={() => {
                  setToggled((s) => ({ ...s, [step.id]: !isCollapsed }));
                  onToggleStep?.(step.id, isCollapsed, step);
                }}
                className="grid size-4 shrink-0 place-items-center rounded-xs text-subtle transition-colors hover:bg-raised hover:text-fg"
              >
                <ChevronRight className={cn("size-3 transition-transform duration-200 ease-out-quint", !isCollapsed && "rotate-90")} strokeWidth={2} />
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}
            <span
              aria-hidden
              className={cn(
                "ml-[0.125rem] grid size-5 shrink-0 place-items-center [&_svg]:size-3",
                depth === 0 && "rounded-[0.3125rem] border border-line bg-[#19191b]",
              )}
            >
              {step.icon ?? (step.kind === "tool" ? <Search className="text-[#4dc4b0]" /> : <Sparkle className="text-[#4c8df5]" />)}
            </span>
            <span className={cn("ml-2 shrink-0 text-[0.8125rem] font-medium", depth ? "text-[#d6d6d9]" : "text-fg")}>{step.name}</span>
            {step.detail && <span className="ml-1.5 min-w-0 flex-1 truncate text-[0.75rem] text-subtle">{step.detail}</span>}
            {!step.detail && <span className="flex-1" />}
            {isCollapsed && (
              <span className="ml-1.5 rounded-xs bg-[#2c2c2f] px-[0.3125rem] text-[0.6875rem] font-medium leading-[1.125rem] text-muted">+{l.node.children.length}</span>
            )}
            {isTop && (
              <span className="ml-1.5 rounded-xs bg-[#3a2b20] px-[0.3125rem] text-[0.625rem] font-semibold leading-4 tracking-[0.03em] text-[#f0934a]">{text.top}</span>
            )}
            {l.running && <span className="ml-2"><Spinner label={text.running} /></span>}
          </div>
          <div role="cell" className="relative h-full shrink-0" style={{ width: CHART }} aria-label={`${mode === "cost" ? fmtCost(l.cost) : fmtTok(metric(l))}`}>
            <span
              className={cn(
                "absolute top-1/2 h-[0.8125rem] -translate-y-1/2 overflow-hidden rounded-[0.25rem] border transition-[left,width] duration-300 ease-out-quint motion-reduce:transition-none",
                barTone[group ? "group" : step.kind],
              )}
              style={{ left: left, width: Math.max(width, 1.5) }}
            >
              {l.running && (
                <span className="absolute inset-0 animate-shimmer bg-[linear-gradient(90deg,transparent_25%,rgb(255_255_255/0.16)_50%,transparent_75%)] bg-[length:200%_100%]" />
              )}
            </span>
          </div>
          <span role="cell" className="w-[2.8125rem] shrink-0 text-right text-muted">{l.tin === null ? text.none : fmtTok(l.tin)}</span>
          <span role="cell" className="w-[3.5rem] shrink-0 text-right text-muted">{l.tout === null ? text.none : fmtTok(l.tout)}</span>
          <span role="cell" className={cn("w-[4rem] shrink-0 text-right font-medium", l.cost < 0.005 ? "text-muted" : "text-fg")}>
            {l.cost < 0.005 ? text.none : fmtCost(l.cost)}
          </span>
          <span role="cell" className="flex-1 text-right text-muted">{formatDuration(l.elapsed)}</span>
        </div>
        {group && (
          <AnimatePresence initial={false}>
            {!isCollapsed && (
              <motion.div
                role="rowgroup"
                initial={reduce ? false : { height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={reduce ? undefined : { height: 0, opacity: 0 }}
                transition={{ duration: 0.35, ease }}
                className="overflow-hidden"
              >
                <AnimatePresence initial={false}>{l.children.map((c) => renderRow(c, depth + 1))}</AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </motion.div>
    );
  };

  const statLabel = "text-[0.59375rem] font-medium uppercase tracking-[0.06em] text-subtle";
  return (
    <section {...props} className={cn("@container w-[47.25rem] max-w-full overflow-x-auto rounded-xl border border-line bg-[#1c1c1e]", className)}>
      <header className="flex h-12 items-center gap-2 pl-[1.125rem] pr-3 @max-[46rem]:h-auto @max-[46rem]:flex-wrap @max-[46rem]:py-2">
        <span aria-hidden className="text-[#4da3f5] [&_svg]:size-[0.875rem]">{icon ?? <Sparkles />}</span>
        <h3 className="m-0 ml-1 text-[0.8125rem] font-semibold text-fg">{title}</h3>
        {subtitle && <span className="truncate text-[0.8125rem] text-muted">{subtitle}</span>}
        <span className="flex-1" />
        <ToggleGroup.Root
          type="single"
          value={mode}
          aria-label={text.metric}
          onValueChange={(v) => {
            if (!v) return;
            setMode(v as CostWaterfallMode);
          }}
          className="flex rounded-lg bg-[#29292b] p-[0.125rem]"
        >
          {(["cost", "tokens"] as const).map((m) => (
            <ToggleGroup.Item
              key={m}
              value={m}
              className="h-6 rounded-md border border-transparent px-[0.625rem] text-[0.78125rem] capitalize text-muted transition-colors duration-150 hover:text-fg data-[state=on]:border-line data-[state=on]:bg-[#1c1c1e] data-[state=on]:text-fg"
            >
              {text.modes[m]}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
        <span
          className={cn(
            "inline-flex h-5 items-center gap-1.5 rounded-sm px-[0.4375rem] text-[0.75rem] font-medium",
            isLive ? "bg-[#1b3050] text-[#6ab0f5]" : "bg-[#29292b] text-muted",
          )}
        >
          <span className={cn("size-[0.3125rem] rounded-full bg-current", isLive && "animate-pulse-soft")} />
          {isLive ? text.live : text.done}
        </span>
      </header>

      <dl className="m-0 flex h-[4.3125rem] items-center border-t border-line @max-[46rem]:h-auto @max-[46rem]:flex-col @max-[46rem]:items-stretch @max-[46rem]:gap-y-2 @max-[46rem]:py-2">
        <div className="w-[13.9375rem] pl-[1.375rem] @max-[46rem]:w-full">
          <dt className={statLabel}>{text.totalCost}</dt>
          <dd className="m-0 mt-1 text-[0.9375rem] font-medium text-fg tabular-nums">{fmtCost(totalCost)}</dd>
        </div>
        <div className="flex h-[2.625rem] w-[13.875rem] flex-col justify-center border-l border-line pl-4 @max-[46rem]:w-full @max-[46rem]:border-l-0 @max-[46rem]:pl-[1.375rem]">
          <dt className={statLabel}>{text.totalTokens}</dt>
          <dd className="m-0 mt-1 text-[0.9375rem] font-medium text-fg tabular-nums">
            {totalIn + totalOut ? fmtTok(totalIn + totalOut) : "0"}
            <span className="ml-2 text-[0.75rem] font-normal text-subtle">
              {fmtTok(totalIn)}{` ${text.tokensIn} · `}{fmtTok(totalOut)}{` ${text.tokensOut}`}
            </span>
          </dd>
        </div>
        <div className="flex h-[2.625rem] flex-1 flex-col justify-center border-l border-line pl-4 @max-[46rem]:flex-none @max-[46rem]:border-l-0 @max-[46rem]:pl-[1.375rem]">
          <dt className={statLabel}>{text.mostExpensive}</dt>
          <dd className="m-0 mt-1 truncate text-[0.9375rem] font-medium text-fg tabular-nums">
            {top ? (
              <>
                {top.node.step.name}
                <span className="ml-2 text-[0.75rem] font-normal text-subtle">{fmtCost(top.cost)}</span>
              </>
            ) : (
              <span className="text-subtle">{text.none}</span>
            )}
          </dd>
        </div>
      </dl>

      <div role="table" aria-label={title} className="relative border-t border-line @max-[46rem]:overflow-x-auto">
        <div role="row" className="flex h-[1.875rem] items-center border-b border-line pr-4 text-[0.65625rem] font-medium uppercase tracking-[0.06em] text-subtle @max-[46rem]:min-w-[46rem]">
          <span role="columnheader" className="w-[15.625rem] shrink-0 pl-4">{text.columns.step}</span>
          <span role="columnheader" className="relative h-full shrink-0" style={{ width: CHART }}>
            {[0, 1, 2].map((i) => (
              <span key={`${unit}-${i}`} className="absolute top-1/2 -translate-y-1/2 animate-fade-in text-[0.75rem] font-normal normal-case tracking-normal" style={{ left: i * TICK + 6 }}>
                {tickLabel(i)}
              </span>
            ))}
          </span>
          <span role="columnheader" className="w-[2.8125rem] shrink-0 text-right">{text.columns.in}</span>
          <span role="columnheader" className="w-[3.5rem] shrink-0 text-right">{text.columns.out}</span>
          <span role="columnheader" className="w-[4rem] shrink-0 text-right">{text.columns.cost}</span>
          <span role="columnheader" className="flex-1 text-right">{text.columns.time}</span>
        </div>
        {[0, 1, 2].map((i) => (
          <span key={i} aria-hidden className="pointer-events-none absolute bottom-0 top-0 w-px bg-line" style={{ left: 250 + i * TICK }} />
        ))}
        <div role="rowgroup" className="relative @max-[46rem]:min-w-[46rem]">
          <AnimatePresence initial={false}>
            {rows.length === 0 ? (
              <motion.p
                key="__empty"
                exit={reduce ? undefined : { opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="relative z-10 m-0 grid h-[3.125rem] place-items-center overflow-hidden bg-[#1c1c1e] pt-2.5 text-[0.78125rem] text-subtle"
              >
                {emptyLabel}
              </motion.p>
            ) : (
              rows.map((r) => renderRow(r, 0))
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
