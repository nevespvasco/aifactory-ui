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
    sm: { item: "h-6 gap-1.5 rounded-md px-[7px] text-[12px] [&_svg]:size-3.5" },
    md: { item: "h-7 gap-1.5 rounded-md px-[9px] text-[13px] [&_svg]:size-3.5" },
    lg: { item: "h-8 gap-2 rounded-lg px-3 text-[14px] [&_svg]:size-4", indicator: "rounded-lg" },
  },
  track: {
    sm: { item: "h-[18px] gap-1 rounded-[5px] px-1.5 text-[11px] [&_svg]:size-3", indicator: "rounded-[5px]" },
    md: { item: "h-5 gap-1.5 rounded-[6px] px-2 text-[12px] [&_svg]:size-3" },
    lg: { root: "rounded-[10px] p-[3px]", item: "h-[26px] gap-2 rounded-[8px] px-2.5 text-[15px] [&_svg]:size-4", indicator: "rounded-[8px]" },
  },
  underline: {
    sm: { item: "h-[30px] gap-1 px-0.5 pb-[2px] text-[12px] [&_svg]:size-3.5" },
    md: { item: "h-[34px] gap-1 px-0.5 pb-[2px] text-[13px] [&_svg]:size-3.5" },
    lg: { root: "gap-7", item: "h-10 gap-1.5 px-0.5 pb-[2px] text-[15px] [&_svg]:size-4" },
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
        "relative inline-flex items-center",
        variant === "pills" && "gap-2",
        variant === "track" && "rounded-md bg-[#252527] p-0.5",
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
                  variant === "pills" && "-inset-px rounded-md border border-white/[0.09] bg-[#2a2a2c]",
                  variant === "track" && "inset-0 rounded-[6px] border border-line bg-[#1d1d1f] shadow-button",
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
                  "relative inline-flex items-center rounded-[5px] font-medium tabular-nums",
                  o.badgeTone === "info"
                    ? "h-[18px] bg-info-bg px-[5px] text-[11px] text-[#5aa9f2]"
                    : "ml-0.5 h-4 min-w-4 justify-center bg-white/[0.07] px-1 text-[11px] text-muted",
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
