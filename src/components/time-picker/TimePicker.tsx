import { useId, useMemo, type HTMLAttributes, type ReactNode } from "react";
import { Select } from "radix-ui";
import { Check, ChevronDown, Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** Every UI text of the picker that is not a prop of its own (label, hint, error and placeholder have props). */
export interface TimePickerLabels {
  /** Quiet marker next to the label when `optional` is `true`. */
  optional: string;
  /** Suffix of morning times in the 12-hour display. */
  am: string;
  /** Suffix of afternoon times in the 12-hour display. */
  pm: string;
}

const defaultLabels: TimePickerLabels = { optional: "Optional", am: "AM", pm: "PM" };

export interface TimePickerProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "placeholder"> {
  /** Field label, rendered above the trigger. */
  label: ReactNode;
  /** Shows a quiet "Optional" marker next to the label (pass a string to change the wording). */
  optional?: boolean | string;
  /** Helper text under the field. */
  hint?: ReactNode;
  /** Error message. Turns the border red. */
  error?: ReactNode;
  /** Controlled value as 24-hour `HH:mm`, or `null` for none. */
  value?: string | null;
  /** Initial value (uncontrolled) as 24-hour `HH:mm`. */
  defaultValue?: string | null;
  /** Called with the picked `HH:mm`, or `null` when cleared. */
  onValueChange?: (value: string | null) => void;
  /** Text shown while nothing is picked. */
  placeholder?: string;
  /** Minutes between options. */
  step?: number;
  /** First offered time, `HH:mm`. */
  min?: string;
  /** Last offered time, `HH:mm`. */
  max?: string;
  /** 12-hour (`9:30 AM`) or 24-hour (`09:30`) display. */
  hourCycle?: 12 | 24;
  /** Adds a first option that clears the value, labelled with `placeholder`. */
  clearable?: boolean;
  /** Blocks interaction. */
  disabled?: boolean;
  /** Controlled open state of the list. */
  open?: boolean;
  /** Opens the list on mount (uncontrolled). */
  defaultOpen?: boolean;
  /** Called when the list opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Form field name. */
  name?: string;
  /** Override any UI text. */
  labels?: Partial<TimePickerLabels>;
  /** Class for the outer wrapper. */
  className?: string;
}

const NONE = "__none__";
const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const pad = (n: number) => String(n).padStart(2, "0");

/** Formats a 24-hour `HH:mm` string for display. */
export function formatTime(value: string, hourCycle: 12 | 24 = 12, labels: Pick<TimePickerLabels, "am" | "pm"> = defaultLabels) {
  const total = toMinutes(value);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  if (hourCycle === 24) return `${pad(h)}:${pad(m)}`;
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h < 12 ? labels.am : labels.pm}`;
}

/** Time-of-day picker: a field-styled trigger opening a keyboard-navigable list of times (Radix `Select`). */
export function TimePicker({
  label,
  optional,
  hint,
  error,
  value,
  defaultValue = null,
  onValueChange,
  placeholder = "Select a time",
  step = 30,
  min = "00:00",
  max = "23:59",
  hourCycle = 12,
  clearable,
  disabled,
  open,
  defaultOpen = false,
  onOpenChange,
  name,
  labels: labelOverrides,
  className,
  ...rest
}: TimePickerProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const id = useId();
  const [current, setCurrent] = useControllableState<string | null>({ value, defaultValue, onChange: onValueChange });
  const [isOpen, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });

  const options = useMemo(() => {
    const out: string[] = [];
    const safeStep = Math.max(1, step);
    for (let t = toMinutes(min); t <= toMinutes(max); t += safeStep) out.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
    if (current && !out.includes(current)) out.push(current);
    return out.sort();
  }, [step, min, max, current]);

  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div {...rest} className={cn("flex w-full flex-col", className)}>
      <label id={`${id}-label`} htmlFor={id} className="mb-1.5 flex items-baseline gap-1.5 text-[0.8125rem] font-medium leading-5 text-fg">
        {label}
        {optional ? (
          <span className="text-xs font-normal text-subtle">{typeof optional === "string" ? optional : text.optional}</span>
        ) : null}
      </label>
      <Select.Root
        value={current ?? ""}
        onValueChange={(v) => {
          setCurrent(v === NONE || v === "" ? null : v);
        }}
        disabled={disabled}
        open={isOpen}
        onOpenChange={setOpen}
        name={name}
      >
        <Select.Trigger
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={cn(
            "group flex h-8 w-full items-center gap-2 rounded-md border bg-surface pl-2.5 pr-2 text-left text-[0.8125rem] text-fg outline-none",
            "transition-[border-color,box-shadow,background-color] duration-150 ease-out-quint",
            "focus-visible:border-line-strong focus-visible:shadow-[0_0_0_3px_rgb(255_255_255/0.05)]",
            "data-[state=open]:border-line-strong data-[placeholder]:text-subtle",
            "disabled:cursor-not-allowed disabled:opacity-50",
            error ? "border-danger-line" : "border-line hover:border-line-strong",
          )}
        >
          <Clock aria-hidden className="size-4 shrink-0 stroke-[1.5] text-muted" />
          <span className="min-w-0 flex-1 truncate">
            <Select.Value placeholder={placeholder}>{current ? formatTime(current, hourCycle, text) : undefined}</Select.Value>
          </span>
          <Select.Icon asChild>
            <ChevronDown className="size-3.5 shrink-0 stroke-[1.5] text-muted transition-transform duration-200 ease-out-quint group-data-[state=open]:rotate-180" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={4}
            className="z-50 max-h-[14.5rem] w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin) animate-pop-in overflow-hidden rounded-lg border border-line bg-overlay shadow-overlay"
          >
            <Select.Viewport className="p-1">
              {clearable ? (
                <Select.Item value={NONE} className={itemClass}>
                  <Select.ItemText>{placeholder}</Select.ItemText>
                </Select.Item>
              ) : null}
              {options.map((t) => (
                <Select.Item key={t} value={t} className={itemClass}>
                  <Select.ItemText>{formatTime(t, hourCycle, text)}</Select.ItemText>
                  <Select.ItemIndicator className="ml-auto">
                    <Check className="size-3.5 stroke-2 text-fg-soft" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs leading-4 text-[#e5776e]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-4 text-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const itemClass =
  "flex h-7 cursor-default select-none items-center rounded-sm px-2 text-[0.8125rem] tabular-nums text-fg-soft outline-none " +
  "data-[highlighted]:bg-hover data-[highlighted]:text-fg data-[state=checked]:text-fg";
