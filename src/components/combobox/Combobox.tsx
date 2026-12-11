import {
  forwardRef,
  useId,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Popover } from "radix-ui";
import { ChevronUp, Check, X } from "lucide-react";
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
}

const defaultLabels: ComboboxLabels = {
  placeholder: "Search...",
  emptyText: "No results",
  selected: "selected",
  remove: (label) => `Remove ${label}`,
  closeOptions: "Close options",
  openOptions: "Open options",
  toMove: "to move",
  toToggle: "to toggle",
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
  <kbd className="inline-flex size-[1.125rem] items-center justify-center rounded-[0.25rem] bg-raised font-sans text-[0.6875rem] text-muted">
    {children}
  </kbd>
);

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
  const listRef = useRef<HTMLDivElement>(null);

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

  const toggle = (o: ComboboxOption) => {
    if (o.disabled) return;
    const on = value.includes(o.value);
    if (multiple) setValue(on ? value.filter((x) => x !== o.value) : [...value, o.value]);
    else {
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
      listRef.current?.querySelector(`[id="${CSS.escape(optId(next.value))}"]`)?.scrollIntoView({ block: "nearest" }),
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

  return (
    <Popover.Root open={open && !disabled} onOpenChange={setOpen}>
      <div className={cn("flex w-[26.25rem] flex-col gap-1.5", className)} {...rest}>
        {label != null && (
          <label htmlFor={`${uid}-input`} className="text-xs font-medium text-muted">
            {label}
          </label>
        )}
        <Popover.Anchor asChild>
          <div
            data-open={open || undefined}
            data-disabled={disabled || undefined}
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).closest("button")) return;
              if (e.target !== e.currentTarget.querySelector("input")) e.preventDefault();
              e.currentTarget.querySelector("input")?.focus();
              if (!disabled) setOpen(true);
            }}
            className={cn(
              "flex min-h-[2.125rem] cursor-text items-center gap-1.5 rounded-lg border border-line bg-sunken px-2.5 py-1 transition-colors duration-150",
              "hover:border-line-strong focus-within:border-line-strong data-[disabled]:pointer-events-none data-[disabled]:opacity-45",
            )}
          >
            {selected.map((o) => (
              <span
                key={o.value}
                className="inline-flex items-center gap-1 rounded-sm bg-raised py-0.5 pl-2 pr-1 text-[0.8125rem] text-fg"
              >
                {o.label}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={t.remove(o.label)}
                  onClick={() => setValue(value.filter((x) => x !== o.value))}
                  className="rounded-xs p-0.5 text-subtle hover:text-fg"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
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
              className="h-6 min-w-16 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle"
            />
            <button
              type="button"
              tabIndex={-1}
              disabled={disabled}
              aria-label={open ? t.closeOptions : t.openOptions}
              onClick={() => setOpen(!open)}
              className="-mr-1 rounded-sm p-1 text-muted hover:text-fg"
            >
              <ChevronUp
                className={cn("size-4 transition-transform duration-200 ease-out-quint", !open && "rotate-180")}
                strokeWidth={1.5}
              />
            </button>
          </div>
        </Popover.Anchor>
      </div>

      <Popover.Portal>
        <Popover.Content
          sideOffset={4}
          align="start"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement).closest(`[id="${CSS.escape(uid)}-input"]`)) e.preventDefault();
          }}
          className="z-50 flex w-[var(--radix-popover-trigger-width)] flex-col overflow-hidden rounded-xl border border-line bg-overlay shadow-overlay outline-none data-[state=open]:animate-pop-in"
        >
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-multiselectable={multiple || undefined}
            aria-label={typeof label === "string" ? label : undefined}
            className="max-h-[18.75rem] overflow-y-auto p-[0.1875rem] [scrollbar-width:none]"
          >
            {groups.length === 0 && <div className="px-3 py-6 text-center text-sm text-subtle">{emptyText ?? t.emptyText}</div>}
            {groups.map((g, gi) => (
              <div key={g.name ?? gi} role="group" aria-label={g.name}>
                {g.name && (
                  <div aria-hidden className={cn("pl-2 pr-2.5 pb-0.5 text-[0.6875rem] font-medium uppercase text-subtle", gi === 0 ? "pt-[0.1875rem]" : "pt-1.5")}>
                    {g.name}
                  </div>
                )}
                {g.items.map((o) => {
                  const on = value.includes(o.value);
                  const isActive = o.value === activeValue;
                  return (
                    <div
                      key={o.value}
                      id={optId(o.value)}
                      role="option"
                      aria-selected={on}
                      aria-disabled={o.disabled || undefined}
                      data-active={isActive || undefined}
                      onMouseMove={() => !o.disabled && setActive(o.value)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => toggle(o)}
                      className={cn(
                        "flex h-8 cursor-default items-center gap-2 rounded-lg px-[0.6875rem] text-[0.8125rem] text-fg transition-colors duration-100",
                        "data-[active]:bg-hover aria-disabled:opacity-45",
                      )}
                    >
                      {o.avatar !== null && (
                        <span
                          aria-hidden
                          className="flex size-[1.125rem] shrink-0 items-center justify-center rounded-full bg-hover text-[0.5rem] font-medium text-muted"
                        >
                          {o.avatar ?? initials(o.label)}
                        </span>
                      )}
                      <span className="truncate">{o.label}</span>
                      {o.description && <span className="truncate text-[0.75rem] text-subtle">{o.description}</span>}
                      {on && <Check aria-hidden className="ml-auto size-4 shrink-0 text-muted" strokeWidth={1.75} />}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {!hideFooter && (
            <div className="flex h-8 shrink-0 items-center justify-between border-t border-line px-3 text-[0.75rem] text-subtle">
              <span aria-live="polite">
                {value.length} {selectedLabel ?? t.selected}
              </span>
              <span className="flex items-center gap-1.5">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
                <span className="ml-0.5 mr-2.5">{t.toMove}</span>
                <Kbd>↵</Kbd>
                <span className="ml-0.5">{t.toToggle}</span>
              </span>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
});
