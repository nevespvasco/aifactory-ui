import type { HTMLAttributes, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Ban } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface EmptyCalendarProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** Card title. */
  title: string;
  /** Text of the status badge in the corner. */
  badge: string;
  /** Label of the disabled action button. */
  action: string;
  /** Icon shown in the action button. Defaults to a ban glyph. */
  actionIcon?: ReactNode;
  /** Warm and cool colours of the glow under the stack. */
  glow?: [string, string];
  /** Called when the action button is clicked. Without it the button stays disabled and purely visual (not focusable, hidden from assistive tech); with it the button is enabled. */
  onAction?: () => void;
  /** Accessible name. Without it the illustration is decorative (`aria-hidden`); with it the root is `role="img"` (`role="group"` when `onAction` is set). */
  label?: string;
}

const CARD_W = 303.5;
const CARD_H = 177.5;

function Card({
  title,
  badge,
  action,
  actionIcon,
  dim,
  rotate,
  width = CARD_W,
  onAction,
  className,
}: Pick<EmptyCalendarProps, "title" | "badge" | "action" | "actionIcon"> & { dim?: boolean; rotate?: number; width?: number; onAction?: () => void; className?: string }) {
  return (
    <div
      aria-hidden={dim || undefined}
      className={cn("absolute overflow-hidden rounded-[0.875rem] border border-white/[0.1] bg-[#202022] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.4)]", className)}
      style={{ width, height: CARD_H, opacity: dim ? 0.92 : 1, transform: rotate ? `rotate(${rotate}deg)` : undefined }}
    >
      <div className="absolute inset-x-5 top-[1.0625rem] flex items-center justify-between">
        <span className="text-[1.0625rem] leading-[1.4375rem] tracking-[-0.01em] text-[#8e8e93]">{title}</span>
        <span className="rounded-lg bg-[#423833] px-[0.4375rem] text-[0.6875rem] font-semibold uppercase leading-[1.4375rem] tracking-[0.09em] text-[#f1a979]">{badge}</span>
      </div>
      <div className="absolute inset-x-5 top-[3.5rem] flex flex-col gap-[0.28125rem]">
        <i className="block h-[0.5rem] rounded-[0.1875rem] bg-[#2b2b2e]" />
        <i className="block h-[0.5rem] rounded-[0.1875rem] bg-[#2b2b2e]" />
        <i className="block h-[0.5rem] w-[13.25rem] rounded-[0.1875rem] bg-[#2b2b2e]" />
      </div>
      <button
        type="button"
        disabled={!onAction}
        onClick={onAction}
        tabIndex={dim || !onAction ? -1 : undefined}
        aria-hidden={onAction ? undefined : true}
        className={cn(
          "absolute inset-x-5 top-[6.625rem] flex h-[3.1875rem] items-center justify-center gap-2.5 rounded-[0.625rem] border border-white/[0.06] bg-[#28282b] text-[0.8125rem] text-[#707075]",
          onAction ? "cursor-pointer" : "cursor-not-allowed",
        )}
      >
        {actionIcon ?? <Ban className="size-[0.9375rem] -scale-x-100" aria-hidden />}
        {action}
      </button>
    </div>
  );
}

/**
 * A calendar card with nothing in it: dimmed copy, a disabled action, and two more cards fanned out behind it,
 * lit from below by a warm and a cool glow.
 */
export function EmptyCalendar({
  title,
  badge,
  action,
  actionIcon,
  glow = ["rgba(176,128,104,0.5)", "rgba(124,108,176,0.45)"],
  onAction,
  label,
  className,
  style,
  ...rest
}: EmptyCalendarProps) {
  const reduced = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(CARD_W + 64);
  const interactive = onAction !== undefined;
  const a11y = label !== undefined ? { role: interactive ? "group" : "img", "aria-label": label } : interactive ? {} : { "aria-hidden": true as const };
  return (
    <div {...a11y} {...rest} ref={fit.ref} className={cn("relative", className)} style={{ ...style, width: CARD_W + 64, height: CARD_H + 14, ...fit.style }}>
      <motion.div
        aria-hidden
        className="absolute left-1/2 top-[8.625rem] h-[6rem] w-[25.25rem] blur-[0.9375rem] brightness-[1.1] max-[893px]:[transform:translateX(-50%)]"
        style={{
          background: `linear-gradient(90deg, ${glow[0]}, ${glow[1]})`,
          maskImage: "radial-gradient(ellipse 50% 50% at 50% 38%, #000 58%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 50% 50% at 50% 38%, #000 58%, transparent 100%)",
        }}
        animate={reduced ? undefined : { opacity: [0.75, 1, 0.75], x: ["-50%", "-49%", "-50%"] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      />
      <div
        aria-hidden
        className="absolute left-[4.875rem] top-0 h-[9.375rem] w-[15.25rem] rounded-[0.875rem] border border-white/[0.07] bg-[#1b1b1d]"
        style={{ transform: "rotate(-1deg)" }}
      />
      <Card title={title} badge={badge} action={action} actionIcon={actionIcon} dim rotate={-2.4} className="left-1 top-[0.5625rem]" />
      <Card title={title} badge={badge} action={action} actionIcon={actionIcon} dim rotate={2.4} className="left-[3.90625rem] top-[0.5625rem]" />
      <div className="absolute left-[1.9375rem] top-[0.4375rem]" style={{ width: CARD_W + 2, height: CARD_H }}>
        <Card title={title} badge={badge} action={action} actionIcon={actionIcon} width={CARD_W + 2} onAction={onAction} className="left-0 top-0 !bg-[#222225] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.45)]" />
        <div aria-hidden className="pointer-events-none absolute inset-x-6 bottom-0 h-px bg-gradient-to-r from-[#d98a62] via-[#b9a2f0] to-[#8d8cf0] opacity-70" />
      </div>
    </div>
  );
}
