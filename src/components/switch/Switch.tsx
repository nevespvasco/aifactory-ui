import { forwardRef, useId, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";

export type SwitchSize = "sm" | "md";

export interface SwitchProps extends Omit<ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>, "children"> {
  /** Track size: sm 26x16, md 32x20. */
  size?: SwitchSize;
}

const trackSizes: Record<SwitchSize, string> = { sm: "h-4 w-[1.625rem]", md: "h-5 w-8" };
const thumbSizes: Record<SwitchSize, string> = {
  sm: "size-3 data-[state=checked]:translate-x-[0.625rem]",
  md: "size-4 data-[state=checked]:translate-x-3",
};

/** Accessible on/off switch (Radix `Switch`). */
export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { size = "md", className, ...props },
  ref,
) {
  return (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        "group/switch relative inline-flex shrink-0 cursor-pointer items-center rounded-full bg-[#2f2f32] p-0.5",
        "transition-colors duration-200 ease-out-quint hover:bg-[#38383c]",
        "data-[state=checked]:bg-solid data-[state=checked]:hover:bg-solid-hover",
        "disabled:cursor-not-allowed disabled:bg-raised disabled:hover:bg-raised",
        "disabled:data-[state=checked]:bg-[#6a6a6e]",
        trackSizes[size],
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "block rounded-full bg-[#f4f4f5] shadow-[0_1px_2px_rgb(0_0_0/0.4)] transition-[translate,background-color,scale] duration-200 ease-out-quint",
          "data-[state=checked]:bg-solid-fg group-active/switch:scale-90",
          "group-disabled/switch:bg-[#7c7c80] group-disabled/switch:shadow-none",
          thumbSizes[size],
        )}
      />
    </SwitchPrimitive.Root>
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
      className={cn("w-[25rem] max-w-full rounded-xl border border-line bg-sunken px-4 py-1 shadow-card", className)}
    >
      {items.map((item, i) => {
        const id = `${base}-${item.id}`;
        return (
          <div
            key={item.id}
            className={cn(
              "flex items-center justify-between gap-4 transition-[padding] duration-200 ease-out-quint",
              compact ? "py-2" : "py-[0.6875rem]",
              i > 0 && "border-t border-line",
            )}
          >
            <div className="min-w-0">
              <label
                id={`${id}-l`}
                htmlFor={id}
                className={cn(
                  "block cursor-pointer text-[0.8125rem] leading-5",
                  item.disabled ? "cursor-not-allowed text-subtle" : "text-fg",
                )}
              >
                {item.label}
              </label>
              {item.description && !compact ? (
                <p id={`${id}-d`} className={cn("text-xs leading-[1.125rem]", item.disabled ? "text-faint" : "text-subtle")}>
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
