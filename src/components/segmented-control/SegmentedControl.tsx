import { useEffect, useId, useState, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface SegmentedControlOption {
  /** Value passed to `onValueChange`. */
  value: string;
  /** Visible label. */
  label: ReactNode;
  /** Glyph before the label. */
  icon?: ReactNode;
  /** Small chip after the label: a count ("3") or a note ("Save 20%"). */
  badge?: ReactNode;
  /** Chip colour. */
  badgeTone?: "neutral" | "info";
  /** Prevents choosing the option. */
  disabled?: boolean;
}

export type SegmentedControlVariant = "pills" | "track" | "underline";

export type SegmentedControlSize = "sm" | "md" | "lg";

export interface SegmentedControlProps {
  /** Segments, in order. */
  options: SegmentedControlOption[];
  /** `pills`: separate outlined buttons. `track`: joined segments on a shared track. `underline`: text tabs with a sliding rule. */
  variant?: SegmentedControlVariant;
  /** Controlled value. */
  value?: string;
  /** Initial value when uncontrolled; defaults to the first option. */
  defaultValue?: string;
  /** Called with the newly selected value. */
  onValueChange?: (value: string) => void;
  /**
   * Scale of the control (default `md`, today's size). Heights per variant: pills 24/28/32px, track 18/20/26px,
   * underline 30/34/40px. Use `lg` instead of wrapping the control in a CSS `zoom`.
   */
  size?: SegmentedControlSize;
  /** Self-playing demo: move the selection to the next option every N milliseconds. Stops on user interaction. */
  autoAdvance?: number;
  /** Disables the whole control. */
  disabled?: boolean;
  /** Accessible name of the group. */
  "aria-label"?: string;
  className?: string;
}

const sizeCls: Record<SegmentedControlVariant, Record<SegmentedControlSize, { root?: string; item: string; indicator?: string }>> = {
  pills: {
    sm: { item: "h-6 gap-1.5 rounded-md px-[0.4375rem] text-[0.75rem] [&_svg]:size-3.5" },
    md: { item: "h-7 gap-1.5 rounded-md px-[0.5625rem] text-[0.8125rem] [&_svg]:size-3.5" },
    lg: { item: "h-8 gap-2 rounded-lg px-3 text-[0.875rem] [&_svg]:size-4", indicator: "rounded-lg" },
  },
  track: {
    sm: { item: "h-[1.125rem] gap-1 rounded-[0.3125rem] px-1.5 text-[0.6875rem] [&_svg]:size-3", indicator: "rounded-[0.3125rem]" },
    md: { item: "h-5 gap-1.5 rounded-[0.375rem] px-2 text-[0.75rem] [&_svg]:size-3" },
    lg: { root: "rounded-[0.625rem] p-[0.1875rem]", item: "h-[1.625rem] gap-2 rounded-[0.5rem] px-2.5 text-[0.9375rem] [&_svg]:size-4", indicator: "rounded-[0.5rem]" },
  },
  underline: {
    sm: { item: "h-[1.875rem] gap-1 px-0.5 pb-[0.125rem] text-[0.75rem] [&_svg]:size-3.5" },
    md: { item: "h-[2.125rem] gap-1 px-0.5 pb-[0.125rem] text-[0.8125rem] [&_svg]:size-3.5" },
    lg: { root: "gap-7", item: "h-10 gap-1.5 px-0.5 pb-[0.125rem] text-[0.9375rem] [&_svg]:size-4" },
  },
};

const spring = { type: "spring", stiffness: 520, damping: 40, mass: 0.8 } as const;

/** One-of-many switch with a selection indicator that slides between segments. */
export function SegmentedControl({
  options,
  variant = "pills",
  size = "md",
  value: valueProp,
  defaultValue,
  onValueChange,
  autoAdvance,
  disabled,
  className,
  ...aria
}: SegmentedControlProps) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value);
  const [touched, setTouched] = useState(false);
  const value = valueProp ?? inner;
  const reduced = useReducedMotion();
  const layoutId = useId();

  useEffect(() => {
    if (!autoAdvance || touched || disabled) return;
    const t = setInterval(() => {
      setInner((cur) => {
        const enabled = options.filter((o) => !o.disabled);
        const i = enabled.findIndex((o) => o.value === cur);
        const next = enabled[(i + 1) % enabled.length]?.value ?? cur;
        return next;
      });
    }, autoAdvance);
    return () => clearInterval(t);
  }, [autoAdvance, touched, disabled, options]);

  const select = (v: string) => {
    if (!v) return; // a segmented control always keeps one option selected
    setTouched(true);
    setInner(v);
    onValueChange?.(v);
  };

  const sz = sizeCls[variant][size];
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={select}
      disabled={disabled}
      data-variant={variant}
      className={cn(
        "relative inline-flex items-center @max-[24rem]:max-w-full @max-[24rem]:overflow-x-auto",
        variant === "pills" && "gap-2",
        variant === "track" && "rounded-md bg-overlay p-0.5",
        variant === "underline" && "gap-6 border-b border-line",
        sz.root,
        disabled && "opacity-45",
        className,
      )}
      {...aria}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <ToggleGroup.Item
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            className={cn(
              "group relative inline-flex shrink-0 select-none items-center whitespace-nowrap font-medium outline-offset-2",
              "transition-colors duration-200 ease-out-quint disabled:pointer-events-none disabled:opacity-45",
              "[&_svg]:shrink-0 [&_svg]:stroke-[1.5]",
              selected ? "text-fg" : "text-muted hover:text-fg-soft",
              variant === "pills" && "border border-line hover:bg-white/[0.02]",
              sz.item,
            )}
          >
            {selected && variant !== "underline" && (
              <motion.span
                layoutId={layoutId}
                transition={reduced ? { duration: 0 } : spring}
                className={cn(
                  "absolute",
                  variant === "pills" && "-inset-px rounded-md border border-white/[0.09] bg-raised",
                  variant === "track" && "inset-0 rounded-[0.375rem] border border-line bg-surface shadow-button",
                  sz.indicator,
                )}
              />
            )}
            {selected && variant === "underline" && (
              <motion.span
                layoutId={layoutId}
                transition={reduced ? { duration: 0 } : spring}
                className="absolute inset-x-0 -bottom-px h-[1.5px] rounded-full bg-fg"
              />
            )}
            {o.icon && <span className="relative inline-flex">{o.icon}</span>}
            <span className="relative z-[1]">{o.label}</span>
            {o.badge != null && (
              <span
                className={cn(
                  "relative inline-flex items-center rounded-[0.3125rem] font-medium tabular-nums",
                  o.badgeTone === "info"
                    ? "h-[1.125rem] bg-info-bg px-[0.3125rem] text-[0.6875rem] text-info"
                    : "ml-0.5 h-4 min-w-4 justify-center bg-white/[0.07] px-1 text-[0.6875rem] text-muted",
                )}
              >
                {o.badge}
              </span>
            )}
          </ToggleGroup.Item>
        );
      })}
    </ToggleGroup.Root>
  );
}
