import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent } from "react";
import { Switch, ToggleGroup } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Pause, Play, Plus, Search, Trash2, Undo2, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface MemoryItem {
  /** Stable id. */
  id: string;
  /** Category id the memory belongs to. */
  category: string;
  /** The remembered fact. */
  text: string;
  /** Where it came from, e.g. "From chat". */
  source: string;
  /** Date label, e.g. "Oct 12". */
  date: string;
  /** Paused memories are kept but not used. */
  paused?: boolean;
}

export interface MemoryCategory {
  /** Stable id, matched against `MemoryItem.category`. */
  id: string;
  /** Tab and section label. */
  label: string;
}

export interface MemoryPanelScriptStep {
  /** Delay in ms after the previous step. */
  delay: number;
  /** What to do. */
  action: "pause" | "resume" | "forget" | "undo";
  /** Target memory (not needed for `undo`). */
  id?: string;
}

/** Every UI text, so the panel can be translated. Entries with values are functions. Fall back to `enabledLabel` / `newLabel` for those two. */
export interface MemoryPanelLabels {
  /** Label of the master switch. */
  enabled: string;
  /** Label of the add row (and accessible name of its input). */
  newMemory: string;
  /** Accessible name of the search button and of the search input. */
  searchMemories: string;
  /** Placeholder of the search input. */
  searchPlaceholder: string;
  /** Accessible name of the search button while searching. */
  closeSearch: string;
  /** Accessible name of the category tabs. */
  filterByCategory: string;
  /** First tab, showing every category. */
  all: string;
  /** Shown when nothing matches. */
  noMemories: string;
  /** Placeholder of the add row input. */
  somethingToRemember: string;
  /** Badge on a paused memory. */
  paused: string;
  /** Accessible name of a row's pause button. */
  pause: (text: string) => string;
  /** Accessible name of a row's resume button. */
  resume: (text: string) => string;
  /** Accessible name of a row's forget button. */
  forget: (text: string) => string;
  /** Text before the forgotten memory in the undo bar (includes the opening quote). */
  forgotPrefix: string;
  /** Text after the forgotten memory in the undo bar (the closing quote). */
  forgotSuffix: string;
  /** Undo button. */
  undo: string;
  /** Word after the bold count in the footer. */
  memories: string;
  /** Paused count in the footer, after the separator. */
  pausedCount: (count: number) => string;
  /** Source stored on a memory added through the add row. */
  youAdded: string;
  /** Date stored on a memory added through the add row. */
  today: string;
}

export interface MemoryPanelProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Panel heading. */
  title?: string;
  /** Categories, in tab order. */
  categories: MemoryCategory[];
  /** The memories (controlled). The script never runs while this is set. */
  memories?: MemoryItem[];
  /** Initial memories when uncontrolled. */
  defaultMemories?: MemoryItem[];
  /** Called with the new list whenever a memory is paused, resumed, forgotten, restored or added (also by `script`). */
  onMemoriesChange?: (memories: MemoryItem[]) => void;
  /** Whether memory is used (controlled). */
  enabled?: boolean;
  /** Initial state of the master switch. */
  defaultEnabled?: boolean;
  /** Selected category id (controlled); `null` is the "All" tab. */
  category?: string | null;
  /** Category selected at mount when uncontrolled. */
  defaultCategory?: string | null;
  /** Called with the category id (or `null` for All) when a tab is picked. */
  onCategoryChange?: (category: string | null) => void;
  /** Label of the master switch. */
  enabledLabel?: string;
  /** Label of the add row. */
  newLabel?: string;
  /** Scripted interactions played once on mount (the recording's demo). Only runs when `memories` is not set; it never calls `onPausedChange`, `onForget` or `onUndo`, only `onMemoriesChange`. */
  script?: MemoryPanelScriptStep[];
  /** Called when the master switch changes. */
  onEnabledChange?: (enabled: boolean) => void;
  /** Called when a memory is paused or resumed. */
  onPausedChange?: (id: string, paused: boolean) => void;
  /** Called when a memory is forgotten. */
  onForget?: (id: string) => void;
  /** Called when a forget is undone. */
  onUndo?: (id: string) => void;
  /** Called when a memory is added through the add row. */
  onCreate?: (text: string, category: string) => void;
  /** Override any UI text. */
  labels?: Partial<MemoryPanelLabels>;
}

