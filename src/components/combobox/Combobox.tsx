import {
  forwardRef,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Popover } from "radix-ui";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, X } from "lucide-react";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface ComboboxOption {
  /** Unique value. */
  value: string;
  /** Primary text, also used for filtering. */
  label: string;
  /** Secondary text shown after the label (also filtered). */
  description?: string;
  /** Section heading the option belongs to. Options with the same group are shown together. */
  group?: string;
  /** Initials in the avatar. Defaults to the first letters of `label`. Pass `null` to hide the avatar. */
  avatar?: string | null;
  /** Prevents selection. */
  disabled?: boolean;
}

/** Every piece of UI text, so the combobox can be translated. */
export interface ComboboxLabels {
  /** Placeholder of the input (overridden by `placeholder`). */
  placeholder: string;
  /** Text shown when no option matches (overridden by `emptyText`). */
  emptyText: string;
  /** Noun after the selected count in the footer (overridden by `selectedLabel`). */
  selected: string;
  /** Accessible name of a chip's remove button. */
  remove: (label: string) => string;
  /** Accessible name of the toggle button while the list is open. */
  closeOptions: string;
  /** Accessible name of the toggle button while the list is closed. */
  openOptions: string;
  /** Footer hint after the arrow keys. */
  toMove: string;
  /** Footer hint after the enter key. */
  toToggle: string;
  /** Spoken to screen readers after an option is selected. */
  announceSelected: (label: string, count: number, noun: string) => string;
  /** Spoken to screen readers after an option is removed. */
  announceRemoved: (label: string, count: number, noun: string) => string;
}

const defaultLabels: ComboboxLabels = {
  placeholder: "Search...",
  emptyText: "No results",
  selected: "selected",
  remove: (label) => `Remove ${label}`,
  closeOptions: "Close list",
  openOptions: "Open list",
  toMove: "to move",
  toToggle: "to toggle",
  announceSelected: (label, count, noun) => `${label} selected. ${count} ${noun}`,
  announceRemoved: (label, count, noun) => `${label} removed. ${count} ${noun}`,
};

/** Shared props so other components (e.g. a command menu) can build on the combobox. */
export interface ComboboxProps extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue" | "placeholder" | "children"> {
  /** Options to choose from. */
  options: ComboboxOption[];
  /** Controlled selected values. */
  value?: string[];
  /** Initially selected values (uncontrolled). */
  defaultValue?: string[];
  /** Called with the new selection. */
  onValueChange?: (value: string[]) => void;
  /** Allow several selections; the list stays open after choosing. */
  multiple?: boolean;
  /** Field label shown above the input. */
  label?: ReactNode;
  /** Placeholder of the input when nothing is typed. Defaults to `labels.placeholder`. */
  placeholder?: string;
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state (uncontrolled). */
  defaultOpen?: boolean;
  /** Called when the list opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Controlled search text. */
  query?: string;
  /** Called when the search text changes. */
  onQueryChange?: (query: string) => void;
  /** Custom filter. Defaults to case-insensitive substring match on label and description. */
  filter?: (option: ComboboxOption, query: string) => boolean;
  /** Text shown when no option matches. Defaults to `labels.emptyText`. */
  emptyText?: string;
  /** Noun shown in the footer count, e.g. "selected". Defaults to `labels.selected`. */
  selectedLabel?: string;
  /** Override any UI text. */
  labels?: Partial<ComboboxLabels>;
  /** Hide the keyboard-hint footer. */
  hideFooter?: boolean;
  /** Disables the whole control. */
  disabled?: boolean;
}

const defaultFilter = (o: ComboboxOption, q: string) =>
  `${o.label} ${o.description ?? ""}`.toLowerCase().includes(q.trim().toLowerCase());

const initials = (label: string) =>
  label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex h-4 items-center justify-center rounded-[4px] bg-surface px-1 font-sans text-[10px] font-medium text-fg-soft ring-card">
    {children}
  </kbd>
);

const KEYFRAMES =
  "@keyframes ui-combobox-roll{from{opacity:0;transform:translateY(11.2px)}}@keyframes ui-combobox-chip{from{opacity:0;transform:scale(0.6)}20%{opacity:1}}";

