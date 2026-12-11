import { useId, useState, type ReactNode } from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SelectOption {
  /** Value submitted / passed to `onValueChange`. Must be a non-empty string. */
  value: string;
  /** Visible label. */
  label: string;
  /** Glyph shown before the label, in the list and in the trigger. */
  icon?: ReactNode;
  /** Secondary text shown at the end of the row. */
  hint?: ReactNode;
  /** Prevents choosing the option. */
  disabled?: boolean;
}

export interface SelectOptionGroup {
  /** Group heading. */
  label: string;
  options: SelectOption[];
}

export interface SelectProps {
  /** Options, flat or grouped under headings. */
  options: (SelectOption | SelectOptionGroup)[];
  /** Field label rendered above the trigger. */
  label?: ReactNode;
  /** Helper text under the trigger. Hidden while `error` is shown. */
  description?: ReactNode;
  /** Validation message; also turns the trigger border red and sets `aria-invalid`. */
  error?: ReactNode;
  /** Text shown while nothing is selected. */
  placeholder?: string;
  /** Controlled value. */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  /** Called with the chosen option's value. */
  onValueChange?: (value: string) => void;
  /** Called when the list opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Disables the field. */
  disabled?: boolean;
  /** Marks the field as required for forms. */
  required?: boolean;
  /** Form field name. */
  name?: string;
  /** Class for the outer field wrapper (width lives here; default 100%). */
  className?: string;
}

const isGroup = (o: SelectOption | SelectOptionGroup): o is SelectOptionGroup => "options" in o;

function Item({ option }: { option: SelectOption }) {
  return (
    <SelectPrimitive.Item
      value={option.value}
      disabled={option.disabled}
      className="relative flex h-8 cursor-default select-none items-center gap-2 rounded-md pl-2 pr-8 text-[0.8125rem] text-fg-soft outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-hover data-[state=checked]:text-fg data-[highlighted]:text-fg data-[disabled]:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]"
    >
      {option.icon && <span className="text-muted">{option.icon}</span>}
      <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
      {option.hint && <span className="ml-auto pl-4 text-[0.75rem] text-subtle">{option.hint}</span>}
      <SelectPrimitive.ItemIndicator className="absolute right-2 inline-flex items-center text-fg">
        <Check />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

/** Single-choice dropdown field with label, helper text and error state. */
export function Select({
  options,
  label,
  description,
  error,
  placeholder,
  value,
  defaultValue,
  onValueChange,
  onOpenChange,
  disabled,
  required,
  name,
  className,
}: SelectProps) {
  const id = useId();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const flat = options.flatMap((o) => (isGroup(o) ? o.options : [o]));
  const invalid = error != null && error !== false && error !== "";
  const messageId = `${id}-msg`;

  return (
    <div className={cn("flex w-full flex-col text-[0.8125rem]", className)}>
      {label != null && (
        <label htmlFor={id} className="mb-1.5 font-medium leading-5 text-fg">
          {label}
        </label>
      )}
      <SelectPrimitive.Root
        value={value}
        defaultValue={defaultValue}
        onValueChange={(v) => {
          setInner(v);
          onValueChange?.(v);
        }}
        onOpenChange={onOpenChange}
        disabled={disabled}
        required={required}
        name={name}
      >
        <SelectPrimitive.Trigger
          id={id}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid || description != null ? messageId : undefined}
          className={cn(
            "group flex h-8 w-full items-center gap-2 rounded-md border bg-surface pl-2.5 pr-2.5 text-left text-[0.8125rem] text-fg",
            "transition-[background-color,border-color] duration-150 ease-out-quint hover:bg-[#202022]",
            "data-[placeholder]:text-subtle data-[state=open]:bg-[#202022] disabled:pointer-events-none disabled:opacity-45",
            "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]",
            invalid ? "border-danger-line" : "border-line hover:border-line-strong data-[state=open]:border-line-strong",
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 [&>span]:truncate [&_svg]:text-muted">
            <SelectPrimitive.Value placeholder={placeholder}>
              {(() => {
                const cur = flat.find((o) => o.value === current);
                if (current === undefined || !cur) return undefined;
                return (
                  <span className="flex items-center gap-2">
                    {cur.icon}
                    {cur.label}
                  </span>
                );
              })()}
            </SelectPrimitive.Value>
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="!size-3.5 text-muted transition-transform duration-200 ease-out-quint group-data-[state=open]:rotate-180" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            className="z-50 max-h-[var(--radix-select-content-available-height)] min-w-[var(--radix-select-trigger-width)] origin-[var(--radix-select-content-transform-origin)] animate-pop-in overflow-hidden rounded-lg border border-line bg-overlay shadow-overlay"
          >
            <SelectPrimitive.Viewport className="p-1">
              {options.map((o, i) =>
                isGroup(o) ? (
                  <SelectPrimitive.Group key={o.label} className={i > 0 ? "mt-1 border-t border-line pt-1" : undefined}>
                    <SelectPrimitive.Label className="px-2 py-1 text-[0.6875rem] font-medium uppercase tracking-[0.05em] text-subtle">
                      {o.label}
                    </SelectPrimitive.Label>
                    {o.options.map((opt) => (
                      <Item key={opt.value} option={opt} />
                    ))}
                  </SelectPrimitive.Group>
                ) : (
                  <Item key={o.value} option={o} />
                ),
              )}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {(invalid || description != null) && (
        <p
          id={messageId}
          role={invalid ? "alert" : undefined}
          className={cn("m-0 mt-1.5 animate-fade-in text-[0.75rem] leading-4", invalid ? "text-danger" : "text-subtle")}
        >
          {invalid ? error : description}
        </p>
      )}
    </div>
  );
}
