import { useId, useLayoutEffect, useMemo, useRef, useState, type InputHTMLAttributes, type KeyboardEvent } from "react";
import { ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface SuggestInputLabels {
  /** Name of the button that empties the field. */
  clear: string;
  /** Name of the button that opens the suggestions. */
  show: string;
}

const defaultLabels: SuggestInputLabels = { clear: "Clear", show: "Show suggestions" };

export interface SuggestInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "size"> {
  /** Controlled text. */
  value?: string;
  /** Initial text when uncontrolled. */
  defaultValue?: string;
  /** Called with the new text on every edit and when a suggestion is chosen. */
  onValueChange?: (value: string) => void;
  /** Suggestions. They narrow as the text is typed; any text is still accepted. */
  options: readonly string[];
  /** The suggestions are being looked up: the chevron stays usable and the field reports itself busy. */
  loading?: boolean;
  /** Show suggestions in the monospace font (model ids, paths). */
  mono?: boolean;
  /** Class for the outer wrapper. */
  wrapperClassName?: string;
  /** Override any UI text. */
  labels?: Partial<SuggestInputLabels>;
}

/** Nearest ancestor that clips its content (a dialog body, a scroller), or the viewport. */
function clipRect(el: HTMLElement): { top: number; bottom: number } {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY !== "visible") {
      const r = node.getBoundingClientRect();
      return { top: Math.max(r.top, 0), bottom: Math.min(r.bottom, window.innerHeight) };
    }
  }
  return { top: 0, bottom: window.innerHeight };
}

/** A text field with a list of suggestions: any text is accepted, the list only helps. Arrow keys move, Enter picks, Escape closes. */
export function SuggestInput({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  options,
  loading,
  mono,
  wrapperClassName,
  labels,
  className,
  disabled,
  onKeyDown,
  onFocus,
  onBlur,
  ...props
}: SuggestInputProps) {
  const text = { ...defaultLabels, ...labels };
  const [value, setValue] = useControllableState({ value: valueProp, defaultValue, onChange: onValueChange });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [up, setUp] = useState(false);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(() => {
    const needle = value.trim().toLowerCase();
    if (!needle || options.some((o) => o.toLowerCase() === needle)) return [...options];
    return options.filter((o) => o.toLowerCase().includes(needle));
  }, [options, value]);

  const expanded = open && visible.length > 0;

  // Opens upward when there is not room below inside whatever clips it: a list cut off by its container is no list.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!expanded || !root) return;
    const box = root.getBoundingClientRect();
    const clip = clipRect(root);
    const need = Math.min(visible.length * 28 + 8, 224) + 8;
    setUp(clip.bottom - box.bottom < need && box.top - clip.top > clip.bottom - box.bottom);
  }, [expanded, visible.length]);

  const choose = (option: string) => {
    setValue(option);
    setOpen(false);
    setActive(-1);
  };

  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, visible.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (event.key === "Enter" && open && active >= 0 && visible[active]) {
      event.preventDefault();
      choose(visible[active]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };

  const action = "absolute grid size-5 place-items-center rounded-sm text-subtle hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-45";
  return (
    <div ref={rootRef} className={cn("relative flex min-w-0 items-center", wrapperClassName)}>
      <input
        ref={inputRef}
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={(e) => {
          setOpen(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setOpen(false);
          onBlur?.(e);
        }}
        onKeyDown={keys}
        className={cn(
          "h-8 w-full min-w-0 rounded-lg bg-surface pl-2.5 pr-14 text-[0.8125rem] text-fg outline-none ring-1 ring-line placeholder:text-subtle focus:ring-line-strong disabled:opacity-45",
          className,
        )}
        {...props}
      />
      {value && !disabled && (
        <button
          type="button"
          aria-label={text.clear}
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setValue("");
            inputRef.current?.focus();
          }}
          className={cn(action, "right-7")}
        >
          <X className="size-3.5" />
        </button>
      )}
      <button
        type="button"
        aria-label={text.show}
        tabIndex={-1}
        disabled={disabled || (options.length === 0 && !loading)}
        aria-busy={loading || undefined}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (open) setOpen(false);
          else {
            setOpen(true);
            inputRef.current?.focus();
          }
        }}
        className={cn(action, "right-1.5")}
      >
        <ChevronDown className="size-3.5" />
      </button>
      {expanded && (
        <ul
          id={listId}
          role="listbox"
          className={cn(
            "absolute inset-x-0 z-40 m-0 max-h-56 list-none overflow-auto rounded-lg border border-line bg-raised p-1 shadow-overlay",
            up ? "bottom-[calc(100%+4px)]" : "top-[calc(100%+4px)]",
          )}
        >
          {visible.map((option, i) => (
            <li
              key={option}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(option);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("cursor-pointer rounded-md px-2 py-1 text-[0.8125rem]", mono && "font-mono", i === active ? "bg-accent-soft text-fg" : "text-fg-soft")}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
