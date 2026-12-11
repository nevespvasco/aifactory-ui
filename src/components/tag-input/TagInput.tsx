import { useId, useRef, useState, type ClipboardEvent, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** Every UI text of the field that is not a prop of its own (label, hint and placeholder have props). Entries with values are functions. */
export interface TagInputLabels {
  /** Quiet marker next to the label when `optional` is `true`. */
  optional: string;
  /** Accessible name of the list of tags. */
  added: string;
  /** Accessible name of a tag's remove button. */
  remove: (tag: string) => string;
  /** Error shown when the tag limit is reached. */
  limit: (max: number) => string;
  /** Screen-reader announcement after tags were added. */
  announceAdded: (tags: string[]) => string;
  /** Screen-reader announcement after a tag was removed. */
  announceRemoved: (tag: string) => string;
}

const defaultLabels: TagInputLabels = {
  optional: "Optional",
  added: "Added",
  remove: (tag) => `Remove ${tag}`,
  limit: (max) => `You can add up to ${max}.`,
  announceAdded: (tags) => `Added ${tags.join(", ")}`,
  announceRemoved: (tag) => `Removed ${tag}`,
};

export interface TagInputProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "placeholder"> {
  /** Field label, rendered above the input. */
  label: ReactNode;
  /** Shows a quiet "Optional" marker next to the label (pass a string to change the wording). */
  optional?: boolean | string;
  /** Helper text under the field. Hidden while an error is shown. */
  hint?: ReactNode;
  /** Controlled list of tags. */
  value?: string[];
  /** Initial tags (uncontrolled). */
  defaultValue?: string[];
  /** Called with the new list whenever a tag is added or removed. */
  onValueChange?: (value: string[]) => void;
  /** Placeholder of the text input. */
  placeholder?: string;
  /** Maximum number of tags; also shows a `count/max` counter. */
  max?: number;
  /** Shows a round initial in front of each tag (people, emails). */
  avatars?: boolean;
  /** Also split typed and pasted text on spaces (emails); commas and new lines always split. */
  splitOnSpace?: boolean;
  /** Return an error message to reject a tag, or nothing to accept it. */
  validate?: (tag: string) => string | undefined | null;
  /** Blocks interaction. */
  disabled?: boolean;
  /** Override any UI text. */
  labels?: Partial<TagInputLabels>;
  /** Class for the outer wrapper. */
  className?: string;
}

/** Multi-value text input: Enter or comma adds a tag, Backspace removes the last, pasting a list adds them all. */
export function TagInput({
  label,
  optional,
  hint,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Add more...",
  max,
  avatars,
  splitOnSpace,
  validate,
  disabled,
  labels: labelOverrides,
  className,
  ...rest
}: TagInputProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [tags, commit] = useControllableState<string[]>({ value, defaultValue: defaultValue ?? [], onChange: onValueChange });
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const full = max !== undefined && tags.length >= max;

  const add = (raw: string) => {
    const parts = raw
      .split(splitOnSpace ? /[\s,;]+/ : /[,\n;]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (!parts.length) return true;
    const next = [...tags];
    let problem: string | null = null;
    for (const part of parts) {
      if (next.some((t) => t.toLowerCase() === part.toLowerCase())) continue;
      if (max !== undefined && next.length >= max) {
        problem = text.limit(max);
        break;
      }
      const invalid = validate?.(part);
      if (invalid) {
        problem = invalid;
        continue;
      }
      next.push(part);
    }
    setError(problem);
    if (next.length !== tags.length) {
      commit(next);
      setStatus(text.announceAdded(next.slice(tags.length)));
    }
    return !problem;
  };

  const remove = (index: number) => {
    setStatus(text.announceRemoved(tags[index]!));
    commit(tags.filter((_, i) => i !== index));
    setError(null);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || (splitOnSpace && e.key === " ")) {
      if (draft.trim()) {
        e.preventDefault();
        if (add(draft)) setDraft("");
      } else if (e.key !== "Enter") {
        e.preventDefault();
      }
    } else if (e.key === "Backspace" && !draft && tags.length) {
      e.preventDefault();
      remove(tags.length - 1);
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    if (/[,\n;]/.test(text) || (splitOnSpace && /\s/.test(text.trim()))) {
      e.preventDefault();
      add(draft + text);
      setDraft("");
    }
  };

  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div {...rest} className={cn("flex w-full flex-col", className)}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline gap-1.5 text-[0.8125rem] font-medium leading-5 text-fg">
        {label}
        {optional ? (
          <span className="text-xs font-normal text-subtle">{typeof optional === "string" ? optional : text.optional}</span>
        ) : null}
      </label>
      <div
        className={cn(
          "flex min-h-8 cursor-text flex-wrap items-center gap-1 rounded-md border bg-surface p-[0.1875rem]",
          "transition-[border-color,box-shadow] duration-150 ease-out-quint",
          "focus-within:border-line-strong focus-within:shadow-[0_0_0_3px_rgb(255_255_255/0.05)]",
          error ? "border-danger-line" : "border-line hover:border-line-strong",
          disabled && "pointer-events-none opacity-50",
        )}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
            inputRef.current?.focus();
          }
        }}
      >
        <ul className="contents" aria-label={text.added}>
          {tags.map((tag, i) => (
            <li
              key={tag}
              className={cn(
                "flex h-6 max-w-full animate-pop-in items-center gap-[0.3125rem] rounded-sm border border-line bg-raised pr-[0.1875rem] text-[0.796875rem] text-fg",
                avatars ? "pl-[0.1875rem]" : "pl-2",
              )}
            >
              {avatars ? (
                <span
                  aria-hidden
                  className="flex size-[1.125rem] shrink-0 items-center justify-center rounded-full bg-[#3a3a3e] text-[0.625rem] font-medium uppercase text-fg-soft"
                >
                  {tag.charAt(0)}
                </span>
              ) : null}
              <span className="truncate">{tag}</span>
              <button
                type="button"
                aria-label={text.remove(tag)}
                disabled={disabled}
                onClick={() => remove(i)}
                className="inline-flex size-4 shrink-0 items-center justify-center rounded-xs text-muted transition-colors duration-150 hover:bg-hover hover:text-fg"
              >
                <X className="size-3 stroke-2" />
              </button>
            </li>
          ))}
        </ul>
        <input
          ref={inputRef}
          id={id}
          value={draft}
          disabled={disabled}
          placeholder={full ? "" : placeholder}
          readOnly={full}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onBlur={() => {
            if (draft.trim() && add(draft)) setDraft("");
          }}
          className="h-6 min-w-[7.5rem] flex-1 bg-transparent px-1.5 text-[0.8125rem] text-fg outline-none placeholder:text-faint"
        />
      </div>
      {error || hint || max !== undefined ? (
        <div className="mt-1 flex items-start justify-between gap-3 text-xs leading-[1.125rem]">
          {error ? (
            <p id={`${id}-error`} role="alert" className="animate-fade-in text-[#e5776e]">
              {error}
            </p>
          ) : hint ? (
            <p id={`${id}-hint`} className="text-subtle">
              {hint}
            </p>
          ) : (
            <span />
          )}
          {max !== undefined ? (
            <span className="shrink-0 tabular-nums tracking-wide text-subtle">
              {tags.length}/{max}
            </span>
          ) : null}
        </div>
      ) : null}
      <span aria-live="polite" className="sr-only">
        {status}
      </span>
    </div>
  );
}
