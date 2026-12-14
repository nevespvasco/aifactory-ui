import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface SegmentedControlOption {
  /** Value passed to `onValueChange`. */
  value: string;
  /** Visible label. */
  label: ReactNode;
  /** Glyph before the label. */
  icon?: ReactNode;
  /** Small chip after the label: a count ("3") or a note ("Save 20%"). */
  badge?: ReactNode;
  /** Chip colour. */
  badgeTone?: "neutral" | "info";
  /** Prevents choosing the option. */
  disabled?: boolean;
}

export type SegmentedControlVariant = "pills" | "track" | "underline";

export type SegmentedControlSize = "sm" | "md" | "lg";

export interface SegmentedControlProps {
  /** Segments, in order. */
  options: SegmentedControlOption[];
  /** `pills`: separate outlined buttons. `track`: joined segments on a shared track. `underline`: text tabs with a sliding rule. */
  variant?: SegmentedControlVariant;
  /** Controlled value. */
  value?: string;
  /** Initial value when uncontrolled; defaults to the first option. */
  defaultValue?: string;
  /** Called with the newly selected value. */
  onValueChange?: (value: string) => void;
  /**
   * Scale of the control (default `md`, today's size). Heights per variant: pills 24/28/32px, track 18/20/26px,
   * underline 30/34/40px. Use `lg` instead of wrapping the control in a CSS `zoom`.
   */
  size?: SegmentedControlSize;
  /** Self-playing demo: move the selection to the next option every N milliseconds. Stops on user interaction. */
  autoAdvance?: number;
  /** With `autoAdvance`: stop after this many automatic moves (default: keep cycling). */
  autoAdvanceSteps?: number;
  /** With `autoAdvance`: milliseconds before the first automatic move (default: `autoAdvance`). */
  autoAdvanceDelay?: number;
  /** Plays the entrance on mount: count badges rise in. */
  animateIn?: boolean;
  /** Disables the whole control. */
  disabled?: boolean;
  /** Accessible name of the group. */
  "aria-label"?: string;
  /** Id of a visible element that names the group (instead of `aria-label`). */
  "aria-labelledby"?: string;
  className?: string;
}

const sizeCls: Record<SegmentedControlVariant, Record<SegmentedControlSize, { root?: string; item: string; indicator?: string }>> = {
  pills: {
    sm: { root: "gap-1.5", item: "h-6 gap-1.5 rounded-[0.3125rem] px-2 text-[0.75rem] [&_svg]:size-3.5", indicator: "rounded-[0.3125rem]" },
    md: { root: "gap-2", item: "h-7 gap-1.5 rounded-[0.375rem] px-2.5 text-[0.8125rem] [&_svg]:size-3.5", indicator: "rounded-[0.375rem]" },
    lg: { root: "gap-2", item: "h-8 gap-2 rounded-lg px-3 text-[0.875rem] [&_svg]:size-4", indicator: "rounded-lg" },
  },
  track: {
    sm: { root: "rounded-[0.4375rem] p-0.5", item: "h-[1.125rem] gap-1 rounded-[0.3125rem] px-1.5 text-[0.6875rem] [&_svg]:size-3", indicator: "rounded-[0.3125rem]" },
    md: { root: "rounded-md p-0.5", item: "h-5 gap-[0.3125rem] rounded-[0.375rem] px-2 text-[0.75rem] leading-4 [&_svg]:size-3.5", indicator: "rounded-[0.375rem]" },
    lg: { root: "rounded-[0.625rem] p-[0.1875rem]", item: "h-[1.625rem] gap-2 rounded-[0.5rem] px-2.5 text-[0.9375rem] [&_svg]:size-4", indicator: "rounded-[0.5rem]" },
  },
  underline: {
    sm: { root: "gap-4", item: "h-[1.875rem] gap-1.5 px-0.5 text-[0.75rem] [&_svg]:size-3.5" },
    md: { root: "gap-5", item: "h-[2.125rem] gap-1.5 px-0.5 text-[0.8125rem] [&_svg]:size-3.5" },
    lg: { root: "gap-7", item: "h-10 gap-2 px-0.5 text-[0.9375rem] [&_svg]:size-4" },
  },
};

