import type { ReactNode } from "react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";

export interface ToggleGroupItem {
  /** Value reported by `onValueChange`. */
  value: string;
  /** Visible label. Omit for icon-only items (then set `ariaLabel`). */
  label?: ReactNode;
  /** Icon rendered before the label, or alone. */
  icon?: ReactNode;
  /** Accessible name for icon-only items. */
  ariaLabel?: string;
  /** Blocks interaction for this item. */
  disabled?: boolean;
}

interface ToggleGroupBaseProps {
  /** Items to render. */
  items: ToggleGroupItem[];
  /** `pills`: separate bordered buttons. `toolbar`: icon buttons joined in one tray. */
  variant?: "pills" | "toolbar";
  /** Pill height: sm 24px, md 28px. */
  size?: "sm" | "md";
  /** Blocks interaction for the whole group. */
  disabled?: boolean;
  /** Accessible name for the group. */
  "aria-label"?: string;
  /** Id of the element labelling the group. */
  "aria-labelledby"?: string;
  className?: string;
}

export interface ToggleGroupMultipleProps extends ToggleGroupBaseProps {
  /** Any number of items can be pressed. */
  type: "multiple";
  /** Controlled pressed values. */
  value?: string[];
  /** Initially pressed values (uncontrolled). */
  defaultValue?: string[];
  /** Called with the new pressed values. */
  onValueChange?: (value: string[]) => void;
}

export interface ToggleGroupSingleProps extends ToggleGroupBaseProps {
  /** One item at most; pressing the active item again clears it. */
  type: "single";
  /** Controlled pressed value ("" for none). */
  value?: string;
  /** Initially pressed value (uncontrolled). */
  defaultValue?: string;
  /** Called with the new pressed value ("" when cleared). */
  onValueChange?: (value: string) => void;
}

export type ToggleGroupProps = ToggleGroupMultipleProps | ToggleGroupSingleProps;

const pill =
  "inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-line font-medium text-muted " +
  "transition-[background-color,color,border-color,transform] duration-150 ease-out-quint " +
  "hover:bg-raised/60 hover:text-fg-soft active:scale-[0.97] " +
  "data-[state=on]:bg-raised data-[state=on]:text-fg " +
  "disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-3.5 [&_svg]:stroke-[1.75]";

const pillSizes = { sm: "h-6 px-[0.4375rem] text-xs", md: "h-7 px-[0.5625rem] text-[0.8125rem]" };

const tool =
  "inline-flex h-[1.1875rem] w-5 items-center justify-center rounded-[0.375rem] border border-transparent text-muted " +
  "transition-[background-color,color,border-color] duration-150 ease-out-quint hover:text-fg " +
  "data-[state=on]:border-line data-[state=on]:bg-surface data-[state=on]:text-fg " +
  "disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-3.5 [&_svg]:stroke-[1.75]";

/** A set of two-state buttons (Radix `ToggleGroup`): roving focus, arrow keys, `aria-pressed`. */
export function ToggleGroup({ items, variant = "pills", size = "md", className, ...props }: ToggleGroupProps) {
  const children = items.map((item) => (
    <ToggleGroupPrimitive.Item
      key={item.value}
      value={item.value}
      disabled={item.disabled}
      aria-label={item.ariaLabel}
      className={variant === "toolbar" ? tool : cn(pill, pillSizes[size])}
    >
      {item.icon}
      {item.label}
    </ToggleGroupPrimitive.Item>
  ));
  const cls = cn(
    "inline-flex items-center",
    variant === "toolbar" ? "gap-0 rounded-md bg-raised p-0.5" : size === "sm" ? "gap-1.5" : "gap-2",
    className,
  );
  return props.type === "multiple" ? (
    <ToggleGroupPrimitive.Root {...props} className={cls}>
      {children}
    </ToggleGroupPrimitive.Root>
  ) : (
    <ToggleGroupPrimitive.Root {...props} className={cls}>
      {children}
    </ToggleGroupPrimitive.Root>
  );
}
