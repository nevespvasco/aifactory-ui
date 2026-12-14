import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Dialog } from "radix-ui";
import { Check, CornerDownLeft, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface CommandMenuItem {
  /** Unique id. */
  id: string;
  /** Primary label. */
  label: string;
  /** Secondary text shown after the label (app name, description). */
  hint?: string;
  /** Icon rendered inside a 20px tile (12px glyph). */
  icon?: ReactNode;
  /** Render the icon bare (16px, muted) instead of inside a tile. */
  plainIcon?: boolean;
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
  /** Accessible name of the search field. */
  command: string;
  /** Accessible name of the list. */
  commands: string;
  /** Key cap in the default footer hint. */
  tab: string;
  /** Text after the Tab key cap in the default footer hint. */
  jumpBetweenSections: string;
  /** Text after the default global shortcut keys in the footer. */
  toOpen: string;
}

const defaultLabels: CommandMenuLabels = {
  command: "Command",
  commands: "Commands",
  tab: "Tab",
  jumpBetweenSections: "to jump between sections",
  toOpen: "to open",
};

export interface CommandMenuProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "title" | "children" | "onSelect" | "placeholder"
> {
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
  /** Play a short fade-and-unblur when the panel mounts. */
  animateIn?: boolean;
  /** After an item is chosen, pulse its row and show a check with its label in place of the footer hint (useful inline). */
  runFeedback?: boolean;
}

export function CommandKbd({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] px-[5px] transition-colors font-sans text-[11px] leading-[14px] font-medium text-white/50 light:text-black/60 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.12)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

const matches = (item: CommandMenuItem, q: string) =>
  [item.label, item.hint, ...(item.keywords ?? [])].some((s) =>
    s?.toLowerCase().includes(q),
  );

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
  animateIn,
  runFeedback,
  onDone,
  className,
  ...rest
}: Pick<
  CommandMenuProps,
  | "groups"
  | "placeholder"
  | "footerHint"
  | "footerShortcut"
  | "emptyLabel"
  | "onSelect"
  | "query"
  | "defaultQuery"
  | "onQueryChange"
  | "labels"
  | "shouldFilter"
  | "className"
  | "animateIn"
  | "runFeedback"
