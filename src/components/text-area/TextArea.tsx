import {
  forwardRef,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/cn";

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
  /** Called when the expand button is toggled. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Called on Cmd/Ctrl+Enter. */
  onSubmit_?: (value: string) => void;
  /** Class for the outer wrapper. */
  className?: string;
}

const LINE = 20;
const PAD = 14; // 6px top + 6px bottom + 2px border
const nf = new Intl.NumberFormat("en-US");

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
    onExpandedChange,
    onSubmit_,
    className,
    id,
    disabled,
    maxLength,
    ...props
  },
  ref,
) {
  const auto = useId();
  const areaId = id ?? auto;
  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  const [inner, setInner] = useState(defaultValue ?? "");
  const [expanded, setExpanded] = useState(false);
  const current = value ?? inner;
  const min = (expanded ? Math.max(expandedRows, minRows) : minRows) * LINE + PAD;
  const max = Math.max(maxRows, expanded ? expandedRows : 0) * LINE + PAD;

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(max, Math.max(min, el.scrollHeight + 2))}px`;
  }, [current, min, max]);

  const describedBy = error ? `${areaId}-error` : hint ? `${areaId}-hint` : undefined;
  const over = maxLength !== undefined && current.length > maxLength;

  return (
    <div className={cn("flex w-full flex-col", className)}>
      <label
        htmlFor={areaId}
        className={cn(hideLabel ? "sr-only" : "mb-1.5 flex items-baseline gap-1.5 text-[0.8125rem] font-medium leading-5 text-fg")}
      >
        {label}
        {optional ? (
          <span className="text-xs font-normal text-subtle">{typeof optional === "string" ? optional : "Optional"}</span>
        ) : null}
      </label>
      <div className="relative">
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
            if (value === undefined) setInner(e.target.value);
            onValueChange?.(e.target.value);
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
            "block w-full resize-none rounded-md border bg-surface px-2.5 py-1.5 text-[0.8125rem] leading-5 text-fg outline-none",
            "transition-[border-color,box-shadow,height] duration-200 ease-out-quint placeholder:text-faint",
            "focus:border-line-strong focus:shadow-[0_0_0_3px_rgb(255_255_255/0.05)]",
            "disabled:opacity-50",
            expandable && "pr-9",
            error ? "border-danger-line focus:border-danger-strong" : "border-line hover:border-line-strong",
          )}
          {...props}
        />
        {expandable ? (
          <button
            type="button"
            aria-label={expanded ? "Collapse" : "Expand"}
            aria-pressed={expanded}
            disabled={disabled}
            onClick={() => {
              setExpanded(!expanded);
              onExpandedChange?.(!expanded);
            }}
            className="absolute right-1.5 top-1.5 inline-flex size-6 items-center justify-center rounded-sm text-subtle transition-colors duration-150 hover:bg-raised hover:text-fg disabled:pointer-events-none"
          >
            {expanded ? <Minimize2 className="size-3.5 stroke-[1.5]" /> : <Maximize2 className="size-3.5 stroke-[1.5]" />}
          </button>
        ) : null}
      </div>
      {error || hint || (showCount && maxLength) ? (
        <div className="mt-1 flex items-start justify-between gap-3 text-xs leading-[1.125rem]">
          {error ? (
            <p id={`${areaId}-error`} role="alert" className="animate-fade-in text-[#e5776e]">
              {error}
            </p>
          ) : hint ? (
            <p id={`${areaId}-hint`} className="text-subtle">
              {hint}
            </p>
          ) : (
            <span />
          )}
          {showCount && maxLength ? (
            <span className={cn("shrink-0 tabular-nums tracking-wide", over ? "text-[#e5776e]" : "text-subtle")} aria-live="polite">
              {nf.format(current.length)}/{nf.format(maxLength)}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
