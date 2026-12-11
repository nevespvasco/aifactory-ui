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
  /** Leading icon; replaces the dot. */
  icon?: ReactNode;
  /** For `count` badges: numbers above this render as `{max}+`. */
  max?: number;
}

const variants: Record<BadgeVariant, string> = {
  neutral: "bg-[#232325] text-[#b5b5b7]",
  info: "bg-[#112a49] text-[#80bdfe]",
  warning: "bg-[#372114] text-[#ffb963]",
  success: "bg-[#132e1b] text-[#71ca94]",
  danger: "bg-[#381b17] text-[#fa9485]",
  accent: "bg-[#2f253d] text-[#cbabf6]",
};

const sizes: Record<BadgeShape, Record<BadgeSize, string>> = {
  tag: {
    sm: "h-[1.125rem] gap-[0.3125rem] rounded-[0.3125rem] px-1.5 text-[0.6875rem]",
    md: "h-5 gap-1.5 rounded-[0.375rem] px-[0.4375rem] text-[0.75rem]",
    lg: "h-[1.375rem] gap-1.5 rounded-[0.375rem] px-2 text-[0.8125rem]",
  },
  count: {
    sm: "h-[1.125rem] min-w-[1.125rem] rounded-full px-[0.3125rem] text-[0.6875rem] tabular-nums",
    md: "h-5 min-w-5 rounded-full px-1.5 text-[0.75rem] tabular-nums",
    lg: "h-[1.375rem] min-w-[1.375rem] rounded-full px-2 text-[0.8125rem] tabular-nums",
  },
};

/** Small status label or counter. */
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { variant = "neutral", size = "sm", shape = "tag", dot, pulse, icon, max, className, children, ...props },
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
        shape === "count" && variant === "neutral" && "bg-raised",
        className,
      )}
      {...props}
    >
      {showDot && (
        <span aria-hidden className="relative inline-flex size-[0.3125rem] shrink-0">
          {pulse && !reduced && (
            <motion.span
              className="absolute inset-0 rounded-full bg-current"
              animate={{ scale: [1, 2.6], opacity: [0.55, 0] }}
              transition={{ duration: 1.6, ease: "easeOut", repeat: Infinity }}
            />
          )}
          <span className="relative size-full rounded-full bg-current" />
        </span>
      )}
      {icon}
      {content}
    </span>
  );
});
