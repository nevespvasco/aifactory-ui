import { useMemo, type HTMLAttributes } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface NumberTickerProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Number to display. Changing it rolls every digit that differs. */
  value: number;
  /** `Intl.NumberFormat` options, or a function returning the final string (digits are rolled, other characters stay put). */
  format?: Intl.NumberFormatOptions | ((value: number) => string);
  /** BCP 47 locale used with `format` options. */
  locale?: string;
  /** Seconds one roll takes. */
  duration?: number;
  /** Extra delay in seconds between neighbouring digits, right to left. */
  stagger?: number;
  /** Roll from 0 on first render instead of showing `value` immediately. */
  animateOnMount?: boolean;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Digit({ digit, duration, delay, from }: { digit: number; duration: number; delay: number; from: number }) {
  return (
    <span aria-hidden className="relative inline-block h-[1.2em] w-[1ch] overflow-hidden align-bottom">
      <motion.span
        className="flex flex-col"
        initial={{ y: `${-from * 10}%` }}
        animate={{ y: `${-digit * 10}%` }}
        transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1.2em] text-center leading-[1.2em]">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/** Odometer-style number: each digit scrolls vertically to its new value. Inherits font size and colour. */
export function NumberTicker({
  value,
  format = {},
  locale = "en-US",
  duration = 0.9,
  stagger = 0.04,
  animateOnMount = true,
  className,
  ...props
}: NumberTickerProps) {
  const reduced = useReducedMotion();
  const text = useMemo(
    () => (typeof format === "function" ? format(value) : new Intl.NumberFormat(locale, format).format(value)),
    [value, format, locale],
  );
  const chars = [...text];
  const lastDigitIdx = chars.map((c, i) => (/\d/.test(c) ? i : -1)).filter((i) => i >= 0);
  return (
    <span
      role="text"
      aria-label={text}
      className={cn("inline-flex whitespace-pre tabular-nums leading-[1.2]", className)}
      {...props}
    >
      {chars.map((ch, i) => {
        if (!/\d/.test(ch)) {
          return (
            <span key={`${chars.length - i}-s`} aria-hidden className="inline-block h-[1.2em] leading-[1.2em]">
              {ch}
            </span>
          );
        }
        const rank = lastDigitIdx.length - 1 - lastDigitIdx.indexOf(i);
        return (
          <Digit
            key={`${chars.length - i}-d`}
            digit={Number(ch)}
            from={animateOnMount ? 0 : Number(ch)}
            duration={reduced ? 0 : duration}
            delay={reduced ? 0 : rank * stagger}
          />
        );
      })}
    </span>
  );
}
