import { forwardRef, useId, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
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
        "rounded-[10px] bg-surface p-4 text-fg ring-card transition-[background-color,box-shadow]",
        interactive && "cursor-pointer hover:bg-hover",
        selected && "bg-raised ring-card-strong",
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
        <span className="grid size-10 shrink-0 place-items-center rounded-[8px] bg-white/6 text-fg-soft [&_svg]:size-[1.125rem]">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[0.8125rem] font-medium leading-5 text-white">{title}</h3>
        {description && <p className="mt-0.5 truncate text-[0.8125rem] leading-5 text-fg-soft">{description}</p>}
      </div>
      {action && <div className="-mr-1.5 -mt-1 shrink-0">{action}</div>}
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
      className={cn("mt-3 grid gap-3", className)}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, ...style }}
      {...props}
    >
      {items.map((s) => (
        <div key={s.label} className="min-w-0">
          <dt className="truncate text-[0.75rem] leading-4 text-subtle">{s.label}</dt>
          <dd className="mt-0.5 truncate text-[0.9375rem] leading-5 text-fg tabular-nums">{s.value}</dd>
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
    <div className={cn("mt-3.5 flex min-h-7 items-center justify-between gap-3", className)} {...props}>
      <p className="min-w-0 truncate text-[0.75rem] leading-4 text-fg-soft">{children}</p>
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
  const uid = useId();
  return (
    <div className={cn("flex flex-wrap gap-x-2", className)}>
      {label && <p className="mb-2 w-full text-[0.625rem] font-medium uppercase leading-4 tracking-[0.05em] text-fg-soft">{label}</p>}
      <RadioGroup.Root
        asChild
        aria-label={label}
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        disabled={disabled}
        orientation="horizontal"
      >
        <ul className="contents">
          {options.map((o) => (
            <li
              key={o.value}
              role="presentation"
              className="relative min-w-0 flex-1 basis-0 rounded-[10px] bg-surface p-4 text-left ring-card transition-[background-color,box-shadow] duration-[160ms] hover:ring-card-strong has-[[data-state=checked]]:bg-raised has-[[data-state=checked]]:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.4)] has-[:disabled]:opacity-45"
            >
              <RadioGroup.Item
                value={o.value}
                disabled={o.disabled}
                aria-describedby={o.description ? `${uid}-${o.value}` : undefined}
                className="block max-w-full truncate text-left text-[0.8125rem] font-medium leading-5 text-white after:absolute after:inset-0 after:rounded-[10px] after:content-['']"
              >
                {o.title}
              </RadioGroup.Item>
              {o.description && (
                <p id={`${uid}-${o.value}`} className="mt-0.5 truncate text-[0.8125rem] leading-5 text-fg-soft">
                  {o.description}
                </p>
              )}
            </li>
          ))}
        </ul>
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
export function PulseGlyph({ color = "rgb(77 141 255 / 0.85)", paused, pattern = H, className }: PulseGlyphProps) {
  return (
    <span aria-hidden className={cn("grid grid-cols-3 gap-[1.5px]", className)}>
      {pattern.map((on, i) => (
        <i
          key={i}
          className={cn("size-[3px] rounded-[1px]", on && !paused && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
          style={
            {
              background: on ? color : "transparent",
              animationDelay: on && !paused ? `${((i % 3) + Math.floor(i / 3)) * 0.12}s` : undefined,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
