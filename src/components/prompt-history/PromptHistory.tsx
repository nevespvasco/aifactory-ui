import { useEffect, useMemo, useRef, useState, type FormEvent, type HTMLAttributes, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

// api-audit-ignore format the default `formatCost` keeps the original "$" output; apps pass `formatCost` and `locale`.

export interface PromptHistoryAttachment {
  /** Stacked file/app icons (14px). Brand marks are supplied by the caller. */
  icons?: ReactNode[];
  /** File or folder name. */
  label: string;
  /** Number of further attachments, rendered as "+n". */
  extra?: number;
}

export interface PromptHistoryItem {
  /** Unique id. */
  id: string;
  /** Prompt text. */
  text: string;
  /** Small coloured glyph before the text (12px). */
  glyph?: ReactNode;
  /** Context attached to the prompt. */
  attachment?: PromptHistoryAttachment;
  /** Cost of the run in currency units. */
  cost?: number;
  /** Version number; values above 1 render a "v2" style badge. */
  version?: number;
  /** Belongs to an older version that was replaced by an edit. */
  superseded?: boolean;
  /** Plays the shimmer sweep that marks a prompt that is still running. */
  pending?: boolean;
}

export type PromptHistoryDemoStep =
  | {
      /** Milliseconds after mount. */
      at: number;
      type: "edit";
      /** Prompt to edit. */
      id: string;
      /** Text typed into the editor. */
      text: string;
      /** Submit after typing (forks a new version). Defaults to true. */
      submit?: boolean;
      /** Fields of the prompt created by the submit. */
      result?: Partial<Omit<PromptHistoryItem, "text">>;
    }
  | {
      /** Milliseconds after mount. */
      at: number;
      type: "append";
      /** Prompt added to the end of the active version. */
      item: PromptHistoryItem;
      /** How long the prompt shimmers as pending, in ms. */
      pendingFor?: number;
    };

/** Every piece of UI text that has no dedicated prop, so the timeline can be translated. */
export interface PromptHistoryLabels {
  /** Tooltip of a prompt button. */
  editPrompt: string;
  /** Accessible name of the edit field, given the prompt text. */
  editField: (text: string) => string;
  /** Summary count of prompts, e.g. "3 prompts". */
  promptCount: (count: number) => string;
  /** Summary count of versions, e.g. "2 versions". */
  versionCount: (count: number) => string;
}

const defaultLabels: PromptHistoryLabels = {
  editPrompt: "Edit prompt",
  editField: (text) => `Edit prompt: ${text}`,
  promptCount: (n) => `${n} prompt${n === 1 ? "" : "s"}`,
  versionCount: (n) => `${n} versions`,
};

export interface PromptHistoryProps extends HTMLAttributes<HTMLElement> {
  /** Card heading. */
  title: string;
  /** Conversation or thread name next to the heading. */
  subtitle?: string;
  /** Icon before the heading. */
  icon?: ReactNode;
  /**
   * Prompts in chronological order. The timeline starts from this list and edits its own copy when a prompt is edited.
   * Pass `onItemsChange` to make it controlled: the timeline then never edits the list itself and asks you to.
   */
  items: PromptHistoryItem[];
  /** Called with the next list when an edit forks a new version. Makes `items` controlled (and turns `demo` off). */
  onItemsChange?: (items: PromptHistoryItem[]) => void;
  /** Locale passed to `formatCost`. */
  locale?: string;
  /** Formats a cost value (default: `$` and two decimals). */
  formatCost?: (cost: number, locale?: string) => string;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<PromptHistoryLabels>;
  /** Fires when an edited prompt is submitted; the edit forks a new version. */
  onEditSubmit?: (id: string, text: string) => void;
  /** Scripted edits/appends replayed after mount when uncontrolled (the self-playing demo; it never calls `onEditSubmit`). */
  demo?: PromptHistoryDemoStep[];
  /** Milliseconds per typed character in the demo. */
  typingInterval?: number;
  /** Accessible label of the submit button in the editor. */
  submitLabel?: string;
}

const ROW = 30;
const LANE = 14;
const BLUE = "#1d8ff2";
const BLUE_HEAD = "#49a8ff";

function fork(items: PromptHistoryItem[], id: string, text: string, result?: Partial<PromptHistoryItem>) {
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) return items;
  const source = items[index]!;
  const version = Math.max(1, ...items.map((item) => item.version ?? 1)) + 1;
  const next = items.map((item, i) => (i >= index && !item.superseded ? { ...item, superseded: true } : item));
  next.push({
    glyph: source.glyph,
    attachment: source.attachment,
    cost: source.cost,
    ...result,
    id: result?.id ?? `${id}-v${version}`,
    text,
    version,
  });
  return next;
}

