import {
  forwardRef,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useEffect,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** Every UI text of the field that is not a prop of its own (label, hint, error and placeholder have props). */
export interface TextAreaLabels {
  /** Quiet marker next to the label when `optional` is `true`. */
  optional: string;
  /** Accessible name of the expand button while collapsed. */
  expand: string;
  /** Accessible name of the expand button while expanded. */
  collapse: string;
}

const defaultLabels: TextAreaLabels = { optional: "Optional", expand: "More room", collapse: "Less room" };

export interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "defaultValue"> {
  /** Field label, rendered above the textarea. */
  label: ReactNode;
  /** Visually hides the label while keeping it in the DOM as the accessible name (use when the surrounding UI already shows a heading). */
  hideLabel?: boolean;
  /** Shows a quiet "Optional" marker next to the label (pass a string to change the wording). */
  optional?: boolean | string;
  /** Helper text under the field. Hidden while `error` is shown. */
  hint?: ReactNode;
  /** Error message. Turns the border red and sets `aria-invalid`. */
  error?: ReactNode;
  /** Controlled value. */
  value?: string;
  /** Initial value (uncontrolled). */
  defaultValue?: string;
  /** Called with the new value on every edit. */
  onValueChange?: (value: string) => void;
  /** Smallest height, in text rows. */
  minRows?: number;
  /** Largest height before the field scrolls, in text rows. */
  maxRows?: number;
  /** Shows a `current/max` counter under the field (needs `maxLength`). */
  showCount?: boolean;
  /** Adds an expand/collapse button in the top-right corner. */
  expandable?: boolean;
  /** Height used while expanded, in text rows. */
  expandedRows?: number;
  /** Controlled expanded state. */
  expanded?: boolean;
  /** Initial expanded state (uncontrolled). */
  defaultExpanded?: boolean;
  /** Called when the expand button is toggled. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Called on Cmd/Ctrl+Enter. */
  onSubmit_?: (value: string) => void;
  /** BCP 47 locale of the counter numbers (defaults to English). */
  locale?: string;
  /** Formats a number of the `current/max` counter. Defaults to `Intl.NumberFormat` with `locale`. */
  formatCount?: (value: number) => string;
  /** Plays the entrance of the hint, counter and expand icon on mount (changes of state always animate). */
  animateIn?: boolean;
  /** Override any UI text. */
  labels?: Partial<TextAreaLabels>;
  /** Class for the outer wrapper. */
  className?: string;
}

const msg = "animate-[ui-in_0.26s_var(--ease-out-quint)_backwards] [--in-y:-3px] [--in-blur:2px]";
const LINE = 20;
const PAD = 14; // 6px top + 6px bottom + 2px border
// api-audit-ignore format the default locale is a single named constant, kept so the counter renders as before
const DEFAULT_LOCALE = "en-US";

/** Auto-growing multi-line input with label, hint, counter and optional expand toggle. */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  {
    label,
    hideLabel,
    optional,
    hint,
    error,
    value,
    defaultValue,
    onValueChange,
    onChange,
    onKeyDown,
    minRows = 2,
    maxRows = 12,
    showCount,
    expandable,
    expandedRows = 12,
    expanded: expandedProp,
    defaultExpanded = false,
    onExpandedChange,
    onSubmit_,
    locale = DEFAULT_LOCALE,
    formatCount,
    animateIn,
    labels: labelOverrides,
    className,
    id,
    disabled,
    maxLength,
    ...props
  },
  ref,
) {
  const text = { ...defaultLabels, ...labelOverrides };
  const auto = useId();
  const areaId = id ?? auto;
  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  const [current, setCurrent] = useControllableState({ value, defaultValue: defaultValue ?? "", onChange: onValueChange });
  const [expanded, setExpanded] = useControllableState({ value: expandedProp, defaultValue: defaultExpanded, onChange: onExpandedChange });
  const nf = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const count = formatCount ?? ((n: number) => nf.format(n));
  const min = (expanded ? Math.max(expandedRows, minRows) : minRows) * LINE + PAD;
  const max = Math.max(maxRows, expanded ? expandedRows : 0) * LINE + PAD;

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(max, Math.max(min, el.scrollHeight))}px`;
  }, [current, min, max]);

  const [settled, setSettled] = useState(false);
  useEffect(() => setSettled(true), []);
  const play = animateIn || settled;
  const describedBy = error ? `${areaId}-error` : hint ? `${areaId}-hint` : undefined;
  const over = maxLength !== undefined && current.length > maxLength;

  return (
    <div className={cn("flex w-full flex-col", className)}>
      <label
        htmlFor={areaId}
        className={cn(hideLabel ? "sr-only" : "mb-2 flex items-baseline gap-1.5 text-[13px] font-medium leading-4 text-white/92 light:text-fg")}
      >
        {label}
        {optional ? (
          <span className="text-xs font-normal leading-[15px] text-muted">{typeof optional === "string" ? optional : text.optional}</span>
        ) : null}
      </label>
      <div
        className={cn(
          "relative rounded-[8px] bg-[#1c1c1e] [box-shadow:0_0_0_var(--rw)_var(--rc),var(--drop)] [--rw:0.5px] [--drop:0_1px_2px_rgb(0_0_0/0.4)] [transition:box-shadow_0.14s_ease]",
          "light:bg-surface light:[--drop:0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.05)]",
          error
            ? "[--rc:var(--color-danger-line)] focus-within:[--rc:var(--color-danger-strong)] focus-within:[--rw:1px]"
            : "[--rc:rgb(255_255_255/0.14)] hover:[--rc:rgb(255_255_255/0.2)] focus-within:[--rc:rgb(255_255_255/0.3)] focus-within:[--rw:1px] " +
              "light:[--rc:rgb(0_0_0/0.08)] light:hover:[--rc:rgb(0_0_0/0.14)] light:focus-within:[--rc:rgb(0_0_0/0.3)]",
          disabled && "opacity-50",
        )}
      >
        <textarea
          ref={(node) => {
            innerRef.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          id={areaId}
          value={current}
          disabled={disabled}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => {
            setCurrent(e.target.value);
            onChange?.(e);
          }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && onSubmit_) {
              e.preventDefault();
              onSubmit_(current);
            }
          }}
          className={cn(
            "block w-full resize-none rounded-[8px] bg-transparent px-2.5 py-[7px] text-[13px] leading-5 text-fg outline-none",
            "[transition:height_0.3s_var(--ease-out-quint)] placeholder:text-faint",
            expandable && "pr-9",
          )}
          {...props}
        />
        {expandable ? (
          <button
            type="button"
            aria-label={expanded ? text.collapse : text.expand}
            aria-pressed={expanded}
            disabled={disabled}
            onClick={() => {
              setExpanded(!expanded);
            }}
            className="absolute right-1 top-1 inline-flex size-[26px] items-center justify-center rounded-md text-white/50 transition-colors duration-[140ms] ease-[ease] hover:bg-white/7 hover:text-white/90 disabled:pointer-events-none"
          >
            <span
              key={expanded ? "less" : "more"}
              className={cn("inline-flex", play && "animate-[ui-in_0.28s_var(--ease-out-quint)_backwards] [--in-y:0px] [--in-scale:0.6] [--in-blur:2px]")}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden>
                <path d={expanded ? "M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" : "M15 3h6v6M21 3l-7 7M3 21l7-7M9 21H3v-6"} />
              </svg>
            </span>
          </button>
        ) : null}
      </div>
      {error || hint || (showCount && maxLength) ? (
        <div className="mt-1.5 flex items-start justify-between gap-3 text-xs leading-[15px]">
          {error ? (
            <p id={`${areaId}-error`} role="alert" className={cn("text-[#e5776e]", play && msg)}>
              {error}
            </p>
          ) : hint ? (
            <p id={`${areaId}-hint`} className={cn("text-muted", play && msg)}>
              {hint}
            </p>
          ) : (
            <span />
          )}
          {showCount && maxLength ? (
            <span className={cn("shrink-0 tabular-nums", over ? "text-[#e5776e]" : "text-white/50 light:text-black/60")} aria-live="polite">
              {count(current.length)}/{count(maxLength)}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
