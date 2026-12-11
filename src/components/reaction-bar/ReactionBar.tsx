import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

// api-audit-ignore format the default `locale` is the original "en-US" so the look does not change; apps pass `locale` or `formatCount`.

export interface ReactionBarItem {
  /** Unique id. */
  id: string;
  /** Accessible name, e.g. "Like". */
  label: string;
  /** Icon (20px). */
  icon: ReactNode;
  /** Count next to the icon. Omit for an icon-only action such as share. */
  count?: number;
  /** Makes the button a toggle that adds one to the count while active. */
  toggle?: boolean;
  /** Initial active state of a toggle. */
  active?: boolean;
  /** Icon and text colour while active. */
  activeColor?: string;
  /** Fills the icon while active (hearts, bookmarks). */
  fillWhenActive?: boolean;
  /** Disables the button. */
  disabled?: boolean;
}

/** Every piece of UI text the bar owns, so it can be translated. */
export interface ReactionBarLabels {
  /** Accessible name of the toolbar (overridden by `aria-label`). */
  reactions: string;
}

export interface ReactionBarProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "onToggle"> {
  /** Actions, left to right. */
  items: ReactionBarItem[];
  /** Fires when a toggle changes. */
  onToggle?: (id: string, active: boolean) => void;
  /** Fires when any button is pressed. */
  onAction?: (id: string) => void;
  /** Formats a count; wins over `locale`. */
  formatCount?: (count: number) => string;
  /** BCP 47 locale used by the default count formatter. Defaults to `en-US`. */
  locale?: string;
  /** Override any UI text. Item names come from each item's `label`. */
  labels?: Partial<ReactionBarLabels>;
  /** Accessible name of the toolbar. */
  "aria-label"?: string;
  /** Class for the root. */
  className?: string;
}

const defaultLabels: ReactionBarLabels = { reactions: "Reactions" };

/** Row of post reactions: like, reply, repost, share. Toggles animate their icon and roll their count. */
export function ReactionBar({
  items,
  onToggle,
  onAction,
  locale = "en-US",
  formatCount = (count) => count.toLocaleString(locale),
  labels,
  className,
  ...props
}: ReactionBarProps) {
  const t = { ...defaultLabels, ...labels };
  const [active, setActive] = useState<Record<string, boolean>>(() => Object.fromEntries(items.map((i) => [i.id, !!i.active])));
  useEffect(() => setActive(Object.fromEntries(items.map((i) => [i.id, !!i.active]))), [items]);

  return (
    <div {...props} role="toolbar" aria-label={props["aria-label"] ?? t.reactions} className={cn("flex items-center gap-[0.3125rem]", className)}>
      {items.map((item) => {
        const on = !!active[item.id];
        const count = item.count === undefined ? undefined : item.count + (item.toggle && on && !item.active ? 1 : 0) - (item.toggle && !on && item.active ? 1 : 0);
        return (
          <button
            key={item.id}
            type="button"
            disabled={item.disabled}
            aria-label={count === undefined ? item.label : `${item.label}, ${formatCount(count)}`}
            aria-pressed={item.toggle ? on : undefined}
            onClick={() => {
              if (item.toggle) {
                setActive((prev) => ({ ...prev, [item.id]: !on }));
                onToggle?.(item.id, !on);
              }
              onAction?.(item.id);
            }}
            style={on && item.activeColor ? { color: item.activeColor } : undefined}
            className={cn(
              "group flex h-9 items-center gap-2 rounded-[0.625rem] border border-line bg-[#1c1c1e] text-[1rem] tabular-nums text-[#a8a8ad]",
              "transition-[background-color,color,border-color,transform] duration-150 ease-out-quint",
              "hover:border-line-strong hover:bg-[#242426] hover:text-fg active:scale-[0.96] disabled:pointer-events-none disabled:opacity-45",
              count === undefined ? "w-[2.5625rem] justify-center" : "pl-[0.6875rem] pr-3",
            )}
          >
            <span
              key={String(on)}
              className={cn(
                "flex size-5 items-center justify-center [&_svg]:size-5 [&_svg]:stroke-[1.5]",
                item.toggle && on && "animate-pop-in [animation-duration:0.35s] [animation-timing-function:var(--ease-spring)]",
                on && item.fillWhenActive && "[&_svg]:fill-current",
              )}
            >
              {item.icon}
            </span>
            {count !== undefined && (
              <span key={count} className={cn(item.toggle && count !== item.count && "animate-slide-up")}>
                {formatCount(count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
