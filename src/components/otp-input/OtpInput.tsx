import {
  Fragment,
  useCallback,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/cn";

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
  /** Shows a sheen sweeping over the cells while the code is being checked. */
  verifying?: boolean;
  /** Blocks interaction. */
  disabled?: boolean;
  /** Focuses the first empty cell on mount. */
  autoFocus?: boolean;
  /** Accessible label for the group. */
  "aria-label"?: string;
  /** Extra classes for the root. */
  className?: string;
}

const accepts = (type: "numeric" | "alphanumeric") =>
  type === "numeric" ? /[0-9]/ : /[a-zA-Z0-9]/;

/**
 * One-time-code input made of single-character cells. Supports typing, paste of a whole code,
 * Backspace navigation, arrow keys and Home/End.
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
  "aria-label": ariaLabel = "Verification code",
  className,
}: OtpInputProps) {
  const [inner, setInner] = useState(defaultValue.slice(0, length));
  const value = (valueProp ?? inner).slice(0, length);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [focused, setFocused] = useState<number | null>(null);
  const id = useId();
  const ok = accepts(type);

  const focusCell = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(length - 1, i))];
    el?.focus();
    el?.select();
  };

  const commit = useCallback(
    (next: string) => {
      if (next === value) return;
      if (valueProp === undefined) setInner(next);
      onValueChange?.(next);
      if (next.length === length && !next.includes(" ")) onComplete?.(next);
    },
    [value, valueProp, onValueChange, onComplete, length],
  );

  // cells are stored in a padded string so a hole is representable
  const cells = Array.from({ length }, (_, i) => value[i] ?? "");
  const toStr = (arr: string[]) => arr.map((c) => c || " ").join("").trimEnd();
  const set = (arr: string[]) => commit(toStr(arr));

  const insert = (start: number, chars: string) => {
    const clean = [...chars].filter((c) => ok.test(c));
    if (!clean.length) return;
    const arr = [...cells];
    let i = start;
    for (const c of clean) {
      if (i >= length) break;
      arr[i++] = c;
    }
    set(arr);
    focusCell(Math.min(i, length - 1));
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const arr = [...cells];
      if (arr[i]) {
        arr[i] = "";
        set(arr);
      } else if (i > 0) {
        arr[i - 1] = "";
        set(arr);
        focusCell(i - 1);
      }
    } else if (e.key === "Delete") {
      e.preventDefault();
      const arr = [...cells];
      arr[i] = "";
      set(arr);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusCell(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusCell(i + 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusCell(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusCell(length - 1);
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      insert(i, e.key);
    }
  };

  const onPaste = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text");
    // a full code pasted anywhere replaces everything
    const clean = [...text].filter((c) => ok.test(c)).join("");
    if (clean.length >= length) insert(0, clean);
    else insert(i, clean);
  };

  const firstEmpty = Math.max(0, cells.findIndex((c) => !c));

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      data-invalid={invalid || undefined}
      className={cn("inline-flex items-center gap-1.5", className)}
    >
      {cells.map((ch, i) => (
        <Fragment key={i}>
          <input
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${id}-${i}`}
            value={ch}
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={autoFocus && i === firstEmpty}
            disabled={disabled}
            inputMode={type === "numeric" ? "numeric" : "text"}
            autoComplete={i === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${i + 1} of ${length}`}
            maxLength={1}
            tabIndex={i === firstEmpty || focused === i ? 0 : -1}
            onChange={(e) => {
              // Fallback for input methods whose keydown reports no usable key (mobile/IME keyboards).
              const v = e.target.value;
              if (!v) {
                const arr = [...cells];
                arr[i] = "";
                set(arr);
              } else insert(i, v);
            }}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPaste={(e) => onPaste(i, e)}
            onFocus={(e) => {
              setFocused(i);
              e.currentTarget.select();
            }}
            onBlur={() => setFocused(null)}
            className={cn(
              "relative h-11 w-[2.625rem] rounded-lg border bg-surface text-center text-[1.125rem] font-normal text-fg caret-transparent outline-none",
              "transition-[background-color,border-color,color,box-shadow] duration-150 ease-out-quint",
              "border-line hover:border-line-strong disabled:pointer-events-none disabled:opacity-45",
              "focus:border-accent focus:bg-sunken focus:shadow-[0_0_0_2px_var(--color-accent-soft)]",
              invalid && "border-transparent bg-danger-bg text-danger hover:border-transparent focus:border-danger-line",
              verifying && "animate-pulse",
            )}
          />
          {separatorAfter.includes(i + 1) && i < length - 1 && (
            <span aria-hidden className="w-[0.5625rem] select-none text-center text-faint">–</span>
          )}
        </Fragment>
      ))}
    </div>
  );
}