/** Spacer after the chips; its "+" (and the number just added) fades out as soon as it appears. */
function AddHint({ count }: { count: number | null }) {
  const [faded, setFaded] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setFaded(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <li
      aria-hidden
      className={cn(
        "relative flex h-6 w-4 shrink-0 items-center justify-center text-[13px] leading-4 text-muted transition-opacity duration-200 ease-[ease]",
        faded && "opacity-0",
      )}
    >
      +
      {count !== null && (
        <span className="absolute top-1 left-full h-4 animate-[ui-combobox-roll_0.3s_var(--ease-out-quint)_both] tabular-nums">{count}</span>
      )}
    </li>
  );
}

/** Searchable select with single or multiple choice: a text input that filters a listbox of options (with descriptions), keyboard navigation and a selected-count footer. */
export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(
  {
    options,
    value: valueProp,
    defaultValue = [],
    onValueChange,
    multiple = true,
    label,
    placeholder,
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    query: queryProp,
    onQueryChange,
    filter = defaultFilter,
    emptyText,
    selectedLabel,
    labels,
    hideFooter,
    disabled,
    className,
    ...rest
  },
  ref,
) {
  const uid = useId();
  const listId = `${uid}-list`;
  const t = { ...defaultLabels, ...labels };
  const [value, setValue] = useControllableState<string[]>({ value: valueProp, defaultValue, onChange: onValueChange });
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const [query, setQuery] = useControllableState({ value: queryProp, defaultValue: "", onChange: onQueryChange });
  const [active, setActive] = useState<string | null>(null);
  const [listEl, setListEl] = useState<HTMLDivElement | null>(null);
  const [highlightTop, setHighlightTop] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [added, setAdded] = useState<{ key: number; count: number } | null>(null);
  const [fieldEl, setFieldEl] = useState<HTMLDivElement | null>(null);
  const [scope, setScope] = useState<{ theme?: string; style?: string }>({});
  useLayoutEffect(() => {
    setScope({
      theme: fieldEl?.closest("[data-theme]")?.getAttribute("data-theme") ?? undefined,
      style: fieldEl?.closest("[data-style]")?.getAttribute("data-style") ?? undefined,
    });
  }, [fieldEl, open]);

  const visible = useMemo(() => (query ? options.filter((o) => filter(o, query)) : options), [options, query, filter]);
  const enabled = visible.filter((o) => !o.disabled);
  const groups = useMemo(() => {
    const out: { name?: string; items: ComboboxOption[] }[] = [];
    for (const o of visible) {
      let g = out.find((x) => x.name === o.group);
      if (!g) out.push((g = { name: o.group, items: [] }));
      g.items.push(o);
    }
    return out;
  }, [visible]);

  const activeValue = active && enabled.some((o) => o.value === active) ? active : (enabled[0]?.value ?? null);
  const optId = (v: string) => `${uid}-opt-${v}`;

  useLayoutEffect(() => {
    const el = listEl && activeValue ? (listEl.querySelector(`[id="${CSS.escape(optId(activeValue))}"]`) as HTMLElement | null) : null;
    setHighlightTop(el ? el.offsetTop : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listEl, activeValue, visible]);

  const announce = (o: ComboboxOption, next: string[], on: boolean) => {
    const say = on ? t.announceRemoved : t.announceSelected;
    setAnnouncement(say(o.label, next.length, selectedLabel ?? t.selected));
  };

  const toggle = (o: ComboboxOption) => {
    if (o.disabled) return;
    const on = value.includes(o.value);
    if (multiple) {
      const next = on ? value.filter((x) => x !== o.value) : [...value, o.value];
      setValue(next);
      announce(o, next, on);
      if (!on) setAdded((prev) => ({ key: (prev?.key ?? 0) + 1, count: 1 }));
    } else {
      setValue(on ? [] : [o.value]);
      setQuery("");
      setOpen(false);
    }
  };

  const move = (delta: number) => {
    if (!enabled.length) return;
    const i = enabled.findIndex((o) => o.value === activeValue);
    const next = enabled[(i + delta + enabled.length) % enabled.length]!;
    setActive(next.value);
    requestAnimationFrame(() =>
      listEl?.querySelector(`[id="${CSS.escape(optId(next.value))}"]`)?.scrollIntoView({ block: "nearest" }),
    );
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open) setOpen(true);
        else move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (!open) setOpen(true);
        else move(-1);
        break;
      case "Home":
        if (open) {
          e.preventDefault();
          setActive(enabled[0]?.value ?? null);
        }
        break;
      case "End":
        if (open) {
          e.preventDefault();
          setActive(enabled[enabled.length - 1]?.value ?? null);
        }
        break;
      case "Enter": {
        if (!open) break;
        e.preventDefault();
        const o = enabled.find((x) => x.value === activeValue);
        if (o) toggle(o);
        break;
      }
      case "Escape":
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
        } else if (query) setQuery("");
        break;
      case "Backspace":
        if (!query && multiple && value.length) setValue(value.slice(0, -1));
        break;
    }
  };

  const selected = value.map((v) => options.find((o) => o.value === v)).filter(Boolean) as ComboboxOption[];

  const removeChip = (o: ComboboxOption) => {
    const next = value.filter((x) => x !== o.value);
    setValue(next);
    announce(o, next, true);
  };

  return (
    <Popover.Root open={open && !disabled} onOpenChange={setOpen}>
      <style href="ui-combobox" precedence="default">
        {KEYFRAMES}
      </style>
      <div className={cn("relative flex w-[26.25rem] flex-col gap-1.5", className)} {...rest}>
        {label != null && (
          <label htmlFor={`${uid}-input`} className="ml-0.5 text-xs leading-4 font-medium text-fg-soft">
            {label}
          </label>
        )}
        <Popover.Anchor asChild>
          <div
            ref={setFieldEl}
            data-combobox-field={uid}
            data-open={open || undefined}
            data-disabled={disabled || undefined}
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).closest("button")) return;
              if (e.target !== e.currentTarget.querySelector("input")) e.preventDefault();
              e.currentTarget.querySelector("input")?.focus();
              if (!disabled) setOpen(true);
            }}
            className={cn(
              "flex min-h-8 cursor-text flex-wrap items-center rounded-[8px] bg-surface p-1 ring-card transition-shadow duration-[160ms]",
              "hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_0_rgb(0_0_0/0.4)] focus-within:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_0_rgb(0_0_0/0.4)] data-[disabled]:pointer-events-none data-[disabled]:opacity-45",
            )}
          >
            <ul role="list" className="contents list-none">
              <AnimatePresence initial={false}>
                {selected.map((o) => (
                  <motion.li
                    key={o.value}
                    initial={{ gridTemplateColumns: "0fr", marginRight: 0 }}
                    animate={{ gridTemplateColumns: "1fr", marginRight: 4 }}
                    exit={{ gridTemplateColumns: "0fr", marginRight: 0 }}
                    transition={{ duration: 0.26, ease: EASE.quint }}
                    className="grid min-w-0"
                  >
                    <span className="flex h-6 min-w-0 animate-[ui-combobox-chip_0.34s_var(--ease-out-quint)_both] items-center gap-1.5 overflow-hidden rounded-[6px] bg-fill pr-0.5 pl-1 whitespace-nowrap">
                      {o.avatar !== null && (
                        <span
                          aria-hidden
                          className="flex size-4 shrink-0 items-center justify-center rounded-[50%] bg-surface text-[7px] font-medium tracking-[0.14px] text-fg-soft [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08)]"
                        >
                          {o.avatar ?? initials(o.label)}
                        </span>
                      )}
                      <span className="text-xs font-medium text-fg">{o.label}</span>
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={t.remove(o.label)}
                        onClick={() => removeChip(o)}
                        className="flex size-[18px] shrink-0 items-center justify-center rounded-sm text-white/50 transition-colors hover:text-fg"
                      >
                        <X className="size-3" strokeWidth={1.5} />
                      </button>
                    </span>
                  </motion.li>
                ))}
              </AnimatePresence>
              {selected.length > 0 && <AddHint key={added?.key ?? 0} count={added?.count ?? null} />}
            </ul>
            <input
              ref={ref}
              id={`${uid}-input`}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-haspopup="listbox"
              aria-activedescendant={open && activeValue ? optId(activeValue) : undefined}
              autoComplete="off"
              spellCheck={false}
              disabled={disabled}
              value={query}
              placeholder={placeholder ?? t.placeholder}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!open) setOpen(true);
              }}
              onKeyDown={onKeyDown}
              className="mr-1 h-6 min-w-16 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle"
            />
            <button
              type="button"
              tabIndex={-1}
              disabled={disabled}
              aria-label={open ? t.closeOptions : t.openOptions}
              onClick={() => setOpen(!open)}
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/4 hover:text-fg"
            >
              <ChevronDown
                className={cn("size-4 transition-transform duration-[260ms] ease-out-quint", open && "[transform:rotate(180deg)]")}
                strokeWidth={1.5}
              />
            </button>
          </div>
        </Popover.Anchor>
        <span className="sr-only top-full left-0 [margin:0] text-[13px]" aria-live="polite">
          {announcement}
        </span>
      </div>

      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="start"
          data-theme={scope.theme}
          data-style={scope.style}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement).closest(`[data-combobox-field="${CSS.escape(uid)}"]`)) e.preventDefault();
          }}
          className="z-50 flex w-[var(--radix-popover-trigger-width)] flex-col overflow-hidden rounded-[10px] bg-surface [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_12px_28px_-10px_rgb(0_0_0/0.16),0_1px_2px_0_rgb(0_0_0/0.05)] outline-none data-[state=open]:animate-[ui-in_0.24s_var(--ease-out-quint)_both] data-[state=open]:[--in-scale:0.98] data-[state=open]:[--in-y:-4px]"
        >
          <div
            ref={setListEl}
            id={listId}
            role="listbox"
            aria-multiselectable={multiple || undefined}
            className="relative max-h-[18.75rem] overflow-y-auto p-1 [scrollbar-width:none]"
          >
            {highlightTop !== null && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-1 top-0 h-8 rounded-[6px] bg-fill transition-transform duration-[90ms] ease-[ease-out]"
                style={{ transform: `translateY(${highlightTop}px)` }}
              />
            )}
            {groups.length === 0 && <div className="px-3 py-6 text-center text-sm text-subtle">{emptyText ?? t.emptyText}</div>}
            {groups.map((g, gi) => (
              <div key={g.name ?? gi} role="group">
                {g.name && (
                  <div
                    aria-hidden
                    className={cn(
                      "px-2 pb-1.5 text-[10px] leading-3 font-medium tracking-[0.5px] text-muted uppercase",
                      gi === 0 ? "pt-1.5" : "pt-2.5",
                    )}
                  >
                    {g.name}
                  </div>
                )}
                {g.items.map((o) => {
                  const on = value.includes(o.value);
                  return (
                    <div
                      key={o.value}
                      id={optId(o.value)}
                      role="option"
                      aria-selected={on}
                      aria-disabled={o.disabled || undefined}
                      onMouseMove={() => !o.disabled && setActive(o.value)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => toggle(o)}
                      className="relative flex h-8 cursor-default items-center gap-2 px-2 text-[13px] text-fg aria-disabled:opacity-45"
                    >
                      {o.avatar !== null && (
                        <span
                          aria-hidden
                          className="flex size-5 shrink-0 items-center justify-center rounded-[50%] bg-fill text-[8px] font-medium tracking-[0.16px] text-fg-soft"
                        >
                          {o.avatar ?? initials(o.label)}
                        </span>
                      )}
                      <span className="truncate">{o.label}</span>
                      {o.description && <span className="truncate pt-0.5 text-xs text-muted">{o.description}</span>}
                      <svg
                        aria-hidden
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={cn(
                          "ml-auto size-4 shrink-0 text-[#4fb0fe] [transition:opacity_0.16s_ease,transform_0.38s_cubic-bezier(0.34,1.56,0.64,1)]",
                          on ? "opacity-100 [transform:none]" : "opacity-0 [transform:scale(0.4)]",
                        )}
                      >
                        <path d="M3.5 8.2 6.5 11.2 12.2 5.5" />
                      </svg>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {!hideFooter && (
            <div className="flex h-8 shrink-0 items-center justify-between border-t border-white/8 px-3 text-xs text-muted">
              <span aria-live="polite" className="tabular-nums">
                <span key={value.length} className="inline-block animate-[ui-combobox-roll_0.3s_var(--ease-out-quint)_both]">
                  {value.length}
                </span>
                {` ${selectedLabel ?? t.selected}`}
              </span>
              <span className="flex items-center gap-2">
                <span className="flex items-center gap-1">
                  <span className="flex items-center gap-0.5">
                    <Kbd>↑</Kbd>
                    <Kbd>↓</Kbd>
                  </span>
                  {t.toMove}
                </span>
                <span className="flex items-center gap-1">
                  <Kbd>↵</Kbd>
                  {t.toToggle}
                </span>
              </span>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
});
