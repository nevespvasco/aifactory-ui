import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface ContextWindowItem {
  /** Stable id. */
  id: string;
  /** Name, e.g. a file name. */
  label: string;
  /** Tokens used. */
  tokens: number;
}

export interface ContextWindowCategory {
  /** Stable id. */
  id: string;
  /** Row label. */
  label: string;
  /** Colour of the swatch and the grid cells. */
  color: string;
  /** Tokens used. Ignored when `items` is given (their sum is used). */
  tokens?: number;
  /** Removable entries; makes the row expandable. */
  items?: ContextWindowItem[];
  /** Inline action shown before the value (e.g. "Compact"). */
  action?: { label: string; icon?: ReactNode };
}

/** Every UI text that is not already a prop (`title`, `newChatLabel`, `freeLabel`, `unit`), so the card can be translated. */
export interface ContextWindowLabels {
  /** The word between the used amount and the limit ("12K of 200K tokens"). */
  of: string;
  /** Accessible name of an entry's remove button. */
  remove: (label: string) => string;
}

export interface ContextWindowProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card title. */
  title?: string;
  /** Model chip. */
  model?: { name: string; icon?: ReactNode };
  /** What fills the window, in grid order. */
  categories: ContextWindowCategory[];
  /** Window size in tokens. */
  limit: number;
  /** Usage ratio (0–1) from which the badge and "left" text turn to the warning colour. */
  warnAt?: number;
  /** Ids of the expanded categories (controlled). */
  expanded?: string[];
  /** Ids of categories expanded on mount. */
  defaultExpanded?: string[];
  /** Called with the ids of the expanded categories whenever a row is opened or closed. */
  onExpandedChange?: (expanded: string[]) => void;
  /** Called when an entry's remove button is pressed. The entry is also removed locally. */
  onRemoveItem?: (categoryId: string, itemId: string) => void;
  /** Called when a category's inline action is pressed. */
  onAction?: (categoryId: string) => void;
  /** Called when the footer button is pressed. */
  onNewChat?: () => void;
  /** Footer button label. */
  newChatLabel?: string;
  /** Word after the remaining count in the footer ("148.3K <freeLabel>"). Defaults to "left". */
  freeLabel?: string;
  /** Show the footer button (the new-chat action). Set to false for a footer with only the remaining count. Defaults to true. */
  showAction?: boolean;
  /** Unit after the limit. */
  unit?: string;
  /** Grid columns. */
  columns?: number;
  /** Grid rows. */
  rows?: number;
  /** Override any UI text. */
  labels?: Partial<ContextWindowLabels>;
}

const defaultLabels: ContextWindowLabels = {
  of: "of",
  remove: (label) => `Remove ${label}`,
};

const fmt = (n: number) => {
  if (n < 1000) return String(Math.round(n));
  const k = n / 1000;
  return (k >= 1000 ? Math.round(k).toString() : k.toFixed(1).replace(/\.0$/, "")) + "K";
};

