import { forwardRef, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface SearchFieldLabels {
  /** Accessible name of the clear button. */
  clear: string;
}

const defaultLabels: SearchFieldLabels = { clear: "Clear search" };

export interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "type" | "size"> {
  /** Controlled text. */
  value?: string;
  /** Initial text when uncontrolled. */
  defaultValue?: string;
  /** Called with the new text on every edit, and with `""` when cleared. */
  onValueChange?: (value: string) => void;
  /** Shown at the right while the field is empty (a key hint such as `/`). */
  hint?: ReactNode;
  /** Class for the outer wrapper. */
  wrapperClassName?: string;
  /** Override any UI text. */
  labels?: Partial<SearchFieldLabels>;
}

/** A compact search box: a magnifier, a clear button once there is text (Escape clears too) and an optional key hint. */
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { value: valueProp, defaultValue = "", onValueChange, hint, wrapperClassName, labels, className, onKeyDown, ...props },
  ref,
) {
  const text = { ...defaultLabels, ...labels };
  const [value, setValue] = useControllableState({ value: valueProp, defaultValue, onChange: onValueChange });
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.key === "Escape" && value) {
      e.stopPropagation();
      setValue("");
    }
  };
  return (
    <div className={cn("group/search relative flex h-8 min-w-0 items-center rounded-lg bg-surface text-fg focus-within:ring-1 focus-within:ring-line-strong", wrapperClassName)}>
      <Search aria-hidden className="pointer-events-none absolute left-2.5 size-3.5 text-subtle" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKey}
        className={cn("h-full min-w-0 flex-1 bg-transparent pl-8 pr-8 text-[0.8125rem] outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:hidden", className)}
        {...props}
      />
      {value ? (
        <button type="button" aria-label={text.clear} onClick={() => setValue("")} className="absolute right-1.5 grid size-5 place-items-center rounded-sm text-subtle hover:bg-raised hover:text-fg">
          <X className="size-3.5" />
        </button>
      ) : hint ? (
        <span className="pointer-events-none absolute right-2 text-[0.6875rem] text-subtle">{hint}</span>
      ) : null}
    </div>
  );
});