function Timeline({ items }: { items: PromptHistoryItem[] }) {
  const forked = items.some((item) => item.superseded);
  const y = (i: number) => i * ROW + ROW / 2;
  const x0 = 5;
  const x1 = x0 + LANE;
  const active = items.map((item, i) => ({ item, i })).filter(({ item }) => !item.superseded);
  const old = items.map((item, i) => ({ item, i })).filter(({ item }) => item.superseded);
  const firstOld = old[0]?.i ?? Infinity;
  const root = active.filter(({ i }) => i < firstOld);
  const branch = active.filter(({ i }) => i > firstOld);
  const parent = root[root.length - 1];
  const head = active[active.length - 1];

  let blue = "";
  if (root.length > 1) blue += `M${x0} ${y(root[0]!.i)}V${y(parent!.i)}`;
  if (branch.length > 0) {
    const from = parent ? y(parent.i) : y(firstOld) - ROW / 2;
    blue += `M${parent ? x0 : x1} ${from}`;
    if (parent) blue += `C${x0} ${from + 12} ${x1} ${from + 8} ${x1} ${from + 24}`;
    blue += `V${y(branch[branch.length - 1]!.i)}`;
  }

  return (
    <svg
      aria-hidden
      width={x1 + 6}
      height={items.length * ROW}
      className="pointer-events-none absolute left-0 top-0 overflow-visible"
    >
      {old.length > 0 && (
        <path
          d={`M${x0} ${parent ? y(parent.i) : y(old[0]!.i)}V${y(old[old.length - 1]!.i)}`}
          fill="none"
          stroke="#4a4a4e"
          strokeWidth="1.25"
          className="animate-fade-in"
        />
      )}
      {blue && <path key={blue} d={blue} fill="none" stroke={BLUE} strokeWidth="1.5" strokeLinecap="round" className="animate-fade-in" />}
      {old.map(({ item, i }) => (
        <circle key={item.id} cx={x0} cy={y(i)} r="3.25" fill="#1c1c1e" stroke="#4a4a4e" strokeWidth="1.25" />
      ))}
      {active.map(({ item, i }) => {
        const isHead = item.id === head?.item.id;
        const lane = forked && i > firstOld ? x1 : x0;
        return (
          <circle
            key={item.id}
            cx={lane}
            cy={y(i)}
            r={isHead && items.length > 1 ? 3.75 : 2.5}
            fill={isHead && items.length > 1 ? BLUE_HEAD : BLUE}
            className="transition-[r,cx] duration-300"
          />
        );
      })}
    </svg>
  );
}

