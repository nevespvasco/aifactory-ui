// Reuses: @/motion/animated-gradient (AnimatedGradient), _parts/pointer-cursor (ArrowCursor).
import type { HTMLAttributes, ReactNode } from "react";
import { Mic, Paperclip, Plus } from "lucide-react";
import { AnimatedGradient } from "@/motion/animated-gradient";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { ArrowCursor } from "../_parts/pointer-cursor";

export interface AgentModeProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Placeholder of the composer. */
  placeholder: string;
  /** Label of the mode pill. */
  mode: string;
  /** Glyph of the mode pill. */
  modeIcon?: ReactNode;
  /** Gradient ramp behind the composer, darkest first. */
  colors?: string[];
  /** Show the pointer under the composer. */
  cursor?: boolean;
  /** Animate the gradient and blink the caret. Off under `prefers-reduced-motion`. */
  autoPlay?: boolean;
  /** Called when the mode pill is clicked. Without it the pill is purely visual (not focusable, hidden from assistive tech). */
  onModeClick?: () => void;
  /** Accessible name. Without it the illustration is decorative (`aria-hidden`); with it the root is `role="img"` (`role="group"` when `onModeClick` is set). */
  label?: string;
}

const dots = (
  <svg width="22" height="22" viewBox="0 0 22 22" fill="currentColor" aria-hidden>
    <circle cx="5" cy="15.500" r="2" />
    <circle cx="10" cy="9" r="2" />
    <circle cx="15.500" cy="14" r="2" />
    <circle cx="17" cy="6" r="2" />
  </svg>
);

/** A large "Ask anything" composer floating on a blue gradient, with a mode pill and a pointer. */
export function AgentMode({
  placeholder,
  mode,
  modeIcon = dots,
  colors = ["#1a1b3a", "#23407f", "#3a4a9e", "#47409a"],
  cursor = true,
  autoPlay = true,
  onModeClick,
  label,
  className,
  style,
  ...rest
}: AgentModeProps) {
  // Design width = the width of the stage the story draws it in (844 px at the 894 px reference).
  const fit = useFitScale<HTMLDivElement>(844);
  const interactive = onModeClick !== undefined;
  const a11y = label !== undefined ? { role: interactive ? "group" : "img", "aria-label": label } : interactive ? {} : { "aria-hidden": true as const };
  return (
    <div {...a11y} {...rest} ref={fit.ref} className={cn("relative h-[32.5rem] w-[55.875rem] overflow-hidden rounded-[1rem] bg-[#1a1b3a]", className)} style={{ ...style, ...fit.style }}>
      <AnimatedGradient colors={colors} paused={!autoPlay} topFade={0.1} className="absolute inset-0" />
      <div className="absolute top-[9.8125rem] left-[16.0625rem] h-[12.8125rem] w-[47.5rem] rounded-[2.125rem] bg-[#1f202c] shadow-[0_24px_40px_-10px_rgb(0_0_0/0.45)]">
        <div className="absolute top-[2.125rem] left-[2.4375rem] flex items-center text-[1.625rem] leading-[2.125rem] text-[#85868f]">
          <span aria-hidden className="mr-[0.1875rem] -ml-[0.1875rem] inline-block h-8 w-px bg-white motion-safe:animate-[ui-caret_1.1s_steps(1)_infinite]" />
          {placeholder}
        </div>
        <div className="absolute top-[7.5625rem] left-[1.75rem] flex items-center gap-[0.625rem] text-[#8c8d96]">
          <Plus className="size-6" strokeWidth={1.5} aria-hidden />
          <Paperclip className="mx-[0.875rem] size-5" strokeWidth={1.5} aria-hidden />
          <button type="button" onClick={onModeClick} tabIndex={interactive ? undefined : -1} aria-hidden={interactive ? undefined : true} className="flex h-[3.25rem] items-center gap-3 rounded-full border border-[#3d3e4a] px-[1.125rem] text-[1.125rem] font-semibold text-[#b4b5bd] transition-colors hover:bg-white/5">
            <span className="text-[#9a9ba5]">{modeIcon}</span>
            {mode}
          </button>
          <Mic className="ml-[0.75rem] size-[1.375rem]" strokeWidth={1.5} aria-hidden />
        </div>
      </div>
      {cursor && <ArrowCursor className="absolute top-[26.25rem] left-[36.9375rem]" />}
      <style>{`@keyframes ui-caret{0%,50%{opacity:1}50.01%,100%{opacity:0}}`}</style>
    </div>
  );
}
