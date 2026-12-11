import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { FileText, Grip, ScrollText, Search, Settings, Wrench } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ContextItemKind = "system" | "definitions" | "you" | "agent" | "tool" | "file" | "summary";

export interface ContextItem {
  /** Stable id. */
  id: string;
  /** What produced the tokens; sets the bar colour and the default icon. */
  kind: ContextItemKind;
  /** Row text. */
  label: string;
  /** Tokens used. */
  tokens: number;
  /** Replaces the default icon for the kind. */
  icon?: ReactNode;
  /** Extra content after the label (e.g. integration marks and a "+11" count). */
  trailing?: ReactNode;
  /** With `autoPlay`, when the item enters the context, in ms after mount. */
  at?: number;
}

export interface ContextLegendEntry {
  kind: ContextItemKind;
  label: string;
}

/** Every piece of UI text, so the meter can be translated. */
export interface ContextCompactionLabels {
  /** Accessible name of the meter. */
  contextUsed: string;
  /** Accessible name of the items list. */
  contextItems: string;
  /** Spoken value of the meter ("13K of 200K"). */
  usageText: (used: string, limit: string) => string;
  /** Usage line under the bar; `used` is the (styled) used count, `limit` the formatted window size. */
  usage: (used: ReactNode, limit: string) => ReactNode;
  /** What is left, plus the auto-compact point when `compactAt` is set ("187K left · compacts at 160K"). */
  left: (left: string, compactsAt?: string) => string;
  /** Default button label (when `compactLabel` is not set). */
  compactNow: string;
  /** Default legend entries (when `legend` is not set). */
  legend: { you: string; agent: string; tool: string; file: string; summary: string };
}

export interface ContextCompactionProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Conversation title. */
  title: string;
  /** Model name shown in the chip. */
  model?: string;
  /** Items in the context window, oldest first. */
  items: ContextItem[];
  /** Context window size in tokens. */
  limit: number;
  /** Token count at which the context is compacted automatically (dashed marker). */
  compactAt?: number;
  /** Adds items over time using their `at` offsets. */
  autoPlay?: boolean;
  /** Summary that replaces the conversation items after compaction. */
  summary?: Pick<ContextItem, "label" | "tokens">;
  /** Compacted state (controlled). */
  compacted?: boolean;
  /** Initial compacted state when uncontrolled. */
  defaultCompacted?: boolean;
  /** Called when the compacted state changes. */
  onCompactedChange?: (compacted: boolean) => void;
  /** Called when "Compact now" is pressed. */
  onCompact?: () => void;
  /** Legend entries (default built from `labels.legend`). */
  legend?: ContextLegendEntry[];
  /** Button label (default `labels.compactNow`). */
  compactLabel?: string;
  /** Number of rows visible before the list scrolls. */
  visibleRows?: number;
  /** Override any UI text. */
  labels?: Partial<ContextCompactionLabels>;
}

export const contextKindColor: Record<ContextItemKind, string> = {
  system: "#77777b",
  definitions: "#e6bd4c",
  you: "#f06aa6",
  agent: "#4da3f5",
  tool: "#4dc4b0",
  file: "#b98af0",
  summary: "#74cf9a",
};

const defaultLabels: ContextCompactionLabels = {
  contextUsed: "Context used",
  contextItems: "Context items",
  usageText: (used, limit) => `${used} of ${limit}`,
  usage: (used, limit) => (
    <>
      {used} of {limit}
    </>
  ),
  left: (left, compactsAt) => `${left} left${compactsAt !== undefined ? ` · compacts at ${compactsAt}` : ""}`,
  compactNow: "Compact now",
  legend: { you: "You", agent: "Agent", tool: "Tools", file: "Files", summary: "Summary" },
};

/** 13000 → "13K", 13400 → "13.4K", 400 → "400". */
export function formatTokens(n: number) {
  if (n < 1000) return String(Math.round(n));
  const k = n / 1000;
  const s = k >= 100 ? Math.round(k).toString() : k.toFixed(1).replace(/\.0$/, "");
  return s + "K";
}

