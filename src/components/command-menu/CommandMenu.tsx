import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { CornerDownLeft, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface CommandMenuItem {
  /** Unique id. */
  id: string;
  /** Primary label. */
  label: string;
  /** Secondary text shown after the label (app name, description). */
  hint?: string;
  /** Icon rendered inside a 28px tile. */
  icon?: ReactNode;
  /** Key caps shown on the right, e.g. `["Ctrl", "1"]`. */
  shortcut?: string[];
  /** Extra search terms. */
  keywords?: string[];
  disabled?: boolean;
  /** Called when the item is chosen. */
  onSelect?: (item: CommandMenuItem) => void;
}

export interface CommandMenuGroup {
  id: string;
  /** Section heading. */
  heading: string;
  items: CommandMenuItem[];
}

/** Every piece of UI text built in, so the menu can be translated. Placeholder, empty text and title have their own props. */
export interface CommandMenuLabels {
  /** Key cap in the default footer hint. */
  tab: string;
  /** Text after the Tab key cap in the default footer hint. */
  jumpBetweenSections: string;
  /** Text after the default global shortcut keys in the footer. */
  toOpen: string;
}

const defaultLabels: CommandMenuLabels = {
  tab: "Tab",
  jumpBetweenSections: "to jump between sections",
  toOpen: "to open",
};

export interface CommandMenuProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children" | "onSelect" | "placeholder"> {
  /** Sections and their items. */
  groups: CommandMenuGroup[];
  /** Input placeholder. */
  placeholder?: string;
  /** Footer hint on the left. Pass `null` to hide the footer. */
  footerHint?: ReactNode;
  /** Footer hint on the right (key caps for the global shortcut). */
  footerShortcut?: { keys: string[]; label: string } | null;
  /** Text shown when the query matches nothing. */
  emptyLabel?: string;
  /** Render the panel in place (no overlay, always visible). */
  inline?: boolean;
  /** Controlled open state (overlay mode). */
  open?: boolean;
  /** Initial open state (uncontrolled overlay mode). */
  defaultOpen?: boolean;
  /** Called when the overlay opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Toggle the overlay with Cmd/Ctrl+K. */
  hotkey?: boolean;
  /** Called with the chosen item (after the item's own `onSelect`). */
  onSelect?: (item: CommandMenuItem) => void;
  /** Search text (controlled). */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called when the query changes. */
  onQueryChange?: (query: string) => void;
  /** Override any built-in UI text. */
  labels?: Partial<CommandMenuLabels>;
  /** Filter the groups by the query (default). Turn it off when you rank and filter them yourself from `onQueryChange`. */
  shouldFilter?: boolean;
  /** Accessible title for the dialog. */
  title?: string;
}

export function CommandKbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[0.3125rem] border border-line-strong bg-surface px-1.5 font-sans text-xs leading-none text-muted",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

const matches = (item: CommandMenuItem, q: string) =>
  [item.label, item.hint, ...(item.keywords ?? [])].some((s) => s?.toLowerCase().includes(q));

