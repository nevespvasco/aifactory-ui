import { useId, useState, type ReactNode } from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { ChevronDown } from "lucide-react";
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
  /** Second line under the label in the list. */
  description?: ReactNode;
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
  /** Render the list in a portal at the end of `document.body` instead of next to the trigger. */
  portal?: boolean;
  /** Class for the outer field wrapper (width lives here; default 100%). */
  className?: string;
}

const isGroup = (o: SelectOption | SelectOptionGroup): o is SelectOptionGroup => "options" in o;

function Item({ option }: { option: SelectOption }) {
  return (
    <div className="group/row relative">
      <span className="absolute inset-0 hidden rounded-[6px] bg-white/8 group-has-[[data-highlighted]]/row:block" />
      <SelectPrimitive.Item
        value={option.value}
        disabled={option.disabled}
        className="group/item relative flex cursor-default select-none items-center gap-2 rounded-[6px] py-1.5 pr-8 pl-2 text-[13px] leading-5 text-white/90 outline-none data-[disabled]:pointer-events-none"
      >
        {option.icon && <span className="text-white/50 [&_svg]:size-4 [&_svg]:shrink-0">{option.icon}</span>}
        <span className="flex min-w-0 flex-1 flex-col">
          <SelectPrimitive.ItemText>
            <span className="group-data-[state=checked]/item:font-medium group-data-[disabled]/item:text-white/30">{option.label}</span>
          </SelectPrimitive.ItemText>
          {option.description && <span className="text-[12px] leading-4 text-muted">{option.description}</span>}
        </span>
        {option.hint && <span className="ml-auto pl-4 text-[12px] text-subtle">{option.hint}</span>}
        <SelectPrimitive.ItemIndicator className="absolute right-[9px] inline-flex items-center text-fg">
          <svg viewBox="0 0 14 14" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path
              d="M3 7.5L5.5 10L11 4"
              pathLength={1}
              strokeDasharray={1}
              className="animate-[ui-draw_0.28s_cubic-bezier(0.22,1,0.36,1)_0.04s_both]"
            />
          </svg>
        </SelectPrimitive.ItemIndicator>
      </SelectPrimitive.Item>
    </div>
  );
}

function Wrap({ portal, children }: { portal: boolean; children: ReactNode }) {
  return portal ? <SelectPrimitive.Portal>{children}</SelectPrimitive.Portal> : <>{children}</>;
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
  portal = false,
  className,
}: SelectProps) {
  const id = useId();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const flat = options.flatMap((o) => (isGroup(o) ? o.options : [o]));
  const selected = flat.find((o) => o.value === current);
  const invalid = error != null && error !== false && error !== "";
  const messageId = `${id}-msg`;

  return (
    <div className={cn("flex w-full flex-col text-[0.8125rem]", className)}>
      {label != null && (
        <label htmlFor={id} className="mb-1.5 text-[13px] leading-5 font-medium text-white/92">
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
            "group flex h-8 w-full items-center gap-2 rounded-[7px] bg-surface pr-2 pl-2.5 text-left text-[13px] text-white/90 outline-none",
            "transition-shadow disabled:pointer-events-none disabled:opacity-45 data-[placeholder]:text-subtle",
            invalid
              ? "[box-shadow:0_0_0_1px_color(srgb_1_0.419608_0.372549/0.5),0_1px_2px_0_rgb(0_0_0/0.05)]"
              : "ring-card-strong hover:shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_2px_0_rgb(0_0_0/0.4)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/30 data-[state=open]:shadow-[0_0_0_1px_rgb(255_255_255/0.3),0_1px_2px_0_rgb(0_0_0/0.4)]",
          )}
        >
          {selected?.icon && <span className="shrink-0 text-white/50 [&_svg]:size-4">{selected.icon}</span>}
          <span className="min-w-0 flex-1 truncate">
            <SelectPrimitive.Value placeholder={placeholder}>{selected ? selected.label : undefined}</SelectPrimitive.Value>
          </span>
          <SelectPrimitive.Icon asChild>
            <span className="inline-flex size-4 items-center justify-center text-white/50 transition-transform duration-240 ease-out-quint group-data-[state=open]:[transform:rotate(180deg)]">
              <ChevronDown className="size-3.5" strokeWidth={1.5} />
            </span>
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        
          <Wrap portal={portal}>
        <SelectPrimitive.Content
            position="popper"
            side="bottom"
            avoidCollisions={false}
            sideOffset={4}
            className="z-50 max-h-[var(--radix-select-content-available-height)] w-[var(--radix-select-trigger-width)] overflow-y-auto p-1 origin-[var(--radix-select-content-transform-origin)] animate-[ui-in_0.2s_cubic-bezier(0.22,1,0.36,1)_both] rounded-[10px] bg-canvas [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_32px_-8px_rgb(0_0_0/0.6)] [--in-scale:0.98] [--in-y:-4px]"
          >
            <>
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
            </>
          </SelectPrimitive.Content>
        </Wrap>
        
      </SelectPrimitive.Root>
      {(invalid || description != null) && (
        <p
          id={messageId}
          role={invalid ? "alert" : undefined}
          className={cn("m-0 mt-1.5 animate-[ui-in_0.26s_cubic-bezier(0.22,1,0.36,1)] text-[12px] leading-4 [--in-blur:2px] [--in-y:-3px]", invalid ? "text-[#ff8a7a]" : "text-muted")}
        >
          {invalid ? error : description}
        </p>
      )}
    </div>
  );
}
