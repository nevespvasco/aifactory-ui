import {
  cloneElement,
  forwardRef,
  isValidElement,
  useId,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface FormFieldProps {
  /** Field label. */
  label: ReactNode;
  /** Marks the field as required (adds an asterisk and `aria-required`). */
  required?: boolean;
  /** Muted text after the label, e.g. "Optional". */
  optionalLabel?: ReactNode;
  /** Helper text under the control. Replaced by `error` when set. */
  hint?: ReactNode;
  /** Error message. Turns the control border red and sets `aria-invalid`. */
  error?: ReactNode;
  /** Current character count, shown bottom-right as `count/maxCount`. */
  count?: number;
  /** Maximum for the counter. */
  maxCount?: number;
  /** Dims the field and disables the control. */
  disabled?: boolean;
  /** Explicit control id. Generated when omitted. */
  id?: string;
  /** The control (a `FieldInput`, `FieldSelect`, `FieldTextarea` or any element accepting `id`/`aria-*`). */
  children: ReactElement;
  className?: string;
}

type ControlAria = {
  id?: string;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-required"?: boolean;
  "aria-describedby"?: string;
};

/** Label, helper text, error and counter wiring around a single form control. */
export function FormField({
  label,
  required,
  optionalLabel,
  hint,
  error,
  count,
  maxCount,
  disabled,
  id: idProp,
  children,
  className,
}: FormFieldProps) {
  const auto = useId();
  const id = idProp ?? `field-${auto}`;
  const reduce = useReducedMotion();
  const msgId = `${id}-msg`;
  const hasMsg = Boolean(error || hint);
  const hasCount = count !== undefined;
  const over = hasCount && maxCount !== undefined && count > maxCount;

  const control = isValidElement<ControlAria>(children)
    ? cloneElement(children, {
        id,
        disabled: disabled ?? children.props.disabled,
        "aria-invalid": error ? true : children.props["aria-invalid"],
        "aria-required": required || undefined,
        "aria-describedby": hasMsg ? msgId : children.props["aria-describedby"],
      })
    : children;

  return (
    <div className={cn("flex flex-col", disabled && "opacity-50", className)} data-invalid={error ? "" : undefined}>
      <label htmlFor={id} className="mb-[0.375rem] flex items-baseline gap-[0.4375rem] text-[0.8125rem] leading-5 font-medium text-fg">
        <span>
          {label}
          {required && (
            <span aria-hidden className="ml-[0.125rem] font-normal text-faint">
              *
            </span>
          )}
        </span>
        {optionalLabel && <span className="text-[0.75rem] font-normal text-subtle">{optionalLabel}</span>}
      </label>
      {control}
      {(hasMsg || hasCount) && (
        <div className="mt-[0.3125rem] flex items-start gap-3 text-[0.75rem] leading-4">
          <AnimatePresence mode="wait" initial={false}>
            {error ? (
              <motion.p
                key="error"
                id={msgId}
                role="alert"
                initial={reduce ? false : { opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="text-danger"
              >
                {error}
              </motion.p>
            ) : hint ? (
              <motion.p
                key="hint"
                id={msgId}
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="text-subtle"
              >
                {hint}
              </motion.p>
            ) : null}
          </AnimatePresence>
          {hasCount && (
            <span
              aria-live="polite"
              className={cn("ml-auto text-[0.71875rem] tracking-[0.04em] tabular-nums", over ? "text-danger" : "text-subtle")}
            >
              {count}
              {maxCount !== undefined && `/${maxCount}`}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const control =
  "w-full rounded-md border border-line bg-surface px-[0.5625rem] text-[0.8125rem] text-fg placeholder:text-subtle " +
  "transition-[border-color,box-shadow,background-color] duration-150 ease-out-quint outline-none " +
  "hover:border-line-strong focus-visible:border-accent focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_22%,transparent)] " +
  "aria-[invalid=true]:border-danger-line aria-[invalid=true]:hover:border-danger-strong " +
  "aria-[invalid=true]:focus-visible:border-danger-strong aria-[invalid=true]:focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-danger-strong)_20%,transparent)] " +
  "disabled:cursor-not-allowed";

/** Single-line text control styled for `FormField`. */
export const FieldInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function FieldInput(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(control, "h-[2.0625rem]", className)} {...props} />;
});

/** Multi-line text control styled for `FormField`. */
export const FieldTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function FieldTextarea({ className, rows = 2, ...props }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(control, "block resize-none py-[0.375rem] leading-5", className)} {...props} />;
  },
);

export interface FieldSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Class for the element that wraps the select and its chevron. */
  wrapperClassName?: string;
}

/** Native select styled for `FormField`. */
export const FieldSelect = forwardRef<HTMLSelectElement, FieldSelectProps>(function FieldSelect(
  { className, wrapperClassName, children, ...props },
  ref,
) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <select ref={ref} className={cn(control, "h-[2.0625rem] cursor-pointer appearance-none pr-8", className)} {...props}>
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-[0.6875rem] size-3 -translate-y-1/2 stroke-[1.75] text-faint opacity-60" />
    </div>
  );
});

export interface FormCardProps {
  children: ReactNode;
  className?: string;
}

/** Sunken card that stacks fields with the recording's spacing. */
export function FormCard({ children, className }: FormCardProps) {
  return (
    <div className={cn("flex w-[22.625rem] flex-col gap-4 rounded-xl border border-line bg-sunken px-5 pt-[1.1875rem] pb-5 shadow-card", className)}>
      {children}
    </div>
  );
}
