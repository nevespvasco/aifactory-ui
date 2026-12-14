/**
 * Live run inspector: headline counters over a tree of agent cards whose tool rows fill in as the run plays.
 * Reuses: TraceSpan (data shape of trace-waterfall) and MissionBadge (status chip of the mission blocks).
 * The agent tree, mini timelines and connectors are block-specific markup.
 */
import { useEffect, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import type { TraceSpan } from "@/components/trace-waterfall";
import { MissionBadge } from "../mission-control/MissionParts";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface InspectorSpan extends Omit<TraceSpan, "children"> {
  /** One-line goal shown under the agent name (agents only). */
  task?: string;
  /** Draw as a watcher beside the root, linked with a dashed line, instead of a child below it. */
  observer?: boolean;
  children?: InspectorSpan[];
}

/** Fixed UI texts of the inspector. `statLabels` stays a separate prop. */
export interface RunInspectorLabels {
  /** Accessible name of the section. */
  runInspector: string;
  /** Agent counter in the header. */
  agents: (count: number) => string;
  /** Running counter in the header. */
  running: (count: number) => string;
}

const defaultLabels: RunInspectorLabels = {
  runInspector: "Run inspector",
  agents: (n) => `${n} agents`,
  running: (n) => `${n} running`,
};

export interface RunInspectorProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Run title with its sparkle. */
  title: ReactNode;
  /** Root agent; its agent children form the second row. */
  root: InspectorSpan;
  /** Length of the whole run, in seconds (for the mini timelines of the root). */
  initialTime?: number;
  /** Play the run in real time. */
  autoPlay?: boolean;
  /** Run seconds per real second. */
  speed?: number;
  /** Controlled playhead in seconds; overrides `autoPlay`. */
  time?: number;
  /** Labels of the six counters: duration, cost, tokens, model calls, tool calls, errors. */
  statLabels?: [string, string, string, string, string, string];
  /** Override any fixed UI text. */
  labels?: Partial<RunInspectorLabels>;
  /** ISO 4217 currency code of the costs. */
  currency?: string;
  /** Locale of the costs. */
  locale?: string;
  /** Formats a cost. Defaults to `Intl.NumberFormat` with `currency` and `locale` (`$0` for zero, two decimals otherwise). */
  formatCost?: (cost: number) => string;
}

const CARD_W = 224.5;
const GAP = 31;
const OBSERVER_GAP = 42.5;
const ROW_H = 19.1;
const HEAD_H = 53.5;
const FOOT_H = 31.5;
const BLUE = "#5baef2";
const BLOCK_W = 524;
/** Design width incl. the observer card, which hangs out of the 524px block on the right. */
const FIT_W = 660;

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const secs = (n: number) => (n < 10 ? `${n.toFixed(1)}s` : `${Math.round(n)}s`);
const kilo = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));

const end = (s: InspectorSpan) => s.start + (s.duration ?? 0);
const isAgent = (s: InspectorSpan) => s.kind === "agent";
const leaves = (s: InspectorSpan): InspectorSpan[] => (s.children ?? []).flatMap((c) => (isAgent(c) ? leaves(c) : [c]));
const progress = (s: InspectorSpan, t: number) => clamp((t - s.start) / Math.max(0.001, s.duration ?? 0.001));

function useRunClock(initial: number, speed: number, play: boolean, controlled?: number) {
  const reduced = useReducedMotion();
  const [t, setT] = useState(initial);
  useEffect(() => {
    if (controlled !== undefined || !play || reduced) return;
    const t0 = performance.now();
    const id = setInterval(() => setT(initial + ((performance.now() - t0) / 1000) * speed), 50);
    return () => clearInterval(id);
  }, [initial, speed, play, controlled, reduced]);
  return controlled ?? (reduced ? initial : t);
}