function AgentDots() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      {[[8, 2.6], [4.2, 6], [11.8, 6], [3, 10], [13, 10], [3, 13.4], [13, 13.4]].map(([x, y], i) => (
        <rect key={i} x={x - 1.2} y={y - 1.2} width="2.4" height="2.4" rx="0.6" />
      ))}
    </svg>
  );
}

function KindIcon({ kind }: { kind: ContextItemKind }) {
  switch (kind) {
    case "system": return <Settings className="text-subtle" />;
    case "definitions": return <Wrench className="text-[#e6bd4c]" />;
    case "you": return <Grip className="text-fg" />;
    case "agent": return <span className="text-[#4da3f5]"><AgentDots /></span>;
    case "tool": return <Search className="text-[#4dc4b0]" />;
    case "file": return <FileText className="text-subtle" />;
    case "summary": return <ScrollText className="text-[#74cf9a]" />;
  }
}

function useTween(target: number, animate: boolean, duration = 450) {
  const [v, setV] = useState(target);
  const ref = useRef(target);
  useEffect(() => {
    if (!animate) { ref.current = target; setV(target); return; }
    const from = ref.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const cur = from + (target - from) * (1 - Math.pow(1 - p, 3));
      ref.current = cur;
      setV(cur);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, animate, duration]);
  return v;
}

