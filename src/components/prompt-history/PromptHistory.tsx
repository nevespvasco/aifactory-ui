import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type HTMLAttributes, type ReactNode } from "react";
import { ArrowUp, Pencil } from "lucide-react";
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
  /** Names of every attached file, for the accessible name of the prompt button. Defaults to `label`. */
  files?: string[];
}

export interface PromptHistoryItem {
  /** Unique id. */
  id: string;
  /** Prompt text. */
  text: string;
  /** Small coloured glyph before the text (12px). Ignored when `pixels` is set. */
  glyph?: ReactNode;
  /** Lit cells (column, row) of a 3×3 pixel grid drawn in `color` before the text; the pixels twinkle while the prompt is pending. */
  pixels?: [number, number][];
  /** Colour of the pixel grid (any CSS colour). */
  color?: string;
  /** Colour of the pixel grid in the light theme. Defaults to `color`. */
  colorLight?: string;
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
  /** Accessible name of a prompt button, e.g. "Make it shorter, 1 file: launch-email.docx – open". */
  promptButton: (text: string, info: { version: number; files: string[]; superseded: boolean; pending: boolean }) => string;
}

const defaultLabels: PromptHistoryLabels = {
  editPrompt: "Edit prompt",
  editField: () => "Edit the prompt",
  promptCount: (n) => `${n} prompt${n === 1 ? "" : "s"}`,
  versionCount: (n) => `${n} versions`,
  promptButton: (text, { version, files, superseded, pending }) =>
    `${text}${version > 1 ? `, version ${version}` : ""}${pending ? ", Writer is answering" : ""}${files.length ? `, ${files.length} file${files.length === 1 ? "" : "s"}: ${files.join(", ")}` : ""}${superseded ? ", a version you left" : ""} – open`,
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
  /** How long a prompt created by an edit keeps shimmering as pending, in ms (uncontrolled lists only). */
  pendingDuration?: number;
  /** Accessible label of the submit button in the editor. */
  submitLabel?: string;
  /** Version shown as the live branch; the prompts of the other branch fade. Omit (or `null`) for the newest version. */
  activeVersion?: number | null;
  defaultActiveVersion?: number | null;
  /** Called when a prompt of the other branch is clicked: its version, or `null` for the newest. */
  onActiveVersionChange?: (version: number | null) => void;
}

const ROW = 30;
const LANE = 14;
const X0 = 22;
const BLUE = "#0190fe";
const BLUE_HEAD = "#4fb0fe";
const CELLS: [number, number][] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y] as [number, number]));
const EASE = "cubic-bezier(0.32,0.72,0.24,1)";

function fork(items: PromptHistoryItem[], id: string, text: string, result?: Partial<PromptHistoryItem>) {
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) return { list: items, id: undefined };
  const source = items[index]!;
  const version = Math.max(1, ...items.map((item) => item.version ?? 1)) + 1;
  const next = items.map((item, i) => (i >= index && !item.superseded ? { ...item, superseded: true } : item));
  const created = result?.id ?? `${id}-v${version}`;
  next.push({
    glyph: source.glyph,
    pixels: source.pixels,
    color: source.color,
    colorLight: source.colorLight,
    attachment: source.attachment,
    cost: source.cost,
    ...result,
    id: created,
    text,
    version,
  });
  return { list: next, id: created };
}