function Row({ span, owner, t }: { span: InspectorSpan; owner: InspectorSpan; t: number }) {
  const span0 = Math.max(0.001, owner.duration ?? 1);
  const a = clamp((span.start - owner.start) / span0);
  const b = clamp((Math.min(t, end(span)) - owner.start) / span0);
  const done = t >= end(span);
  return (
    <motion.li
      initial={{ opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-[1.19375rem] items-center gap-[0.4375rem] px-[0.5rem] text-[0.56875rem] text-[#9b9ba0]"
    >
      <span aria-hidden className="grid size-[0.5625rem] shrink-0 place-items-center [&>svg]:size-[0.5625rem]">{span.icon}</span>
      <span className="min-w-0 flex-1 truncate">{span.name}{span.detail && span.kind === "tool" ? ` ${span.detail}` : ""}</span>
      <span aria-hidden className="relative h-[0.28125rem] w-[2.84375rem] shrink-0 overflow-hidden rounded-full bg-[#252528]">
        <span
          className={cn("absolute inset-y-0 rounded-full", span.kind === "llm" ? "bg-[#6b5a85]" : "bg-[#3b5663]", !done && "shimmer-seg")}
          style={{
            left: `${a * 100}%`,
            width: `${Math.max(4, (b - a) * 100)}%`,
            backgroundImage: done ? undefined : "linear-gradient(90deg, rgb(255 255 255 / 0.1), rgb(255 255 255 / 0.55))",
          }}
        />
      </span>
      <span className="w-[1.375rem] shrink-0 text-right text-[0.60625rem] tabular-nums text-[#909096] light:text-[#68686e]">{done ? secs(span.duration ?? 0) : "..."}</span>
    </motion.li>
  );
}

function AgentCard({ agent, t, subCount, rowsShown, cost }: { agent: InspectorSpan; t: number; subCount: number; rowsShown?: number; cost: (n: number) => string }) {
  const own = (agent.children ?? []).filter((c) => !isAgent(c) && c.start <= t);
  const rows = rowsShown !== undefined ? own.slice(0, rowsShown) : own;
  const all = leaves(agent).filter((c) => c.start <= t);
  const spent = all.reduce((n, s) => n + (s.cost ?? 0) * progress(s, t), 0);
  return (
    <div className="rounded-[0.625rem] border border-line bg-[#1c1c1e] shadow-card" style={{ width: CARD_W, height: HEAD_H + rows.length * ROW_H + FOOT_H }}>
      <div className="flex items-start gap-[0.375rem] px-[0.46875rem] pt-[0.65625rem]">
        <span aria-hidden className="grid size-[1.09375rem] shrink-0 place-items-center rounded-[0.3125rem] border border-line bg-[#1b1b1d] shadow-card [&>svg]:size-[0.6875rem]">{agent.icon}</span>
        <span className="min-w-0 flex-1 pt-[1px]">
          <span className="block truncate text-[0.625rem] font-medium leading-[0.8125rem] text-fg">{agent.name}</span>
          <span className="block truncate text-[0.5375rem] leading-[0.6875rem] text-[#8a8a8f]">{agent.detail}</span>
        </span>
        <MissionBadge status="running" className="-mt-[0.125rem]" />
      </div>
      <p className="mt-[0.21875rem] truncate px-[0.46875rem] text-[0.58125rem] leading-[0.875rem] text-[#b4b4b9]">{agent.task}</p>
      <div className="mx-[0.28125rem] mt-[0.3125rem] border-t border-line" />
      <ul className="mt-[0px]">
        {rows.map((s) => (
          <Row key={s.id} span={s} owner={agent} t={t} />
        ))}
      </ul>
      <div className="mt-[0.4375rem] flex items-center justify-between px-[0.46875rem] text-[0.58125rem] leading-[0.75rem] text-[#85858a]">
        <span>
          <span className="font-medium text-fg">{cost(spent)}</span> · {secs(Math.max(0, t - agent.start))}
        </span>
        {subCount > 0 && (
          <span className="flex items-center gap-[0.125rem]">
            {subCount}
            <ChevronDown className="size-[0.5rem]" strokeWidth={1.75} />
          </span>
        )}
      </div>
    </div>
  );
}

/** Multi-agent run view: the tree grows and the counters tick while the run plays. */
export function RunInspector({
  title,
  root,
  initialTime = 3.2,
  autoPlay = true,
  speed = 5.7,
  time,
  statLabels = ["Duration", "Cost", "Tokens", "Model calls", "Tool calls", "Errors"],
  labels,
  currency = "USD",
  locale,
  formatCost,
  className,
  style,
  ...rest
}: RunInspectorProps) {
  const fit = useFitScale<HTMLElement>(FIT_W);
  const text = { ...defaultLabels, ...labels };
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original "$1.25" output);
  // grouping stays off in that case because the original `toFixed(2)` never grouped.
  const money = useMemo(() => {
    const nf = new Intl.NumberFormat(locale ?? "en-US", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: locale !== undefined });
    const zero = new Intl.NumberFormat(locale ?? "en-US", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 });
    return (n: number) => (n === 0 ? zero.format(0) : nf.format(n));
  }, [locale, currency]);
  const cost = formatCost ?? money;
  const t = useRunClock(initialTime, speed, autoPlay, time);
  const reduced = useReducedMotion();
  const children = (root.children ?? []).filter(isAgent);
  const observer = children.find((c) => c.observer);
  const subs = children.filter((c) => !c.observer);
  const shownSubs = subs.filter((c) => c.start <= t);
  const showObs = observer && observer.start <= t;
  const agentsShown = 1 + shownSubs.length + (showObs ? 1 : 0);

  const everything = useMemo(() => leaves(root), [root]);
  const started = everything.filter((s) => s.start <= t);
  const totalCost = started.reduce((n, s) => n + (s.cost ?? 0) * progress(s, t), 0);
  const tokens = started.reduce((n, s) => n + (s.tokens ?? 0) * (s.kind === "llm" ? 0.8 + 0.2 * progress(s, t) : progress(s, t)), 0);
  const modelCalls = started.filter((s) => s.kind === "llm").length;
  const watched = useMemo(() => leaves({ ...root, children: (root.children ?? []).filter((c) => !c.observer) }), [root]);
  const toolCalls = watched.filter((s) => s.kind === "tool" && s.start <= t).length;
  const errors = started.filter((s) => s.error).length;
  const stats = [secs(t), cost(totalCost), kilo(tokens), String(modelCalls), String(toolCalls), String(errors)];

  // Root centre, relative to the block: nudged right until the second row exists.
  const centre = BLOCK_W / 2 - (shownSubs.length ? 12 : 0);
  const rootX = centre - CARD_W / 2;
  const rowTop = 152;
  const rowX = (i: number, n: number) => centre + (i - (n - 1) / 2) * (CARD_W + GAP) - CARD_W / 2;
  const rootRows = (root.children ?? []).filter((c) => !isAgent(c) && c.start <= t).length;
  const rootH = HEAD_H + Math.min(1, rootRows) * ROW_H + FOOT_H;

  return (
    <section aria-label={text.runInspector} {...rest} ref={fit.ref} style={{ ...style, ...(fit.style && { ...fit.style, width: BLOCK_W }) }} className={cn("w-full max-w-[32.75rem]", className)}>
      <header className="flex h-5 items-center justify-between">
        <h2 className="flex items-center gap-[0.4375rem] text-[0.625rem] font-medium text-fg">
          <svg aria-hidden viewBox="0 0 12 12" className="size-[0.5rem] text-[#4aaaf6]" fill="currentColor">
            <path d="M5 .8c.3 2.6 1.4 3.7 4 4-2.6.3-3.7 1.4-4 4-.3-2.6-1.4-3.7-4-4 2.6-.3 3.7-1.4 4-4Z" />
            <circle cx="9.6" cy="9.6" r="1" />
          </svg>
          {title}
        </h2>
        <p className="flex items-center gap-[0.5rem] text-[0.56875rem] text-[#909096] light:text-[#68686e]" role="status">
          <span>{text.agents(agentsShown)}</span>
          <span className="text-[#5baef2]">{text.running(agentsShown)}</span>
          <span className="ml-[0.1875rem] font-medium text-fg">{cost(totalCost)}</span>
        </p>
      </header>

      <dl className="mt-[0.59375rem] grid h-[2.84375rem] grid-cols-6 rounded-[0.625rem] border border-line bg-[#1b1b1d] px-[1rem] pt-[0.625rem]">
        {statLabels.map((l, i) => (
          <div key={l}>
            <dt className="text-[0.525rem] leading-[0.6875rem] text-[#909096] light:text-[#68686e]">{l}</dt>
            <dd className="mt-[0.15625rem] text-[0.625rem] leading-[0.8125rem] tabular-nums text-fg-soft">{stats[i]}</dd>
          </div>
        ))}
      </dl>

      <div className="relative" style={{ height: 0 }}>
        {/* connectors */}
        <svg aria-hidden className="pointer-events-none absolute left-0 top-0 overflow-visible" width={BLOCK_W} height={rowTop} fill="none" strokeWidth={1.5} strokeLinecap="round">
          {shownSubs.map((c, i) => {
            const cx = rowX(i, shownSubs.length) + CARD_W / 2;
            const y0 = 18.5 + rootH + 0;
            const yb = 136.5;
            const r = 5;
            const dx = cx - centre;
            const d =
              Math.abs(dx) < 1
                ? `M${centre} ${y0}V${rowTop}`
                : `M${centre} ${y0}V${yb - r}Q${centre} ${yb} ${centre + Math.sign(dx) * r} ${yb}H${cx - Math.sign(dx) * r}Q${cx} ${yb} ${cx} ${yb + r}V${rowTop}`;
            return (
              <motion.path
                key={c.id}
                d={d}
                stroke={BLUE}
                initial={reduced ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ pathLength: { duration: 0.5, ease: "easeInOut", delay: 0.1 }, opacity: { duration: 0.01 } }}
              />
            );
          })}
          {shownSubs.length > 0 && <circle cx={centre} cy={18.5 + rootH} r="3" fill="#1c1c1e" stroke={BLUE} />}
          {showObs && (
            <>
              <line x1={rootX + CARD_W} x2={rootX + CARD_W + OBSERVER_GAP} y1={18.5 + 51.5} y2={18.5 + 51.5} stroke={BLUE} strokeDasharray="3 3" strokeWidth="1" />
              <circle cx={rootX + CARD_W} cy={18.5 + 51.5} r="3" fill="#1c1c1e" stroke={BLUE} />
            </>
          )}
        </svg>

        <motion.div className="absolute left-0 top-0 w-full" layout={false}>
          <div className="absolute" style={{ left: rootX, top: 18.5 }}>
            <AgentCard agent={root} t={t} subCount={shownSubs.length} rowsShown={1} cost={cost} />
          </div>
          {showObs && observer && (
            <motion.div initial={reduced ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="absolute" style={{ left: rootX + CARD_W + OBSERVER_GAP, top: 18.5 }}>
              <AgentCard agent={observer} t={t} subCount={0} cost={cost} />
            </motion.div>
          )}
          {shownSubs.map((c, i) => (
            <motion.div
              key={c.id}
              initial={reduced ? false : { opacity: 0, y: 6, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1], delay: 0.35 }}
              className="absolute"
              style={{ left: rowX(i, shownSubs.length), top: rowTop }}
            >
              <AgentCard agent={c} t={t} subCount={0} cost={cost} />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
