import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** Every UI text of the picker that is not a prop of its own (label, hint, error and placeholder have props). */
export interface TimePickerLabels {
  /** Quiet marker next to the label when `optional` is `true`. */
  optional: string;
  /** Suffix of morning times in the 12-hour display. */
  am: string;
  /** Suffix of afternoon times in the 12-hour display. */
  pm: string;
  /** Name of the button that opens the list of times. */
  showTimes: string;
  /** Name of the button that closes the list of times. */
  hideTimes: string;
}

const defaultLabels: TimePickerLabels = { optional: "Optional", am: "AM", pm: "PM", showTimes: "Show times", hideTimes: "Hide times" };

export interface TimePickerProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "placeholder"> {
  /** Field label, rendered above the field. */
  label: ReactNode;
  /** Shows a quiet "Optional" marker next to the label (pass a string to change the wording). */
  optional?: boolean | string;
  /** Helper text under the field. */
  hint?: ReactNode;
  /** Error message. Turns the border red. */
  error?: ReactNode;
  /** Controlled value as 24-hour `HH:mm`, or `null` for none. */
  value?: string | null;
  /** Initial value (uncontrolled) as 24-hour `HH:mm`. */
  defaultValue?: string | null;
  /** Called with the picked `HH:mm`, or `null` when cleared. */
  onValueChange?: (value: string | null) => void;
  /** Text shown in the field while nothing is picked. */
  placeholder?: string;
  /** Minutes between options. */
  step?: number;
  /** First offered time, `HH:mm`. */
  min?: string;
  /** Last offered time, `HH:mm`. */
  max?: string;
  /** 12-hour (`9:30 AM`) or 24-hour (`09:30`) display. */
  hourCycle?: 12 | 24;
  /** Adds a first option that clears the value, labelled with `placeholder`. Emptying the field clears it either way. */
  clearable?: boolean;
  /** Blocks interaction. */
  disabled?: boolean;
  /** Controlled open state of the list of times. */
  open?: boolean;
  /** Opens the list on mount (uncontrolled). */
  defaultOpen?: boolean;
  /** Called when the list opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Form field name. */
  name?: string;
  /** Override any UI text. */
  labels?: Partial<TimePickerLabels>;
  /** Class for the outer wrapper. */
  className?: string;
}

const ROW = 32;
const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const pad = (n: number) => String(n).padStart(2, "0");

