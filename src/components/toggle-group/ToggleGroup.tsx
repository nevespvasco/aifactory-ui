import type { ReactNode } from "react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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

const motion =
  "[transition:color_0.09s_ease,background-color_0.09s_ease,opacity_0.09s_ease,transform_0.16s_cubic-bezier(0.25,0.9,0.3,1)]";

const pill =
  "group inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] font-medium text-white/62 ring-inset-soft " +
  `${motion} data-[state=off]:hover:bg-white/4 data-[state=off]:hover:text-fg active:scale-[0.97] data-[state=on]:text-fg ` +
  "disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-3.5 [&_svg]:stroke-[1.75]";

const pillSizes = { sm: "h-6 px-2 text-xs", md: "h-7 px-2.5 text-[0.8125rem]" };

const tool =
  "group inline-flex size-5 items-center justify-center rounded-[6px] text-white/62 " +
  `${motion} data-[state=off]:hover:text-fg ` +
  "disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-3.5 [&_svg]:stroke-[1.75]";

/** A set of two-state buttons (Radix `ToggleGroup`): roving focus, arrow keys, `aria-pressed`. */
export function ToggleGroup({ items, variant = "pills", size = "md", className, ...props }: ToggleGroupProps) {
  const [current, setCurrent] = useControllableState<string | string[]>({
    value: props.value,
    defaultValue: props.defaultValue ?? (props.type === "multiple" ? [] : ""),
    onChange: props.onValueChange as ((value: string | string[]) => void) | undefined,
  });
  const pressed = (value: string) => (Array.isArray(current) ? current.includes(value) : current === value);
  const children = items.map((item) => (
    <ToggleGroupPrimitive.Item
      key={item.value}
      value={item.value}
      disabled={item.disabled}
      aria-label={item.ariaLabel}
      {...(props.type === "single" ? { role: "button", "aria-checked": undefined, "aria-pressed": pressed(item.value) } : {})}
      className={variant === "toolbar" ? tool : cn(pill, pillSizes[size])}
    >
      {item.icon ? (
        variant === "toolbar" ? (
          <span className={cn("inline-flex text-white/50 light:text-black/60 group-data-[state=off]:group-hover:text-fg group-data-[state=on]:text-fg [&_svg]:text-white/50 group-data-[state=off]:group-hover:[&_svg]:text-fg group-data-[state=on]:[&_svg]:text-fg [&_svg]:[transition:color_0.09s_ease]", motion)}>{item.icon}</span>
        ) : (
          item.icon
        )
      ) : null}
      {item.label !== undefined && item.label !== null ? <span className="leading-5">{item.label}</span> : null}
    </ToggleGroupPrimitive.Item>
  ));
  const cls = cn(
    "inline-flex items-center",
    variant === "toolbar" ? "gap-0 rounded-md bg-white/5 p-0.5" : size === "sm" ? "gap-1.5" : "gap-2",
    className,
  );
  const { value: _v, defaultValue: _d, onValueChange: _c, ...rest } = props;
  return props.type === "multiple" ? (
    <ToggleGroupPrimitive.Root tabIndex={-1} {...rest} type="multiple" value={current as string[]} onValueChange={setCurrent} className={cls}>
      {children}
    </ToggleGroupPrimitive.Root>
  ) : (
    <ToggleGroupPrimitive.Root role="group" tabIndex={-1} {...rest} type="single" value={current as string} onValueChange={setCurrent} className={cls}>
      {children}
    </ToggleGroupPrimitive.Root>
  );
}