const defaultLabels: MemoryPanelLabels = {
  enabled: "Use memory",
  newMemory: "New memory",
  searchMemories: "Search memories",
  searchPlaceholder: "Search memories",
  closeSearch: "Close search",
  filterByCategory: "Filter by category",
  all: "All",
  noMemories: "No memories",
  somethingToRemember: "Something to remember",
  paused: "Paused",
  pause: (text) => `Pause: ${text}`,
  resume: (text) => `Resume: ${text}`,
  forget: (text) => `Forget: ${text}`,
  forgotPrefix: "Forgot “",
  forgotSuffix: "”",
  undo: "Undo",
  memories: "memories",
  pausedCount: (n) => `${n} paused`,
  youAdded: "You added",
  today: "Today",
};

const ALL = "__all";

const rowAction =
  "flex size-6 items-center justify-center rounded-md text-subtle transition-colors hover:bg-hover hover:text-fg [&_svg]:size-3.5";

/** Editable list of what an assistant remembers, grouped by category, with pause, forget and undo. */
export function MemoryPanel({
  title = "Memory",
  categories,
  memories: memoriesProp,
  defaultMemories,
  onMemoriesChange,
  enabled: enabledProp,
  defaultEnabled = true,
  category: categoryProp,
  defaultCategory = null,
  onCategoryChange,
  enabledLabel,
  newLabel,
  script,
  onEnabledChange,
  onPausedChange,
  onForget,
  onUndo,
  onCreate,
  labels,
  className,
  ...rest
}: MemoryPanelProps) {
  const t: MemoryPanelLabels = {
    ...defaultLabels,
    ...(enabledLabel !== undefined && { enabled: enabledLabel }),
    ...(newLabel !== undefined && { newMemory: newLabel }),
    ...labels,
  };
  const reduce = useReducedMotion();
  const [items, setItems] = useControllableState<MemoryItem[]>({
    value: memoriesProp,
    defaultValue: defaultMemories ?? [],
    onChange: onMemoriesChange,
  });
  const [enabled, setEnabled] = useControllableState({ value: enabledProp, defaultValue: defaultEnabled, onChange: onEnabledChange });
  const [category, setCategory] = useControllableState<string | null>({
    value: categoryProp,
    defaultValue: defaultCategory,
    onChange: onCategoryChange,
  });
  const tab = category ?? ALL;
  const [forgotten, setForgotten] = useState<{ item: MemoryItem; index: number } | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const forgottenRef = useRef(forgotten);
  forgottenRef.current = forgotten;

  // `silent` is used by the script: the demo changes the list but never calls the action callbacks.
  const setPaused = (id: string, paused: boolean, silent = false) => {
    setItems((list) => list.map((m) => (m.id === id ? { ...m, paused } : m)));
    if (!silent) onPausedChange?.(id, paused);
  };
  const forget = (id: string, silent = false) => {
    const index = itemsRef.current.findIndex((m) => m.id === id);
    if (index < 0) return;
    setForgotten({ item: itemsRef.current[index]!, index });
    setItems((list) => list.filter((m) => m.id !== id));
    if (!silent) onForget?.(id);
  };
  const undo = (silent = false) => {
    const f = forgottenRef.current;
    if (!f) return;
    setItems((list) => [...list.slice(0, f.index), f.item, ...list.slice(f.index)]);
    setForgotten(null);
    if (!silent) onUndo?.(f.item.id);
  };
  const actions = useRef({ setPaused, forget, undo });
  actions.current = { setPaused, forget, undo };

  useEffect(() => {
    if (!script?.length || memoriesProp !== undefined) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let at = 0;
    for (const step of script) {
      at += step.delay;
      timers.push(
        setTimeout(() => {
          const a = actions.current;
          if (step.action === "undo") a.undo(true);
          else if (!step.id) return;
          else if (step.action === "forget") a.forget(step.id, true);
          else a.setPaused(step.id, step.action === "pause", true);
        }, at),
      );
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, memoriesProp === undefined]);

  const count = (cat: string) => items.filter((m) => m.category === cat).length;
  const pausedCount = items.filter((m) => m.paused).length;
  const q = query.trim().toLowerCase();
  const groups = useMemo(
    () =>
      categories
        .filter((c) => tab === ALL || c.id === tab)
        .map((c) => ({
          ...c,
          items: items.filter((m) => m.category === c.id && (!q || m.text.toLowerCase().includes(q))),
        }))
        .filter((g) => g.items.length),
    [categories, items, tab, q],
  );

  const submitDraft = () => {
    const text = draft.trim();
    if (!text) return setAdding(false);
    const target = tab === ALL ? categories[0]?.id : tab;
    if (!target) return setAdding(false);
    setItems((list) => [...list, { id: `new-${Date.now()}`, category: target, text, source: t.youAdded, date: t.today }]);
    onCreate?.(text, target);
    setDraft("");
    setAdding(false);
  };
  const onDraftKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") submitDraft();
    if (e.key === "Escape") {
      setDraft("");
      setAdding(false);
    }
  };

  const tabClass =
    "flex h-7 shrink-0 items-center gap-[0.4375rem] rounded-md border px-[0.5625rem] text-[0.8125rem] font-medium transition-colors " +
    "border-line text-fg-soft hover:bg-raised hover:text-fg " +
    "data-[state=on]:border-transparent data-[state=on]:bg-raised data-[state=on]:text-fg";

  return (
    <section {...rest} className={cn("w-[25rem] max-w-full rounded-xl border border-line bg-surface shadow-card", className)} aria-label={title}>
      <header className="flex h-[3.25rem] items-center gap-2 px-4">
        <h3 className="text-[0.9375rem] font-medium text-fg">{title}</h3>
        <span className="flex h-[1.125rem] min-w-5 items-center justify-center rounded-[0.3125rem] bg-raised px-1.5 text-[0.6875rem] text-muted">
          {items.length}
        </span>
        <label className="ml-auto flex items-center gap-2 text-[0.8125rem] text-muted">
          {t.enabled}
          <Switch.Root
            checked={enabled}
            onCheckedChange={setEnabled}
            className="relative h-4 w-[1.625rem] shrink-0 rounded-[0.3125rem] bg-hover transition-colors duration-200 data-[state=checked]:bg-[#4a9bee]"
          >
            <Switch.Thumb className="block h-3 w-3 translate-x-0.5 rounded-[0.21875rem] bg-white shadow-sm transition-transform duration-200 ease-out-quint data-[state=checked]:translate-x-3" />
          </Switch.Root>
        </label>
      </header>

      <div className="flex h-10 items-start gap-1 border-b border-line px-4">
        {searching ? (
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && (setSearching(false), setQuery(""))}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchMemories}
            className="h-7 min-w-0 flex-1 rounded-md border border-line bg-sunken px-2.5 text-[0.8125rem] text-fg outline-none placeholder:text-subtle focus-visible:border-line-strong"
          />
        ) : (
          <ToggleGroup.Root
            type="single"
            value={tab}
            onValueChange={(v) => v && setCategory(v === ALL ? null : v)}
            aria-label={t.filterByCategory}
            className="flex min-w-0 flex-1 gap-1"
          >
            <ToggleGroup.Item value={ALL} className={tabClass}>
              {t.all} <span className="font-normal text-subtle">{items.length}</span>
            </ToggleGroup.Item>
            {categories.map((c) => (
              <ToggleGroup.Item key={c.id} value={c.id} className={tabClass}>
                {c.label} <span className="font-normal text-subtle">{count(c.id)}</span>
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        )}
        <button
          type="button"
          aria-label={searching ? t.closeSearch : t.searchMemories}
          aria-pressed={searching}
          onClick={() => {
            setSearching((s) => !s);
            setQuery("");
          }}
          className="ml-auto flex size-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-fg [&_svg]:size-[0.9375rem]"
        >
          {searching ? <X /> : <Search />}
        </button>
      </div>

      <div className={cn("h-[18.75rem] overflow-y-auto px-4 pt-[0.8125rem] transition-opacity duration-200 [scrollbar-width:none]", !enabled && "opacity-50")}>
        {groups.length === 0 && <p className="py-6 text-center text-[0.8125rem] text-subtle">{t.noMemories}</p>}
        {groups.map((g) => (
          <div key={g.id} role="group" aria-label={g.label} className="mb-[0.65625rem]">
            <p className="h-[1.125rem] text-[0.65625rem] font-medium uppercase leading-[1.125rem] tracking-[0.06em] text-subtle">{g.label}</p>
            <ul className="mt-[0.21875rem]">
              <AnimatePresence initial={false}>
                {g.items.map((m) => (
                  <motion.li
                    key={m.id}
                    layout={reduce ? false : "position"}
                    initial={reduce ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 57 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="group/row relative overflow-hidden"
                  >
                    <div className="flex h-[3.5625rem] flex-col justify-center">
                      <p className={cn("truncate text-[0.8125rem] leading-5 transition-colors duration-200", m.paused ? "text-subtle" : "text-fg")}>
                        {m.text}
                      </p>
                      <p className="mt-[0.125rem] flex items-center gap-1.5 text-xs leading-5 text-subtle">
                        <span>
                          {m.source} <span className="text-faint">·</span> {m.date}
                        </span>
                        <AnimatePresence initial={false}>
                          {m.paused && (
                            <motion.span
                              initial={reduce ? false : { opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.9 }}
                              transition={{ duration: 0.18 }}
                              className="rounded-[0.3125rem] bg-warning-bg px-1.5 text-[0.71875rem] font-medium leading-[1.125rem] text-warning"
                            >
                              {t.paused}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </p>
                    </div>
                    <div className="absolute right-0 top-1/2 flex -translate-y-1/2 gap-0.5 rounded-lg bg-surface pl-2 opacity-0 transition-opacity duration-150 group-focus-within/row:opacity-100 group-hover/row:opacity-100">
                      <button type="button" className={rowAction} aria-label={m.paused ? t.resume(m.text) : t.pause(m.text)} onClick={() => setPaused(m.id, !m.paused)}>
                        {m.paused ? <Play /> : <Pause />}
                      </button>
                      <button type="button" className={cn(rowAction, "hover:text-danger")} aria-label={t.forget(m.text)} onClick={() => forget(m.id)}>
                        <Trash2 />
                      </button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-line">
        {adding ? (
          <div className="flex h-11 items-center gap-2.5 px-4">
            <Plus className="size-4 shrink-0 text-subtle" strokeWidth={1.5} />
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onDraftKey}
              onBlur={submitDraft}
              aria-label={t.newMemory}
              placeholder={t.somethingToRemember}
              className="min-w-0 flex-1 bg-transparent text-[0.84375rem] text-fg outline-none placeholder:text-subtle"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex h-11 w-full items-center gap-2.5 rounded-none px-4 text-[0.8125rem] text-fg-soft transition-colors hover:bg-raised/60 hover:text-fg focus-visible:-outline-offset-2"
          >
            <Plus className="size-4 text-muted" strokeWidth={1.5} />
            {t.newMemory}
          </button>
        )}
      </div>

      <footer className="flex h-11 items-center border-t border-line px-4 text-xs text-subtle" aria-live="polite">
        {forgotten ? (
          <motion.div
            key={forgotten.item.id}
            initial={reduce ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="flex min-w-0 flex-1 items-center"
          >
            <span className="shrink-0">{t.forgotPrefix}</span>
            <span className="min-w-0 truncate font-medium text-fg">{forgotten.item.text}</span>
            <span className="shrink-0">{t.forgotSuffix}</span>
            <button
              type="button"
              onClick={() => undo()}
              className="-mr-2 ml-2 flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-line px-2.5 text-[0.8125rem] font-medium text-fg transition-colors hover:bg-raised [&_svg]:size-3.5 [&_svg]:text-muted"
            >
              <Undo2 strokeWidth={1.5} />
              {t.undo}
            </button>
          </motion.div>
        ) : (
          <p>
            <span className="font-medium text-fg">{items.length}</span> {t.memories}
            {pausedCount > 0 && <> · {t.pausedCount(pausedCount)}</>}
          </p>
        )}
      </footer>
    </section>
  );
}
