import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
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
  /** Inline action shown before the value (e.g. "Compact"). With `busyLabel`, pressing it marks the category busy (spinner, cell wave, `busyLabel` in the footer) until `busy` no longer lists it. */
  action?: { label: string; icon?: ReactNode; busyLabel?: string };
}

/** Every UI text that is not already a prop (`title`, `newChatLabel`, `freeLabel`, `unit`), so the card can be translated. */
export interface ContextWindowLabels {
  /** The word between the used amount and the limit ("12K of 200K tokens"). */
  of: string;
  /** Accessible name of an entry's remove button. */
  remove: (label: string) => string;
  /** Accessible name of a row's inline action ("Compact Conversation"). */
  action: (action: string, category: string) => string;
  /** Footer text next to the highlighted row's name ("· 23% of the window"). */
  share: (percent: number) => string;
  /** Footer text while an action without its own `busyLabel` runs. */
  busy: string;
  /** Screen-reader summary of the usage ("175.6K of 200K tokens used, 88 percent"). */
  summary: (used: string, limit: string, percent: number) => string;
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
  /** Ids of the categories whose inline action is running (controlled). Pressing an action that has a `busyLabel` adds its id; clear it when the work is done. */
  busy?: string[];
  /** Ids of the categories whose action is running on mount. */
  defaultBusy?: string[];
  /** Called with the ids of the running actions whenever one starts, and with `[]` when New chat clears them. */
  onBusyChange?: (busy: string[]) => void;
  /** Called when an entry's remove button is pressed. The entry is also removed locally. */
  onRemoveItem?: (categoryId: string, itemId: string) => void;
  /** Called when a category's inline action is pressed. */
  onAction?: (categoryId: string, category: ContextWindowCategory) => void;
  /** Called when the footer button is pressed. The card also clears its running actions and replays its text entrances. */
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
  /** Fade the header, footer and action texts in on mount (later changes always animate). */
  animateIn?: boolean;
  /** Override any UI text. */
  labels?: Partial<ContextWindowLabels>;
}

const defaultLabels: ContextWindowLabels = {
  of: "of",
  remove: (label) => `Remove ${label}`,
  action: (action, category) => `${action} ${category}`,
  share: (percent) => `· ${percent}% of the window`,
  busy: "Working…",
  summary: (used, limit, percent) => `${used} of ${limit} tokens used, ${percent} percent`,
};

const KEYFRAMES =
  "@keyframes ui-context-window-in{from{opacity:0;filter:blur(2px)}to{opacity:1;filter:blur(0)}}" +
  "@keyframes ui-context-window-out{from{opacity:1;filter:blur(0)}to{opacity:0;filter:blur(2px)}}" +
  "@keyframes ui-context-window-spin{to{transform:rotate(360deg)}}" +
  "@keyframes ui-context-window-wave{0%,100%{transform:scale(1)}50%{transform:scale(0.83)}}";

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

/** A slot whose content cross-fades (blur out, blur in) whenever `id` changes; the outgoing copy overlays the new one. */
function Swap({ id, enter, className, children }: { id: string; enter: boolean; className?: string; children: ReactNode }) {
  const last = useRef<ReactNode>(children);
  const [s, setS] = useState(() => ({ id, enter, leaving: null as { id: string; node: ReactNode } | null }));
  let cur = s;
  if (s.id !== id) {
    cur = { id, enter: true, leaving: { id: s.id, node: last.current } };
    setS(cur);
  }
  useLayoutEffect(() => {
    last.current = children;
  });
  const out = cur.leaving;
  return (
    <span className={cn("relative", className)}>
      {out && (
        <span
          key={`out-${out.id}`}
          aria-hidden
          onAnimationEnd={(e) => e.target === e.currentTarget && setS((p) => (p.leaving?.id === out.id ? { ...p, leaving: null } : p))}
          className="pointer-events-none absolute inset-0 flex items-center animate-[ui-context-window-out_0.22s_ease_both]"
        >
          {out.node}
        </span>
      )}
      <span
        key={`in-${cur.id}`}
        className={cn("flex items-center", cur.enter && "animate-[ui-context-window-in_0.32s_ease_both]")}
      >
        {children}
      </span>
    </span>
  );
}