const indicatorCls: Record<SegmentedControlVariant, string> = {
  pills: "inset-y-0 bg-white/8 light:bg-raised",
  track:
    "inset-y-0.5 bg-hover [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)] light:bg-surface light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.05)]",
  underline: "bottom-0 h-[1.5px] rounded-[1.5px] bg-white/90 light:bg-fg",
};

const SLIDE = "cubic-bezier(0.25, 0.9, 0.3, 1)";

const tone = { on: "text-white/90 light:text-fg", off: "text-white/62 light:text-fg-soft" };

/** Indicator edges in px from the group's padding box; `dir` is the direction of the last move (0: placed, no animation). */
type Edges = { left: number; right: number; dir: number };

/** One-of-many switch with a selection indicator that slides between segments. */
export function SegmentedControl({
  options,
  variant = "pills",
  size = "md",
  value: valueProp,
  defaultValue,
  onValueChange,
  autoAdvance,
  autoAdvanceSteps,
  autoAdvanceDelay,
  animateIn,
  disabled,
  className,
  ...aria
}: SegmentedControlProps) {
  const [value, setValue] = useControllableState({
    value: valueProp,
    defaultValue: defaultValue ?? options[0]?.value ?? "",
    onChange: onValueChange,
  });
  const [touched, setTouched] = useState(false);
  const groupRef = useRef<HTMLDivElement>(null);
  const items = useRef(new Map<string, HTMLButtonElement>());
  const placed = useRef<string | null>(null);
  const [edges, setEdges] = useState<Edges | null>(null);

  useEffect(() => {
    if (!autoAdvance || touched || disabled) return;
    let n = 0;
    let t: ReturnType<typeof setTimeout>;
    const step = () => {
      setValue((cur) => {
        const enabled = options.filter((o) => !o.disabled);
        const i = enabled.findIndex((o) => o.value === cur);
        return enabled[(i + 1) % enabled.length]?.value ?? cur;
      });
      if (!autoAdvanceSteps || ++n < autoAdvanceSteps) t = setTimeout(step, autoAdvance);
    };
    t = setTimeout(step, autoAdvanceDelay ?? autoAdvance);
    return () => clearTimeout(t);
  }, [autoAdvance, autoAdvanceSteps, autoAdvanceDelay, touched, disabled, options, setValue]);

  useLayoutEffect(() => {
    const g = groupRef.current;
    if (!g) return;
    const measure = () => {
      const el = items.current.get(value);
      if (!el) return setEdges(null);
      const cs = getComputedStyle(el);
      const inL = variant === "underline" ? parseFloat(cs.paddingLeft) || 0 : 0;
      const inR = variant === "underline" ? parseFloat(cs.paddingRight) || 0 : 0;
      const left = el.offsetLeft + inL;
      const right = g.clientWidth - el.offsetLeft - el.offsetWidth + inR;
      setEdges((prev) => {
        const moved = placed.current !== null && placed.current !== value;
        const dir = moved && prev ? Math.sign(left - prev.left) : (prev?.dir ?? 0);
        if (prev && prev.left === left && prev.right === right && prev.dir === dir) return prev;
        return { left, right, dir };
      });
      placed.current = value;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(g);
    items.current.forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [value, variant, size, options]);

  const select = (v: string) => {
    if (!v) return;
    setTouched(true);
    setValue(v);
  };

  const sz = sizeCls[variant][size];
  const enabled = options.filter((o) => !o.disabled);
  const tabStop = enabled.some((o) => o.value === value) ? value : enabled[0]?.value;
  const indicatorStyle: CSSProperties | undefined = edges
    ? {
        left: edges.left,
        right: edges.right,
        transition:
          edges.dir === 0
            ? "none"
            : edges.dir > 0
              ? `left 0.22s ${SLIDE}, right 0.16s ${SLIDE}`
              : `left 0.16s ${SLIDE}, right 0.22s ${SLIDE}`,
      }
    : undefined;

  const group = (
    <RadioGroup.Root
      ref={groupRef}
      value={value}
      onValueChange={select}
      disabled={disabled}
      orientation="horizontal"
      tabIndex={-1}
      data-variant={variant}
      className={cn(
        "relative inline-flex items-center @max-[24rem]:max-w-full @max-[24rem]:overflow-x-auto",
        variant === "track" && "bg-white/5 light:bg-black/[0.04]",
        sz.root,
        variant !== "underline" && disabled && "opacity-45",
        variant !== "underline" && className,
      )}
      {...aria}
    >
      {edges && <span aria-hidden className={cn("pointer-events-none absolute", indicatorCls[variant], sz.indicator)} style={indicatorStyle} />}
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <RadioGroup.Item
            key={o.value}
            ref={(el) => {
              if (el) items.current.set(o.value, el);
              else items.current.delete(o.value);
            }}
            value={o.value}
            disabled={o.disabled}
            tabIndex={o.value === tabStop ? 0 : -1}
            className={cn(
              "group relative inline-flex shrink-0 cursor-pointer select-none items-center whitespace-nowrap font-medium outline-offset-2",
              "transition-[color,background-color] duration-[90ms] ease-std disabled:pointer-events-none disabled:opacity-45",
              "[&_svg]:shrink-0 [&_svg]:stroke-[1.5]",
              selected ? tone.on : tone.off,
              variant === "pills" && "[box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.08)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.06)]",
              variant !== "underline" && !selected && "hover:bg-white/4",
              variant === "underline" && !selected && "hover:text-white/80 light:hover:text-fg-soft",
              sz.item,
            )}
          >
            <span
              className={cn(
                "relative inline-flex items-center gap-[inherit] transition-[color] duration-[90ms] ease-std",
                selected ? tone.on : cn(tone.off, variant === "underline" && "group-hover:text-white/80 light:group-hover:text-fg-soft"),
              )}
            >
              {o.icon && (
                <span
                  className={cn(
                    "inline-flex transition-[color] duration-[90ms] ease-std",
                    selected ? tone.on : variant === "track" ? "text-white/46 light:text-muted" : tone.off,
                  )}
                >
                  {o.icon}
                </span>
              )}
              <span>{o.label}</span>
              {o.badge != null && (
                <span
                  className={cn(
                    "relative inline-flex items-center rounded-[0.3125rem] text-[0.6875rem] font-medium",
                    o.badgeTone === "info"
                      ? "h-[1.125rem] bg-[#232c3e] px-1.5 text-[#4fb0fe] light:bg-[rgb(0_96_226/0.08)] light:text-[rgb(0_96_226/0.765)]"
                      : selected
                        ? "h-4 min-w-4 justify-center bg-hover px-1 tabular-nums text-white/90 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08)] light:bg-black/[0.08] light:text-fg"
                        : "h-4 min-w-4 justify-center bg-white/8 px-1 tabular-nums text-white/62 light:bg-black/[0.06] light:text-fg-soft",
                    animateIn &&
                      o.badgeTone !== "info" &&
                      "animate-[ui-in_0.2s_cubic-bezier(0.25,0.9,0.3,1)_both] [--in-blur:2px] [--in-y:2px]",
                  )}
                >
                  {o.badge}
                </span>
              )}
            </span>
          </RadioGroup.Item>
        );
      })}
    </RadioGroup.Root>
  );

  if (variant !== "underline") return group;
  return (
    <div
      className={cn(
        "inline-flex max-w-full [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.08)] light:[box-shadow:inset_0_-0.5px_0_0_rgb(0_0_0/0.06)]",
        disabled && "opacity-45",
        className,
      )}
    >
      {group}
    </div>
  );
}
