import { useEffect, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { ChevronRight, Search, Sparkle } from "lucide-react";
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
  /** Idle time in ms before this step starts, after the previous one has ended. */
  gap?: number;
  /** Wall-clock duration in ms. For groups: defaults to the sum of the children. */
  duration?: number;
  /** Sub-steps, run one after another. */
  children?: CostStep[];
  /** Prompt sent to the model. With `response`, selecting the step opens a details panel under it. */
  prompt?: string;
  /** What came back. Line breaks are kept. */
  response?: string;
}

/** Every fixed UI text of the waterfall, so it can be translated. Entries with values are functions. */
export interface CostWaterfallLabels {
  /** Status word of a running step (its accessible name and spinner). */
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
  /** Accessible name of a group while it is collapsed. */
  expand: (stepName: string) => string;
  /** Accessible name of a group while it is expanded. */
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
  /** Name of each step kind, spoken in a row's accessible name. */
  kinds: Record<CostStepKind, string>;
  /** Word after a row's token count in its accessible name, e.g. "tokens". */
  tokensWord: string;
  /** Closing part of the accessible name of the most expensive row. */
  mostExpensiveRow: string;
  /** Accessible name of the details panel of a step. */
  details: (stepName: string) => string;
  /** Heading of the prompt card in the details panel. */
  prompt: string;
  /** Heading of the response card in the details panel. */
  response: string;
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
  /** Controlled id of the selected step (its details panel is open). */
  selectedId?: string | null;
  /** Initial selected step when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called when the selection changes (a row or the most expensive button is used). */
  onSelectedChange?: (id: string | null) => void;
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
  metric: "Measure by",
  modes: { cost: "Cost", tokens: "Tokens" },
  live: "Live",
  done: "Done",
  top: "Top",
  expand: (name) => `Expand ${name}`,
  collapse: (name) => `Collapse ${name}`,
  none: "–",
  totalCost: "Total cost",
  totalTokens: "Total tokens",
  mostExpensive: "Most expensive",
  tokensIn: "in",
  tokensOut: "out",
  kinds: { llm: "LLM call", agent: "Sub-agent", tool: "Tool call" },
  tokensWord: "tokens",
  mostExpensiveRow: "most expensive",
  details: (name) => `${name} details`,
  prompt: "Prompt",
  response: "Response",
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
    const start = t + (step.gap ?? 0);
    const children = step.children ? build(step.children, start) : [];
    const inner = children.length ? children[children.length - 1].end - start : 0;
    const node = { step, start, end: start + Math.max(step.duration ?? 0, inner), children };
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
  llm: "rounded-[4px] bg-[#b98af0]/16 [box-shadow:inset_0_0_0_0.5px_color(srgb_0.72549_0.541176_0.941176/0.38)] data-[selected=true]:[box-shadow:inset_0_0_0_1px_color(srgb_0.72549_0.541176_0.941176/0.8)]",
  agent: "rounded-[3px] bg-white/7 ring-inset data-[selected=true]:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.5)]",
  group: "rounded-[3px] bg-white/7 ring-inset data-[selected=true]:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.5)]",
  tool: "rounded-[4px] bg-[#5cc6ee]/13 [box-shadow:inset_0_0_0_0.5px_color(srgb_0.360784_0.776471_0.933333/0.34)] data-[selected=true]:[box-shadow:inset_0_0_0_1px_color(srgb_0.360784_0.776471_0.933333/0.8)]",
};
/** Pixels per scale unit: the distance between the two gridlines. */
const UNIT_PX = 126;
const CHART = 263;
const TICK_MS = 64;
const TICK_PHASE = 36;
const shine =
  "bg-[linear-gradient(90deg,rgb(255_255_255/0)_0%,rgb(255_255_255/0.9)_50%,rgb(255_255_255/0)_100%)] bg-[length:200%_100%] bg-clip-text animate-[ui-shine_1.1s_linear_infinite]";

function Spinner({ label }: { label: string }) {
  return (
    <svg
      role="status"
      aria-label={label}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      className="absolute left-[224px] top-[10px] size-3 animate-[spin_0.9s_linear_infinite] text-[#70b8ff]"
    >
      <circle cx="12" cy="12" r="9" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  );
}