/** Formats a 24-hour `HH:mm` string for display. */
export function formatTime(value: string, hourCycle: 12 | 24 = 12, labels: Pick<TimePickerLabels, "am" | "pm"> = defaultLabels) {
  const total = toMinutes(value);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  if (hourCycle === 24) return `${pad(h)}:${pad(m)}`;
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h < 12 ? labels.am : labels.pm}`;
}

function parseTime(text: string, labels: Pick<TimePickerLabels, "am" | "pm">): string | null {
  const m = text.trim().toLowerCase().match(/^(\d{1,2})(?:[:.h]?(\d{2}))?\s*(\D*)$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  const suffix = m[3].replace(/[\s.]/g, "");
  if (min > 59) return null;
  if (suffix) {
    const am = labels.am.toLowerCase().replace(/[\s.]/g, "");
    const pm = labels.pm.toLowerCase().replace(/[\s.]/g, "");
    if (suffix === pm || suffix === "p" || suffix === "pm") {
      if (h < 1 || h > 12) return null;
      h = h % 12 + 12;
    } else if (suffix === am || suffix === "a" || suffix === "am") {
      if (h < 1 || h > 12) return null;
      h = h % 12;
    } else return null;
  }
  if (h > 23) return null;
  return `${pad(h)}:${pad(min)}`;
}

/** Time-of-day picker: a field with an editable time and a list of times that opens below it (combobox + listbox). */
export function TimePicker({
  label,
  optional,
  hint,
  error,
  value,
  defaultValue = null,
  onValueChange,
  placeholder = "Select a time",
  step = 30,
  min = "00:00",
  max = "23:59",
  hourCycle = 12,
  clearable,
  disabled,
  open,
  defaultOpen = false,
  onOpenChange,
  name,
  labels: labelOverrides,
  className,
  ...rest
}: TimePickerProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const id = useId();
  const [current, setCurrent] = useControllableState<string | null>({ value, defaultValue, onChange: onValueChange });
  const [isOpen, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });
  const [draft, setDraft] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const options = useMemo(() => {
    const out: string[] = [];
    const safeStep = Math.max(1, step);
    for (let t = toMinutes(min); t <= toMinutes(max); t += safeStep) out.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
    if (current && !out.includes(current)) out.push(current);
    return out.sort();
  }, [step, min, max, current]);
  const rows = useMemo(() => (clearable ? [null, ...options] : options), [clearable, options]);

  const shown = draft ?? (current ? formatTime(current, hourCycle, text) : "");
  const activeIndex = rows.findIndex((r) => r === active);
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const optionId = (t: string | null) => `${id}-opt-${t ?? "none"}`;

  const close = () => {
    setOpen(false);
    setDraft(null);
  };
  const choose = (t: string | null) => {
    setCurrent(t);
    setDraft(null);
    setOpen(false);
    inputRef.current?.focus();
  };
  const commit = () => {
    if (draft === null) return;
    if (draft.trim() === "") setCurrent(null);
    else {
      const parsed = parseTime(draft, text);
      if (parsed) setCurrent(parsed);
    }
    setDraft(null);
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    let target: string | null = current ?? null;
    if (target === null) {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const times = rows.filter((r): r is string => r !== null);
      target = times.find((t) => toMinutes(t) > nowMin) ?? times[times.length - 1] ?? null;
    }
    setActive(target);
    const el = listRef.current;
    const at = rows.findIndex((r) => r === target);
    if (el && at >= 0) el.scrollTop = Math.max(0, at * ROW + 4 + ROW / 2 - el.clientHeight / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const move = (to: number) => {
    const next = rows[Math.max(0, Math.min(rows.length - 1, to))] ?? null;
    setActive(next);
    const el = listRef.current;
    if (!el) return;
    const top = Math.max(0, Math.min(rows.length - 1, to)) * ROW + 4;
    if (top < el.scrollTop + 4) el.scrollTop = Math.max(0, top - 4);
    else if (top + ROW > el.scrollTop + el.clientHeight - 4) el.scrollTop = top + ROW + 4 - el.clientHeight;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const dir = e.key === "ArrowDown" ? 1 : -1;
      if (!isOpen) setOpen(true);
      else move((activeIndex < 0 ? (dir > 0 ? -1 : rows.length) : activeIndex) + dir);
    } else if (e.key === "Enter") {
      if (isOpen && activeIndex >= 0 && draft === null) {
        e.preventDefault();
        choose(rows[activeIndex]);
      } else {
        commit();
        setOpen(false);
      }
    } else if (e.key === "Escape" && isOpen) {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      commit();
      setOpen(false);
    }
  };

  return (
    <div {...rest} className={cn("flex w-full flex-col", className)}>
      <div className="mb-1.5 flex items-baseline gap-1.5">
        <label id={`${id}-label`} htmlFor={id} className="text-[13px] font-medium leading-5 text-white/92">
          {label}
        </label>
        {optional ? <span className="text-xs font-normal leading-4 text-muted">{typeof optional === "string" ? optional : text.optional}</span> : null}
      </div>
      <div ref={wrapRef} className="relative">
        <div
          data-state={isOpen ? "open" : "closed"}
          className={cn(
            "flex h-8 items-center gap-2 rounded-[7px] bg-surface pl-2.5 pr-1 transition-shadow",
            error
              ? "shadow-[0_0_0_0.5px_var(--color-danger-line),0_1px_2px_rgb(0_0_0/0.4)]"
              : "ring-card-strong hover:shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.4)]",
            "focus-within:shadow-[0_0_0_1px_rgb(255_255_255/0.3),0_1px_2px_rgb(0_0_0/0.4)] data-[state=open]:shadow-[0_0_0_1px_rgb(255_255_255/0.3),0_1px_2px_rgb(0_0_0/0.4)]",
            disabled && "pointer-events-none opacity-50",
          )}
        >
          <Clock aria-hidden className="size-4 shrink-0 stroke-[1.5] text-white/50" />
          <input
            ref={inputRef}
            id={id}
            role="combobox"
            type="text"
            autoComplete="off"
            spellCheck={false}
            aria-labelledby={`${id}-label`}
            aria-expanded={isOpen}
            aria-controls={`${id}-list`}
            aria-autocomplete="none"
            aria-activedescendant={isOpen && activeIndex >= 0 ? optionId(rows[activeIndex]) : undefined}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            placeholder={placeholder}
            disabled={disabled}
            value={shown}
            onChange={(e) => {
              setDraft(e.target.value);
              if (!isOpen) setOpen(true);
            }}
            onClick={() => setOpen(true)}
            onBlur={commit}
            onKeyDown={onKeyDown}
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-white/90 outline-none placeholder:text-muted"
          />
          <button
            type="button"
            disabled={disabled}
            aria-label={isOpen ? text.hideTimes : text.showTimes}
            aria-expanded={isOpen}
            aria-controls={`${id}-list`}
            onClick={() => (isOpen ? close() : setOpen(true))}
            className="group grid size-6 shrink-0 place-items-center rounded-[5px] text-white/50 outline-none transition-[background-color,color] duration-[120ms] hover:bg-white/7 hover:text-white/90"
          >
            <svg
              aria-hidden
              viewBox="0 0 14 14"
              className="size-3.5 fill-none stroke-current stroke-[1.5] transition-[color,transform] duration-[150ms,240ms] ease-[cubic-bezier(0.4,0,0.2,1),var(--ease-out-quint)]"
              style={isOpen ? { transform: "rotate(180deg)" } : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3.5 5.5 7 9l3.5-3.5" />
            </svg>
          </button>
        </div>
        {isOpen ? (
          <div
            ref={listRef}
            id={`${id}-list`}
            role="listbox"
            aria-labelledby={`${id}-label`}
            className="absolute inset-x-0 top-full z-50 mt-1 max-h-66 origin-top animate-[ui-in_0.2s_var(--ease-out-quint)_both] overflow-y-auto overscroll-contain rounded-[10px] bg-canvas p-1 shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_32px_-8px_rgb(0_0_0/0.6)] [--in-scale:0.98] [--in-y:-4px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div className="relative">
              {activeIndex >= 0 ? (
                <span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-8 rounded-[6px] bg-white/7 transition-transform duration-150 ease-out-quint"
                  style={{ transform: `translateY(${activeIndex * ROW}px)` }}
                />
              ) : null}
              {rows.map((t) => {
                const selected = t === current;
                return (
                  <div
                    key={t ?? "none"}
                    id={optionId(t)}
                    role="option"
                    aria-selected={selected}
                    onPointerDown={(e) => e.preventDefault()}
                    onPointerMove={() => active !== t && setActive(t)}
                    onClick={() => choose(t)}
                    className={cn("relative flex h-8 cursor-default select-none items-center gap-2 px-2 text-[13px] leading-5 text-white/90", selected && "font-medium")}
                  >
                    <span className={cn("min-w-0 flex-1 truncate tabular-nums", t === null && "text-muted")}>{t === null ? placeholder : formatTime(t, hourCycle, text)}</span>
                    <span aria-hidden className="grid size-4 shrink-0 place-items-center">
                      {selected ? (
                        <svg viewBox="0 0 14 14" className="size-3.5 fill-none stroke-current stroke-[1.5]" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 7.5 5.8 10.5 11 4" pathLength={1} className="animate-[ui-draw_0.28s_var(--ease-out-quint)_0.04s_both] [stroke-dasharray:1]" />
                        </svg>
                      ) : null}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
      {name ? <input type="hidden" name={name} value={current ?? ""} /> : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 animate-[ui-in_0.26s_var(--ease-out-quint)_backwards] text-xs leading-4 text-[#e5776e] [--in-blur:2px] [--in-y:-3px]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 animate-[ui-in_0.26s_var(--ease-out-quint)_backwards] text-xs leading-4 text-muted [--in-blur:2px] [--in-y:-3px]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
