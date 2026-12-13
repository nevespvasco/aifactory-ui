import { forwardRef, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ScrollArea as ScrollAreaPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";

export interface ScrollAreaProps {
  /** Scrollable content. */
  children: ReactNode;
  /** Which axes get a scrollbar. */
  orientation?: "vertical" | "horizontal" | "both";
  /** When scrollbars show: on `hover` (default), while `scroll`ing, `always`, or `auto` (only if overflowing). */
  type?: "hover" | "scroll" | "always" | "auto";
  /** Fade content out at edges that have more to scroll to. Pass a number to set the fade length in px. */
  fade?: boolean | number;
  /** Max height of the viewport (number = px). */
  maxHeight?: number | string;
  /** Milliseconds before scrollbars hide after the pointer leaves / scrolling stops. */
  scrollHideDelay?: number;
  /** Accessible name; makes the viewport a focusable, keyboard-scrollable region. */
  "aria-label"?: string;
  /** Class for the root (size it here). */
  className?: string;
  /** Class for the scrolling viewport. */
  viewportClassName?: string;
  style?: CSSProperties;
}

const bar =
  "z-10 flex touch-none select-none p-0.5 transition-opacity duration-[120ms] ease-out-quint data-[state=hidden]:pointer-events-none data-[state=hidden]:opacity-0 " +
  "data-[state=visible]:opacity-100 data-[orientation=vertical]:w-2.5 data-[orientation=vertical]:!bottom-0.5 data-[orientation=vertical]:!top-0.5 " +
  "data-[orientation=horizontal]:!left-0.5 data-[orientation=horizontal]:!right-0.5 data-[orientation=horizontal]:h-2.5 data-[orientation=horizontal]:flex-col";
const thumb =
  "relative flex-1 rounded-full bg-white/[0.16] transition-colors hover:bg-white/[0.28] active:bg-white/[0.34]";

/** Custom-scrollbar container with optional edge fades. Native scrolling, keyboard and touch are preserved. */
export const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(function ScrollArea(
  {
    children,
    orientation = "vertical",
    type = "hover",
    fade = false,
    maxHeight,
    scrollHideDelay = 500,
    className,
    viewportClassName,
    style,
    "aria-label": ariaLabel,
  },
  ref,
) {
  const viewport = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ top: false, bottom: false, left: false, right: false });

  const measure = useCallback(() => {
    const el = viewport.current;
    if (!el) return;
    const next = {
      top: el.scrollTop > 1,
      bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 1,
      left: el.scrollLeft > 1,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
    };
    setEdges((p) =>
      p.top === next.top && p.bottom === next.bottom && p.left === next.left && p.right === next.right ? p : next,
    );
  }, []);

  useEffect(() => {
    const el = viewport.current;
    if (!el || !fade) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [fade, measure]);

  const len = typeof fade === "number" ? fade : 28;
  const v = orientation !== "horizontal";
  const h = orientation !== "vertical";
  const masks: string[] = [];
  if (fade && v)
    masks.push(
      `linear-gradient(to bottom, ${edges.top ? "transparent" : "#000"} 0, #000 ${len}px, #000 calc(100% - ${len}px), ${edges.bottom ? "transparent" : "#000"} 100%)`,
    );
  if (fade && h)
    masks.push(
      `linear-gradient(to right, ${edges.left ? "transparent" : "#000"} 0, #000 ${len}px, #000 calc(100% - ${len}px), ${edges.right ? "transparent" : "#000"} 100%)`,
    );
  const mask = masks.length ? masks.join(", ") : undefined;

  return (
    <ScrollAreaPrimitive.Root
      ref={ref}
      type={type}
      scrollHideDelay={scrollHideDelay}
      className={cn("relative overflow-hidden", className)}
      style={style}
    >
      <ScrollAreaPrimitive.Viewport
        ref={viewport}
        onScroll={fade ? measure : undefined}
        tabIndex={ariaLabel ? 0 : undefined}
        role={ariaLabel ? "region" : undefined}
        aria-label={ariaLabel}
        className={cn("size-full rounded-[inherit] -outline-offset-2", !h && "[&>div]:!block", viewportClassName)}
        style={{
          maxHeight,
          maskImage: mask,
          WebkitMaskImage: mask,
          maskComposite: masks.length > 1 ? "intersect" : undefined,
        }}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      {v && (
        <ScrollAreaPrimitive.Scrollbar forceMount orientation="vertical" className={bar}>
          <ScrollAreaPrimitive.Thumb className={thumb} />
        </ScrollAreaPrimitive.Scrollbar>
      )}
      {h && (
        <ScrollAreaPrimitive.Scrollbar forceMount orientation="horizontal" className={bar}>
          <ScrollAreaPrimitive.Thumb className={thumb} />
        </ScrollAreaPrimitive.Scrollbar>
      )}
      {v && h && <ScrollAreaPrimitive.Corner />}
    </ScrollAreaPrimitive.Root>
  );
});
