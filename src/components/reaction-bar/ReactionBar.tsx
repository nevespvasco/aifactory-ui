import { useEffect, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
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
  /** Icon and text colour while active (also tints the background and ring). Defaults to the accent blue. */
  activeColor?: string;
  /** Names the count for assistive tech, e.g. `(n) => `${n} likes``. Defaults to the formatted count. */
  countLabel?: (count: number) => string;
  /** Hides the count while it is 0, so a toggle can start as an icon and grow a count once active. */
  hideZero?: boolean;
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
  /** Roll the counts in on the first paint too (a changed count always rolls). */
  animateIn?: boolean;
  /** Class for the root. */
  className?: string;
}

const defaultLabels: ReactionBarLabels = { reactions: "Reactions" };

/** A count whose changed digits roll in from below. */
function RollingCount({ text, animateIn }: { text: string; animateIn?: boolean }) {
  const [first, setFirst] = useState(true);
  useEffect(() => setFirst(false), []);
  const roll = !first || !!animateIn;
  const chars = [...text];
  return (
    <span className="flex">
      <span className="flex pr-[3.5px] pl-[7.5px]">
        {chars.map((ch, i) => {
          const fromRight = chars.length - 1 - i;
          return (
            <span key={`${fromRight}-${ch}`} className={cn("block py-[3px]", roll && "animate-[ui-in_0.4s_cubic-bezier(0.85,0,0.15,1)_both] [--in-y:14px]")}>
              {ch}
            </span>
          );
        })}
      </span>
    </span>
  );
}

/** Row of post reactions: like, reply, repost, share. Toggles animate their icon and roll their count. */
export function ReactionBar({
  items,
  onToggle,
  onAction,
  locale = "en-US",
  formatCount = (count) => count.toLocaleString(locale),
  labels,
  animateIn,
  className,
  ...props
}: ReactionBarProps) {
  const t = { ...defaultLabels, ...labels };
  const [active, setActive] = useState<Record<string, boolean>>(() => Object.fromEntries(items.map((i) => [i.id, !!i.active])));
  useEffect(() => setActive(Object.fromEntries(items.map((i) => [i.id, !!i.active]))), [items]);

  return (
    <div {...props} role="group" aria-label={props["aria-label"] ?? t.reactions} className={cn("flex items-center gap-[5px]", className)}>
      <style href="ui-reaction-bar-pop" precedence="default">{"@keyframes ui-rbc-pop{0%,100%{transform:scale(1)}50%{transform:scale(1.25)}}"}</style>
      {items.map((item) => {
        const on = !!active[item.id];
        const count = item.count === undefined ? undefined : item.count + (item.toggle && on && !item.active ? 1 : 0) - (item.toggle && !on && item.active ? 1 : 0);
        const shown = count !== undefined && !(item.hideZero && count === 0);
        const tint = { "--rb-fg": item.activeColor ?? "#4fb0fe", "--rb-bg": item.activeColor ?? "#4d8dff" } as CSSProperties;
        return (
          <button
            key={item.id}
            type="button"
            disabled={item.disabled}
            aria-label={shown ? `${item.label}, ${(item.countLabel ?? formatCount)(count)}` : item.label}
            aria-pressed={item.toggle ? on : undefined}
            data-on={on || undefined}
            onClick={() => {
              if (item.toggle) {
                setActive((prev) => ({ ...prev, [item.id]: !on }));
                onToggle?.(item.id, !on);
              }
              onAction?.(item.id);
            }}
            style={tint}
            className={cn(
              "group flex h-[36.5px] items-center rounded-md text-[16.9px] font-medium text-white/62 tabular-nums ring-inset-soft",
              "[transition:color_0.16s_ease,background-color_0.09s_ease,box-shadow_0.16s_ease]",
              "hover:bg-white/4 hover:text-white/90 disabled:pointer-events-none disabled:opacity-45",
              "data-[on]:bg-[rgb(from_var(--rb-bg)_r_g_b/14%)] data-[on]:text-(--rb-fg) data-[on]:[box-shadow:inset_0_0_0_0.5px_rgb(from_var(--rb-bg)_r_g_b/40%)]",
              shown ? "pr-[9.5px] pl-[10.5px]" : "pr-2.5 pl-[10.5px]",
            )}
          >
            <span
              key={String(on)}
              className={cn(
                "flex size-[21px] items-center justify-center text-white/50 transition-colors duration-160 group-hover:text-white/90 group-data-[on]:text-(--rb-fg) [&_svg]:size-[21px] [&_svg]:stroke-[1.5]",
                on && item.toggle && "animate-[ui-rbc-pop_0.32s_cubic-bezier(0.65,0,0.35,1)]",
                on && item.fillWhenActive && "[&_svg]:fill-current",
              )}
            >
              {item.icon}
            </span>
            {shown && <RollingCount text={formatCount(count)} animateIn={animateIn} />}
          </button>
        );
      })}
    </div>
  );
}
