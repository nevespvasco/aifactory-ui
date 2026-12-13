import { forwardRef, useId, useState, type ReactNode } from "react";
import { Checkbox as RadixCheckbox } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type CheckedState = boolean | "indeterminate";

export interface CheckboxProps {
  /** Checked state (controlled). */
  checked?: CheckedState;
  /** Initial state when uncontrolled. */
  defaultChecked?: CheckedState;
  /** Fired when the state changes. */
  onCheckedChange?: (checked: boolean) => void;
  /** Label next to the box. */
  label?: ReactNode;
  /** Secondary line under the label. */
  description?: ReactNode;
  /** Error message; also marks the box invalid. */
  error?: ReactNode;
  /** Marks the box invalid without a message. */
  invalid?: boolean;
  /** `card` wraps the control in a bordered, fully clickable tile. */
  variant?: "default" | "card";
  /** Disables the control. */
  disabled?: boolean;
  /** Marks the field as required. */
  required?: boolean;
  /** Form field name. */
  name?: string;
  /** Form field value. */
  value?: string;
  /** Element id. */
  id?: string;
  /** Accessible name when there is no visible label. */
  "aria-label"?: string;
  className?: string;
}

/**
 * Checkbox with optional label, description, error and indeterminate state. The painted box is a span; the Radix button
 * sits over it, transparent, a little larger than the box (28x32).
 */
export const Checkbox = forwardRef<HTMLButtonElement, CheckboxProps>(function Checkbox(
  {
    label,
    description,
    error,
    invalid,
    variant = "default",
    disabled,
    className,
    id: idProp,
    checked: checkedProp,
    defaultChecked,
    onCheckedChange,
    ...props
  },
  ref,
) {
  const auto = useId();
  const id = idProp ?? auto;
  const bad = invalid || !!error;
  const describedBy = [description && `${id}-d`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;
  const [checked, setChecked] = useControllableState<CheckedState>({
    value: checkedProp,
    defaultValue: defaultChecked ?? false,
  });
  const state = checked === "indeterminate" ? "indeterminate" : checked ? "checked" : "unchecked";

  const box = (
    <span
      data-state={state}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "group relative mt-0.5 grid size-4 shrink-0 place-items-center rounded-[0.28125rem] bg-[#1c1c1e] text-[#161618]",
        "[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.22),0_1px_1px_rgb(0_0_0/0.04)]",
        "transition-[background-color,box-shadow] duration-[160ms] ease-std",
        "data-[state=checked]:bg-white/90 data-[state=indeterminate]:bg-white/90",
        "data-[state=checked]:[box-shadow:none] data-[state=indeterminate]:[box-shadow:none]",
        "data-[disabled]:opacity-45",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
        "light:bg-overlay light:text-solid-fg light:[box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.2)]",
        "light:data-[state=checked]:bg-solid light:data-[state=indeterminate]:bg-solid",
        bad && "data-[state=unchecked]:[box-shadow:inset_0_0_0_1px_#ff8a7a] light:data-[state=unchecked]:[box-shadow:inset_0_0_0_1px_var(--color-danger)]",
      )}
    >
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path
          d="M4.300 8.300l2.500 2.500 4.900-5.500"
          pathLength={1}
          strokeDasharray={1}
          className="[stroke-dashoffset:1] transition-[stroke-dashoffset] duration-[260ms] ease-out-quint group-data-[state=checked]:[stroke-dashoffset:0] group-data-[state=checked]:delay-[40ms]"
        />
        <path
          d="M4.500 8h7"
          pathLength={1}
          strokeDasharray={1}
          className="[stroke-dashoffset:1] group-data-[state=indeterminate]:transition-[stroke-dashoffset] group-data-[state=indeterminate]:duration-[160ms] group-data-[state=indeterminate]:ease-out-quint group-data-[state=indeterminate]:[stroke-dashoffset:0]"
        />
      </svg>
      <RadixCheckbox.Root
        ref={ref}
        id={id}
        disabled={disabled}
        checked={checked}
        onCheckedChange={(c) => {
          setChecked(c);
          onCheckedChange?.(c === true);
        }}
        aria-invalid={bad || undefined}
        aria-describedby={describedBy}
        className="absolute -inset-x-1.5 -inset-y-2 cursor-pointer opacity-0 outline-none disabled:cursor-not-allowed"
        {...props}
      />
    </span>
  );

  if (!label && !description && !error) return <span className={cn("inline-flex", className)}>{box}</span>;

  const text = (
    <span className="min-w-0">
      {label && (
        <label
          htmlFor={id}
          className={cn(
            "block text-[0.8125rem] leading-5 text-fg",
            variant === "card" && "font-medium after:absolute after:inset-0 after:content-['']",
            disabled ? "opacity-45" : "cursor-pointer",
          )}
        >
          {label}
        </label>
      )}
      {description && (
        <span id={`${id}-d`} className={cn("block text-[0.75rem] leading-4 text-fg/50 light:text-subtle", disabled && "opacity-45")}>
          {description}
        </span>
      )}
      {error && (
        <span
          id={`${id}-e`}
          role="alert"
          className="mt-1 block animate-[ui-in_0.26s_var(--ease-out-quint)_backwards] text-[0.75rem] leading-4 text-[#ff8a7a] [--in-blur:2px] [--in-y:-3px] light:text-danger"
        >
          {error}
        </span>
      )}
    </span>
  );

  if (variant === "card")
    return (
      <div
        className={cn(
          "relative flex gap-2.5 rounded-md bg-[#1e1e20] py-2.5 pl-3 pr-1.5 transition-[background-color]",
          "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.4)]",
          "light:bg-overlay light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.12),0_1px_2px_rgb(0_0_0/0.08)]",
          bad && "[box-shadow:0_0_0_0.5px_var(--color-danger-line),0_1px_2px_rgb(0_0_0/0.4)]",
          className,
        )}
      >
        {box}
        {text}
      </div>
    );

  return (
    <div className={cn("flex gap-2.5", className)}>
      {box}
      {text}
    </div>
  );
});