/** Prompt timeline for a thread: edit any prompt to fork a new version; older turns stay on a faded branch. */
export function PromptHistory({
  title,
  subtitle,
  icon,
  items,
  onItemsChange,
  locale,
  formatCost = (cost) => `$${cost.toFixed(2)}`,
  labels: labelOverrides,
  onEditSubmit,
  demo,
  typingInterval = 42,
  submitLabel = "Submit edit",
  className,
  ...rest
}: PromptHistoryProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const itemsControlled = onItemsChange !== undefined;
  const [list, setList] = useControllableState({ value: itemsControlled ? items : undefined, defaultValue: items, onChange: onItemsChange });
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const scripted = useRef(false);

  useEffect(() => {
    if (!itemsControlled) setList(items);
  }, [items, itemsControlled, setList]);

  useEffect(() => {
    if (editing && !scripted.current) inputRef.current?.select();
  }, [editing]);

  const submit = (id: string, text: string, result?: Partial<PromptHistoryItem>, silent?: boolean) => {
    const value = text.trim();
    setEditing(null);
    if (!value) return;
    setList((prev) => fork(prev, id, value, result));
    // The scripted demo only reports state; it never calls the action callbacks.
    if (!silent) onEditSubmit?.(id, value);
  };

  useEffect(() => {
    if (!demo?.length || itemsControlled) return;
    const timers: number[] = [];
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    for (const step of demo) {
      if (step.type === "append") {
        later(step.at, () => setList((prev) => [...prev, { ...step.item, pending: true }]));
        later(step.at + (step.pendingFor ?? 1100), () =>
          setList((prev) => prev.map((item) => (item.id === step.item.id ? { ...item, pending: false } : item))),
        );
      } else {
        later(step.at, () => {
          scripted.current = true;
          setDraft("");
          setEditing(step.id);
        });
        const start = step.at + 250;
        for (let n = 1; n <= step.text.length; n++) later(start + n * typingInterval, () => setDraft(step.text.slice(0, n)));
        if (step.submit !== false)
          later(start + step.text.length * typingInterval + 280, () => {
            scripted.current = false;
            submit(step.id, step.text, step.result, true);
          });
      }
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, typingInterval, itemsControlled]);

  const summary = useMemo(() => {
    const versions = Math.max(1, ...list.map((item) => item.version ?? 1));
    const total = list.reduce((sum, item) => sum + (item.cost ?? 0), 0);
    return [
      t.promptCount(list.length),
      versions > 1 ? t.versionCount(versions) : null,
      list.some((item) => item.cost !== undefined) ? formatCost(total, locale) : null,
    ]
      .filter(Boolean)
      .join(" · ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, formatCost, locale, t.promptCount, t.versionCount]);

  const forked = list.some((item) => item.superseded);

  return (
    <section
      {...rest}
      aria-label={title}
      className={cn("w-[36.25rem] max-w-full rounded-[0.875rem] border border-line bg-[#1c1c1e] pb-2.5 pl-[0.9375rem] pr-3 pt-[0.375rem] shadow-card", className)}
    >
      <header className="flex h-[1.875rem] items-center gap-2">
        {icon && <span className="flex size-3.5 items-center justify-center text-subtle [&_svg]:size-3.5">{icon}</span>}
        <h3 className="text-[0.8125rem] font-medium text-fg">{title}</h3>
        {subtitle && <span className="text-[0.8125rem] text-muted">{subtitle}</span>}
        <span className="ml-auto pr-1 text-xs tabular-nums text-muted" aria-live="polite">
          {summary}
        </span>
      </header>

      <div className="relative ml-0.5">
        <Timeline items={list} />
        <ol
          className="transition-[padding] duration-300 ease-out-quint"
          style={{ paddingLeft: forked ? 24 + LANE : 24 }}
        >
          {list.map((item, index) => {
            const isEditing = editing === item.id;
            const startsVersion =
              (item.version ?? 1) > 1 && !list.slice(0, index).some((other) => other.version === item.version);
            return (
              <li
                key={item.id}
                className="flex animate-slide-up items-center gap-2"
                style={{ height: ROW }}
              >
                {item.glyph && (
                  <span
                    className={cn(
                      "flex size-3 shrink-0 items-center justify-center transition-opacity duration-300 [&_svg]:size-3",
                      item.superseded && "opacity-45",
                    )}
                  >
                    {item.glyph}
                  </span>
                )}
                {isEditing ? (
                  <form
                    className="-ml-1.5 -mr-0.5 flex h-[1.625rem] min-w-0 flex-1 animate-fade-in items-center rounded-md bg-[#262628] pl-1.5 pr-[0.1875rem]"
                    onSubmit={(event: FormEvent) => {
                      event.preventDefault();
                      submit(item.id, draft);
                    }}
                  >
                    <input
                      ref={inputRef}
                      autoFocus
                      aria-label={t.editField(item.text)}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") setEditing(null);
                      }}
                      className="h-full min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle"
                    />
                    <button
                      type="submit"
                      aria-label={submitLabel}
                      disabled={!draft.trim()}
                      className="flex size-5 items-center justify-center rounded-[0.3125rem] bg-white text-black transition-[transform,opacity] duration-150 hover:bg-[#e9e9e9] active:scale-90 disabled:opacity-60"
                    >
                      <ArrowUp aria-hidden className="size-3 stroke-[2.75]" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      title={t.editPrompt}
                      onClick={() => {
                        scripted.current = false;
                        setDraft(item.text);
                        setEditing(item.id);
                      }}
                      className={cn(
                        "-mx-1.5 min-w-0 truncate rounded-md px-1.5 text-left text-[0.8125rem] leading-[1.625rem] transition-colors duration-300 hover:bg-white/[0.04]",
                        item.superseded ? "text-subtle" : "text-fg",
                        item.pending &&
                          "animate-shimmer bg-[linear-gradient(90deg,#ececee_35%,#77777c_50%,#ececee_65%)] bg-[length:200%_100%] bg-clip-text text-transparent [animation-duration:1.1s]",
                      )}
                    >
                      {item.text}
                    </button>
                    <span className="flex-1" />
                    {startsVersion && (
                      <span className="animate-pop-in rounded-[0.3125rem] bg-[#262628] px-1.5 text-xs leading-[1.125rem] text-muted">
                        v{item.version}
                      </span>
                    )}
                    {item.attachment && (
                      <span className="relative flex h-[1.375rem] shrink-0 items-center gap-1 rounded-md pl-[0.3125rem] pr-1.5 text-xs">
                        {/* the dim and the pending pulse sit on the fill and icons only, so the label keeps its contrast at every phase */}
                        <span
                          aria-hidden
                          className={cn(
                            "absolute inset-0 rounded-md bg-[#262628] transition-opacity duration-300",
                            item.superseded && "opacity-50",
                            item.pending && "animate-pulse-soft",
                          )}
                        />
                        {item.attachment.icons && item.attachment.icons.length > 0 && (
                          <span
                            className={cn(
                              "relative flex items-center transition-opacity duration-300 [&>*+*]:-ml-0.5",
                              item.superseded && "opacity-50",
                              item.pending && "animate-pulse-soft",
                            )}
                          >
                            {item.attachment.icons.map((glyph, i) => (
                              <span key={i} className="flex size-4 items-center justify-center [&_svg]:size-4">
                                {glyph}
                              </span>
                            ))}
                          </span>
                        )}
                        <span className={cn("relative", item.superseded ? "text-subtle" : "text-fg-soft")}>{item.attachment.label}</span>
                        {item.attachment.extra ? <span className="relative text-subtle">+{item.attachment.extra}</span> : null}
                      </span>
                    )}
                    {item.cost !== undefined && (
                      <span
                        className={cn(
                          "w-[2.625rem] shrink-0 text-right text-xs tabular-nums transition-colors duration-300",
                          "text-subtle",
                        )}
                      >
                        {formatCost(item.cost, locale)}
                      </span>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
