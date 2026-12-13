import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type BadgeVariant = "neutral" | "info" | "warning" | "success" | "danger" | "accent";
export type BadgeSize = "sm" | "md" | "lg";
export type BadgeShape = "tag" | "count";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Colour role. */
  variant?: BadgeVariant;
  /** Height: sm 18px / 11px text, md 20px / 12px text, lg 22px / 13px text. */
  size?: BadgeSize;
  /** `tag` is a small rounded rectangle, `count` is a pill for numbers. */
  shape?: BadgeShape;
  /** Leading status dot in the badge colour. */
  dot?: boolean;
  /** Animates a soft halo around the dot (live states such as "Running"). Implies `dot`. */
  pulse?: boolean;
  /** Soft expanding halo behind the dot; opt-in on top of `pulse`. */
  halo?: boolean;
  /** Leading icon; replaces the dot. */
  icon?: ReactNode;
  /** For `count` badges: numbers above this render as `{max}+`. */
  max?: number;
}

const variants: Record<BadgeVariant, string> = {
  neutral: "bg-[#272729] text-[#adadae]",
  info: "bg-[#0f2a4b] text-[#70b8ff]",
  warning: "bg-[#352013] text-[#ffb35c]",
  success: "bg-[#122e1c] text-[#5fc88a]",
  danger: "bg-[#3c1a18] text-[#ff8a7a]",
  accent: "bg-[#2e2739] text-[#c9a2f5]",
};

const sizes: Record<BadgeShape, Record<BadgeSize, string>> = {
  tag: {
    sm: "h-[1.125rem] gap-[0.3125rem] rounded-[0.25rem] px-1.5 text-[0.6875rem]",
    md: "h-5 gap-1.5 rounded-[0.3125rem] px-[0.4375rem] text-[0.75rem]",
    lg: "h-[1.375rem] gap-1.5 rounded-[0.375rem] px-2 text-[0.8125rem]",
  },
  count: {
    sm: "h-[1.125rem] min-w-[1.125rem] rounded-[999px] px-[0.3125rem] text-[0.6875rem] tabular-nums",
    md: "h-5 min-w-5 rounded-[999px] px-1.5 text-[0.75rem] tabular-nums",
    lg: "h-[1.375rem] min-w-[1.375rem] rounded-[999px] px-2 text-[0.8125rem] tabular-nums",
  },
};

/** Small status label or counter. */
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { variant = "neutral", size = "sm", shape = "tag", dot, pulse, halo, icon, max, className, children, ...props },
  ref,
) {
  const reduced = useReducedMotion();
  const showDot = (dot || pulse) && !icon;
  let content = children;
  if (shape === "count" && max !== undefined && typeof children === "number" && children > max) {
    content = `${max}+`;
  }
  return (
    <span
      ref={ref}
      data-variant={variant}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium leading-none",
        "[&_svg]:size-3 [&_svg]:shrink-0 [&_svg]:stroke-[1.75]",
        variants[variant],
        sizes[shape][size],
        shape === "count" && variant === "neutral" && "text-[#a6a6a6]",
        showDot && "pl-[0.3125rem]",
        icon && shape === "tag" && "gap-1 pl-1",
        className,
      )}
      {...props}
    >
      {showDot && (
        <span aria-hidden className="relative inline-flex size-1.5 shrink-0 rounded-[50%]">
          {pulse && halo && !reduced && (
            <motion.span
              className="absolute inset-0 rounded-[50%] bg-current"
              animate={{ scale: [1, 2.6], opacity: [0.55, 0] }}
              transition={{ duration: 1.6, ease: "easeOut", repeat: Infinity }}
            />
          )}
          <span className="relative size-full rounded-[50%] bg-current" />
        </span>
      )}
      {icon}
      {shape === "tag" ? <span>{content}</span> : content}
    </span>
  );
});
