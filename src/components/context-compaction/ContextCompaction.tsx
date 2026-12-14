import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { FileText, ScrollText, Search, Settings, Wrench } from "lucide-react";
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
  system: "rgb(255 255 255 / 0.4)",
  definitions: "#e6c24d",
  you: "#f06db5",
  agent: "#4fb0fe",
  tool: "#4fc3b4",
  file: "#b98af0",
  summary: "#7dcf9f",
};

const kindBg: Record<ContextItemKind, string> = {
  system: "bg-white/40 light:bg-white/30",
  definitions: "bg-[#e6c24d] light:bg-[#e8b000]",
  you: "bg-[#f06db5] light:bg-[#ee3e9e]",
  agent: "bg-[#4fb0fe] light:bg-[#0190fe]",
  tool: "bg-[#4fc3b4] light:bg-[#13b3a0]",
  file: "bg-[#b98af0] light:bg-[#a651f0]",
  summary: "bg-[#7dcf9f] light:bg-[#5fc88a]",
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

function DotGrid({ cells, className }: { cells: number[]; className: string }) {
  return (
    <span className="grid grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className={cn("size-[3px] rounded-[1px]", cells.includes(i) && className)} />
      ))}
    </span>
  );
}

function KindIcon({ kind }: { kind: ContextItemKind }) {
  switch (kind) {
    case "system": return <Settings className="text-white/50 light:text-white/33" />;
    case "definitions": return <Wrench className="text-[#e6c24d] light:text-[#e8b000]" />;
    case "you": return <DotGrid cells={[0, 1, 2, 3, 4, 5, 6, 7, 8]} className="bg-fg" />;
    case "agent": return <DotGrid cells={[1, 3, 5, 6, 8]} className="bg-[#4fb0fe] light:bg-[#0190fe]" />;
    case "tool": return <Search className="text-[#4fc3b4] light:text-[#13b3a0]" />;
    case "file": return <FileText className="text-white/50 light:text-black/60" />;
    case "summary": return <ScrollText className="text-[#7dcf9f] light:text-[#5fc88a]" />;
  }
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

  const total = current.reduce((s, i) => s + i.tokens, 0);
  const tweened = total;

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [current.length, reduce]);

  return (
    <section
      {...rest}
      className={cn("@container ring-card-soft relative w-[28.75rem] max-w-full rounded-[10px] bg-surface px-4 pb-1.5 pt-[14px]", className)}
    >
      <style href="ui-cpxc-keyframes" precedence="default">
        {"@keyframes ui-cpxc-grow{from{width:0}}@keyframes ui-cpxc-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}"}
      </style>
      <span role="status" className="sr-only left-0 top-0" style={{ margin: 0 }} />
      <header className="flex h-5 items-center gap-2">
        <h3 className="m-0 truncate text-[13px] font-medium leading-4 text-white">{title}</h3>
        {model && (
          <span className="inline-flex h-5 shrink-0 items-center rounded-[6px] bg-white/6 px-1.5 text-[12px] font-medium text-fg-soft">{model}</span>
        )}
        <span className="ml-auto text-[12px] font-medium leading-[15px] text-fg tabular-nums">{Math.round((tweened / limit) * 100)}%</span>
      </header>

      <div
        className="relative mt-3 flex h-4 items-center"
        role="meter"
        aria-label={t.contextUsed}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.round(total)}
        aria-valuetext={t.usageText(formatTokens(total), formatTokens(limit))}
      >
        <div className="flex h-2 w-full gap-px overflow-hidden rounded-[3px] bg-white/6 light:bg-white/4">
          {current.map((it) => (
            <span
              key={it.id}
              className={cn("h-full shrink-0 animate-[ui-cpxc-grow_0.7s_cubic-bezier(0.32,0.72,0.24,1)_both]", kindBg[it.kind])}
              style={{ width: `${(it.tokens / limit) * 100}%` }}
            />
          ))}
        </div>
        {compactAt !== undefined && (
          <span
            aria-hidden
            className="absolute top-0 h-4 border-l border-dashed border-[#e2a24c]"
            style={{ left: `${(compactAt / limit) * 100}%` }}
          />
        )}
      </div>
      <div className="mt-1 flex h-[15px] items-center justify-between text-[12px] leading-[15px] text-muted tabular-nums">
        <span>{t.usage(<b className="font-medium text-fg">{formatTokens(tweened)}</b>, formatTokens(limit))}</span>
        <span>
          {t.left(formatTokens(Math.max(limit - tweened, 0)), compactAt !== undefined ? formatTokens(compactAt) : undefined)}
        </span>
      </div>

      <ul
        ref={listRef}
        tabIndex={0}
        aria-label={t.contextItems}
        className="-mx-2 m-0 mt-[11px] list-none overflow-y-auto p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ height: visibleRows * 32 }}
      >
        <AnimatePresence initial={false}>
          {current.map((it) => (
            <motion.li
              key={it.id}
              initial={false}
              exit={reduce ? undefined : { opacity: 0, height: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="flex h-8 animate-[ui-cpxc-in_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both] items-center gap-2 overflow-hidden px-2 text-[13px]"
            >
              <span aria-hidden className="grid size-4 shrink-0 place-items-center [&_svg]:size-4 [&_svg]:stroke-[1.6]">
                {it.icon ?? <KindIcon kind={it.kind} />}
              </span>
              <span className={cn("truncate", pinned(it.kind) ? "text-fg-soft" : "text-fg")}>{it.label}</span>
              {it.trailing && <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-muted">{it.trailing}</span>}
              <span className="ml-auto pl-3 text-[12px] text-muted tabular-nums">{formatTokens(it.tokens)}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <footer className="mt-1.5 flex items-center justify-between border-t border-white/8 pb-1 pt-2 @max-[26rem]:flex-wrap @max-[26rem]:gap-y-2">
        <ul className="m-0 flex list-none gap-[0.9375rem] p-0 pl-[3px] text-[12px] leading-[15px] text-muted @max-[26rem]:flex-wrap @max-[26rem]:gap-y-1">
          {legend.map((l) => (
            <li key={l.kind} className="flex items-center gap-[5px]">
              <span aria-hidden className={cn("size-2 rounded-[2px]", kindBg[l.kind])} />
              {l.label}
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={compacted}
          onClick={() => {
            setCompacted(true);
            onCompact?.();
          }}
          className="ring-card-soft h-7 rounded-[6px] bg-surface px-[10px] text-[13px] font-medium text-white transition-colors duration-[160ms] hover:bg-white/6 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
        >
          {compactLabel}
        </button>
      </footer>
    </section>
  );
}