function Panel({
  groups,
  placeholder = "Type a command or search...",
  footerHint: footerHintProp,
  footerShortcut: footerShortcutProp,
  emptyLabel = "No results found.",
  onSelect,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  labels,
  shouldFilter = true,
  onDone,
  className,
  ...rest
}: Pick<
  CommandMenuProps,
  "groups" | "placeholder" | "footerHint" | "footerShortcut" | "emptyLabel" | "onSelect" | "query" | "defaultQuery" | "onQueryChange" | "labels" | "shouldFilter" | "className"
> &
  Omit<HTMLAttributes<HTMLDivElement>, "title" | "children" | "onSelect" | "placeholder"> & { onDone?: () => void }) {
  const uid = useId();
  const t = { ...defaultLabels, ...labels };
  const footerHint =
    footerHintProp === undefined ? (
      <>
        <CommandKbd>{t.tab}</CommandKbd>
        <span>{t.jumpBetweenSections}</span>
      </>
    ) : (
      footerHintProp
    );
  const footerShortcut = footerShortcutProp === undefined ? { keys: ["Ctrl", "K"], label: t.toOpen } : footerShortcutProp;
  const [query, setQuery] = useControllableState({ value: queryProp, defaultValue: defaultQuery, onChange: onQueryChange });
  const listRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(() => {
    const q = shouldFilter ? query.trim().toLowerCase() : "";
    return groups
      .map((g) => ({ ...g, items: q ? g.items.filter((i) => matches(i, q)) : g.items }))
      .filter((g) => g.items.length > 0);
  }, [groups, query, shouldFilter]);
  const flat = useMemo(() => visible.flatMap((g) => g.items.filter((i) => !i.disabled)), [visible]);

  const [activeId, setActiveId] = useState<string | undefined>(flat[0]?.id);
  const active = flat.find((i) => i.id === activeId) ?? flat[0];
  const optId = (id: string) => `${uid}-${id}`;

  useEffect(() => {
    if (!active) return;
    document.getElementById(optId(active.id))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  const choose = (item: CommandMenuItem) => {
    item.onSelect?.(item);
    onSelect?.(item);
    onDone?.();
  };

  const move = (delta: number) => {
    if (!flat.length) return;
    const i = active ? flat.indexOf(active) : -1;
    setActiveId(flat[(i + delta + flat.length) % flat.length]!.id);
  };

  const jumpSection = (dir: 1 | -1) => {
    if (!active) return;
    const gi = visible.findIndex((g) => g.items.includes(active));
    const g = visible[(gi + dir + visible.length) % visible.length];
    const first = g?.items.find((i) => !i.disabled);
    if (first) setActiveId(first.id);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") (e.preventDefault(), move(1));
    else if (e.key === "ArrowUp") (e.preventDefault(), move(-1));
    else if (e.key === "Home") (e.preventDefault(), flat[0] && setActiveId(flat[0].id));
    else if (e.key === "End") (e.preventDefault(), flat.at(-1) && setActiveId(flat.at(-1)!.id));
    else if (e.key === "Tab") (e.preventDefault(), jumpSection(e.shiftKey ? -1 : 1));
    else if (e.key === "Enter" && active) (e.preventDefault(), choose(active));
  };

  return (
    <div
      {...rest}
      className={cn(
        "flex max-h-[28rem] w-[37.5rem] max-w-full flex-col overflow-hidden rounded-xl border border-line bg-overlay shadow-overlay",
        className,
      )}
    >
      <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-line px-4">
        <Search className="size-[1.125rem] shrink-0 stroke-[1.5] text-muted" aria-hidden />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          role="combobox"
          aria-expanded
          aria-controls={`${uid}-list`}
          aria-activedescendant={active ? optId(active.id) : undefined}
          aria-autocomplete="list"
          aria-label={placeholder}
          className="h-full min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle focus-visible:outline-none"
        />
        <CommandKbd className="h-5 w-[1.375rem] px-0 text-subtle" aria-hidden>
          <CornerDownLeft className="size-3 stroke-[1.5]" />
        </CommandKbd>
      </div>

      <div ref={listRef} id={`${uid}-list`} role="listbox" className="min-h-0 flex-1 overflow-y-auto px-1 pb-1">
        {visible.length === 0 && <p className="px-3 py-8 text-center text-sm text-subtle">{emptyLabel}</p>}
        {visible.map((g) => (
          <div key={g.id} role="group" aria-labelledby={`${uid}-h-${g.id}`}>
            <div
              id={`${uid}-h-${g.id}`}
              className="px-3 pb-0.5 pt-1.5 text-[0.625rem] font-medium uppercase tracking-[0.06em] text-subtle"
            >
              {g.heading}
            </div>
            {g.items.map((item) => {
              const isActive = active?.id === item.id;
              return (
                <div
                  key={item.id}
                  id={optId(item.id)}
                  role="option"
                  aria-selected={isActive}
                  aria-disabled={item.disabled || undefined}
                  data-active={isActive || undefined}
                  onPointerMove={() => !item.disabled && setActiveId(item.id)}
                  onClick={() => !item.disabled && choose(item)}
                  className={cn(
                    "flex h-9 cursor-default items-center gap-2.5 rounded-lg px-2 text-[0.8125rem] transition-colors duration-100",
                    isActive && "bg-hover/80",
                    item.disabled && "opacity-45",
                  )}
                >
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-[0.3125rem] border border-line-strong bg-canvas [&_svg]:size-3">
                    {item.icon}
                  </span>
                  <span className="truncate text-fg">{item.label}</span>
                  {item.hint && <span className="truncate text-muted">{item.hint}</span>}
                  {item.shortcut && (
                    <span className="ml-auto flex shrink-0 items-center gap-0.5 pl-3">
                      {item.shortcut.map((k) => (
                        <CommandKbd key={k}>
                          {k}
                        </CommandKbd>
                      ))}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {footerHint !== null && (
        <div className="flex h-10 shrink-0 items-center justify-between border-t border-line px-3 text-xs text-muted">
          <span className="flex items-center gap-2">{footerHint}</span>
          {footerShortcut && (
            <span className="flex items-center gap-1">
              {footerShortcut.keys.map((k) => (
                <CommandKbd key={k}>
                  {k}
                </CommandKbd>
              ))}
              <span className="ml-1">{footerShortcut.label}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** Command palette: searchable, sectioned list of actions. Overlay (Cmd/Ctrl+K) or inline. */
export function CommandMenu({
  inline,
  open,
  defaultOpen = false,
  onOpenChange,
  hotkey = true,
  title = "Command menu",
  ...panel
}: CommandMenuProps) {
  const [isOpen, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });

  useEffect(() => {
    if (inline || !hotkey) return;
    const h = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!isOpen);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inline, hotkey, isOpen]);

  if (inline) return <Panel {...panel} />;

  return (
    <Dialog.Root open={isOpen} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[12vh] z-50 -translate-x-1/2 outline-none data-[state=open]:animate-pop-in"
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <Panel {...panel} onDone={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
