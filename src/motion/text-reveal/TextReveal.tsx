import { type ElementType, type HTMLAttributes } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface TextRevealProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Text to reveal, word by word. */
  text: string;
  /** Seconds between the start of one word and the next. */
  stagger?: number;
  /** Seconds each word takes to settle. */
  duration?: number;
  /** Seconds before the first word starts. */
  delay?: number;
  /** Starting blur radius in px. */
  blur?: number;
  /** Starting vertical offset in px. */
  distance?: number;
  /** Changing this value replays the reveal. */
  replayKey?: string | number;
  /** Element to render. */
  as?: ElementType;
}

/** Fades each word in out of a soft blur while it rises into place. Reads as plain text under reduced motion. */
export function TextReveal({
  text,
  stagger = 0.06,
  duration = 0.55,
  delay = 0,
  blur = 8,
  distance = 8,
  replayKey,
  as: Tag = "p",
  className,
  ...props
}: TextRevealProps) {
  const reduced = useReducedMotion();
  const words = text.split(/\s+/).filter(Boolean);
  if (reduced) {
    return (
      <Tag className={className} {...props}>
        {text}
      </Tag>
    );
  }
  return (
    <Tag className={cn(className)} {...props}>
      <span className="sr-only">{text}</span>
      {words.map((w, i) => (
        <span key={`${replayKey}-${i}`} aria-hidden>
          <motion.span
            className="inline-block"
            initial={{ opacity: 0, filter: `blur(${blur}px)`, y: distance }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            transition={{ duration, delay: delay + i * stagger, ease: [0.22, 1, 0.36, 1] }}
          >
            {w}
          </motion.span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}
