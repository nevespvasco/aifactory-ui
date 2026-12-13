import { forwardRef, useId, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type SwitchSize = "sm" | "md";

export interface SwitchProps extends Omit<ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>, "children"> {
  /** Track size: sm 26x16, md 32x20. */
  size?: SwitchSize;
}

const trackSizes: Record<SwitchSize, string> = { sm: "h-4 w-[1.625rem]", md: "h-5 w-8" };
const thumbSizes: Record<SwitchSize, string> = {
  sm: "size-3 group-data-[state=checked]/switch:translate-x-[0.625rem]",
  md: "size-4 group-data-[state=checked]/switch:[transform:translateX(0.75rem)]",
};

/**
 * Accessible on/off switch (Radix `Switch`). The painted track and thumb are spans; the Radix button sits over them,
 * transparent, 6px larger than the track on every side. `className` and `style` go to the track, which carries
 * `data-state` and `data-disabled` and whose `> span` is the thumb.
 */
export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { size = "md", className, style, checked: checkedProp, defaultChecked, onCheckedChange, disabled, ...props },
  ref,
) {
  const [checked, setChecked] = useControllableState({
    value: checkedProp,
    defaultValue: defaultChecked ?? false,
    onChange: onCheckedChange,
  });
  return (
    <span
      data-state={checked ? "checked" : "unchecked"}
      data-disabled={disabled ? "" : undefined}
      style={style}
      className={cn(
        "group/switch relative inline-flex shrink-0 items-center rounded-[999px] bg-white/16 p-0.5",
        "transition-[background-color] duration-200 ease-std hover:bg-white/22",
        "data-[state=checked]:bg-white/90 data-[state=checked]:hover:bg-white/80",
        "data-[disabled]:opacity-50 data-[disabled]:hover:bg-white/16 data-[disabled]:data-[state=checked]:hover:bg-white/90",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
        "light:bg-hover light:hover:bg-line-strong light:data-[state=checked]:bg-solid",
        "light:data-[state=checked]:hover:bg-solid-hover",
        trackSizes[size],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none block rounded-[999px] bg-white",
          "[box-shadow:0_1px_2px_rgb(0_0_0/0.18),0_0_0_0.5px_rgb(0_0_0/0.04)] group-data-[state=checked]/switch:[box-shadow:none]",
          "transition-transform duration-[260ms] ease-out-quint",
          "group-data-[state=checked]/switch:bg-[#161618]",
          "light:bg-fg light:group-data-[state=checked]/switch:bg-solid-fg",
          thumbSizes[size],
        )}
      />
      <SwitchPrimitive.Root
        ref={ref}
        checked={checked}
        onCheckedChange={setChecked}
        disabled={disabled}
        className="absolute -inset-1.5 cursor-pointer rounded-[999px] opacity-0 outline-none disabled:cursor-not-allowed"
        {...props}
      />
    </span>
  );
});

export interface SwitchFieldProps extends SwitchProps {
  /** Text label rendered next to the switch. */
  label: ReactNode;
}

/** A switch with an inline label on its right. */
export function SwitchField({ label, id, className, size = "sm", ...props }: SwitchFieldProps) {
  const auto = useId();
  const switchId = id ?? auto;
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <Switch id={switchId} size={size} {...props} />
      <label
        htmlFor={switchId}
        className={cn("cursor-pointer select-none text-[0.8125rem] text-fg", props.disabled && "cursor-not-allowed text-subtle")}
      >
        {label}
      </label>
    </div>
  );
}

export interface SwitchListItem {
  /** Stable id, reported by `onCheckedChange`. */
  id: string;
  /** Row title. */
  label: ReactNode;
  /** Secondary line under the title. */
  description?: ReactNode;
  /** Initial state (uncontrolled) or current state (when `values` is passed). */
  checked?: boolean;
  /** Dims the row and blocks interaction. */
  disabled?: boolean;
}

export interface SwitchListProps {
  /** Rows to render. */
  items: SwitchListItem[];
  /** Controlled state keyed by item id. Omit to let the list manage its own state. */
  values?: Record<string, boolean>;
  /** Called when a row is toggled. */
  onCheckedChange?: (id: string, checked: boolean) => void;
  /** Tighter rows without descriptions. */
  compact?: boolean;
  /** Accessible name for the group. */
  "aria-label"?: string;
  className?: string;
}

/** Settings card: one labelled switch per row, separated by hairlines. */
export function SwitchList({ items, values, onCheckedChange, compact, className, ...props }: SwitchListProps) {
  const base = useId();
  const [inner, setInner] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((i) => [i.id, !!i.checked])),
  );
  const state = values ?? inner;
  return (
    <div
      role="group"
      aria-label={props["aria-label"]}
      className={cn(
        "w-[25rem] max-w-full rounded-lg bg-sunken px-4 py-1",
        "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)]",
        "light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.08)]",
        className,
      )}
    >
      {items.map((item, i) => {
        const id = `${base}-${item.id}`;
        return (
          <div
            key={item.id}
            className={cn(
              "flex items-start justify-between gap-4 transition-[padding] duration-200 ease-out-quint",
              compact ? "py-2" : "py-3",
              i > 0 && "shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)] light:shadow-[inset_0_0.5px_0_0_rgb(0_0_0/0.08)]",
            )}
          >
            <div className={cn("min-w-0", item.disabled && "opacity-50")}>
              <label
                id={`${id}-l`}
                htmlFor={id}
                className={cn(
                  "block cursor-pointer text-[0.8125rem] leading-5",
                  item.disabled ? "cursor-not-allowed text-fg" : "text-fg",
                )}
              >
                {item.label}
              </label>
              {item.description && !compact ? (
                <p id={`${id}-d`} className="text-xs leading-4 text-fg/50 light:text-subtle">
                  {item.description}
                </p>
              ) : null}
            </div>
            <Switch
              id={id}
              aria-describedby={item.description && !compact ? `${id}-d` : undefined}
              checked={state[item.id] ?? false}
              disabled={item.disabled}
              onCheckedChange={(c) => {
                if (!values) setInner((s) => ({ ...s, [item.id]: c }));
                onCheckedChange?.(item.id, c);
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
