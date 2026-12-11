import { useMemo, type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface GradientTextProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Gradient colours, left to right. */
  colors?: string[];
  /** Text to paint. */
  children: ReactNode;
  /** Gradient angle in degrees. */
  angle?: number;
  /** Colour the text has before the gradient wipes in. Leave unset to show the gradient straight away. */
  fromColor?: string;
  /** Seconds the gradient takes to wipe in left to right. Needs `fromColor`. */
  duration?: number;
  /** Delay in seconds before the wipe starts. */
  delay?: number;
  /** Changing this value replays the wipe. */
  replayKey?: string | number;
  /** Element to render. */
  as?: ElementType;
}

export const defaultGradientColors = ["#f472b6", "#c084fc", "#8b8cf8"];

/** Inline text painted with a colour gradient, optionally wiping in from a plain colour. */
export function GradientText({
  colors = defaultGradientColors,
  children,
  angle = 90,
  fromColor,
  duration = 1.1,
  delay = 0,
  replayKey,
  as: Tag = "span",
  className,
  style,
  ...props
}: GradientTextProps) {
  const reduced = useReducedMotion();
  const paint = useMemo<CSSProperties>(
    () => ({
      backgroundImage: `linear-gradient(${angle}deg, ${colors.join(", ")})`,
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      WebkitTextFillColor: "transparent",
      color: "transparent",
    }),
    [colors, angle],
  );
  if (!fromColor || reduced) {
    return (
      <Tag className={className} style={{ ...paint, ...style }} {...props}>
        {children}
      </Tag>
    );
  }
  return (
    <Tag className={cn("relative inline-block", className)} style={{ color: fromColor, ...style }} {...props}>
      {children}
      <motion.span
        key={replayKey}
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={paint}
        initial={{ clipPath: "inset(0 100% 0 0)" }}
        animate={{ clipPath: "inset(0 0% 0 0)" }}
        transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.span>
    </Tag>
  );
}
