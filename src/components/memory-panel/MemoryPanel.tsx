import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent } from "react";
import { RadioGroup, Switch } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Pause, Pencil, Play, Plus, Search, Trash2, Undo2, X } from "lucide-react";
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
  /** Accessible name of a row's edit button. */
  edit: (text: string) => string;
  /** Cancel button while a memory is being edited. */
  cancel: string;
  /** Save button while a memory is being edited. */
  save: string;
  /** Hint shown while a memory is being edited. */
  editHint: string;
  /** Heading of the notice shown while memory is switched off. */
  memoryOff: string;
  /** Text under the heading of the notice shown while memory is switched off. */
  memoryOffHint: string;
  /** Read out after a paused memory. */
  pausedHint: string;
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
  /** Called when a memory's text is edited. */
  onEdit?: (id: string, text: string) => void;
  /** Called when a forget is undone. */
  onUndo?: (id: string) => void;
  /** Called when a memory is added through the add row. */
  onCreate?: (text: string, category: string) => void;
  /** Plays the entrance the reference shows on load: row actions and the footer settle in after 300 ms. */
  intro?: boolean;
  /** Override any UI text. */
  labels?: Partial<MemoryPanelLabels>;
}

const defaultLabels: MemoryPanelLabels = {
  enabled: "Use memory",
  newMemory: "New memory",
  searchMemories: "Search memories",
  searchPlaceholder: "Search memories",
  closeSearch: "Close search",
  filterByCategory: "Category",
  all: "All",
  noMemories: "No memories",
  somethingToRemember: "Something to remember",
  paused: "Paused",
  edit: (text) => `Edit “${text}”`,
  cancel: "Cancel",
  save: "Save",
  editHint: "Enter to save · Esc to cancel",
  memoryOff: "Memory is off",
  memoryOffHint: "Saved memories are kept but not used in answers.",
  pausedHint: "paused, not used in answers",
  pause: (text) => `Pause “${text}”`,
  resume: (text) => `Resume “${text}”`,
  forget: (text) => `Forget “${text}”`,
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
  "flex size-7 items-center justify-center rounded-md text-white/50 transition-colors duration-[90ms] ease-[ease] hover:bg-white/8 hover:text-fg [&_svg]:size-3.5";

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
  onEdit,
  onUndo,
  onCreate,
  intro = false,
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
  const [editing, setEditing] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [introReady, setIntroReady] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const [tween, setTween] = useState(false);
  const [listHeight, setListHeight] = useState<number>();
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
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
  const edit = (id: string, text: string) => {
    const next = text.trim();
    setEditing(null);
    if (!next) return;
    if (itemsRef.current.find((m) => m.id === id)?.text === next) return;
    setItems((list) => list.map((m) => (m.id === id ? { ...m, text: next } : m)));
    onEdit?.(id, next);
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

  useEffect(() => {
    if (!intro) return;
    const id = window.setTimeout(() => setIntroReady(true), 300);
    return () => window.clearTimeout(id);
  }, [intro]);

  const firstTab = useRef(true);
  useEffect(() => {
    if (firstTab.current) {
      firstTab.current = false;
      return;
    }
    listRef.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease" });
  }, [tab]);

  useEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setListHeight(el.offsetHeight));
    ro.observe(el);
    setListHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (searching) searchRef.current?.focus();
  }, [searching]);

  const startEdit = (m: MemoryItem) => {
    setEditDraft(m.text);
    setEditing(m.id);
  };

  const openSearch = () => setSearching(true);
  const closeSearch = () => {
    setSearching(false);
    setQuery("");
  };

  const count = (cat: string) => items.filter((m) => m.category === cat).length;
  const pausedCount = items.filter((m) => m.paused).length;
  const [shownPaused, setShownPaused] = useState(pausedCount);
  useEffect(() => {
    if (!intro) return setShownPaused(pausedCount);
    const id = window.setTimeout(() => setShownPaused(pausedCount), 94);
    return () => window.clearTimeout(id);
  }, [pausedCount, intro]);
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
    "flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 text-[0.8125rem] font-medium text-fg-soft ring-inset-soft transition-colors duration-[90ms] ease-[ease] " +
    "data-[state=unchecked]:hover:bg-white/4 data-[state=checked]:bg-fill data-[state=checked]:text-fg";
  const tabCount = "text-xs font-normal text-muted group-data-[state=checked]/tab:text-fg-soft";

  const pickCategory = (v: string) => {
    setCategory(v === ALL ? null : v);
    setTween(true);
    window.setTimeout(() => setTween(false), 460);
  };

  return (
    <div role="group" {...rest} className={cn("w-[25rem] max-w-full", className)}>
      <div className="rounded-[10px] bg-surface ring-card">
        <header className="flex items-center gap-2 pb-[9px] pl-4 pr-2.5 pt-3">
          <h3 className="text-[0.9375rem] font-medium leading-[19px] text-white">{title}</h3>
          <span className="flex h-[1.125rem] items-center rounded-[5px] bg-fill px-1.5 text-[0.6875rem] font-medium text-fg-soft">{items.length}</span>
          <Switch.Root
            checked={enabled}
            onCheckedChange={(v) => {
              setInteracted(true);
              setEnabled(v);
            }}
            className="group ml-auto flex h-7 items-center gap-2 rounded-[6px] pl-2 pr-1.5 text-[0.8125rem] text-fg-soft transition-colors duration-[90ms] ease-[ease] hover:bg-white/4 hover:text-fg"
          >
            <span className="transition-colors duration-[90ms] ease-[ease-out]">{t.enabled}</span>
            <span className="relative h-4 w-[1.625rem] shrink-0 rounded-[5px] bg-white/16 [transition:background-color_220ms_ease,color_90ms_ease-out] group-data-[state=checked]:bg-[#4fb0fe]">
              <Switch.Thumb className="absolute left-0.5 top-0.5 block size-3 rounded-[3.5px] bg-white [box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_0_rgb(0_0_0/0.16)] [transition:transform_260ms_var(--ease-out-quint)] data-[state=checked]:[transform:translateX(10px)]" />
            </span>
          </Switch.Root>
        </header>

        <div className={cn("grid transition-[grid-template-rows,visibility] duration-300 ease-[ease]", enabled ? "invisible grid-rows-[0fr]" : "grid-rows-[1fr]")}>
          <div className="overflow-hidden">
            <div className={cn("border-y border-white/8 px-4 py-[0.71875rem]", !enabled && "animate-[ui-fade_0.32s_ease_0.08s_both]")}>
              <p className={cn("text-[0.8125rem] font-medium leading-4 text-fg", !enabled && "animate-[ui-in_0.32s_ease_both] [--in-blur:2px] [--in-y:0px]")}>{t.memoryOff}</p>
              <p className="mt-0.5 text-xs leading-[0.9375rem] text-muted">{t.memoryOffHint}</p>
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-[5px] pl-[13px] pr-2.5">
          <RadioGroup.Root
            value={tab}
            onValueChange={pickCategory}
            aria-label={t.filterByCategory}
            orientation="horizontal"
            className={cn(
              "flex min-w-0 flex-1 gap-1 p-[3px] transition-[opacity,filter,visibility] duration-[220ms] ease-[ease]",
              searching && "pointer-events-none invisible opacity-0 blur-[2px]",
            )}
          >
            <RadioGroup.Item value={ALL} className={cn(tabClass, "group/tab")}>
              {t.all} <span className={tabCount}>{items.length}</span>
            </RadioGroup.Item>
            {categories.map((c) => (
              <RadioGroup.Item key={c.id} value={c.id} className={cn(tabClass, "group/tab")}>
                {c.label} <span className={tabCount}>{count(c.id)}</span>
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
          <div
            className={cn(
              "absolute inset-y-[3px] left-4 right-2.5 transition-[opacity,visibility] duration-[220ms] ease-[ease]",
              !searching && "pointer-events-none invisible opacity-0",
            )}
          >
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && closeSearch()}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchMemories}
              tabIndex={searching ? 0 : -1}
              className={cn("h-7 w-full rounded-[6px] bg-fill-soft pl-2.5 pr-9 text-[0.8125rem] text-fg outline-none transition-opacity duration-200 ease-[ease] placeholder:text-subtle focus-visible:bg-fill", !searching && "opacity-0")}
            />
          </div>
          <button
            type="button"
            aria-label={searching ? t.closeSearch : t.searchMemories}
            aria-pressed={searching}
            onClick={() => (searching ? closeSearch() : openSearch())}
            className="relative flex size-7 shrink-0 items-center justify-center rounded-[6px] text-white/50 transition-colors duration-[90ms] ease-[ease] hover:bg-white/4 hover:text-fg [&_svg]:size-4 [&_svg]:transition-colors [&_svg]:duration-[90ms] [&_svg]:ease-[ease-out]"
          >
            {searching ? <X /> : <Search />}
          </button>
        </div>

        <div
          style={{ height: listHeight }}
          className={cn(
            "max-h-[19.375rem] overflow-y-auto transition-opacity duration-300 ease-[ease] [scrollbar-width:none]",
            tween && "transition-[height,opacity] duration-[420ms] ease-out-quint",
            !enabled && "opacity-50",
          )}
        >
          <div ref={listRef} className="px-1.5 pb-1.5 pt-3">
            {groups.length === 0 && <p className="py-6 text-center text-[0.8125rem] text-subtle">{t.noMemories}</p>}
            {groups.map((g) => (
              <section key={g.id} aria-label={g.label}>
                <h3 className="mt-3.5 h-3 px-2.5 text-[0.625rem] font-medium uppercase leading-3 tracking-[0.05em] text-muted">{g.label}</h3>
                <ul className="mt-1.5">
                  <AnimatePresence initial={false}>
                    {g.items.map((m) => (
                      <motion.li
                        key={m.id}
                        initial={reduce ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="group/row relative overflow-hidden rounded-lg transition-colors duration-[90ms] ease-[ease-out] hover:bg-white/4"
                      >
                        {editing === m.id ? (
                          <div className="px-2.5 pb-2 pt-2.5">
                            <input
                              autoFocus
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              aria-label={t.edit(m.text)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") edit(m.id, editDraft);
                                if (e.key === "Escape") setEditing(null);
                              }}
                              className="-mx-1.5 block h-6 w-[calc(100%+0.75rem)] rounded-[5px] bg-fill-soft px-1.5 text-[0.8125rem] text-fg outline-none"
                            />
                            <div className="mt-2.5 flex h-7 items-center gap-1">
                              <span className="mr-auto animate-[ui-in_0.32s_ease_both] text-xs text-muted [--in-blur:2px] [--in-y:0px]">{t.editHint}</span>
                              <button type="button" onClick={() => setEditing(null)} className="flex h-7 items-center rounded-md px-2.5 text-[0.8125rem] font-medium text-fg-soft transition-colors duration-[90ms] hover:bg-white/8 hover:text-fg">
                                {t.cancel}
                              </button>
                              <button type="button" onClick={() => edit(m.id, editDraft)} className="flex h-7 items-center rounded-md bg-white/90 px-2.5 text-[0.8125rem] font-medium text-surface transition-colors duration-[90ms] hover:bg-white">
                                {t.save}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="px-2.5 pb-2.5 pt-2.5">
                              <p className={cn("truncate text-[0.8125rem] leading-4 transition-colors duration-[240ms] ease-[ease]", m.paused ? "text-muted" : "text-fg")}>
                                {m.text}
                                {m.paused && <span className="sr-only"> · {t.pausedHint}</span>}
                              </p>
                              <p className="mt-1.5 flex h-[0.9375rem] items-center text-xs leading-[0.9375rem] text-muted">
                                <span>{m.source}</span>
                                <span className="text-faint">{"\u00a0·\u00a0"}</span>
                                <span>{m.date}</span>
                                {m.paused && (
                                  <span className="ml-1.5 animate-[ui-in_0.28s_var(--ease-out-quint)_both] rounded-[5px] bg-[#e6c24d]/14 px-1.5 text-[0.6875rem] font-medium leading-[1.125rem] text-[#e6c24d] [--in-scale:0.9] [--in-y:0px]">
                                    {t.paused}
                                  </span>
                                )}
                              </p>
                            </div>
                            <span className="absolute right-1 top-[1.625rem] flex gap-0.5 opacity-0 transition-opacity duration-[120ms] ease-[ease] focus-within:opacity-100 group-hover/row:opacity-100">
                              <button type="button" className={rowAction} aria-label={t.edit(m.text)} onClick={() => startEdit(m)}>
                                <Pencil />
                              </button>
                              <button type="button" className={rowAction} aria-label={m.paused ? t.resume(m.text) : t.pause(m.text)} onClick={() => setPaused(m.id, !m.paused)}>
                                {introReady ? (
                                  <span key={m.paused ? "play" : "pause"} className="flex size-4 animate-[ui-in_0.26s_ease_both] items-center justify-center [--in-scale:0.9] [--in-y:0px]">
                                    {m.paused ? <Play /> : <Pause />}
                                  </span>
                                ) : m.paused ? (
                                  <Play />
                                ) : (
                                  <Pause />
                                )}
                              </button>
                              <button type="button" className={cn(rowAction, "hover:text-danger")} aria-label={t.forget(m.text)} onClick={() => forget(m.id)}>
                                <Trash2 />
                              </button>
                            </span>
                          </>
                        )}
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
          </div>
        </div>

        <div className="h-[2.8125rem] border-t border-white/8">
          {adding ? (
            <div className="flex h-11 items-center gap-2 px-4">
              <Plus className="size-4 shrink-0 text-white/50" strokeWidth={1.5} />
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onDraftKey}
                onBlur={submitDraft}
                aria-label={t.newMemory}
                placeholder={t.somethingToRemember}
                className="min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex h-11 w-full items-center gap-2 px-4 text-[0.8125rem] text-fg-soft transition-colors hover:bg-white/4 hover:text-fg focus-visible:-outline-offset-2"
            >
              <Plus className="size-4 text-white/50" strokeWidth={1.5} />
              {t.newMemory}
            </button>
          )}
        </div>

        <footer className="flex h-11 items-center border-t border-white/8 px-4 text-xs text-muted" aria-live="polite">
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
            <span key={`${enabled}-${introReady}`} className={cn((introReady || interacted) && "animate-[ui-in_0.32s_ease_both] [--in-blur:2px] [--in-y:0px]")}>
              <b className="font-medium text-fg">{items.length}</b> {t.memories}
              {shownPaused > 0 && ` · ${t.pausedCount(shownPaused)}`}
            </span>
          )}
        </footer>
      </div>
    </div>
  );
}