/** Context-window meter: what fills the window, how much is left, and when it compacts. */
export function ContextCompaction({
  title,
  model,
  items,
  limit,
  compactAt,
  autoPlay = false,
  summary,
  compacted: compactedProp,
  defaultCompacted = false,
  onCompactedChange,
  onCompact,
  legend: legendProp,
  compactLabel: compactLabelProp,
  visibleRows = 7,
  labels: labelOverrides,
  className,
  ...rest
}: ContextCompactionProps) {
  const reduce = useReducedMotion();
  const t = { ...defaultLabels, ...labelOverrides };
  const legend: ContextLegendEntry[] = legendProp ?? [
    { kind: "you", label: t.legend.you },
    { kind: "agent", label: t.legend.agent },
    { kind: "tool", label: t.legend.tool },
    { kind: "file", label: t.legend.file },
    { kind: "summary", label: t.legend.summary },
  ];
  const compactLabel = compactLabelProp ?? t.compactNow;
  const [shown, setShown] = useState(() => (autoPlay ? items.filter((i) => !i.at).length : items.length));
  const [compacted, setCompacted] = useControllableState({ value: compactedProp, defaultValue: defaultCompacted, onChange: onCompactedChange });
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!autoPlay) { setShown(items.length); return; }
    setShown(items.filter((i) => !i.at).length);
    const timers = items.map((it, i) => (it.at ? setTimeout(() => setShown((n) => Math.max(n, i + 1)), it.at) : undefined));
    return () => timers.forEach((t) => t && clearTimeout(t));
  }, [autoPlay, items]);

  const live = items.slice(0, shown);
  const pinned = (k: ContextItemKind) => k === "system" || k === "definitions";
  const current: ContextItem[] =
    compacted && summary
      ? [...live.filter((i) => pinned(i.kind)), { id: "__summary", kind: "summary", label: summary.label, tokens: summary.tokens }]
      : live;
  const canCompact = !compacted && live.some((i) => !pinned(i.kind));

  const total = current.reduce((s, i) => s + i.tokens, 0);
  const tweened = useTween(total, !reduce);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [current.length, reduce]);

  return (
    <section {...rest} className={cn("@container w-[28.75rem] max-w-full rounded-xl border border-line bg-[#1c1c1e] px-4 pb-[0.625rem] pt-[0.9375rem]", className)}>
      <header className="flex h-5 items-center gap-2">
        <h3 className="m-0 truncate text-[0.8125rem] font-medium text-fg">{title}</h3>
        {model && <span className="inline-flex h-5 shrink-0 items-center rounded-sm bg-[#29292b] px-1.5 text-[0.75rem] text-muted">{model}</span>}
        <span className="ml-auto text-[0.75rem] font-medium text-[#d0d0d4] tabular-nums">{Math.round((tweened / limit) * 100)}%</span>
      </header>

      <div
        className="relative mt-4"
        role="meter"
        aria-label={t.contextUsed}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.round(total)}
        aria-valuetext={t.usageText(formatTokens(total), formatTokens(limit))}
      >
        <div className="flex h-[0.4375rem] gap-px overflow-hidden rounded-full bg-[#2a2a2c]">
          {current.map((it) => (
            <span
              key={it.id}
              className="h-full shrink-0 animate-[cc-grow_0.45s_var(--ease-out-quint)_both] motion-reduce:animate-none"
              style={{ background: contextKindColor[it.kind], width: `${(it.tokens / limit) * 100}%`, minWidth: 1 }}
            />
          ))}
        </div>
        <style>{"@keyframes cc-grow{from{max-width:0}to{max-width:100%}}"}</style>
        {compactAt !== undefined && (
          <span
            aria-hidden
            className="absolute -top-1 h-4 border-l border-dashed border-[#e2a24c]"
            style={{ left: `${(compactAt / limit) * 100}%` }}
          />
        )}
      </div>
      <div className="mt-[0.625rem] flex h-4 items-center justify-between text-[0.75rem] text-subtle tabular-nums">
        <span>
          {t.usage(<span className="font-semibold text-fg">{formatTokens(tweened)}</span>, formatTokens(limit))}
        </span>
        <span>
          {t.left(formatTokens(Math.max(limit - tweened, 0)), compactAt !== undefined ? formatTokens(compactAt) : undefined)}
        </span>
      </div>

      <ul
        ref={listRef}
        tabIndex={0}
        aria-label={t.contextItems}
        className="m-0 mt-[0.625rem] list-none overflow-y-auto rounded-sm p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ height: visibleRows * 32 }}
      >
        <AnimatePresence initial={false}>
          {current.map((it) => (
            <motion.li
              key={it.id}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, height: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="flex h-8 items-center gap-2 overflow-hidden text-[0.8125rem]"
            >
              <span aria-hidden className="grid size-4 shrink-0 place-items-center [&_svg]:size-[0.9375rem] [&_svg]:stroke-[1.6]">
                {it.icon ?? <KindIcon kind={it.kind} />}
              </span>
              <span className={cn("truncate", pinned(it.kind) ? "text-muted" : "text-[#d6d6d9]")}>{it.label}</span>
              {it.trailing && <span className="ml-2 flex shrink-0 items-center gap-1 text-[0.75rem] text-subtle">{it.trailing}</span>}
              <span className="ml-auto pl-3 text-[0.75rem] text-subtle tabular-nums">{formatTokens(it.tokens)}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <footer className="mt-[0.375rem] flex items-center justify-between border-t border-line pt-2 @max-[26rem]:flex-wrap @max-[26rem]:gap-y-2">
        <ul className="m-0 flex list-none gap-[0.9375rem] p-0 pl-[0.1875rem] text-[0.75rem] text-subtle @max-[26rem]:flex-wrap @max-[26rem]:gap-y-1">
          {legend.map((l) => (
            <li key={l.kind} className="flex items-center gap-[0.3125rem]">
              <span aria-hidden className="size-2 rounded-[0.125rem]" style={{ background: contextKindColor[l.kind] }} />
              {l.label}
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={!canCompact}
          onClick={() => {
            setCompacted(true);
            onCompact?.();
          }}
          className="h-7 rounded-md border border-line px-[0.625rem] text-[0.8125rem] font-medium text-fg transition-colors duration-150 hover:bg-raised active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
        >
          {compactLabel}
        </button>
      </footer>
    </section>
  );
}
