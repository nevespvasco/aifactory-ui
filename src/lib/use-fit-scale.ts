import { useLayoutEffect, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface UseFitScaleResult<T extends HTMLElement> {
  /** Attach to the element drawn at `designWidth`. Its parent (past any `display: contents` wrapper) is what gets measured. */
  ref: RefObject<T | null>;
  /** 1 while the parent is at least `designWidth` wide, else parent width / design width (never below `min`). */
  scale: number;
  /** `{ zoom: scale }` when shrinking, `undefined` otherwise, so the reference render is left untouched. */
  style: CSSProperties | undefined;
}

/**
 * Shrinks fixed-size artwork (illustrations, diagrams, motion) to fit a narrower parent instead of overflowing it.
 * Uses CSS `zoom` (like the screens do), so layout height shrinks with it and no wrapper element is needed.
 *
 *     const fit = useFitScale<HTMLDivElement>(720);
 *     <div ref={fit.ref} style={{ width: 720, ...fit.style }}>…</div>
 *
 * Never scales up. Only the parent's width is observed, so the element itself may be `shrink-0`.
 */
export function useFitScale<T extends HTMLElement = HTMLElement>(designWidth: number, options: { min?: number } = {}): UseFitScaleResult<T> {
  const { min = 0.2 } = options;
  const ref = useRef<T | null>(null);
  const [scale, setScale] = useState(1);
  useIsoLayoutEffect(() => {
    // A `display: contents` ancestor has no box (width 0): measure the first ancestor that does.
    let parent = ref.current?.parentElement ?? null;
    while (parent && getComputedStyle(parent).display === "contents") parent = parent.parentElement;
    if (!parent || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      // 1.5 px of tolerance: sub-pixel rounding under CSS zoom must not shrink an item that fits.
      setScale(w > 0 && w < designWidth - 1.5 ? Math.max(min, w / designWidth) : 1);
    });
    ro.observe(parent);
    return () => ro.disconnect();
  }, [designWidth, min]);
  return { ref, scale, style: scale < 1 ? { zoom: scale } : undefined };
}