/** Per-step cost / token waterfall of an agent run, with live totals. */
export function CostWaterfall({
  title = "Run cost",
  subtitle,
  icon,
  steps,
  autoPlay = false,
  speed = 2.43,
  startDelay = 225,
  mode: modeProp,
  defaultMode = "cost",
  onModeChange,
  live: liveProp,
  autoCollapse = true,
  emptyLabel = "Waiting for the first step…",
  selectedId: selectedProp,
  defaultSelectedId = null,
  onSelectedChange,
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
    kinds: { ...defaultLabels.kinds, ...labelOverrides?.kinds },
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
  const nodes = useMemo(() => build(steps, 0), [steps]);
  const total = nodes.length ? nodes[nodes.length - 1].end : 0;
  // api-audit-ignore mirror-state `T` is the replay clock (an animation phase); `autoPlay` only picks its first frame.
  const [T, setT] = useState(autoPlay ? -1 : Infinity);
  const [mode, setMode] = useControllableState<CostWaterfallMode>({ value: modeProp, defaultValue: defaultMode, onChange: onModeChange });
  const [selected, setSelected] = useControllableState<string | null>({ value: selectedProp, defaultValue: defaultSelectedId, onChange: onSelectedChange });
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!autoPlay) { setT(Infinity); return; }
    setT(-1);
    let id = 0;
    let n = 0;
    const tick = () => {
      const t = (TICK_PHASE + n++ * TICK_MS - startDelay) * speed;
      if (t < total) setT(t);
      else { setT(Infinity); window.clearInterval(id); }
    };
    const first = window.setTimeout(() => {
      tick();
      id = window.setInterval(tick, TICK_MS);
    }, TICK_PHASE);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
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
  const px = (v: number) => (v / unit) * UNIT_PX;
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
  const enter = autoPlay;

  const renderRow = (l: Live, depth: number, lead = false): ReactNode => {
    const { step } = l.node;
    const group = l.node.children.length > 0;
    const isCollapsed = group && collapsed(l);
    const isSelected = selected === step.id;
    const hasDetails = Boolean(step.prompt || step.response);
    const left = px(offsets.get(firstLeaf(l).node.step.id) ?? 0);
    const width = px(group ? l.children.reduce((s, c) => s + leaves([c]).reduce((a, b) => a + metric(b), 0), 0) : metric(l));
    const isTop = top?.node.step.id === step.id && rows.length > 1;
    const hasCost = l.cost >= 0.005;
    const tokensTotal = (l.tin ?? 0) + (l.tout ?? 0);
    const delay = lead ? 0.036 : 0;
    // The visible row text comes first and in reading order (name, detail, badge, columns) so the
    // accessible name contains it (WCAG 2.5.3); the kind, state and totals follow.
    const label = [
      [
        step.name,
        step.detail,
        isCollapsed && `+${l.node.children.length}`,
        isTop && text.top,
        l.tin === null ? text.none : fmtTok(l.tin),
        l.tout === null ? text.none : fmtTok(l.tout),
        hasCost ? fmtCost(l.cost) : text.none,
        formatDuration(l.elapsed),
      ]
        .filter(Boolean)
        .join(" "),
      text.kinds[step.kind],
      l.running ? text.running : text.done,
      tokensTotal > 0 && `${fmtTok(tokensTotal)} ${text.tokensWord}`,
      isTop && text.mostExpensiveRow,
    ]
      .filter(Boolean)
      .join(", ");
    const activate = () => {
      if (group) {
        setToggled((s) => ({ ...s, [step.id]: !isCollapsed }));
        onToggleStep?.(step.id, isCollapsed, step);
      } else {
        setSelected(isSelected ? null : step.id);
      }
    };
    const outPx = mode === "tokens" && l.tout ? px(l.tout) : 0;
    const liveShine = l.running && shine;
    return [
      <div
        key={step.id}
        role="treeitem"
        tabIndex={0}
        aria-label={label}
        aria-expanded={group ? !isCollapsed : undefined}
        aria-selected={group ? undefined : isSelected}
        data-selected={isSelected}
        onClick={activate}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
        }}
        style={enter ? { animationDelay: `${delay}s` } : undefined}
        className={cn(
          "relative flex h-8 cursor-pointer items-center pr-4 text-[12px] leading-tight outline-none transition-colors focus-visible:bg-white/4 data-[selected=true]:bg-white/4 @max-[46rem]:min-w-[46rem]",
          enter && "animate-[ui-cost-waterfall-row_0.42s_var(--ease-grow)_backwards]",
        )}
      >
        {depth > 0 && (
          <span aria-hidden className="absolute left-2.5 top-0 h-full w-3.5 bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.08)_0,rgb(255_255_255/0.08)_1px,transparent_1px,transparent_14px)]" />
        )}
        <div className="relative flex h-full w-[250px] shrink-0 items-center pr-2" style={{ paddingLeft: 30 + depth * 14 }}>
          {group && (
            <ChevronRight
              aria-hidden
              className={cn("absolute left-3 size-3 text-white/50 transition-transform", !isCollapsed && "rotate-90")}
              strokeWidth={2}
            />
          )}
          <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-[5px] bg-card text-fg-soft ring-card [&_svg]:size-3">
            {step.icon ?? (step.kind === "tool" ? <Search className="text-[#4dc4b0]" /> : <Sparkle />)}
          </span>
          <span className={cn("ml-2 shrink-0 text-[13px] leading-4", group ? "font-medium text-white" : "text-fg")}>{step.name}</span>{" "}
          {step.detail && <span className="ml-1.5 min-w-0 truncate text-[12px] leading-[15px] text-subtle">{step.detail}</span>}{" "}
          {isCollapsed && (
            <span className="ml-1.5 rounded-[4px] bg-white/8 px-1.5 text-[10px] font-medium leading-4 text-fg-soft">+{l.node.children.length}</span>
          )}{" "}
          {isTop && (
            <span
              className={cn(
                "ml-0.5 rounded-[4px] bg-[#fb6a00]/14 px-[5px] text-[10px] font-medium leading-4 tracking-[0.3px] text-[#ffb35c]",
                enter && "animate-[ui-pop_0.26s_var(--ease-grow)_both] [--pop-from:0.9]",
              )}
            >
              {text.top}
            </span>
          )}
          {l.running && !group && <Spinner label={text.running} />}
        </div>{" "}
        <div className="relative h-full shrink-0" style={{ width: CHART }}>
          <span
            data-selected={isSelected}
            className={cn(
              "absolute top-[9px] h-3.5 overflow-hidden",
              barTone[group ? "group" : step.kind],
              enter && "animate-[ui-grow-x_0.56s_var(--ease-grow)_0.06s_backwards]",
            )}
            style={{ left, width: Math.max(width, 2), ...(enter ? { animationDelay: `${0.06 + delay}s` } : null), ["--grow-radius" as string]: "4px" }}
          >
            {outPx > 0 && <span className="absolute inset-y-0 right-0 bg-[#b98af0]/22" style={{ width: outPx }} />}
          </span>
        </div>{" "}
        <span className={cn("w-[45px] shrink-0 text-right tabular-nums text-fg-soft", l.tin !== null && liveShine)}>{l.tin === null ? text.none : fmtTok(l.tin)}</span>{" "}
        <span className={cn("w-14 shrink-0 text-right tabular-nums text-fg-soft", l.tout !== null && liveShine)}>{l.tout === null ? text.none : fmtTok(l.tout)}</span>{" "}
        <span className={cn("w-16 shrink-0 text-right tabular-nums text-fg", group && "font-medium", hasCost && liveShine)}>{hasCost ? fmtCost(l.cost) : text.none}</span>{" "}
        <span className={cn("flex-1 text-right tabular-nums text-fg-soft", liveShine)}>{formatDuration(l.elapsed)}</span>
      </div>,
      isSelected && hasDetails && (
        <div
          key={`${step.id}:details`}
          role="region"
          aria-label={text.details(step.name)}
          className="flex animate-[ui-in_0.26s_ease_both] gap-2 bg-white/4 pb-2.5 pl-[58px] pr-4 pt-1 @max-[46rem]:min-w-[46rem]"
        >
          {([[text.prompt, step.prompt], [text.response, step.response]] as const).map(([heading, body]) => (
            <div key={heading} className="min-w-0 flex-1 rounded-lg bg-card p-2.5 ring-card">
              <span className="block text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-subtle">{heading}</span>
              <p className="m-0 mt-[7px] whitespace-pre-line text-[12px] leading-[1.43] text-fg">{body}</p>
            </div>
          ))}
        </div>
      ),
      group && !isCollapsed && l.children.map((c, i) => renderRow(c, depth + 1, i === 0)),
    ];
  };

  const statLabel = "text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-subtle";
  const statValue = cn("text-[15px] font-medium leading-[19px] text-fg tabular-nums", isLive && shine);
  const topStep = top?.node.step;
  return (
    <section {...props} className={cn("@container w-[47.25rem] max-w-full overflow-x-auto rounded-xl bg-card ring-card", className)}>
      <style href="ui-cost-waterfall-row" precedence="default">{"@keyframes ui-cost-waterfall-row{from{opacity:0;transform:translateY(-4px)}}"}</style>
      <header className="flex h-12 items-center gap-2 pl-[17px] pr-3 @max-[46rem]:h-auto @max-[46rem]:flex-wrap @max-[46rem]:py-2">
        <span aria-hidden className="text-[#4fb0fe] [&_svg]:size-3.5">{icon ?? <Sparkle />}</span>
        <h3 className="m-0 ml-px text-[13px] font-medium leading-4 text-white">{title}</h3>
        {subtitle && <span className="truncate text-[13px] leading-4 text-subtle">{subtitle}</span>}
        <span className="flex-1" />
        <span role="group" aria-label={text.metric} className="mr-px flex rounded-[7px] bg-white/6 p-0.5">
          {(["cost", "tokens"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "h-6 w-[61.25px] rounded-[5px] text-[12px] font-medium leading-[15px] outline-none transition-colors",
                mode === m ? "bg-card text-fg ring-card" : "text-fg-soft",
              )}
            >
              {text.modes[m]}
            </button>
          ))}
        </span>
        <span
          className={cn(
            "inline-flex h-[22px] items-center gap-[5px] rounded-[5px] px-[6.5px] text-[12px] font-medium leading-[15px]",
            isLive ? "bg-[#0077ff]/23 text-[#70b8ff]" : "bg-white/8 text-fg-soft",
          )}
        >
          <span className={cn("size-1.5 rounded-[50%] bg-current", isLive && "animate-[ui-pulse_1.4s_ease-in-out_infinite]")} />
          {isLive ? text.live : text.done}
        </span>
      </header>

      <dl className="m-0 flex h-[68px] items-start pl-[22px] pt-[15px] @max-[46rem]:h-auto @max-[46rem]:flex-col @max-[46rem]:gap-y-2 @max-[46rem]:py-2">
        <div className="w-[217.5px] @max-[46rem]:w-full">
          <dt className={statLabel}>{text.totalCost}</dt>
          <dd className="m-0 mt-1 flex h-6 items-center"><span className={statValue}>{fmtCost(totalCost)}</span></dd>
        </div>
        <div className="w-[222px] @max-[46rem]:w-full">
          <dt className={statLabel}>{text.totalTokens}</dt>
          <dd className="m-0 mt-1 flex h-6 items-center">
            <span className={statValue}>{totalIn + totalOut ? fmtTok(totalIn + totalOut) : "0"}</span>
            <span className="relative top-px ml-[7.5px] text-[12px] leading-[15px] tabular-nums text-subtle">
              {fmtTok(totalIn)}{` ${text.tokensIn} · `}{fmtTok(totalOut)}{` ${text.tokensOut}`}
            </span>
          </dd>
        </div>
        <div className="min-w-0 flex-1">
          <dt className={statLabel}>{text.mostExpensive}</dt>
          <dd className="m-0 mt-1 flex h-6 items-center">
            {top && topStep ? (
              <button
                type="button"
                onClick={() => setSelected(selected === topStep.id ? null : topStep.id)}
                className="-ml-1.5 flex h-6 min-w-0 items-center gap-2 rounded-md px-1.5 outline-none transition-colors hover:bg-white/8 aria-pressed:bg-white/8"
                aria-pressed={selected === topStep.id}
              >
                <span className="truncate text-[15px] font-medium leading-[19px] text-fg tabular-nums">{topStep.name}</span>{" "}
                <span className="relative top-px text-[12px] leading-[15px] text-subtle tabular-nums">{fmtCost(top.cost)}</span>
              </button>
            ) : (
              <span className="text-[15px] font-medium leading-[19px] text-subtle">{text.none}</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="relative @max-[46rem]:overflow-x-auto">
        <div className="flex h-[30px] items-center pr-4 text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-subtle @max-[46rem]:min-w-[46rem]">
          <span className="w-[250px] shrink-0 pl-4">{text.columns.step}</span>
          <span className="w-[263px] shrink-0" />
          <span className="w-[45px] shrink-0 text-right">{text.columns.in}</span>
          <span className="w-14 shrink-0 text-right">{text.columns.out}</span>
          <span className="w-16 shrink-0 text-right">{text.columns.cost}</span>
          <span className="flex-1 text-right">{text.columns.time}</span>
        </div>
        {[0, 1].map((i) => (
          <span
            key={`${unit}-${mode}-${i}`}
            aria-hidden
            className={cn("pointer-events-none absolute inset-y-0 w-[0.5px]", i === 0 ? "bg-white/12" : "bg-white/5", enter && "animate-[ui-fade_0.42s_ease_both]")}
            style={{ left: 250 + i * UNIT_PX }}
          >
            <span className="absolute left-1.5 top-[7px] text-[12px] font-normal normal-case leading-[15px] tracking-normal text-subtle tabular-nums">{tickLabel(i)}</span>
          </span>
        ))}
        <div role="tree" aria-label={title} className="relative">
          {rows.length === 0 ? (
            <p className="m-0 grid h-[50px] place-items-center pt-2.5 text-[12.5px] text-subtle">{emptyLabel}</p>
          ) : (
            rows.map((r) => renderRow(r, 0))
          )}
        </div>
      </div>
    </section>
  );
}