const Chevron = ({ className }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 16 16" fill="none" className={className}>
    <path d="M5 6.5l3 3 3-3" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Cross = () => (
  <svg aria-hidden viewBox="0 0 16 16" fill="none" className="size-4">
    <path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
  </svg>
);

const Arrow = () => (
  <svg
    aria-hidden
    viewBox="0 0 16 16"
    fill="none"
    className="size-4 text-white/50 [transition:transform_0.22s_cubic-bezier(0.22,1,0.36,1),color_0.16s_ease] group-hover:text-white/90 group-hover:[transform:translateX(2px)]"
  >
    <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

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
  busy: busyProp,
  defaultBusy = [],
  onBusyChange,
  onRemoveItem,
  onAction,
  onNewChat,
  newChatLabel = "New chat",
  freeLabel = "left",
  showAction = true,
  unit = "tokens",
  columns = 36,
  rows = 6,
  animateIn = false,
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
  const [busyIds, setBusyIds] = useControllableState<string[]>({
    value: busyProp,
    defaultValue: defaultBusy,
    onChange: onBusyChange,
  });
  const expanded = new Set(expandedIds);
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [gen, setGen] = useState(0);
  const busySeen = useRef(new Set<string>());
  const enter = animateIn || gen > 0;

  const cats = categories.map((c) => {
    const items = c.items?.filter((i) => !removed.has(`${c.id}/${i.id}`));
    return { ...c, total: items ? items.reduce((s, i) => s + i.tokens, 0) : (c.tokens ?? 0) };
  });
  const used = cats.reduce((s, c) => s + c.total, 0);
  const busyCat = cats.find((c) => c.action && busyIds.includes(c.id));
  const lit = busyCat ? null : cats.find((c) => c.id === (hover ?? focus)) ?? null;

  const shown = useTween(used, !reduce);
  const head = useTween(lit ? lit.total : used, !reduce);
  const ratio = shown / limit;
  const warn = ratio >= warnAt;
  const percent = Math.round(ratio * 100);

  const cells = columns * rows;
  const owner: (number | null)[] = [];
  let cum = 0;
  cats.forEach((c, ci) => {
    cum += c.total;
    const end = Math.min(cells, Math.round((cum / limit) * cells));
    while (owner.length < end) owner.push(ci);
  });
  while (owner.length < cells) owner.push(null);

  return (
    <section {...rest} className={cn("w-[22.5rem] max-w-full rounded-lg bg-surface ring-card", className)}>
      <style href="ui-context-window" precedence="default">{KEYFRAMES}</style>
      <div className="px-4 pb-2 pt-[0.875rem]">
        <header className="flex h-5 items-center justify-between">
          <h3 className="m-0 text-[0.8125rem] font-medium text-white">{title}</h3>
          {model && (
            <span className="inline-flex h-5 items-center gap-[5px] rounded-[5px] bg-white/8 px-1.5">
              {model.icon && <span aria-hidden className="flex [&_svg]:size-3">{model.icon}</span>}
              <span className="text-[11px] font-medium text-fg-soft">{model.name}</span>
            </span>
          )}
        </header>
        <div className="mt-[0.625rem] flex h-8 items-center">
          <span aria-hidden className="text-[1.5rem] font-medium leading-8 tracking-[-0.48px] text-white tabular-nums">{fmt(head)}</span>
          <Swap key={gen} id={lit ? `cat-${lit.id}` : "total"} enter={enter} className="mt-1 ml-2 mr-2 min-w-0 flex-1 text-[0.75rem] leading-4 text-muted">
            <span className="truncate">{lit ? lit.label : `${t.of} ${fmt(limit)} ${unit}`}</span>
          </Swap>
          <span
            aria-hidden
            className={cn(
              "inline-flex h-5 items-center rounded-[5px] px-1.5 text-[0.75rem] font-medium tabular-nums transition-colors duration-300",
              warn ? "bg-[#e6c24d]/16 text-[#e6c24d] light:text-[#8f6c00]" : "bg-white/8 text-fg-soft",
            )}
          >
            {percent}%
          </span>
          <span className="sr-only ml-0 text-[0.8125rem] text-fg">{t.summary(fmt(shown), fmt(limit), percent)}</span>
        </div>

        <div
          aria-hidden
          className="mt-[0.625rem] grid gap-0.5"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {owner.map((ci, i) => {
            const c = ci === null ? null : cats[ci]!;
            const on = !!lit && c?.id === lit.id;
            const waving = !!c && c.id === busyCat?.id;
            return (
              <span
                key={i}
                className={cn(
                  "aspect-square rounded-[2px] [transition:opacity_0.22s_ease,transform_0.3s_cubic-bezier(0.22,1,0.36,1),background-color_0.3s_ease]",
                  !c && "bg-fill",
                  on && "[transform:scale(1.1)]",
                  lit && c && !on && "opacity-25",
                  waving && "animate-[ui-context-window-wave_0.9s_ease-in-out_infinite]",
                )}
                style={{ background: c?.color, animationDelay: waving ? `${i * 15}ms` : undefined }}
              />
            );
          })}
        </div>

        <ul className="m-0 mt-[0.625rem] list-none p-0">
          {cats.map((c, ci) => {
            const src = categories[ci]!;
            const open = expanded.has(c.id);
            const expandable = src.items !== undefined;
            const on = lit?.id === c.id;
            const working = busyIds.includes(c.id);
            if (working) busySeen.current.add(c.id);
            const regionId = `${uid}-${c.id}`;
            const swatchLabel = (
              <>
                <span aria-hidden className="mr-[0.625rem] size-2 shrink-0 rounded-[2px]" style={{ background: c.color }} />
                <span className="text-[0.8125rem] text-fg">{c.label}</span>
              </>
            );
            const value = (
              <span className={cn("ml-auto min-w-[3.25rem] shrink-0 text-right text-[0.8125rem] leading-5 tabular-nums [transition:color_0.16s_ease]", on ? "text-fg" : "text-fg-soft")}>
                {fmt(c.total)}
              </span>
            );
            return (
              <li
                key={c.id}
                onPointerEnter={() => setHover(c.id)}
                onPointerLeave={() => setHover((h) => (h === c.id ? null : h))}
                onFocus={() => setFocus(c.id)}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus((f) => (f === c.id ? null : f));
                }}
                className={cn(
                  "-mx-2 rounded-sm px-2 [transition:opacity_0.22s_ease,background-color_0.12s_ease-out]",
                  on && "bg-white/4",
                  lit && !on && "opacity-50",
                )}
              >
                <div className="flex h-8 items-center">
                  {expandable ? (
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={regionId}
                      onClick={() => setExpandedIds((ids) => (ids.includes(c.id) ? ids.filter((x) => x !== c.id) : [...ids, c.id]))}
                      className="flex h-8 min-w-0 flex-1 items-center rounded-sm text-left"
                    >
                      {swatchLabel}
                      <Chevron
                        className={cn(
                          "ml-0.5 size-4 shrink-0 text-white/50 [transition:transform_0.3s_cubic-bezier(0.22,1,0.36,1)]",
                          open && "[transform:rotate(180deg)]",
                        )}
                      />
                      {!src.action && value}
                    </button>
                  ) : (
                    <span className="flex min-w-0 flex-1 items-center">
                      {swatchLabel}
                      {!src.action && value}
                    </span>
                  )}
                  {src.action && (
                    <>
                      <button
                        type="button"
                        aria-label={t.action(src.action.label, c.label)}
                        aria-disabled={working || undefined}
                        onClick={() => {
                          if (working) return;
                          if (src.action?.busyLabel !== undefined) setBusyIds((ids) => (ids.includes(c.id) ? ids : [...ids, c.id]));
                          onAction?.(c.id, src);
                        }}
                        className={cn(
                          "mr-0.5 inline-flex h-6 shrink-0 items-center gap-1 rounded-[5px] pl-1.5 pr-2 text-[0.75rem] font-medium leading-4 [transition:color_0.16s_ease,background-color_0.16s_ease]",
                          working ? "text-fg" : "text-fg-soft hover:bg-white/8 hover:text-fg",
                        )}
                      >
                        {working ? (
                          <span
                            key={`busy-${gen}`}
                            aria-hidden
                            className="m-[0.5px] size-[11px] rounded-full border-[1.5px] border-current border-b-transparent border-l-transparent animate-[ui-context-window-spin_0.7s_linear_infinite,ui-context-window-in_0.3s_ease_both]"
                          />
                        ) : (
                          <span
                            key={`idle-${gen}`}
                            aria-hidden
                            className={cn("flex size-3 [&_svg]:size-3", (enter || busySeen.current.has(c.id)) && "animate-[ui-context-window-in_0.3s_ease_both]")}
                          >
                            {src.action.icon}
                          </span>
                        )}
                        <span key={gen} className={cn(enter && "animate-[ui-context-window-in_0.3s_ease_both]")}>
                          {src.action.label}
                        </span>
                      </button>
                      {value}
                    </>
                  )}
                </div>
                {expandable && (
                  <div
                    id={regionId}
                    inert={!open}
                    className={cn(
                      "grid [transition:grid-template-rows_0.42s_cubic-bezier(0.22,1,0.36,1),opacity_0.32s_ease_0.08s]",
                      open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                    )}
                  >
                    <div className="-mr-1 min-h-0 overflow-hidden pr-1">
                      <ul className="m-0 list-none p-0 pb-1.5">
                        {src.items!.map((it) => {
                          const gone = removed.has(`${c.id}/${it.id}`);
                          return (
                            <li
                              key={it.id}
                              inert={gone}
                              className={cn(
                                "grid [transition:grid-template-rows_0.24s_cubic-bezier(0.22,1,0.36,1),opacity_0.18s_ease]",
                                gone ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]",
                              )}
                            >
                              <div className="-mr-1 min-h-0 overflow-hidden pr-1">
                                <div className="flex h-7 items-center pl-[1.125rem] text-[0.75rem]">
                                  <span className="min-w-0 flex-1 truncate text-fg-soft">{it.label}</span>
                                  <span className="text-muted tabular-nums">{fmt(it.tokens)}</span>
                                  <button
                                    type="button"
                                    aria-label={t.remove(it.label)}
                                    onClick={() => {
                                      setRemoved((s) => new Set(s).add(`${c.id}/${it.id}`));
                                      onRemoveItem?.(c.id, it.id);
                                    }}
                                    className="-mr-1 ml-2 grid size-6 shrink-0 place-items-center rounded-sm text-white/50 transition-colors hover:bg-danger-bg hover:text-danger"
                                  >
                                    <Cross />
                                  </button>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <footer className="flex h-11 items-center gap-2 border-t border-white/8 pl-4 pr-2">
        <Swap
          key={gen}
          id={busyCat ? `busy-${busyCat.id}` : lit ? `cat-${lit.id}` : "free"}
          enter={enter}
          className="min-w-0 flex-1 text-[0.75rem] leading-4 tabular-nums"
        >
          {busyCat ? (
            <span className="truncate text-fg-soft">{busyCat.action?.busyLabel ?? t.busy}</span>
          ) : lit ? (
            <span className="truncate">
              <b className="inline-block min-w-8 font-medium text-fg">{lit.label}</b> <span className="text-muted">{t.share(Math.round((lit.total / limit) * 100))}</span>
            </span>
          ) : (
            <span className={cn("truncate transition-colors duration-300", warn ? "text-[#e6c24d] light:text-[#8f6c00]" : "text-muted")}>
              {fmt(Math.max(limit - shown, 0))} {freeLabel}
            </span>
          )}
        </Swap>
        {showAction && (
          <button
            type="button"
            onClick={() => {
              setBusyIds([]);
              setGen((g) => g + 1);
              onNewChat?.();
            }}
            className="group inline-flex h-7 shrink-0 items-center gap-1.5 rounded-sm bg-surface pl-2.5 pr-2 text-[0.8125rem] font-medium text-white ring-card [transition:background-color_0.16s_ease] hover:bg-[#232326] light:hover:bg-[#f4f4f5]"
          >
            <span>{newChatLabel}</span>
            <Arrow />
          </button>
        )}
      </footer>
    </section>
  );
}
