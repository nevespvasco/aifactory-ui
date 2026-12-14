import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { motion } from "motion/react";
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

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "prefix" | "size" | "value" | "defaultValue"
> {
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
  /** Plays the entrance of the messages, the password toggle and the error nudge when the field mounts. */
  animateIn?: boolean;
  /** Override any UI text. */
  labels?: Partial<TextFieldLabels>;
  /** Class for the outer wrapper. */
  className?: string;
}

const iconButton =
  "inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-white/50 transition-colors " +
  "hover:bg-white/7 hover:text-white/90 disabled:pointer-events-none [&_svg]:size-4 [&_svg]:stroke-[1.5]";

const swapIn =
  "animate-[ui-in_0.28s_cubic-bezier(0.22,1,0.36,1)] [--in-y:0px] [--in-scale:0.6] [--in-blur:2px]";
const messageIn =
  "animate-[ui-in_0.26s_cubic-bezier(0.22,1,0.36,1)] [--in-y:-3px] [--in-blur:2px]";

/** Single-line text input with label, hint/error, prefix and trailing actions. */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  function TextField(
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
      animateIn = false,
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
    const [current, set] = useControllableState({
      value,
      defaultValue: defaultValue ?? "",
      onChange: onValueChange,
    });
    const describedBy = error
      ? `${inputId}-error`
      : hint
        ? `${inputId}-hint`
        : undefined;
    const armed = useRef(animateIn);
    useEffect(() => {
      armed.current = true;
    }, []);
    const [toggled, setToggled] = useState(false);
    const readOnly = props.readOnly;
    const showClear = clearable && current && !disabled;
    const showReveal = type === "password" && revealable;
    const hasAction = showClear || showReveal || copyable;
    const animateSwap = animateIn || toggled;

    return (
      <div className={cn("flex w-full flex-col", className)}>
        <style href="ui-text-field-reveal" precedence="default">
          {"@keyframes ui-tfc-reveal-hide{from{opacity:.5;filter:blur(3px)}}@keyframes ui-tfc-reveal{0%,30%,100%{opacity:1;filter:none}60%{opacity:.5;filter:blur(3px)}}"}
        </style>
        <label
          htmlFor={inputId}
          className="mb-2 flex items-baseline gap-1.5 text-[0.8125rem] font-medium leading-4 text-white/92"
        >
          {label}
          {optional ? (
            <span className="text-xs font-normal leading-[15px] text-muted">
              {typeof optional === "string" ? optional : text.optional}
            </span>
          ) : null}
        </label>
        <motion.div
          key={error ? "error" : "ok"}
          initial={armed.current && error ? { x: 0 } : false}
          animate={error ? { x: [0, -3, 3, -2, 0] } : { x: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "flex h-8 items-center gap-0 rounded-[7px] bg-surface px-2.5 transition-[box-shadow]",
            hasAction && "gap-1.5 pr-1.5",
            error
              ? "[box-shadow:0_0_0_1px_color(srgb_1_0.419608_0.372549/0.5),0_1px_2px_rgb(0_0_0/0.05)]"
              : readOnly
                ? "bg-fill-faint [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12)]"
                : "[box-shadow:var(--ring-card-strong)] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.4)] focus-within:[box-shadow:0_0_0_1px_rgb(255_255_255/0.3),0_1px_2px_rgb(0_0_0/0.4)]",
            disabled && "opacity-50",
          )}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              e.preventDefault();
              innerRef.current?.focus();
            }
          }}
        >
          {prefix ? (
            <span className="select-none text-[0.8125rem] text-muted">
              {prefix}
            </span>
          ) : null}
          <input
            key={showReveal ? String(revealed) : "input"}
            ref={(node: HTMLInputElement | null) => {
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
              "h-full min-w-0 flex-1 bg-transparent text-[0.8125rem] text-white outline-none placeholder:text-faint",
              mono && "font-mono text-[0.78125rem]",
              type === "password" && !revealed && "tracking-[0.08em]",
              showReveal &&
                animateSwap &&
                (revealed
                  ? "animate-[ui-tfc-reveal_0.26s_cubic-bezier(0.22,1,0.36,1)]"
                  : "animate-[ui-tfc-reveal-hide_0.26s_cubic-bezier(0.22,1,0.36,1)]"),
            )}
            {...(props as object)}
          />
          {showClear ? (
            <button
              type="button"
              aria-label={text.clear}
              className={iconButton}
              onClick={() => {
                set("");
                innerRef.current?.focus();
              }}
            >
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M5 5l6 6M11 5l-6 6" />
              </svg>
            </button>
          ) : null}
          {showReveal ? (
            <button
              type="button"
              aria-label={revealed ? text.hidePassword : text.showPassword}
              aria-pressed={revealed}
              disabled={disabled}
              className={iconButton}
              onClick={() => {
                setToggled(true);
                setRevealed((r) => !r);
              }}
            >
              <span
                key={String(revealed)}
                className={cn("flex", animateSwap && swapIn)}
              >
                {revealed ? <EyeOff /> : <Eye />}
              </span>
            </button>
          ) : null}
          {copyable ? (
            <>
              <button
                type="button"
                aria-label={text.copy}
                disabled={disabled}
                className={iconButton}
                onClick={() => {
                  void navigator.clipboard?.writeText(current);
                  onCopy_?.(current);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1400);
                }}
              >
                <span
                  key={String(copied)}
                  className={cn("flex", (copied || animateIn) && swapIn)}
                >
                  {copied ? <Check className="text-success" /> : <Copy />}
                </span>
              </button>
              <span className="sr-only" role="status">
                {copied ? text.copied : null}
              </span>
            </>
          ) : null}
        </motion.div>
        {error || hint || (showCount && maxLength) ? (
          <div className="mt-1.5 flex items-start justify-between gap-3 text-xs leading-4">
            {error ? (
              <p
                id={`${inputId}-error`}
                role="alert"
                className={cn("min-w-0 flex-1 text-[#ff8a7a]", messageIn)}
              >
                {error}
              </p>
            ) : hint ? (
              <p
                id={`${inputId}-hint`}
                className={cn(
                  "min-w-0 flex-1 text-muted",
                  animateIn && messageIn,
                )}
              >
                {hint}
              </p>
            ) : (
              <p className={cn("min-w-0 flex-1", animateIn && messageIn)} />
            )}
            {showCount && maxLength ? (
              <span
                className="shrink-0 tabular-nums text-subtle"
                aria-live="polite"
              >
                {current.length}/{maxLength}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  },
);
