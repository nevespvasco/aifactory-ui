import { useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent } from "react";
import { Checkbox } from "radix-ui";
import { ChevronDown, X } from "lucide-react";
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
  /** Accessible name of the "+N" chip that stands for chips that do not fit, e.g. "2 more: DACH, UK". */
  moreFilters: (count: number, labels: string[]) => string;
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
  moreFilters: (n, names) => `${n} more: ${names.join(", ")}`,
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

const QUINT = "cubic-bezier(0.22,1,0.36,1)";
const CHIP = "flex h-[26.5px] shrink-0 items-center rounded-[6.5px] bg-white/8 text-[13.2px] font-medium text-fg";

const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="rounded-[4.5px] bg-surface px-[4.5px] py-[1.75px] font-sans text-[11px] leading-[14px] font-medium text-fg-soft ring-card">{children}</kbd>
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

  const listWidth = useRef(0);
  const rowRef = useRef<HTMLUListElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(Infinity);
  const lastChips = useRef(chips);
  if (chips.length > 0) lastChips.current = chips;
  const shown = chips.length > 0 ? chips : lastChips.current;
  const labelKey = shown.map((c) => c.option.chipLabel ?? c.option.label).join("|");

  useLayoutEffect(() => {
    const row = rowRef.current;
    const m = measureRef.current;
    if (!row || !m) return;
    const compute = () => {
      const W = row.clientWidth;
      const w = Array.from(m.children).map((c) => (c as HTMLElement).offsetWidth);
      const plus = w.pop() ?? 0;
      const gap = 4.5;
      let used = 0;
      let n = 0;
      for (let i = 0; i < w.length; i++) {
        const need = used + (i ? gap : 0) + w[i]!;
        const last = i === w.length - 1;
        if (need + (last ? 0 : gap + plus) > W) break;
        used = need;
        n = i + 1;
      }
      listWidth.current = W;
      setFit(n);
    };
    compute();
    const ro = new ResizeObserver(() => row.clientWidth !== listWidth.current && compute());
    ro.observe(row);
    return () => ro.disconnect();
  }, [labelKey]);

  const visibleCount = Math.min(fit, shown.length);
  const hiddenChips = shown.slice(visibleCount);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-nav]:not([disabled])") ?? []).filter((el) => !el.closest("[inert]"));
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <div
      className={cn("w-[27.5rem] max-w-full overflow-hidden rounded-[11px] bg-surface ring-card", className)}
      {...rest}
    >
      <style href="ui-filter-menu-chip-in" precedence="default">
        {"@keyframes ui-filter-menu-chip-in{from{opacity:0;transform:scale(0.9)}to{opacity:1;transform:scale(1)}}@keyframes ui-filter-menu-roll{from{opacity:0;transform:translateY(9.6px)}to{opacity:1;transform:translateY(0)}}"}
      </style>
      <div className="px-[17.5px] pt-[13px] pb-[9px]">
        <div className="flex h-[31px] items-center justify-between">
          <h3 className="text-[16.5px] leading-5 font-medium text-white">{title ?? t.title}</h3>
          <button
            type="button"
            disabled={chips.length === 0}
            onClick={() => {
              commit({});
              onClearAll?.();
            }}
            className="-mr-[6.5px] rounded-md px-[9px] py-[7px] text-[14.3px] leading-[17px] font-medium text-fg-soft transition-[color,background-color] duration-[160ms] hover:bg-white/4 hover:text-fg disabled:pointer-events-none disabled:text-white/30"
          >
            {clearLabel ?? t.clearAll}
          </button>
        </div>
        <div
          className="grid transition-[grid-template-rows] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ gridTemplateRows: chips.length > 0 ? "1fr" : "0fr" }}
          inert={chips.length === 0}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="relative pt-[9px] pb-1">
              <ul ref={rowRef} aria-label={t.activeFilters} className="flex gap-x-[4.5px] overflow-hidden">
                {shown.slice(0, visibleCount).map(({ option }, i) => {
                  const label = option.chipLabel ?? option.label;
                  const { group } = shown[i]!;
                  return (
                    <li
                      key={i}
                      className={cn(CHIP, "animate-[ui-filter-menu-chip-in_0.26s_cubic-bezier(0.22,1,0.36,1)_both] gap-0.5 pr-[3px] pl-[9px]")}
                    >
                      <span className="-mt-0.5 leading-4">{label}</span>
                      <button
                        type="button"
                        aria-label={t.removeFilter(label)}
                        onClick={() => toggle(group, option.id, false)}
                        className="group/rm grid size-5 place-items-center rounded-[5px] text-white/50 transition-[color,background-color] duration-[140ms] hover:bg-white/8 hover:text-fg"
                      >
                        <X className="size-[13px] stroke-[1.75]" />
                      </button>
                    </li>
                  );
                })}
                {hiddenChips.length > 0 && (
                  <li
                    aria-label={t.moreFilters(hiddenChips.length, hiddenChips.map((c) => c.option.chipLabel ?? c.option.label))}
                    className={cn(CHIP, "animate-[ui-filter-menu-chip-in_0.26s_cubic-bezier(0.22,1,0.36,1)_both] px-[9px]")}
                  >
                    <span key={hiddenChips.length} className="animate-[ui-filter-menu-roll_0.3s_cubic-bezier(0.22,1,0.36,1)_both] text-[13.2px] leading-4 text-fg-soft tabular-nums">
                      +{hiddenChips.length}
                    </span>
                  </li>
                )}
              </ul>
              <div ref={measureRef} aria-hidden className="pointer-events-none invisible absolute top-[9px] left-0 flex w-max gap-x-[4.5px]">
                {shown.map(({ option }, i) => (
                  <span key={i} className={cn(CHIP, "animate-[ui-filter-menu-chip-in_0.26s_cubic-bezier(0.22,1,0.36,1)_both] gap-0.5 pr-[3px] pl-[9px]")}>
                    <span className="leading-4">{option.chipLabel ?? option.label}</span>
                    <span className="size-5" />
                  </span>
                ))}
                <span className={cn(CHIP, "animate-[ui-filter-menu-chip-in_0.26s_cubic-bezier(0.22,1,0.36,1)_both] px-[9px] leading-4 tabular-nums")}>+99</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div ref={listRef} onKeyDown={onKeyDown} className="border-t border-white/8 px-[4.5px] py-1">
        {groups.map((g) => {
          const isOpen = open.includes(g.id);
          const count = value[g.id]?.length ?? 0;
          return (
            <div key={g.id}>
              <button
                type="button"
                data-nav
                aria-expanded={isOpen}
                aria-controls={`${uid}-${g.id}`}
                onClick={() => setOpen((p) => (isOpen ? p.filter((id) => id !== g.id) : [...p, g.id]))}
                className="flex w-full items-center gap-[9px] rounded-[6.5px] py-[9px] pr-2 pl-2 text-left outline-offset-[-0.125rem] transition-[background-color] duration-[90ms] hover:bg-white/4"
              >
                <ChevronDown
                  className="size-[17.5px] shrink-0 stroke-[1.5] text-fg transition-[transform] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ transform: isOpen ? "none" : "rotate(-90deg)" }}
                />
                <span className="text-[14.3px] leading-[17px] font-medium text-fg">{g.label}</span>
                <span className="text-[13.2px] leading-4 text-subtle tabular-nums">{g.options.length}</span>
                {count > 0 && (
                  <span
                    key={count}
                    className="ml-auto animate-[ui-filter-menu-roll_0.3s_cubic-bezier(0.22,1,0.36,1)_both] text-[13.2px] leading-4 text-muted tabular-nums"
                  >
                    {t.filterCount(count)}
                  </span>
                )}
              </button>
              <div
                id={`${uid}-${g.id}`}
                role="group"
                aria-label={g.label}
                className="grid transition-[grid-template-rows] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
                inert={!isOpen}
              >
                <div
                  className={cn(
                    "min-h-0 overflow-hidden transition-[opacity,padding-bottom] [transition-duration:220ms,320ms] [transition-timing-function:ease,cubic-bezier(0.22,1,0.36,1)]",
                    isOpen ? "pb-1 opacity-100" : "pb-0 opacity-0",
                  )}
                >
                    {g.options.map((o) => {
                      const checked = value[g.id]?.includes(o.id) ?? false;
                      return (
                        <Checkbox.Root
                          key={o.id}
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
                          className={cn(
                            "flex w-full cursor-pointer items-center gap-[9px] rounded-[6.5px] py-[9px] pr-2 pl-[35px] text-left text-[14.3px] leading-[1.2] font-normal text-fg transition-[background-color] duration-[90ms] hover:bg-white/4",
                            o.disabled && "pointer-events-none opacity-45",
                          )}
                        >
                          <span
                            className={cn(
                              "grid size-[15.5px] shrink-0 place-items-center rounded-[4.5px] transition-[background-color,box-shadow] duration-[160ms]",
                              checked
                                ? "bg-[#4fb0fe] [box-shadow:none] light:bg-[#3c85e9]"
                                : "bg-surface [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.28),0_1px_1px_rgb(0_0_0/0.04)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.22),0_1px_1px_rgb(0_0_0/0.04)]",
                            )}
                          >
                            <svg
                              viewBox="0 0 13 13"
                              className="size-[13px] fill-none stroke-white/90 stroke-2 transition-[stroke-dashoffset] duration-[240ms]"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeDasharray={12}
                              style={{ strokeDashoffset: checked ? 0 : 12, transitionTimingFunction: QUINT, transitionDelay: checked ? "40ms" : "0ms" }}
                              aria-hidden
                            >
                              <path d="M3.5 6.8 5.8 9 9.5 4.5" />
                            </svg>
                          </span>
                          <span>{o.label}</span>
                        </Checkbox.Root>
                      );
                    })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showHints && (
        <div className="flex h-[35px] items-center gap-[6px] border-t border-white/8 pr-[13.5px] pl-[13px] text-[13.2px] leading-4 text-muted">
          <span className="flex gap-[2.5px]">
            <Key>↑</Key>
            <Key>↓</Key>
          </span>
          <span>{t.toNavigate}</span>
          <span className="ml-auto flex items-center gap-[6.5px]">
            <Key>↵</Key>
            <span>{t.toSelect}</span>
          </span>
        </div>
      )}
    </div>
  );
}
