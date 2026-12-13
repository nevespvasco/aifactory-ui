import { Fragment, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface OtpInputLabels {
  /** Accessible name of the field; receives the number of cells. */
  code?: (length: number) => string;
  /** Announced while `verifying` is on. */
  verifying?: string;
}

export interface OtpInputProps {
  /** Number of characters. */
  length?: number;
  /** Controlled value (no more than `length` characters). */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  /** Called with the full string whenever it changes. */
  onValueChange?: (value: string) => void;
  /** Called once when every cell is filled. */
  onComplete?: (value: string) => void;
  /** Cell indexes after which a separator is drawn, e.g. `[3]` renders `123 – 456`. */
  separatorAfter?: number[];
  /** Characters accepted: digits by default. */
  type?: "numeric" | "alphanumeric";
  /** Error styling (red cells). */
  invalid?: boolean;
  /** Dims the cells and announces `labels.verifying` while the code is being checked. */
  verifying?: boolean;
  /** Blocks interaction. */
  disabled?: boolean;
  /** Focuses the field on mount. */
  autoFocus?: boolean;
  /** Accessible label of the field (defaults to `labels.code`). */
  "aria-label"?: string;
  /** Translatable text. */
  labels?: OtpInputLabels;
  /** Extra classes for the root. */
  className?: string;
}

const accepts = (type: "numeric" | "alphanumeric") => (type === "numeric" ? /[0-9]/ : /[a-zA-Z0-9]/);

const defaultLabels: Required<OtpInputLabels> = {
  code: (length) => `Verification code, ${length} digits`,
  verifying: "Verifying code",
};

const idle = "bg-fill-faint [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1)]";

/**
 * One-time-code input: one text field drawn as single-character cells. Typing and pasting a whole code
 * both work; the caret always sits after the last character, so Backspace removes the last one.
 */
export function OtpInput({
  length = 6,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onComplete,
  separatorAfter = [],
  type = "numeric",
  invalid,
  verifying,
  disabled,
  autoFocus,
  "aria-label": ariaLabel,
  labels,
  className,
}: OtpInputProps) {
  const text = { ...defaultLabels, ...labels };
  const ok = accepts(type);
  const [value, setValue] = useControllableState({
    value: valueProp === undefined ? undefined : valueProp.slice(0, length),
    defaultValue: defaultValue.slice(0, length),
    onChange: (next: string) => {
      onValueChange?.(next);
      if (next.length === length) onComplete?.(next);
    },
  });
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const active = Math.min(value.length, length - 1);

  const cells = Array.from({ length }, (_, i) => value[i] ?? "");

  return (
    <div className={cn("relative inline-flex items-center gap-2", className)} data-invalid={invalid || undefined}>
      {cells.map((ch, i) => (
        <Fragment key={i}>
          <span
            aria-hidden
            className={cn(
              "relative grid h-11 w-10 place-items-center rounded-md text-[15px] leading-6 font-medium tabular-nums transition-[background-color,box-shadow,color,opacity] duration-[220ms]",
              verifying ? cn(idle, "text-fg-soft") : "ring-card bg-surface text-fg",
              focused && !verifying && i === active && "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.3)]",
              invalid && "bg-danger-bg text-danger [box-shadow:none]",
              disabled && "opacity-45",
            )}
          >
            {ch && (
              <span
                key={`${ch}${i}`}
                className="animate-[ui-in_0.28s_var(--ease-out-quint)_both] [--in-blur:3px] [--in-scale:0.7] [--in-y:4px]"
              >
                {ch}
              </span>
            )}
            {focused && i === active && !ch && (
              <span className="absolute h-[18px] w-px animate-[ui-pulse_1.1s_ease-in-out_infinite] bg-white/90 [--pulse-min:0]" />
            )}
          </span>
          {separatorAfter.includes(i + 1) && i < length - 1 && (
            <span aria-hidden className="h-px w-2 rounded-[1px] bg-white/30" />
          )}
        </Fragment>
      ))}
      <input
        ref={input}
        value={value}
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus={autoFocus}
        disabled={disabled}
        inputMode={type === "numeric" ? "numeric" : "text"}
        autoComplete="one-time-code"
        aria-label={ariaLabel ?? text.code(length)}
        aria-invalid={invalid || undefined}
        spellCheck={false}
        onChange={(e) => setValue([...e.target.value].filter((c) => ok.test(c)).join("").slice(0, length))}
        onSelect={(e) => {
          const el = e.currentTarget;
          if (el.selectionStart !== value.length || el.selectionEnd !== value.length) el.setSelectionRange(value.length, value.length);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 size-full cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent disabled:cursor-default"
      />
      {verifying && (
        <span role="status" className="sr-only -top-0.5 left-1/2 text-[13px] text-fg">
          {text.verifying}
        </span>
      )}
    </div>
  );
}
