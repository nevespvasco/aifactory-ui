import {
  cloneElement,
  forwardRef,
  isValidElement,
  useEffect,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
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
  /** Plays the entrance of the helper and error text on mount (a message that appears later always animates). */
  animateIn?: boolean;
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

const msg = "animate-[ui-in_0.26s_var(--ease-out-quint)_backwards] [--in-y:-3px] [--in-blur:2px]";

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
  animateIn,
  id: idProp,
  children,
  className,
}: FormFieldProps) {
  const auto = useId();
  const id = idProp ?? `field-${auto}`;
  const [settled, setSettled] = useState(false);
  useEffect(() => setSettled(true), []);
  const play = animateIn || settled;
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
      <label htmlFor={id} className="mb-2 flex items-baseline gap-1.5 text-[13px] leading-4 font-medium text-white/92 light:text-fg">
        <span>
          {label}
          {required && (
            <span aria-hidden className="ml-0.5 font-normal text-muted">
              *
            </span>
          )}
        </span>
        {optionalLabel && <span className="text-xs font-normal leading-[15px] text-muted">{optionalLabel}</span>}
      </label>
      {control}
      {(hasMsg || hasCount) && (
        <div className="mt-1.5 flex items-start gap-3 text-xs leading-[15px]">
          {error ? (
            <p key="error" id={msgId} role="alert" className={cn("text-[#ff8a7a] light:text-danger", play && msg)}>
              {error}
            </p>
          ) : hint ? (
            <p key="hint" id={msgId} className={cn("text-muted", play && msg)}>
              {hint}
            </p>
          ) : (
            <p aria-hidden className={cn("flex-1", play && msg)} />
          )}
          {hasCount && (
            <span aria-live="polite" className={cn("ml-auto tabular-nums", over ? "text-[#ff8a7a] light:text-danger" : "text-white/47")}>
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
  "w-full rounded-[7px] bg-[#1c1c1e] px-[10px] text-[13px] text-fg placeholder:text-subtle outline-none " +
  "[box-shadow:0_0_0_var(--rw,0.5px)_var(--rc,rgb(255_255_255/0.14)),var(--drop,0_1px_2px_rgb(0_0_0/0.4))] [transition:box-shadow_0.14s_ease] " +
  "hover:[--rc:rgb(255_255_255/0.2)] focus-visible:[--rc:rgb(255_255_255/0.3)] focus-visible:[--rw:1px] " +
  "aria-[invalid=true]:[--rc:rgb(255_107_95/0.5)] aria-[invalid=true]:[--rw:1px] " +
  "light:bg-surface light:[--rc:rgb(0_0_0/0.08)] light:[--drop:0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.05)] " +
  "light:hover:[--rc:rgb(0_0_0/0.14)] light:focus-visible:[--rc:rgb(0_0_0/0.3)] " +
  "light:aria-[invalid=true]:[--rc:rgb(240_68_56/0.55)] light:aria-[invalid=true]:[--drop:0_1px_2px_rgb(0_0_0/0.05)] " +
  "disabled:cursor-not-allowed";

/** Single-line text control styled for `FormField`. */
export const FieldInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function FieldInput(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(control, "h-8", className)} {...props} />;
});

/** Multi-line text control styled for `FormField`. */
export const FieldTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function FieldTextarea({ className, rows = 2, ...props }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(control, "block resize-none py-1.5 leading-5", className)} {...props} />;
  },
);

export interface FieldSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Class for the element that wraps the select. */
  wrapperClassName?: string;
}

// Fixed mid grey (a data-URL image cannot follow currentColor): 5.2:1 on the dark field (#1c1c1e), 3.3:1 on the light one (#fff).
const chevron =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238e8e8f' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

/** Native select styled for `FormField`. */
export const FieldSelect = forwardRef<HTMLSelectElement, FieldSelectProps>(function FieldSelect(
  { className, wrapperClassName, children, style, ...props },
  ref,
) {
  return (
    <div className={wrapperClassName}>
      <select
        ref={ref}
        style={{ backgroundImage: chevron, backgroundRepeat: "no-repeat", backgroundPosition: "right 10px center", backgroundSize: "12px", ...style }}
        className={cn(control, "h-8 cursor-pointer appearance-none pr-8", className)}
        {...props}
      >
        {children}
      </select>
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
    <div className={cn("flex w-[360px] flex-col gap-[19px] rounded-[10px] bg-[#141416] px-5 pb-[21px] pt-[22px] ring-card light:bg-surface", className)}>
      {children}
    </div>
  );
}
