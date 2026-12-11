import { useId, useRef, type HTMLAttributes, type KeyboardEvent } from "react";
import { Checkbox, Collapsible } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUp, Check, ChevronRight, CornerDownLeft, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface FilterOption {
  /** Unique id within its group. */
  id: string;
  /** Label shown next to the checkbox. */
  label: string;
  /** Label used for the active-filter chip. Defaults to `label`. */
  chipLabel?: string;
  /** Prevents toggling. */
  disabled?: boolean;
}

export interface FilterGroup {
  /** Unique group id. */
  id: string;
  /** Group heading. */
  label: string;
  /** Options listed when the group is expanded. */
  options: FilterOption[];
}

/** Selected option ids keyed by group id. */
export type FilterValue = Record<string, string[]>;

/** Every piece of UI text, so the menu can be translated. */
export interface FilterMenuLabels {
  /** Panel heading (overridden by `title`). */
  title: string;
  /** Label of the reset button (overridden by `clearLabel`). */
  clearAll: string;
  /** Accessible name of the chip list. */
  activeFilters: string;
  /** Accessible name of a chip's remove button. */
  removeFilter: (label: string) => string;
  /** Count shown on a group header with selections, e.g. "2 filters". */
  filterCount: (count: number) => string;
  /** Keyboard hint after the arrow keys. */
  toNavigate: string;
  /** Keyboard hint after the enter key. */
  toSelect: string;
}

const defaultLabels: FilterMenuLabels = {
  title: "Filters",
  clearAll: "Clear all",
  activeFilters: "Active filters",
  removeFilter: (label) => `Remove ${label}`,
  filterCount: (n) => `${n} ${n === 1 ? "filter" : "filters"}`,
  toNavigate: "to navigate",
  toSelect: "to select",
};

export interface FilterMenuProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "defaultValue" | "onChange" | "children"> {
  /** Panel heading. Defaults to `labels.title`. */
  title?: string;
  /** Filter groups. */
  groups: FilterGroup[];
  /** Controlled selection. */
  value?: FilterValue;
  /** Initial selection when uncontrolled. */
  defaultValue?: FilterValue;
  /** Called with the next selection. */
  onValueChange?: (value: FilterValue) => void;
  /** Ids of the expanded groups (controlled). */
  open?: string[];
  /** Group ids expanded initially when uncontrolled. */
  defaultOpen?: string[];
  /** Called with the ids of the expanded groups when a group opens or closes. */
  onOpenChange?: (open: string[]) => void;
  /** Label of the reset button. Defaults to `labels.clearAll`. */
  clearLabel?: string;
  /** Override any UI text. */
  labels?: Partial<FilterMenuLabels>;
  /** Called when "Clear all" is pressed (selection is also emptied). */
  onClearAll?: () => void;
  /** Shows the keyboard hint footer. */
  showHints?: boolean;
}

const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="grid size-[1.125rem] place-items-center rounded-[0.3125rem] bg-surface text-muted shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_1px_0_rgb(0_0_0/0.4)] [&_svg]:size-[0.6875rem] [&_svg]:stroke-[1.75]">
    {children}
  </kbd>
);

