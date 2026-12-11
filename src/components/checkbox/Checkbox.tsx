import { forwardRef, useId, useState, type ReactNode } from "react";
import { Checkbox as RadixCheckbox } from "radix-ui";
import { cn } from "@/lib/cn";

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

/** Checkbox with optional label, description, error and indeterminate state. */
export const Checkbox = forwardRef<HTMLButtonElement, CheckboxProps>(function Checkbox(
  { label, description, error, invalid, variant = "default", disabled, className, id: idProp, ...props },
  ref,
) {
  const auto = useId();
  const id = idProp ?? auto;
  const bad = invalid || !!error;
  const describedBy = [description && `${id}-d`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;

  const box = (
    <RadixCheckbox.Root
      ref={ref}
      id={id}
      disabled={disabled}
      aria-invalid={bad || undefined}
      aria-describedby={describedBy}
      className={cn(
        "peer group relative mt-0.5 grid size-4 shrink-0 place-items-center rounded-[0.28125rem] border bg-[#1f1f21] text-solid-fg outline-offset-2",
        "transition-[background-color,border-color,transform] duration-150 ease-out-quint active:scale-90",
        "border-white/20 hover:border-white/35",
        "data-[state=checked]:border-solid data-[state=checked]:bg-solid data-[state=indeterminate]:border-solid data-[state=indeterminate]:bg-solid",
        "disabled:pointer-events-none disabled:opacity-45",
        bad && "border-danger hover:border-danger data-[state=unchecked]:bg-danger/5",
      )}
      {...props}
    >
      <RadixCheckbox.Indicator forceMount className="grid place-items-center">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path
            d="M4.300 8.300l2.500 2.500 4.900-5.500"
            pathLength={1}
            strokeDasharray={1}
            className="[stroke-dashoffset:1] transition-[stroke-dashoffset] duration-200 ease-out-quint group-data-[state=checked]:[stroke-dashoffset:0]"
          />
          <path
            d="M4.500 8h7"
            pathLength={1}
            strokeDasharray={1}
            className="[stroke-dashoffset:1] transition-[stroke-dashoffset] duration-200 ease-out-quint group-data-[state=indeterminate]:[stroke-dashoffset:0]"
          />
        </svg>
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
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
        <span id={`${id}-d`} className={cn("block text-[0.75rem] leading-4 text-subtle", disabled && "opacity-45")}>
          {description}
        </span>
      )}
      {error && (
        <span id={`${id}-e`} role="alert" className="mt-1 block animate-fade-in text-[0.75rem] leading-4 text-danger">
          {error}
        </span>
      )}
    </span>
  );

  if (variant === "card")
    return (
      <div
        className={cn(
          "relative flex gap-2.5 rounded-lg border border-line bg-[#1f1f21] pl-3 pr-1.5 py-2.5 transition-[background-color,border-color] duration-150",
          !disabled && "hover:border-line-strong hover:bg-[#232325]",
          bad && "border-danger-line",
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