export interface CheckboxGroupItem {
  /** Value reported in `onValueChange`. */
  value: string;
  /** Label. */
  label: ReactNode;
  /** Secondary line. */
  description?: ReactNode;
  /** Disables this item. */
  disabled?: boolean;
}

export interface CheckboxGroupProps {
  /** Group legend. */
  legend?: ReactNode;
  /** Label of the select-all parent. Omit for a flat group. */
  allLabel?: ReactNode;
  /** Child checkboxes. */
  items: CheckboxGroupItem[];
  /** Checked values (controlled). */
  value?: string[];
  /** Initial checked values. */
  defaultValue?: string[];
  /** Fired with the next list of checked values. */
  onValueChange?: (value: string[]) => void;
  /** Disables the whole group. */
  disabled?: boolean;
  className?: string;
}

/** Group of checkboxes with an optional tri-state "select all" parent. */
export function CheckboxGroup({ legend, allLabel, items, value, defaultValue = [], onValueChange, disabled, className }: CheckboxGroupProps) {
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const set = (next: string[]) => {
    setInner(next);
    onValueChange?.(next);
  };
  const enabled = items.filter((i) => !i.disabled).map((i) => i.value);
  const on = enabled.filter((v) => current.includes(v)).length;
  const parent: CheckedState = on === 0 ? false : on === enabled.length ? true : "indeterminate";

  return (
    <fieldset className={cn("m-0 min-w-0 border-0 p-0", className)} disabled={disabled}>
      {legend && <legend className="mb-2.5 p-0 text-[0.8125rem] font-medium leading-5 text-fg">{legend}</legend>}
      <div className="flex flex-col gap-2.5">
        {allLabel && (
          <Checkbox
            label={allLabel}
            checked={parent}
            disabled={disabled}
            onCheckedChange={(c) => set(c ? [...new Set([...current, ...enabled])] : current.filter((v) => !enabled.includes(v)))}
          />
        )}
        <div className={cn("flex flex-col gap-2.5", allLabel && "pl-[1.625rem]")}>
          {items.map((i) => (
            <Checkbox
              key={i.value}
              label={i.label}
              description={i.description}
              disabled={disabled || i.disabled}
              checked={current.includes(i.value)}
              onCheckedChange={(c) => set(c ? [...current, i.value] : current.filter((v) => v !== i.value))}
            />
          ))}
        </div>
      </div>
    </fieldset>
  );
}
