/**
 * Pinch / wheel / drag / keyboard navigation of the orchestration canvas.
 *
 * - Trackpad pinch (Chrome, Firefox, Edge: a `wheel` event with `ctrlKey`), Ctrl or ⌘ + wheel, and Safari's
 *   `gesture*` events zoom around the cursor. Only those events are `preventDefault`ed, so the page never zooms.
 * - Plain wheel / two-finger scroll pans the canvas when `wheelPan` is on; otherwise it is left to the page.
 * - A drag on empty canvas pans; `+` `-` `0` and the arrow keys work on the focused canvas.
 *
 * The canvas layer is drawn with `transform: translate(pan) scale(zoom / 70)` (see the screen). To keep the point under
 * the cursor fixed, the layer's own bounding box is measured before and after the zoom is applied, so the maths does not
 * depend on the layer's transform origin or on the CSS `zoom` that `useFitScale` may add.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { flushSync } from "react-dom";

export interface Pan {
  x: number;
  y: number;
}

/** Zoom percentage at which the layer is drawn at its design size. */
export const BASE_ZOOM = 70;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface Options {
  zoom: number;
  setZoom: (z: number) => void;
  minZoom: number;
  maxZoom: number;
  pan: Pan;
  setPan: (p: Pan) => void;
  /** The CSS `zoom` the layer is drawn with (see `useFitScale`); pan values are in layer px. */
  fitRef: RefObject<number>;
  /** Plain wheel / two-finger scroll pans. */
  wheelPan: boolean;
  layerRef: RefObject<HTMLElement | null>;
  /** Called when the user starts moving the view by hand, so a running transition can be dropped. */
  onUserMove?: () => void;
}

interface SafariGestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

export function useCanvasGestures({ zoom, setZoom, minZoom, maxZoom, pan, setPan, fitRef, wheelPan, layerRef, onUserMove }: Options) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const latest = useRef({ zoom, pan, minZoom, maxZoom, wheelPan, setZoom, setPan, onUserMove });
  latest.current = { zoom, pan, minZoom, maxZoom, wheelPan, setZoom, setPan, onUserMove };
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; moved: number } | null>(null);
  /** True right after a drag that moved: the click that follows must not count as a click on the empty canvas. */
  const suppressClick = useRef(false);

  /** Screen px per layer px: the zoom of the ancestors (screens render inside a CSS `zoom`) times the layer's own fit zoom. */
  const screenPerPx = useRef(() => {
    const c = canvasRef.current;
    if (!c || c.clientWidth === 0) return fitRef.current || 1;
    return (c.getBoundingClientRect().width / c.clientWidth) * (fitRef.current || 1);
  }).current;

  /** Zooms to `next` percent keeping the point under (cx, cy) in place. */
  const zoomAround = useRef((next: number, cx: number, cy: number) => {
    const s = latest.current;
    const layer = layerRef.current;
    const target = clamp(next, s.minZoom, s.maxZoom);
    if (!layer || target === s.zoom) return;
    const r0 = layer.getBoundingClientRect();
    if (r0.width === 0 || r0.height === 0) {
      s.setZoom(target);
      return;
    }
    const fx = (cx - r0.left) / r0.width;
    const fy = (cy - r0.top) / r0.height;
    flushSync(() => latest.current.setZoom(target));
    const r1 = layer.getBoundingClientRect();
    const dx = cx - (r1.left + fx * r1.width);
    const dy = cy - (r1.top + fy * r1.height);
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
    const k = screenPerPx();
    const p = latest.current.pan;
    flushSync(() => latest.current.setPan({ x: p.x + dx / k, y: p.y + dy / k }));
  }).current;

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    let gestureStart = 0;

    const onWheel = (e: WheelEvent) => {
      const s = latest.current;
      const lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        s.onUserMove?.();
        const dy = e.deltaY * lines;
        // Pinch gestures send small fractional deltas, a wheel notch sends ~100.
        const k = Math.abs(dy) < 40 ? 0.012 : 0.002;
        zoomAround(s.zoom * Math.exp(-dy * k), e.clientX, e.clientY);
        return;
      }
      if (!s.wheelPan) return;
      e.preventDefault();
      s.onUserMove?.();
      const f = screenPerPx();
      const horizontal = e.shiftKey && e.deltaX === 0;
      const dx = (horizontal ? e.deltaY : e.deltaX) * lines;
      const dy = horizontal ? 0 : e.deltaY * lines;
      s.setPan({ x: s.pan.x - dx / f, y: s.pan.y - dy / f });
    };

    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureStart = latest.current.zoom;
      latest.current.onUserMove?.();
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as SafariGestureEvent;
      zoomAround(gestureStart * g.scale, g.clientX, g.clientY);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGestureChange);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
    };
  }, [fitRef, zoomAround, screenPerPx]);

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    // Touch keeps the page scroll; the canvas pans with the mouse, a pen, the wheel or the keys.
    if (e.button !== 0 || e.pointerType === "touch") return;
    // Cards, buttons and the floating toolbars keep their own pointer behaviour.
    if ((e.target as HTMLElement).closest("article, button, a, input, [data-no-pan]")) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    suppressClick.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.moved += Math.abs(dx) + Math.abs(dy);
    if (d.moved < 4) return;
    if (!dragging) {
      setDragging(true);
      latest.current.onUserMove?.();
    }
    d.x = e.clientX;
    d.y = e.clientY;
    const f = screenPerPx();
    const p = latest.current.pan;
    latest.current.setPan({ x: p.x + dx / f, y: p.y + dy / f });
  };
  const endDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    suppressClick.current = d.moved >= 4;
    drag.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    const s = latest.current;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const step = 48;
    const move = (dx: number, dy: number) => {
      e.preventDefault();
      s.onUserMove?.();
      const f = screenPerPx();
      s.setPan({ x: s.pan.x + dx / f, y: s.pan.y + dy / f });
    };
    switch (e.key) {
      case "+":
      case "=":
        e.preventDefault();
        zoomAround(s.zoom + 10, cx, cy);
        break;
      case "-":
      case "_":
        e.preventDefault();
        zoomAround(s.zoom - 10, cx, cy);
        break;
      case "0":
        e.preventDefault();
        s.setZoom(clamp(BASE_ZOOM, s.minZoom, s.maxZoom));
        s.setPan({ x: 0, y: 0 });
        break;
      case "ArrowLeft":
        move(step, 0);
        break;
      case "ArrowRight":
        move(-step, 0);
        break;
      case "ArrowUp":
        move(0, step);
        break;
      case "ArrowDown":
        move(0, -step);
        break;
    }
  };

  return {
    canvasRef,
    dragging,
    /** Whether the click that just ended a drag should be ignored. Reads and clears the flag. */
    consumeDragClick: () => {
      const v = suppressClick.current;
      suppressClick.current = false;
      return v;
    },
    handlers: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag, onKeyDown },
  };
}
