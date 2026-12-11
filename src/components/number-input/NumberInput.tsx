import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";

export interface NumberInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "prefix" | "size" | "type"> {
  /** Controlled value. `null` means empty. */
  value?: number | null;
  /** Initial value when uncontrolled. */
  defaultValue?: number | null;
  /** Fires whenever the committed value changes (stepper, keyboard, blur or Enter). */
  onValueChange?: (value: number | null) => void;
  /** Lower bound. */
  min?: number;
  /** Upper bound. */
  max?: number;
  /** Amount added by the steppers and the arrow keys. */
  step?: number;
  /** Amount added by Page Up / Page Down. Defaults to `step * 10`. */
  largeStep?: number;
  /** `Intl.NumberFormat` options used to display the value, e.g. `{ minimumFractionDigits: 2 }`. */
  formatOptions?: Intl.NumberFormatOptions;
  /** Locale for formatting and parsing. */
  locale?: string;
  /** Visible label above the field. */
  label?: ReactNode;
  /** Helper text below the field. */
  hint?: ReactNode;
  /** Muted text before the value (e.g. a currency symbol). */
  prefix?: ReactNode;
  /** Muted text after the value (e.g. a unit). */
  suffix?: ReactNode;
  /** Marks the field as invalid and tints the hint. */
  invalid?: boolean;
  /** Class for the outer wrapper. */
  className?: string;
}

const clamp = (n: number, min?: number, max?: number) =>
  Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));

/** Round away float noise from repeated steps (0.1 + 0.2). */
const tidy = (n: number) => Number(n.toFixed(10));

function parse(text: string, locale?: string): number | null {
  const parts = new Intl.NumberFormat(locale).formatToParts(-12345.6);
  const group = parts.find((p) => p.type === "group")?.value ?? ",";
  const decimal = parts.find((p) => p.type === "decimal")?.value ?? ".";
  const cleaned = text
    .split(group).join("")
    .replace(decimal, ".")
    .replace(/[^\d.\-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Numeric field with stepper buttons, arrow and Page Up/Down keys, min/max clamping and locale-aware formatting; optional label, hint, prefix and suffix. */
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(function NumberInput(
  {
    value: valueProp,
    defaultValue = null,
    onValueChange,
    min,
    max,
    step = 1,
    largeStep,
    formatOptions,
    locale,
    label,
    hint,
    prefix,
    suffix,
    invalid,
    disabled,
    className,
    id,
    onBlur,
    onKeyDown,
    ...props
  },
  ref,
) {
  const uid = useId();
  const inputId = id ?? `${uid}-input`;
  const hintId = `${uid}-hint`;
  const controlled = valueProp !== undefined;
  const [inner, setInner] = useState<number | null>(defaultValue);
  const value = controlled ? valueProp : inner;
  const fmt = useCallback(
    (n: number | null) => (n === null ? "" : new Intl.NumberFormat(locale, formatOptions).format(n)),
    [locale, formatOptions],
  );
  const [text, setText] = useState(() => fmt(value));
  const [editing, setEditing] = useState(false);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    if (!editing) setText(fmt(value));
  }, [value, editing, fmt]);

  const commit = useCallback(
    (next: number | null) => {
      const v = next === null ? null : tidy(clamp(next, min, max));
      if (!controlled) setInner(v);
      if (v !== valueRef.current) onValueChange?.(v);
      valueRef.current = v;
      setText(fmt(v));
      return v;
    },
    [controlled, fmt, max, min, onValueChange],
  );

  const bump = useCallback(
    (delta: number) => {
      const base = valueRef.current ?? min ?? 0;
      commit(valueRef.current === null ? base : base + delta);
    },
    [commit, min],
  );

  // Hold-to-repeat on the stepper buttons.
  const timers = useRef<{ t?: number; i?: number }>({});
  const stopRepeat = useCallback(() => {
    window.clearTimeout(timers.current.t);
    window.clearInterval(timers.current.i);
  }, []);
  useEffect(() => stopRepeat, [stopRepeat]);
  const startRepeat = (delta: number) => {
    bump(delta);
    stopRepeat();
    timers.current.t = window.setTimeout(() => {
      timers.current.i = window.setInterval(() => bump(delta), 60);
    }, 400);
  };

  const big = largeStep ?? step * 10;
  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    const m = e.shiftKey ? big : step;
    const act = (fn: () => void) => {
      e.preventDefault();
      fn();
    };
    switch (e.key) {
      case "ArrowUp": return act(() => bump(m));
      case "ArrowDown": return act(() => bump(-m));
      case "PageUp": return act(() => bump(big));
      case "PageDown": return act(() => bump(-big));
      case "Home": if (min !== undefined) act(() => commit(min)); return;
      case "End": if (max !== undefined) act(() => commit(max)); return;
      case "Enter": commit(parse(text, locale)); return;
    }
  };

  const atMin = value !== null && min !== undefined && value <= min;
  const atMax = value !== null && max !== undefined && value >= max;

  const stepper = (delta: number, icon: ReactNode, name: string, off: boolean) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={name}
      aria-controls={inputId}
      disabled={disabled || off}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        document.getElementById(inputId)?.focus();
        startRepeat(delta);
      }}
      onPointerUp={stopRepeat}
      onPointerLeave={stopRepeat}
      onPointerCancel={stopRepeat}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          bump(delta);
        }
      }}
      className="flex size-6 items-center justify-center rounded-sm text-subtle transition-colors duration-150 ease-out-quint hover:text-fg active:text-fg disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]"
    >
      {icon}
    </button>
  );

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", disabled && "opacity-60", className)}>
      {label && (
        <label htmlFor={inputId} className="text-[0.8125rem] font-medium leading-5 text-fg">
          {label}
        </label>
      )}
      <div
        className={cn(
          "flex h-8 items-center gap-1.5 rounded-md border bg-surface pl-2.5 pr-1.5 transition-[border-color,box-shadow] duration-150 ease-out-quint",
          "hover:border-line-strong focus-within:border-line-strong focus-within:shadow-[0_0_0_2px_rgb(255_255_255/0.08)]",
          invalid ? "border-danger-line" : "border-line",
        )}
      >
        {prefix && <span className="-mr-1 shrink-0 text-sm text-muted">{prefix}</span>}
        <input
          {...props}
          ref={ref}
          id={inputId}
          role="spinbutton"
          type="text"
          inputMode={step % 1 === 0 && (min ?? 0) >= 0 ? "numeric" : "decimal"}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          aria-valuenow={value ?? undefined}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={value === null ? undefined : fmt(value)}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? hintId : props["aria-describedby"]}
          value={text}
          onFocus={(e) => {
            setEditing(true);
            props.onFocus?.(e);
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => {
            setEditing(false);
            commit(parse(text, locale));
            onBlur?.(e);
          }}
          onKeyDown={handleKey}
          style={{ fieldSizing: "content" } as React.CSSProperties}
          className="min-w-[1ch] max-w-full bg-transparent text-sm text-fg outline-none outline-offset-0 placeholder:text-subtle focus-visible:outline-none"
        />
        {suffix && <span className="ml-1 shrink-0 text-sm text-subtle">{suffix}</span>}
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {stepper(-step, <Minus />, "Decrease", atMin)}
          {stepper(step, <Plus />, "Increase", atMax)}
        </div>
      </div>
      {hint && (
        <p id={hintId} className={cn("mt-0 text-xs leading-4 text-subtle", invalid && "text-danger")}>
          {hint}
        </p>
      )}
    </div>
  );
});
