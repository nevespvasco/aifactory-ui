import {
  Children,
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ResizableDirection = "horizontal" | "vertical";

export interface ResizableProps extends Omit<HTMLAttributes<HTMLDivElement>, "onChange"> {
  /** Layout axis. `horizontal` puts panels side by side, `vertical` stacks them. */
  direction?: ResizableDirection;
  /** Panels and handles, in order: Panel, Handle, Panel, ... */
  children: ReactNode;
  /** Called with the panel sizes (percent, summing to 100) when a drag ends or a key moves a handle. */
  onLayout?: (sizes: number[]) => void;
  /** Panel sizes in percent, in panel order (controlled). Wins over the panels' own `size`. */
  sizes?: number[];
  /** Initial panel sizes when uncontrolled; defaults to each panel's `defaultSize`. */
  defaultSizes?: number[];
  /** Called with the next sizes on every change, including each step of a drag. Pair with `sizes` to control the layout. */
  onSizesChange?: (sizes: number[]) => void;
  /** Percent moved by one arrow-key press on a handle. */
  keyboardStep?: number;
}

export interface ResizablePanelProps extends HTMLAttributes<HTMLDivElement> {
  /** Controlled size in percent of the group; set it on every panel you want to drive. Unset panels share the remaining space equally. */
  size?: number;
  /** Initial size in percent of the group. Unset panels share the remaining space equally. */
  defaultSize?: number;
  /** Minimum size in percent. */
  minSize?: number;
  /** Maximum size in percent. */
  maxSize?: number;
}

export interface ResizableHandleProps extends HTMLAttributes<HTMLDivElement> {
  /** Show a grip pill centred on the divider. */
  withGrip?: boolean;
  /** Disables dragging and keyboard resizing. */
  disabled?: boolean;
}

interface Ctx {
  direction: ResizableDirection;
  sizes: number[];
  bounds: { min: number; max: number }[];
  resize: (handleIndex: number, deltaPct: number, base?: number[]) => void;
  getSizes: () => number[];
  containerRef: React.RefObject<HTMLDivElement | null>;
  step: number;
  commit: () => void;
}

const GroupContext = createContext<Ctx | null>(null);
const IndexContext = createContext(0);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function resolveSizes(panels: ReactElement<ResizablePanelProps>[], pick: (p: ResizablePanelProps) => number | undefined): number[] {
  const given = panels.map((p) => pick(p.props));
  const used = given.reduce<number>((a, s) => a + (s ?? 0), 0);
  const free = given.filter((s) => s === undefined).length;
  return given.map((s) => s ?? (free ? Math.max(0, 100 - used) / free : 0));
}

/** A group of panels separated by draggable, keyboard-accessible handles. */
export const Resizable = forwardRef<HTMLDivElement, ResizableProps>(function Resizable(
  { direction = "horizontal", children, onLayout, sizes: sizesProp, defaultSizes, onSizesChange, keyboardStep = 5, className, ...props },
  ref,
) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<
    ResizablePanelProps & ResizableHandleProps
  >[];
  const panels = items.filter((c) => c.type === ResizablePanel) as ReactElement<ResizablePanelProps>[];
  const panelSized = panels.some((p) => p.props.size !== undefined);
  const [sizes, setSizes] = useControllableState<number[]>({
    value: sizesProp ?? (panelSized ? resolveSizes(panels, (p) => p.size) : undefined),
    defaultValue: defaultSizes ?? resolveSizes(panels, (p) => p.defaultSize),
    onChange: onSizesChange,
  });
  const sizesRef = useRef(sizes);
  sizesRef.current = sizes;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onLayoutRef = useRef(onLayout);
  onLayoutRef.current = onLayout;

  const bounds = panels.map((p) => ({ min: p.props.minSize ?? 0, max: p.props.maxSize ?? 100 }));
  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;

  const resize = useCallback((i: number, delta: number, base?: number[]) => {
    const start = base ?? sizesRef.current;
    const b = boundsRef.current;
    const pair = start[i]! + start[i + 1]!;
    const lo = Math.max(b[i]!.min, pair - b[i + 1]!.max);
    const hi = Math.min(b[i]!.max, pair - b[i + 1]!.min);
    const a = clamp(start[i]! + delta, lo, hi);
    const next = start.slice();
    next[i] = a;
    next[i + 1] = pair - a;
    sizesRef.current = next;
    setSizes(next);
  }, []);

  const commit = useCallback(() => onLayoutRef.current?.(sizesRef.current), []);
  const getSizes = useCallback(() => sizesRef.current, []);

  const ctx = useMemo<Ctx>(
    () => ({ direction, sizes, bounds, resize, getSizes, containerRef, step: keyboardStep, commit }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [direction, sizes, resize, getSizes, keyboardStep, commit, JSON.stringify(bounds)],
  );

  let pi = 0;
  let hi = 0;
  const rendered = items.map((el) => {
    if (el.type === ResizablePanel) {
      const idx = pi++;
      return (
        <IndexContext.Provider key={el.key ?? `p${idx}`} value={idx}>
          {el}
        </IndexContext.Provider>
      );
    }
    const idx = hi++;
    return (
      <IndexContext.Provider key={el.key ?? `h${idx}`} value={idx}>
        {cloneElement(el)}
      </IndexContext.Provider>
    );
  });

  return (
    <GroupContext.Provider value={ctx}>
      <div
        ref={(node) => {
          containerRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        data-direction={direction}
        className={cn("flex size-full overflow-hidden", direction === "vertical" && "flex-col", className)}
        {...props}
      >
        {rendered}
      </div>
    </GroupContext.Provider>
  );
});

/** A resizable region. Place between handles inside `Resizable`. */
export const ResizablePanel = forwardRef<HTMLDivElement, ResizablePanelProps>(function ResizablePanel(
  { size: _s, defaultSize: _d, minSize: _mi, maxSize: _ma, className, style, ...props },
  ref,
) {
  const ctx = useContext(GroupContext);
  const index = useContext(IndexContext);
  const size = ctx?.sizes[index] ?? 0;
  return (
    <div
      ref={ref}
      data-panel=""
      style={{ flex: `${size} 1 0%`, ...style }}
      className={cn("min-h-0 min-w-0 overflow-hidden", className)}
      {...props}
    />
  );
});

/** Draggable divider between two panels. Supports pointer and arrow/Home/End keys. */
export const ResizableHandle = forwardRef<HTMLDivElement, ResizableHandleProps>(function ResizableHandle(
  { withGrip = false, disabled, className, ...props },
  ref,
) {
  const ctx = useContext(GroupContext)!;
  const index = useContext(IndexContext);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ pos: number; base: number[]; total: number } | null>(null);
  const horizontal = ctx.direction === "horizontal";
  const now = ctx.sizes[index] ?? 0;
  const b = ctx.bounds[index];
  const b2 = ctx.bounds[index + 1];
  const pair = now + (ctx.sizes[index + 1] ?? 0);
  const min = Math.max(b?.min ?? 0, pair - (b2?.max ?? 100));
  const max = Math.min(b?.max ?? 100, pair - (b2?.min ?? 0));

  useEffect(() => {
    if (!dragging) return;
    const prev = document.body.style.cursor;
    document.body.style.cursor = horizontal ? "col-resize" : "row-resize";
    return () => {
      document.body.style.cursor = prev;
    };
  }, [dragging, horizontal]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    const rect = ctx.containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      pos: horizontal ? e.clientX : e.clientY,
      base: ctx.getSizes(),
      total: horizontal ? rect.width : rect.height,
    };
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.total === 0) return;
    const delta = ((horizontal ? e.clientX : e.clientY) - d.pos) / d.total * 100;
    ctx.resize(index, delta, d.base);
  };
  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    ctx.commit();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const dec = horizontal ? "ArrowLeft" : "ArrowUp";
    const inc = horizontal ? "ArrowRight" : "ArrowDown";
    let delta: number | null = null;
    if (e.key === dec) delta = -ctx.step;
    else if (e.key === inc) delta = ctx.step;
    else if (e.key === "Home") delta = min - now;
    else if (e.key === "End") delta = max - now;
    if (delta === null) return;
    e.preventDefault();
    ctx.resize(index, delta);
    ctx.commit();
  };

  return (
    <div
      ref={ref}
      role="separator"
      tabIndex={disabled ? -1 : 0}
      aria-orientation={horizontal ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(now)}
      aria-valuemin={Math.round(min)}
      aria-valuemax={Math.round(max)}
      aria-disabled={disabled || undefined}
      data-dragging={dragging || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={onKeyDown}
      className={cn(
        "group/handle relative z-10 shrink-0 touch-none select-none border-solid border-white/8 outline-none",
        "transition-[border-color] duration-150 ease-[ease]",
        "hover:border-white/30 hover:[transition-delay:120ms] focus-visible:border-white/30 data-[dragging]:border-white/30 active:[transition-delay:0ms] data-[dragging]:[transition-delay:0ms]",
        horizontal ? "w-px cursor-col-resize border-l" : "h-px cursor-row-resize border-t",
        disabled && "pointer-events-none opacity-45",
        className,
      )}
      {...props}
    >
      {/* Wider invisible hit area */}
      <span aria-hidden className={cn("absolute", horizontal ? "-inset-x-1.5 inset-y-0" : "inset-x-0 -inset-y-1.5")} />
      {withGrip && (
        <span
          aria-hidden
          className={cn(
            "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[999px] bg-[#1f1f22] light:bg-[#fff]",
            "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.06)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.06)]",
            horizontal ? "h-6 w-1.5" : "h-1.5 w-6",
          )}
        />
      )}
    </div>
  );
});