/** Grouped, collapsible checkbox filters with removable chips for the active selection. */
export function FilterMenu({
  title,
  groups,
  value: valueProp,
  defaultValue,
  onValueChange,
  open: openProp,
  defaultOpen,
  onOpenChange,
  clearLabel,
  labels,
  onClearAll,
  showHints = true,
  className,
  ...rest
}: FilterMenuProps) {
  const t = { ...defaultLabels, ...labels };
  const uid = useId();
  const reduce = useReducedMotion();
  const [value, commit] = useControllableState<FilterValue>({ value: valueProp, defaultValue: defaultValue ?? {}, onChange: onValueChange });
  const [open, setOpen] = useControllableState<string[]>({ value: openProp, defaultValue: defaultOpen ?? [], onChange: onOpenChange });
  const listRef = useRef<HTMLDivElement>(null);

  const toggle = (groupId: string, optionId: string, on: boolean) => {
    const cur = value[groupId] ?? [];
    commit({ ...value, [groupId]: on ? [...cur, optionId] : cur.filter((o) => o !== optionId) });
  };

  const chips = groups.flatMap((g) =>
    g.options.filter((o) => value[g.id]?.includes(o.id)).map((o) => ({ group: g.id, option: o })),
  );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-nav]:not([disabled])") ?? []);
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <div
      className={cn("w-[27.625rem] max-w-full overflow-hidden rounded-xl border border-line bg-surface shadow-card", className)}
      {...rest}
    >
      <div className="border-b border-line px-[1.125rem] pt-4 pb-[0.8125rem]">
        <div className="flex items-center justify-between">
          <h3 className="text-[1rem] leading-6 font-medium text-fg">{title ?? t.title}</h3>
          <button
            type="button"
            disabled={chips.length === 0}
            onClick={() => {
              commit({});
              onClearAll?.();
            }}
            className="-mr-1 rounded-sm px-1.5 py-0.5 text-[0.875rem] text-muted transition-colors duration-150 hover:text-fg disabled:pointer-events-none disabled:opacity-40"
          >
            {clearLabel ?? t.clearAll}
          </button>
        </div>
        <AnimatePresence initial={false}>
          {chips.length > 0 && (
            <motion.ul
              aria-label={t.activeFilters}
              initial={reduce ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-wrap gap-[0.3125rem] overflow-hidden"
            >
              <AnimatePresence initial={false} mode="popLayout">
                {chips.map(({ group, option }) => (
                  <motion.li
                    key={`${group}:${option.id}`}
                    layout={!reduce}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="mt-[0.6875rem] flex h-[1.625rem] items-center gap-1 rounded-sm bg-raised pr-1 pl-[0.5625rem] text-[0.8125rem] font-medium text-fg"
                  >
                    {option.chipLabel ?? option.label}
                    <button
                      type="button"
                      aria-label={t.removeFilter(option.chipLabel ?? option.label)}
                      onClick={() => toggle(group, option.id, false)}
                      className="grid size-[1.125rem] place-items-center rounded-[0.25rem] text-muted transition-colors duration-150 hover:bg-hover hover:text-fg"
                    >
                      <X className="size-3 stroke-[1.75]" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      <div ref={listRef} onKeyDown={onKeyDown} className="py-[0.3125rem]">
        {groups.map((g) => {
          const isOpen = open.includes(g.id);
          const count = value[g.id]?.length ?? 0;
          return (
            <Collapsible.Root
              key={g.id}
              open={isOpen}
              onOpenChange={(o) => setOpen((p) => (o ? [...p, g.id] : p.filter((id) => id !== g.id)))}
            >
              <Collapsible.Trigger
                data-nav
                className="group flex h-[2.1875rem] w-full items-center gap-[0.5625rem] pr-[0.8125rem] pl-3.5 text-left outline-offset-[-0.125rem] transition-colors duration-150 hover:bg-white/[0.03]"
              >
                <ChevronRight
                  className={cn(
                    "size-4 shrink-0 stroke-[1.5] text-muted transition-transform duration-200 ease-out-quint",
                    isOpen && "rotate-90",
                  )}
                />
                <span className="text-[0.875rem] font-medium text-fg">{g.label}</span>
                <span className="ml-0.5 text-[0.8125rem] text-subtle tabular-nums">{g.options.length}</span>
                {count > 0 && (
                  <span className="ml-auto text-[0.8125rem] text-muted tabular-nums">
                    {t.filterCount(count)}
                  </span>
                )}
              </Collapsible.Trigger>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <Collapsible.Content forceMount asChild>
                    <motion.div
                      initial={reduce ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                      role="group"
                      aria-label={g.label}
                    >
                      {g.options.map((o) => {
                        const checked = value[g.id]?.includes(o.id) ?? false;
                        const id = `${uid}-${g.id}-${o.id}`;
                        return (
                          <label
                            key={o.id}
                            htmlFor={id}
                            className={cn(
                              "flex h-[2.1875rem] cursor-pointer items-center gap-[0.59375rem] pr-3.5 pl-[2.46875rem] text-[0.875rem] text-fg transition-colors duration-150 hover:bg-white/[0.03]",
                              o.disabled && "pointer-events-none opacity-45",
                            )}
                          >
                            <Checkbox.Root
                              id={id}
                              data-nav
                              checked={checked}
                              disabled={o.disabled}
                              onCheckedChange={(c) => toggle(g.id, o.id, c === true)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  toggle(g.id, o.id, !checked);
                                }
                              }}
                              className="grid size-[0.9375rem] shrink-0 place-items-center rounded-[0.25rem] border border-white/20 bg-sunken transition-colors duration-150 data-[state=checked]:border-transparent data-[state=checked]:bg-[#4aa3f5]"
                            >
                              <Checkbox.Indicator>
                                <Check className="size-[0.6875rem] stroke-[3] text-white" />
                              </Checkbox.Indicator>
                            </Checkbox.Root>
                            {o.label}
                          </label>
                        );
                      })}
                      <div className="h-[0.3125rem]" />
                    </motion.div>
                  </Collapsible.Content>
                )}
              </AnimatePresence>
            </Collapsible.Root>
          );
        })}
      </div>

      {showHints && (
        <div className="flex h-9 items-center gap-[0.1875rem] border-t border-line px-3 text-[0.8125rem] text-subtle">
          <Key><ArrowUp /></Key>
          <Key><ArrowDown /></Key>
          <span className="ml-1.5">{t.toNavigate}</span>
          <span className="ml-auto" />
          <Key><CornerDownLeft /></Key>
          <span className="ml-1.5">{t.toSelect}</span>
        </div>
      )}
    </div>
  );
}
