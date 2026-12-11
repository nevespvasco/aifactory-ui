import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** The element to render (default `div`): `section` for a titled region, `li` inside a list. */
  as?: "div" | "section" | "article" | "aside" | "li";
  /** Adds hover feedback for clickable cards. */
  interactive?: boolean;
  /** Raised, selected appearance. */
  selected?: boolean;
}

/** Surface container. Compose with `CardHeader`, `CardStats` and `CardFooter`. */
export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { as = "div", interactive, selected, className, ...props },
  ref,
) {
  // One element type for the checker: every allowed tag takes the same attributes.
  const Tag = as as "div";
  return (
    <Tag
      ref={ref}
      data-selected={selected || undefined}
      className={cn(
        "rounded-xl border border-line bg-surface p-4 text-fg transition-[background-color,border-color] duration-150 ease-out-quint",
        interactive && "cursor-pointer hover:bg-hover",
        selected && "border-line-strong bg-raised",
        className,
      )}
      {...props}
    />
  );
});

export interface CardHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Icon shown in the 40px tile. */
  icon?: ReactNode;
  /** Card title. */
  title: ReactNode;
  /** Secondary line under the title. */
  description?: ReactNode;
  /** Trailing action, e.g. an overflow menu button. */
  action?: ReactNode;
}

export function CardHeader({ icon, title, description, action, className, ...props }: CardHeaderProps) {
  return (
    <div className={cn("flex items-start gap-3", className)} {...props}>
      {icon && (
        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-raised text-fg-soft [&_svg]:size-[1.125rem]">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1 pt-px">
        <h3 className="truncate text-[0.8125rem] font-medium leading-[1.1875rem] text-fg">{title}</h3>
        {description && <p className="mt-[0.1875rem] truncate text-[0.8125rem] leading-[1.1875rem] text-muted">{description}</p>}
      </div>
      {action && <div className="-mr-1 -mt-0.5 shrink-0">{action}</div>}
    </div>
  );
}

export interface CardStat {
  /** Small caption. */
  label: string;
  /** Value. */
  value: ReactNode;
}

export interface CardStatsProps extends HTMLAttributes<HTMLDListElement> {
  /** Stats laid out in equal columns. */
  items: CardStat[];
}

export function CardStats({ items, className, style, ...props }: CardStatsProps) {
  return (
    <dl
      className={cn("mt-2.5 grid gap-2", className)}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, ...style }}
      {...props}
    >
      {items.map((s) => (
        <div key={s.label} className="min-w-0">
          <dt className="truncate text-[0.75rem] leading-4 text-muted">{s.label}</dt>
          <dd className="mt-1 truncate text-[0.90625rem] leading-5 text-fg tabular-nums">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  /** Trailing action(s). */
  action?: ReactNode;
}

export function CardFooter({ action, className, children, ...props }: CardFooterProps) {
  return (
    <div className={cn("mt-3 flex min-h-7 items-center justify-between gap-3", className)} {...props}>
      <p className="min-w-0 truncate text-[0.75rem] leading-4 text-muted">{children}</p>
      {action}
    </div>
  );
}

export interface CardOption {
  /** Option value. */
  value: string;
  /** Title. */
  title: string;
  /** Supporting line. */
  description?: string;
  /** Disables the option. */
  disabled?: boolean;
}

export interface CardOptionGroupProps {
  /** Uppercase group label. */
  label?: string;
  /** Options, rendered as equal-width selectable cards. */
  options: CardOption[];
  /** Selected value (controlled). */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  /** Fired when the selection changes. */
  onValueChange?: (value: string) => void;
  /** Disables every option. */
  disabled?: boolean;
  className?: string;
}

/** Radio group of selectable cards. */
export function CardOptionGroup({ label, options, value, defaultValue, onValueChange, disabled, className }: CardOptionGroupProps) {
  return (
    <div className={className}>
      {label && <p className="mb-2 text-[0.625rem] font-medium uppercase leading-4 tracking-[0.05em] text-muted">{label}</p>}
      <RadioGroup.Root
        aria-label={label}
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        disabled={disabled}
        orientation="horizontal"
        className="flex gap-2"
      >
        {options.map((o) => (
          <RadioGroup.Item
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 pb-[0.9375rem] pt-[0.9375rem] text-left transition-[background-color,border-color,transform] duration-200 ease-out-quint hover:bg-hover active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45 data-[state=checked]:border-line-strong data-[state=checked]:bg-raised"
          >
            <span className="block truncate text-[0.8125rem] font-medium leading-[1.1875rem] text-fg">{o.title}</span>
            {o.description && <span className="mt-[0.1875rem] block truncate text-[0.8125rem] leading-[1.1875rem] text-muted">{o.description}</span>}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}

export interface PulseGlyphProps {
  /** Dot colour. */
  color?: string;
  /** Stops the wave (all dots lit). */
  paused?: boolean;
  /** 3x3 mask of lit cells, row by row. Defaults to an "H" shape. */
  pattern?: boolean[];
  className?: string;
}

const H = [true, false, true, true, true, true, true, false, true];

/** Animated dot-matrix activity glyph used as a "running" icon. */
export function PulseGlyph({ color = "#4f7fe0", paused, pattern = H, className }: PulseGlyphProps) {
  return (
    <span aria-hidden className={cn("grid grid-cols-3 gap-[1.5px]", className)}>
      <style>{"@keyframes card-pulse-dot{0%,100%{opacity:1}50%{opacity:.14}}"}</style>
      {pattern.map((on, i) => (
        <span
          key={i}
          className="size-[0.1875rem] rounded-[0.5px]"
          style={
            {
              background: on ? color : "transparent",
              animationName: on && !paused ? "card-pulse-dot" : undefined,
              animationDuration: on && !paused ? "1.4s" : undefined,
              animationTimingFunction: on && !paused ? "ease-in-out" : undefined,
              animationIterationCount: on && !paused ? "infinite" : undefined,
              animationDelay: `${-(((i % 3) * 0.17 + Math.floor(i / 3) * 0.29) % 1.4)}s`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