function useTween(target: number, animate: boolean, duration = 500) {
  const [v, setV] = useState(target);
  const ref = useRef(target);
  useEffect(() => {
    if (!animate) { ref.current = target; setV(target); return; }
    const from = ref.current, start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      ref.current = from + (target - from) * (1 - Math.pow(1 - p, 3));
      setV(ref.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, animate, duration]);
  return v;
}

/** Context-window usage card: a cell grid by category, expandable rows and quick ways to free space. */
export function ContextWindow({
  title = "Context window",
  model,
  categories,
  limit,
  warnAt = 0.8,
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  onRemoveItem,
  onAction,
  onNewChat,
  newChatLabel = "New chat",
  freeLabel = "left",
  showAction = true,
  unit = "tokens",
  columns = 36,
  rows = 6,
  labels: labelOverrides,
  className,
  ...rest
}: ContextWindowProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const uid = useId();
  const [expandedIds, setExpandedIds] = useControllableState<string[]>({
    value: expandedProp,
    defaultValue: defaultExpanded,
    onChange: onExpandedChange,
  });
  const expanded = new Set(expandedIds);
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());

  const cats = categories.map((c) => {
    const items = c.items?.filter((i) => !removed.has(`${c.id}/${i.id}`));
    return { ...c, items, total: items ? items.reduce((s, i) => s + i.tokens, 0) : (c.tokens ?? 0) };
  });
  const used = cats.reduce((s, c) => s + c.total, 0);
  const shown = useTween(used, !reduce);
  const ratio = shown / limit;
  const warn = ratio >= warnAt;

  const cells = columns * rows;
  const colors: (string | null)[] = [];
  let cum = 0;
  for (const c of cats) {
    cum += c.total;
    const end = Math.min(cells, Math.round((cum / limit) * cells));
    while (colors.length < end) colors.push(c.color);
  }
  while (colors.length < cells) colors.push(null);

  return (
    <section {...rest} className={cn("w-[22.625rem] max-w-full rounded-xl border border-line bg-[#1c1c1e]", className)}>
      <div className="px-4 pb-[0.5rem] pt-[0.875rem]">
        <header className="flex h-5 items-center justify-between">
          <h3 className="m-0 text-[0.8125rem] font-medium text-fg">{title}</h3>
          {model && (
            <span className="inline-flex h-5 items-center gap-1.5 rounded-sm bg-[#29292b] px-1.5 text-[0.71875rem] text-muted">
              {model.icon && <span aria-hidden className="[&_svg]:size-[0.6875rem]">{model.icon}</span>}
              {model.name}
            </span>
          )}
        </header>
        <div className="mt-[0.625rem] flex h-8 items-center">
          <span className="text-[1.5rem] font-medium leading-8 tracking-[-0.01em] text-fg tabular-nums">{fmt(shown)}</span>
          <span className="ml-2 mt-1 text-[0.75rem] text-subtle">{t.of} {fmt(limit)} {unit}</span>
          <span
            className={cn(
              "ml-auto inline-flex h-5 items-center rounded-sm px-1.5 text-[0.75rem] font-semibold tabular-nums transition-colors duration-300",
              warn ? "bg-[#3a3320] text-[#e6c35c]" : "bg-[#29292b] text-fg-soft",
            )}
          >
            {Math.round(ratio * 100)}%
          </span>
        </div>

        <div
          role="img"
          aria-label={cats.map((c) => `${c.label} ${fmt(c.total)}`).join(", ")}
          className="mt-[0.625rem] grid gap-[0.135625rem]"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {colors.map((c, i) => (
            <span key={i} className="aspect-square rounded-[0.125rem] transition-colors duration-300" style={{ background: c ?? "#2a2a2c" }} />
          ))}
        </div>

        <ul className="m-0 mt-[0.625rem] list-none p-0">
          {cats.map((c) => {
            const open = expanded.has(c.id);
            const expandable = c.items !== undefined;
            const label = (
              <>
                <span aria-hidden className="mr-[0.625rem] size-2 rounded-[0.125rem]" style={{ background: c.color }} />
                <span className="text-[0.8125rem] text-[#d6d6d9]">{c.label}</span>
              </>
            );
            return (
              <li key={c.id}>
                <div className="flex h-8 items-center">
                  {expandable ? (
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={`${uid}-${c.id}`}
                      onClick={() =>
                        setExpandedIds((ids) => (ids.includes(c.id) ? ids.filter((x) => x !== c.id) : [...ids, c.id]))
                      }
                      className="group -mx-1.5 flex h-7 items-center rounded-sm px-1.5 transition-colors duration-150 hover:bg-raised"
                    >
                      {label}
                      <ChevronDown
                        aria-hidden
                        className={cn("ml-1.5 size-3 text-subtle transition-transform duration-200 ease-out-quint", open && "rotate-180")}
                        strokeWidth={2}
                      />
                    </button>
                  ) : (
                    <span className="flex items-center">{label}</span>
                  )}
                  <span className="flex-1" />
                  {c.action && (
                    <button
                      type="button"
                      onClick={() => onAction?.(c.id)}
                      className="mr-2.5 inline-flex h-6 items-center gap-1.5 rounded-sm px-1.5 text-[0.75rem] text-muted transition-colors duration-150 hover:bg-raised hover:text-fg [&_svg]:size-3"
                    >
                      {c.action.icon}
                      {c.action.label}
                    </button>
                  )}
                  <span className="text-[0.8125rem] text-muted tabular-nums">{fmt(c.total)}</span>
                </div>
                {expandable && (
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.ul
                        id={`${uid}-${c.id}`}
                        initial={reduce ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={reduce ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="m-0 list-none overflow-hidden p-0"
                      >
                        <AnimatePresence initial={false}>
                          {c.items!.map((it) => (
                            <motion.li
                              key={it.id}
                              exit={reduce ? undefined : { height: 0, opacity: 0 }}
                              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                              className="flex h-7 items-center overflow-hidden pl-[1.125rem] text-[0.75rem]"
                            >
                              <span className="flex-1 truncate text-[#8e8e93]">{it.label}</span>
                              <span className="text-subtle tabular-nums">{fmt(it.tokens)}</span>
                              <button
                                type="button"
                                aria-label={t.remove(it.label)}
                                onClick={() => {
                                  setRemoved((s) => new Set(s).add(`${c.id}/${it.id}`));
                                  onRemoveItem?.(c.id, it.id);
                                }}
                                className="-mr-[0.1875rem] ml-2 grid size-5 place-items-center rounded-sm text-subtle transition-colors duration-150 hover:bg-raised hover:text-fg"
                              >
                                <X className="size-3" strokeWidth={2} />
                              </button>
                            </motion.li>
                          ))}
                        </AnimatePresence>
                        <li aria-hidden className="h-[0.375rem]" />
                      </motion.ul>
                    )}
                  </AnimatePresence>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <footer className="flex h-11 items-center justify-between border-t border-line pl-4 pr-2">
        <span className={cn("text-[0.75rem] tabular-nums transition-colors duration-300", warn ? "text-[#e6b84c]" : "text-muted")}>
          {fmt(Math.max(limit - shown, 0))} {freeLabel}
        </span>
        {showAction && <button
          type="button"
          onClick={onNewChat}
          className="inline-flex h-7 items-center gap-2 rounded-md border border-line px-[0.625rem] text-[0.8125rem] font-medium text-fg transition-colors duration-150 hover:bg-raised active:scale-[0.97]"
        >
          {newChatLabel}
          <ArrowRight aria-hidden className="size-[0.8125rem] text-muted" strokeWidth={1.75} />
        </button>}
      </footer>
    </section>
  );
}
