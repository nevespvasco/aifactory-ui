import { forwardRef, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Check, Copy, Eye, EyeOff, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** Every UI text of the field that is not a prop of its own (label, hint, error, prefix and placeholder have props). */
export interface TextFieldLabels {
  /** Quiet marker next to the label when `optional` is `true`. */
  optional: string;
  /** Accessible name of the clear button. */
  clear: string;
  /** Accessible name of the password toggle while the password is visible. */
  hidePassword: string;
  /** Accessible name of the password toggle while the password is hidden. */
  showPassword: string;
  /** Accessible name of the copy button. */
  copy: string;
  /** Accessible name of the copy button right after copying. */
  copied: string;
}

const defaultLabels: TextFieldLabels = {
  optional: "Optional",
  clear: "Clear",
  hidePassword: "Hide password",
  showPassword: "Show password",
  copy: "Copy",
  copied: "Copied",
};

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "prefix" | "size" | "value" | "defaultValue"> {
  /** Field label, rendered above the input. */
  label: ReactNode;
  /** Shows a quiet "Optional" marker next to the label (pass a string to change the wording). */
  optional?: boolean | string;
  /** Helper text under the field. Hidden while `error` is shown. */
  hint?: ReactNode;
  /** Error message. Turns the border red and sets `aria-invalid`. */
  error?: ReactNode;
  /** Fixed, non-editable text shown before the value (e.g. `acme.app/`). */
  prefix?: ReactNode;
  /** Controlled value. */
  value?: string;
  /** Initial value (uncontrolled). */
  defaultValue?: string;
  /** Called with the new value on every edit. */
  onValueChange?: (value: string) => void;
  /** Shows a clear button while the field has a value. */
  clearable?: boolean;
  /** Shows a `current/max` counter under the field (needs `maxLength`). */
  showCount?: boolean;
  /** For `type="password"`: adds a show/hide toggle. */
  revealable?: boolean;
  /** Adds a copy-to-clipboard button. */
  copyable?: boolean;
  /** Called after the value was copied. */
  onCopy_?: (value: string) => void;
  /** Monospaced value (keys, ids). */
  mono?: boolean;
  /** Override any UI text. */
  labels?: Partial<TextFieldLabels>;
  /** Class for the outer wrapper. */
  className?: string;
}

const iconButton =
  "inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted transition-colors duration-150 " +
  "hover:bg-raised hover:text-fg disabled:pointer-events-none [&_svg]:size-4 [&_svg]:stroke-[1.5]";

/** Single-line text input with label, hint/error, prefix and trailing actions. */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  {
    label,
    optional,
    hint,
    error,
    prefix,
    value,
    defaultValue,
    onValueChange,
    onChange,
    clearable,
    showCount,
    revealable,
    copyable,
    onCopy_,
    mono,
    labels: labelOverrides,
    className,
    id,
    type = "text",
    disabled,
    maxLength,
    ...props
  },
  ref,
) {
  const text = { ...defaultLabels, ...labelOverrides };
  const auto = useId();
  const inputId = id ?? auto;
  const innerRef = useRef<HTMLInputElement | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [current, set] = useControllableState({ value, defaultValue: defaultValue ?? "", onChange: onValueChange });
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={cn("flex w-full flex-col", className)}>
      <label htmlFor={inputId} className="mb-1.5 flex items-baseline gap-1.5 text-[0.8125rem] font-medium leading-5 text-fg">
        {label}
        {optional ? (
          <span className="text-xs font-normal text-subtle">{typeof optional === "string" ? optional : text.optional}</span>
        ) : null}
      </label>
      <div
        className={cn(
          "flex h-8 items-center rounded-md border bg-surface pl-2.5 pr-1 transition-[border-color,box-shadow,background-color] duration-150 ease-out-quint",
          "focus-within:border-line-strong focus-within:shadow-[0_0_0_3px_rgb(255_255_255/0.05)]",
          error
            ? "border-danger-line focus-within:border-danger-strong focus-within:shadow-[0_0_0_3px_rgb(217_101_92/0.15)]"
            : "border-line hover:border-line-strong",
          disabled && "opacity-50 hover:border-line",
        )}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
            innerRef.current?.focus();
          }
        }}
      >
        {prefix ? <span className="select-none text-[0.8125rem] text-subtle">{prefix}</span> : null}
        <input
          ref={(node) => {
            innerRef.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          id={inputId}
          type={type === "password" && revealed ? "text" : type}
          value={current}
          disabled={disabled}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => {
            set(e.target.value);
            onChange?.(e);
          }}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent pr-1.5 text-[0.8125rem] text-fg outline-none placeholder:text-faint",
            mono && "font-mono text-[0.78125rem]",
            type === "password" && !revealed && "tracking-[0.08em]",
          )}
          {...props}
        />
        {clearable && current && !disabled ? (
          <button
            type="button"
            aria-label={text.clear}
            className={iconButton}
            onClick={() => {
              set("");
              innerRef.current?.focus();
            }}
          >
            <span className="flex size-3.5 items-center justify-center rounded-full bg-muted text-sunken">
              <X className="!size-2.5 !stroke-[2.5]" />
            </span>
          </button>
        ) : null}
        {type === "password" && revealable ? (
          <button
            type="button"
            aria-label={revealed ? text.hidePassword : text.showPassword}
            aria-pressed={revealed}
            disabled={disabled}
            className={iconButton}
            onClick={() => setRevealed((r) => !r)}
          >
            {revealed ? <EyeOff /> : <Eye />}
          </button>
        ) : null}
        {copyable ? (
          <button
            type="button"
            aria-label={copied ? text.copied : text.copy}
            disabled={disabled}
            className={iconButton}
            onClick={() => {
              void navigator.clipboard?.writeText(current);
              onCopy_?.(current);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1400);
            }}
          >
            {copied ? <Check className="animate-pop-in text-success" /> : <Copy />}
          </button>
        ) : null}
      </div>
      {error || hint || (showCount && maxLength) ? (
        <div className="mt-1 flex items-start justify-between gap-3 text-xs leading-[1.125rem]">
          {error ? (
            <p id={`${inputId}-error`} role="alert" className="animate-fade-in text-[#e5776e]">
              {error}
            </p>
          ) : hint ? (
            <p id={`${inputId}-hint`} className="text-subtle">
              {hint}
            </p>
          ) : (
            <span />
          )}
          {showCount && maxLength ? (
            <span className="shrink-0 tabular-nums tracking-wide text-subtle" aria-live="polite">
              {current.length}/{maxLength}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