function Timeline({ items, dim }: { items: PromptHistoryItem[]; dim: boolean[] }) {
  const forked = items.some((item) => item.superseded);
  const x1 = X0 + LANE;
  const y = (i: number) => i * ROW + ROW / 2;
  // Lane of each prompt: the trunk of the first version, or the branch an edit forked.
  const onBranch = (item: PromptHistoryItem) => forked && !item.superseded && (item.version ?? 1) > 1;
  const trunk = items.map((item, i) => ({ item, i })).filter(({ item }) => !onBranch(item));
  const branch = items.map((item, i) => ({ item, i })).filter(({ item }) => onBranch(item));
  const parent = [...trunk].reverse().find(({ item }) => !item.superseded);
  const tail = trunk.filter(({ item }) => item.superseded);
  const viewingBranch = branch.length > 0 && !dim[branch[0]!.i];
  const live = items.map((_, i) => i).filter((i) => !dim[i]);
  const head = live[live.length - 1];
  const grey = "rgb(255 255 255 / 0.16)";

  const segments: string[] = [];
  if (!forked) for (let i = 0; i < items.length - 1; i++) segments.push(`M${X0} ${y(i)}V${y(i + 1)}`);
  const trunkRoot = parent && trunk.some(({ i }) => i < parent.i) ? `M${X0} ${y(trunk[0]!.i)}V${y(parent.i)}` : "";
  const tailPath = tail.length ? `M${X0} ${parent ? y(parent.i) : y(tail[0]!.i)}V${y(tail[tail.length - 1]!.i)}` : "";
  let branchPath = "";
  if (branch.length > 0) {
    const from = parent ? y(parent.i) : y(branch[0]!.i) - ROW / 2;
    branchPath = `M${parent ? X0 : x1} ${from}`;
    if (parent) branchPath += `C${X0} ${from + 12} ${x1} ${from + 8} ${x1} ${from + 24}`;
    branchPath += `V${y(branch[branch.length - 1]!.i)}`;
  }
  const draw = "animate-[ui-draw_0.26s_cubic-bezier(0.32,0.72,0.24,1)_both] transition-[stroke] duration-[240ms]";
  const line = (d: string, on: boolean, key: string, extra?: string) =>
    d ? (
      <path
        key={key + d + on}
        d={d}
        pathLength={1}
        strokeDasharray={1}
        stroke={on ? BLUE : grey}
        strokeWidth={on ? 1.5 : 1.25}
        strokeLinecap="round"
        className={extra ?? draw}
      />
    ) : null;

  return (
    <svg aria-hidden width={50} height={items.length * ROW} className="pointer-events-none absolute left-0 top-0 overflow-visible text-white/62" fill="none">
      {segments.map((d, i) => line(d, true, `s${i}`))}
      {line(trunkRoot, true, "root")}
      {line(tailPath, !viewingBranch, "tail")}
      {line(branchPath, viewingBranch, "branch", "animate-[ui-draw_0.46s_cubic-bezier(0.32,0.72,0.24,1)_both]")}
      {items.map((item, i) => {
        const off = dim[i];
        const isHead = forked && !off && i === head;
        return (
          <circle
            key={item.id}
            cx={onBranch(item) ? x1 : X0}
            cy={y(i)}
            r={isHead ? 4.5 : 3.5}
            fill={off ? "#1c1c1f" : isHead ? BLUE_HEAD : BLUE}
            stroke={off ? grey : "#1c1c1f"}
            strokeWidth={off ? 1.25 : 0}
            className="origin-center animate-[ui-prompt-history-pop_0.2s_cubic-bezier(0.32,0.72,0.24,1)_both] [transform-box:fill-box] [transition:r_0.24s_cubic-bezier(0.32,0.72,0.24,1),fill_0.24s_ease,stroke_0.24s_ease,cx_0.3s_ease]"
          />
        );
      })}
    </svg>
  );
}

