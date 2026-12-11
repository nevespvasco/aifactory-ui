import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type ChangeDirection = "up" | "down" | "flat";
export type ChangeSentiment = "positive" | "negative" | "neutral";

export interface ChangeItem {
  /** Stable id. */
  id: string;
  /** Metric name. */
  label: string;
  /** Plain-language summary of the change. */
  summary: string;
  /** Arrow direction. */
  direction: ChangeDirection;
  /** Whether the change is good or bad; drives the colour. */
  sentiment?: ChangeSentiment;
}

export interface ChangeSummaryProps {
  /** Card title. */
  title: string;
  /** Period label, top right. */
  period?: string;
  /** Leading header icon. */
  icon?: ReactNode;
  /** Changes, one row each. */
  items: ChangeItem[];
  /** Plays the staggered reveal on mount. */
  animate?: boolean;
  /** Fired when a row is activated; rows become buttons when set. */
  onSelect?: (id: string) => void;
  className?: string;
}

const HeaderGlyph = () => (
  <svg viewBox="0 0 14 14" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
    <path d="M1.500 3.500h6M1.500 7h9M6 10.500h6.500" />
  </svg>
);

const arrows = { up: ArrowUp, down: ArrowDown, flat: ArrowRight };
const tones: Record<ChangeSentiment, string> = {
  positive: "bg-success-bg text-success",
  negative: "bg-danger-bg text-[#f0736a]",
  neutral: "bg-raised text-muted",
};
const words = { up: "Up", down: "Down", flat: "No change" };

/** Compact digest of metric changes with direction and sentiment. */
export function ChangeSummary({ title, period, icon, items, animate = true, onSelect, className }: ChangeSummaryProps) {
  const reduce = useReducedMotion();
  const on = animate && !reduce;
  const enter = (i: number) =>
    on
      ? {
          initial: { opacity: 0, y: 4, filter: "blur(3px)" },
          animate: { opacity: 1, y: 0, filter: "blur(0px)" },
          transition: { duration: 0.32, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] as const },
        }
      : {};
  return (
    <section aria-label={title} className={cn("@container w-[30rem] max-w-full overflow-hidden rounded-xl border border-line bg-[#1b1b1d]", className)}>
      <motion.header {...enter(0)} className="flex h-11 items-center gap-2.5 px-4">
        <span className="text-muted">{icon ?? <HeaderGlyph />}</span>
        <h3 className="flex-1 text-[0.8125rem] font-medium text-fg">{title}</h3>
        {period && <span className="text-[0.75rem] text-subtle">{period}</span>}
      </motion.header>
      <ul>
        {items.map((item, i) => {
          const Arrow = arrows[item.direction];
          const body = (
            <>
              <span className="w-[11.8125rem] shrink-0 truncate @max-[26rem]:w-[7rem] text-[0.8125rem] font-medium text-fg">{item.label}</span>
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-[0.3125rem]", tones[item.sentiment ?? "neutral"])}>
                <Arrow className="size-3" strokeWidth={2} aria-hidden />
                <span className="sr-only">
                  {words[item.direction]}, {item.sentiment ?? "neutral"}:
                </span>
              </span>
              <span className="ml-2 min-w-0 truncate text-[0.8125rem] text-muted">{item.summary}</span>
            </>
          );
          return (
            <motion.li key={item.id} {...enter(i + 1)} className="border-t border-line">
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className="flex h-[2.9375rem] w-full items-center px-4 text-left transition-colors duration-150 hover:bg-white/[0.025] focus-visible:bg-white/[0.04] focus-visible:outline-offset-[-0.125rem]"
                >
                  {body}
                </button>
              ) : (
                <div className="flex h-[2.9375rem] items-center px-4">{body}</div>
              )}
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}