> &
  Omit<
    HTMLAttributes<HTMLDivElement>,
    "title" | "children" | "onSelect" | "placeholder"
  > & { onDone?: () => void }) {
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
  const footerShortcut =
    footerShortcutProp === undefined
      ? { keys: ["⌘", "K"], label: t.toOpen }
      : footerShortcutProp;
  const [query, setQuery] = useControllableState({
    value: queryProp,
    defaultValue: defaultQuery,
    onChange: onQueryChange,
  });
  const listRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(() => {
    const q = shouldFilter ? query.trim().toLowerCase() : "";
    return groups
      .map((g) => ({
        ...g,
        items: q ? g.items.filter((i) => matches(i, q)) : g.items,
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, query, shouldFilter]);
  const flat = useMemo(
    () => visible.flatMap((g) => g.items.filter((i) => !i.disabled)),
    [visible],
  );

  const [activeId, setActiveId] = useState<string | undefined>(flat[0]?.id);
  const active = flat.find((i) => i.id === activeId) ?? flat[0];
  const optId = (id: string) => `${uid}-${id}`;
  const [barTop, setBarTop] = useState<number | null>(null);
  const [ran, setRan] = useState<{ item: CommandMenuItem; n: number } | null>(
    null,
  );

  useLayoutEffect(() => {
    const el = active ? document.getElementById(optId(active.id)) : null;
    setBarTop(el ? el.offsetTop : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, visible]);

  useEffect(() => {
    if (!active) return;
    document
      .getElementById(optId(active.id))
      ?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  const choose = (item: CommandMenuItem) => {
    item.onSelect?.(item);
    onSelect?.(item);
    if (runFeedback) setRan((r) => ({ item, n: (r?.n ?? 0) + 1 }));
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
    else if (e.key === "Home")
      (e.preventDefault(), flat[0] && setActiveId(flat[0].id));
    else if (e.key === "End")
      (e.preventDefault(), flat.at(-1) && setActiveId(flat.at(-1)!.id));
    else if (e.key === "Tab")
      (e.preventDefault(), jumpSection(e.shiftKey ? -1 : 1));
    else if (e.key === "Enter" && active) (e.preventDefault(), choose(active));
  };

  return (
    <div
      {...rest}
      className={cn(
        "flex max-h-[28rem] w-[37.5rem] max-w-full flex-col overflow-hidden rounded-[12px] bg-surface ring-card light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_12px_28px_-10px_rgb(0_0_0/0.16),0_1px_2px_0_rgb(0_0_0/0.05)]",
        animateIn &&
          "animate-[ui-in_0.32s_ease_backwards] [--in-blur:2px] [--in-y:0px]",
        className,
      )}
    >
      <style href="ui-command-menu-keyframes" precedence="default">
        {
          "@keyframes ui-cmc-ran{0%,100%{transform:none}25%{transform:scale(0.985)}}@keyframes ui-cmc-ran-b{0%,100%{transform:none}25%{transform:scale(0.985)}}@keyframes ui-cmc-in{from{opacity:0;transform:translateY(3px)}}"
        }
      </style>
      <div className="flex h-12 shrink-0 items-center gap-3 pr-3 pl-3.5">
        <Search
          className="size-4 shrink-0 stroke-[1.5] text-white/90"
          aria-hidden
        />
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
          aria-label={t.command}
          className="h-5 min-w-0 flex-1 bg-transparent text-[13px] text-white/90 outline-none placeholder:text-white/50 focus-visible:outline-none"
        />
        <CommandKbd className="w-[22px] px-0" aria-hidden>
          <CornerDownLeft className="size-3 stroke-[1.5]" />
        </CommandKbd>
      </div>

      <div
        ref={listRef}
        id={`${uid}-list`}
        role="listbox"
        aria-label={t.commands}
        className="relative min-h-0 flex-1 overflow-y-auto px-1 pb-1"
      >
        {barTop !== null && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-1 top-0 h-9 rounded-[6px] bg-white/8 transition-transform duration-[90ms] ease-[ease-out]"
            style={{ transform: `translateY(${barTop}px)` }}
          />
        )}
        {visible.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-white/50 light:text-black/60">
            {emptyLabel}
          </p>
        )}
        {visible.map((g) => (
          <div key={g.id} role="group" aria-label={g.heading}>
            <div className="px-2 pt-3 pb-1.5">
              <span className="block w-fit text-[10px] leading-3 font-medium tracking-[0.5px] text-white/50 light:text-black/60 uppercase">
                {g.heading}
              </span>
            </div>
            {g.items.map((item) => {
              const isActive = active?.id === item.id;
              const isRan = ran?.item.id === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  id={optId(item.id)}
                  role="option"
                  tabIndex={-1}
                  aria-selected={isActive}
                  aria-disabled={item.disabled || undefined}
                  data-active={isActive || undefined}
                  onPointerMove={() => !item.disabled && setActiveId(item.id)}
                  onClick={() => !item.disabled && choose(item)}
                  className={cn(
                    "group relative flex h-9 w-full cursor-default items-center gap-2.5 rounded-[6px] px-2 text-left text-[13px] leading-4",
                    item.disabled && "opacity-45",
                    isRan &&
                      (ran.n % 2
                        ? "animate-[ui-cmc-ran_0.6s_cubic-bezier(0.22,1,0.36,1)]"
                        : "animate-[ui-cmc-ran-b_0.6s_cubic-bezier(0.22,1,0.36,1)]"),
                  )}
                >
                  {item.plainIcon ? (
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center text-white/50 transition-colors [&_svg]:size-4",
                        isActive && "text-white/90",
                      )}
                    >
                      {item.icon}
                    </span>
                  ) : (
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-[#2a2a2d] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_1px_1px_-1px_rgb(0_0_0/0.1)] light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_1px_-1px_rgb(0_0_0/0.1)] [&_svg]:size-3">
                      {item.icon}
                    </span>
                  )}
                  <span className="truncate text-white/90">{item.label}</span>
                  {item.hint && (
                    <span className="-ml-0.5 truncate text-white/50 light:text-black/60">
                      {item.hint}
                    </span>
                  )}
                  {item.shortcut && (
                    <span className="ml-auto flex shrink-0 items-center gap-[1.5px] pl-3">
                      {item.shortcut.map((k) => (
                        <CommandKbd
                          key={k}
                          className={cn(
                            "transition-colors",
                            isActive && "text-white/62",
                          )}
                        >
                          {k}
                        </CommandKbd>
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {footerHint !== null && (
        <div className="flex h-10 shrink-0 items-center justify-between border-t border-white/8 px-3 text-xs leading-[15px] text-white/50 light:text-black/60">
          <span aria-live="polite" className="flex items-center gap-1.5">
            {ran ? (
              <span
                key={ran.n}
                className="flex items-center gap-1.5 text-white/62 animate-[ui-cmc-in_0.26s_cubic-bezier(0.22,1,0.36,1)]"
              >
                <Check className="size-4 shrink-0 stroke-[1.5]" aria-hidden />
                <span>{ran.item.label}</span>
              </span>
            ) : (
              footerHint
            )}
          </span>
          {footerShortcut && (
            <span className="flex items-center gap-[1.5px]">
              {footerShortcut.keys.map((k) => (
                <CommandKbd key={k}>{k}</CommandKbd>
              ))}
              <span className="ml-[4.5px]">{footerShortcut.label}</span>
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
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });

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
