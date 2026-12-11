import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Ban } from "lucide-react";
import { cn } from "@/lib/cn";

export interface EmptyCalendarProps {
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
  className?: string;
}

const CARD_W = 303.5;
const CARD_H = 177.5;

function Card({ title, badge, action, actionIcon, dim, rotate, className }: Pick<EmptyCalendarProps, "title" | "badge" | "action" | "actionIcon"> & { dim?: boolean; rotate?: number; className?: string }) {
  return (
    <div
      className={cn("absolute overflow-hidden rounded-[14px] border border-white/[0.1] bg-[#202022] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]", className)}
      style={{ width: CARD_W, height: CARD_H, opacity: dim ? 0.92 : 1, transform: rotate ? `rotate(${rotate}deg)` : undefined }}
    >
      <div className="absolute inset-x-5 top-[18px] flex items-center justify-between">
        <span className="text-[17px] leading-[23px] text-[#8e8e93]">{title}</span>
        <span className="rounded-lg bg-[#4a3a31] px-[7px] text-[11px] font-semibold uppercase leading-[23px] tracking-[0.09em] text-[#f1a979]">{badge}</span>
      </div>
      <div className="absolute inset-x-5 top-[56px] flex flex-col gap-[4.5px]">
        <i className="block h-[8px] rounded-[3px] bg-[#2b2b2e]" />
        <i className="block h-[8px] rounded-[3px] bg-[#2b2b2e]" />
        <i className="block h-[8px] w-[212px] rounded-[3px] bg-[#2b2b2e]" />
      </div>
      <button
        type="button"
        disabled
        tabIndex={dim ? -1 : undefined}
        className="absolute inset-x-5 top-[106px] flex h-[51px] cursor-not-allowed items-center justify-center gap-2 rounded-[10px] border border-white/[0.06] bg-[#28282b] text-[14px] text-[#707075]"
      >
        {actionIcon ?? <Ban className="size-[15px]" aria-hidden />}
        {action}
      </button>
    </div>
  );
}

/**
 * A calendar card with nothing in it: dimmed copy, a disabled action, and two more cards fanned out behind it,
 * lit from below by a warm and a cool glow.
 */
export function EmptyCalendar({ title, badge, action, actionIcon, glow = ["rgba(176,128,104,0.5)", "rgba(124,108,176,0.45)"], className }: EmptyCalendarProps) {
  const reduced = useReducedMotion();
  return (
    <div className={cn("relative", className)} style={{ width: CARD_W + 64, height: CARD_H + 14 }}>
      <motion.div
        aria-hidden
        className="absolute left-1/2 top-[149px] h-[92px] w-[404px] blur-[15px]"
        style={{
          background: `linear-gradient(90deg, ${glow[0]}, ${glow[1]})`,
          maskImage: "radial-gradient(ellipse 50% 50% at 50% 38%, #000 55%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 50% 50% at 50% 38%, #000 55%, transparent 100%)",
        }}
        animate={reduced ? undefined : { opacity: [0.75, 1, 0.75], x: ["-50%", "-49%", "-50%"] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      />
      <div
        aria-hidden
        className="absolute left-[82px] top-0 h-[150px] w-[236px] rounded-[14px] border border-white/[0.07] bg-[#1b1b1d]"
        style={{ transform: "rotate(-1deg)" }}
      />
      <Card title={title} badge={badge} action={action} actionIcon={actionIcon} dim rotate={-2.4} className="left-0 top-[9px]" />
      <Card title={title} badge={badge} action={action} actionIcon={actionIcon} dim rotate={2.4} className="left-16 top-[9px]" />
      <div className="absolute left-8 top-[7px]" style={{ width: CARD_W, height: CARD_H }}>
        <Card title={title} badge={badge} action={action} actionIcon={actionIcon} className="left-0 top-0 !bg-[#1f1f21] shadow-[0_10px_30px_-8px_rgba(0,0,0,0.7)]" />
        <div aria-hidden className="pointer-events-none absolute inset-x-6 bottom-0 h-px bg-gradient-to-r from-[#d98a62] via-[#b9a2f0] to-[#8d8cf0] opacity-70" />
      </div>
    </div>
  );
}