function Pixels({ cells, color, colorLight, twinkle }: { cells: [number, number][]; color?: string; colorLight?: string; twinkle: boolean }) {
  return (
    <span aria-hidden className="grid size-3 grid-cols-[3px_3px_3px] grid-rows-[3px_3px_3px] gap-[1.5px]">
      {CELLS.map(([cx, cy]) =>
        cells.some(([x, yy]) => x === cx && yy === cy) ? (
          <i
            key={`${cx}${cy}`}
            className={cn("size-[3px] rounded-[1px] bg-(--px) light:bg-(--px-light)", twinkle && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
            style={{ "--px": color, "--px-light": colorLight ?? color, animationDelay: `${(cx + cy) * 0.12}s` } as CSSProperties}
          />
        ) : (
          <i key={`${cx}${cy}`} />
        ),
      )}
    </span>
  );
}

const splitExt = (label: string): [string, string] => {
  const m = label.match(/^(.+?)(\.[A-Za-z0-9]{1,5})$/);
  return m ? [m[1]!, m[2]!] : [label, ""];
};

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
  pendingDuration = 2400,
  activeVersion: activeVersionProp,
  defaultActiveVersion = null,
  onActiveVersionChange,
  submitLabel = "Send as a new version",
  className,
  ...rest
}: PromptHistoryProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const headingId = useId();
  const itemsControlled = onItemsChange !== undefined;
  const [list, setList] = useControllableState({ value: itemsControlled ? items : undefined, defaultValue: items, onChange: onItemsChange });
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const scripted = useRef(false);
  const scriptedResult = useRef<{ id: string; result?: Partial<PromptHistoryItem> } | null>(null);
  const editingRef = useRef<string | null>(null);
  editingRef.current = editing;
  const listRef = useRef(list);
  listRef.current = list;
  const [viewed, setViewed] = useControllableState<number | null>({ value: activeVersionProp, defaultValue: defaultActiveVersion, onChange: onActiveVersionChange });

  useEffect(() => {
    if (!itemsControlled) setList(items);
  }, [items, itemsControlled, setList]);

  useEffect(() => {
    if (editing && !scripted.current) inputRef.current?.select();
  }, [editing]);

  const submit = (id: string, text: string, result?: Partial<PromptHistoryItem>, silent?: boolean) => {
    const value = text.trim();
    setEditing((current) => (silent && current !== id ? current : null));
    if (!value) return;
    let created: string | undefined;
    setList((prev) => {
      const out = fork(prev, id, value, result);
      created = out.id;
      return !itemsControlled && out.id ? out.list.map((item) => (item.id === out.id ? { ...item, pending: true } : item)) : out.list;
    });
    if (!itemsControlled)
      window.setTimeout(() => setList((prev) => prev.map((item) => (item.id === created ? { ...item, pending: false } : item))), pendingDuration);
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
        let started = false;
        later(step.at, () => {
          if (editingRef.current && !scripted.current) return;
          started = true;
          scripted.current = true;
          scriptedResult.current = { id: step.id, result: step.result };
          setDraft("");
          setEditing(step.id);
        });
        const start = step.at + 250;
        for (let n = 1; n <= step.text.length; n++) later(start + n * typingInterval, () => editingRef.current === step.id && scripted.current && setDraft(step.text.slice(0, n)));
        if (step.submit !== false)
          later(start + step.text.length * typingInterval + 280, () => {
            // A prompt the user opened meanwhile keeps its editor; the scripted edit still lands, unless the user already sent it.
            const target = listRef.current.find((item) => item.id === step.id);
            if (!started || !target || target.superseded) return;
            if (editingRef.current === step.id) scripted.current = false;
            if (scriptedResult.current?.id === step.id) scriptedResult.current = null;
            submit(step.id, step.text, step.result, true);
          });
      }
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, typingInterval, itemsControlled]);

  const versions = Math.max(1, ...list.map((item) => item.version ?? 1));
  const total = list.reduce((sum, item) => sum + (item.cost ?? 0), 0);
  const hasCost = list.some((item) => item.cost !== undefined);
  const newest = versions;
  const shown = viewed === null || viewed === undefined || viewed >= newest ? newest : viewed;
  const forked = list.some((item) => item.superseded);
  const dim = list.map((item) => (shown >= newest ? !!item.superseded : (item.version ?? 1) > shown));

  return (
    <section
      {...rest}
      aria-labelledby={headingId}
      className={cn("w-[36.25rem] max-w-full rounded-xl bg-card pt-3.5 ring-card", className)}
      style={{ borderRadius: 12, ...rest.style }}
    >
      <style href="ui-prompt-history-motion" precedence="default">
        {`@keyframes ui-prompt-history-rise{from{opacity:0;transform:translateY(4px)}}@keyframes ui-prompt-history-blur-in{from{opacity:0;filter:blur(4px)}}@keyframes ui-prompt-history-pop{from{opacity:0;transform:scale(.4)}}`}
      </style>
      <header className="flex h-4 items-center gap-2 px-3.5">
        {icon && <span className="flex size-4 items-center justify-center text-subtle [&_svg]:size-4">{icon}</span>}
        <h3 id={headingId} className="text-[13px] font-medium text-white">{title}</h3>
        {subtitle && <span className="text-[13px] text-subtle">{subtitle}</span>}
        <span className="ml-auto mr-0.5 text-[12px] tabular-nums text-subtle" aria-live="polite">
          {t.promptCount(list.length)}
          {versions > 1 && <span> · {t.versionCount(versions)}</span>}
          {hasCost && ` · ${formatCost(total, locale)}`}
        </span>
      </header>

      <div className="relative mt-2">
        <Timeline items={list} dim={dim} />
        <ol className="pb-2.5 transition-[height] duration-[240ms] ease-grow" style={{ height: list.length * ROW + 10 }}>
          {list.map((item, index) => {
            const isEditing = editing === item.id;
            const startsVersion = (item.version ?? 1) > 1 && !list.slice(0, index).some((other) => other.version === item.version);
            const files = item.attachment?.files ?? (item.attachment ? [item.attachment.label] : []);
            const [name, ext] = item.attachment ? splitExt(item.attachment.label) : ["", ""];
            return (
              <li
                key={item.id}
                className="group/row relative flex animate-[ui-prompt-history-rise_0.22s_cubic-bezier(0.32,0.72,0.24,1)_both] items-center pr-3.5 transition-[padding-left] duration-[260ms] ease-grow"
                style={{ height: ROW, paddingLeft: forked ? 52 : 52 - LANE }}
              >
                <span className={cn("flex size-4 shrink-0 items-center justify-center transition-opacity duration-[240ms] [&_svg]:size-3", dim[index] && "opacity-50 group-has-[button:focus]/row:opacity-85")}>
                  {item.pixels ? <Pixels cells={item.pixels} color={item.color} colorLight={item.colorLight} twinkle={!!item.pending} /> : item.glyph}
                </span>
                {isEditing ? (
                  <form
                    className="-mr-1 ml-0.5 flex h-[26px] min-w-0 flex-1 animate-[ui-prompt-history-blur-in_0.2s_cubic-bezier(0.32,0.72,0.24,1)_both] items-center gap-1 rounded-[7px] bg-white/6 pl-1.5 pr-[3px] shadow-[inset_0_0_0_0.5px_transparent] transition-[box-shadow] duration-150 focus-within:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.12)]"
                    onSubmit={(event: FormEvent) => {
                      event.preventDefault();
                      if (!draft.trim() || draft.trim() === item.text) return;
                      const own = scriptedResult.current?.id === item.id ? scriptedResult.current : null;
                      if (own) scriptedResult.current = null;
                      submit(item.id, draft, own?.result);
                    }}
                  >
                    <input
                      ref={inputRef}
                      autoFocus={!scripted.current}
                      aria-label={t.editField(item.text)}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") setEditing(null);
                      }}
                      className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-subtle"
                    />
                    <button
                      type="submit"
                      aria-label={submitLabel}
                      aria-disabled={!draft.trim() || draft.trim() === item.text}
                      className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-white text-black transition-[transform,opacity] duration-150 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/60 aria-disabled:opacity-20 aria-disabled:active:scale-100"
                    >
                      <ArrowUp aria-hidden className="size-3 stroke-[2.75]" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      title={t.editPrompt}
                      aria-label={t.promptButton(item.text, { version: item.version ?? 1, files, superseded: dim[index], pending: !!item.pending })}
                      onClick={() => {
                        if (dim[index]) {
                          setViewed(shown >= newest ? (item.version ?? 1) : null);
                          return;
                        }
                        scripted.current = false;
                        setDraft(item.text);
                        setEditing(item.id);
                      }}
                      className={cn(
                        "group/prompt ml-0.5 flex h-[26px] min-w-0 items-center gap-1.5 rounded-md px-1.5 text-left text-[13px] font-medium leading-[26px] text-white/90 transition-colors duration-150 hover:bg-white/6 focus:bg-white/6",
                        dim[index] && "opacity-50 hover:opacity-[0.85] focus:opacity-[0.85]",
                      )}
                    >
                      <span
                        className={cn(
                          "truncate",
                          item.pending &&
                            "animate-[ui-shine_0.9s_linear_infinite] bg-[linear-gradient(90deg,#ececee_35%,#77777c_50%,#ececee_65%)] bg-[length:200%_100%] bg-clip-text text-transparent",
                        )}
                      >
                        {item.text}
                      </span>
                      <span aria-hidden className="flex size-3 shrink-0 items-center justify-center opacity-0 transition-[opacity,transform] duration-150 [transform:translateX(-2px)] group-hover/prompt:opacity-100 group-hover/prompt:[transform:none] group-focus/prompt:opacity-100 group-focus/prompt:[transform:none]">
                        <Pencil className="size-3" />
                      </span>
                    </button>
                    <span className={cn("ml-auto flex shrink-0 items-center transition-opacity duration-[240ms]", dim[index] && "opacity-50 group-has-[button:focus]/row:opacity-85")}>
                      {startsVersion && (
                        <span className="mr-1.5 animate-[ui-prompt-history-blur-in_0.32s_cubic-bezier(0.32,0.72,0.24,1)_0.16s_both] rounded-[5px] bg-white/7 px-1.5 text-[11px] font-medium leading-[18px] tabular-nums text-white/62">
                          v{item.version}
                        </span>
                      )}
                      {item.attachment && (
                        <span
                          className={cn(
                            "flex h-[22px] items-center gap-[5px] rounded-[6px] bg-[#2a2a2c] pl-[3px] light:bg-[#f5f5f5] pr-[7px] text-[12px] font-medium text-white/62 animate-[ui-prompt-history-blur-in_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                            item.pending &&
                              "bg-[linear-gradient(100deg,transparent_40%,rgb(255_255_255/0.1)_50%,transparent_60%)] bg-[length:250%_100%] [animation:ui-prompt-history-blur-in_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both,ui-shine_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                          )}
                        >
                          {item.attachment.icons && item.attachment.icons.length > 0 && (
                            <span className="flex items-center gap-0.5">
                              {item.attachment.icons.map((glyph, i) => (
                                <span key={i} className="flex size-3.5 items-center justify-center [&_svg]:size-3.5">
                                  {glyph}
                                </span>
                              ))}
                            </span>
                          )}
                          <span className="flex">
                            <span>{name}</span>
                            {ext && <span>{ext}</span>}
                          </span>
                          {item.attachment.extra ? <span className="text-white/50 light:text-black/60">+{item.attachment.extra}</span> : null}
                        </span>
                      )}
                      {item.cost !== undefined && <span className="ml-[11px] text-[12px] tabular-nums text-white/50 light:text-black/60">{formatCost(item.cost, locale)}</span>}
                    </span>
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
