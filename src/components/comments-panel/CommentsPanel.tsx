import { forwardRef, useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { DropdownMenu, ToggleGroup } from "radix-ui";
import { ArrowUp, ArrowUpDown, Check, ListFilter, Loader, Play, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { CommentAuthor, CommentData } from "@/components/comment-thread";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface CommentsPanelAction {
  /** Button label, e.g. "Run edit". */
  label: string;
}

export interface CommentsPanelItem extends CommentData {
  /** Filter category this comment belongs to (matched against `CommentsPanelFilter.id`). */
  category?: string;
  /** Optional action button rendered under the body (e.g. run a requested edit). */
  action?: CommentsPanelAction;
}

export interface CommentsPanelFilter {
  /** Unique id; `"all"` shows every comment, any other id matches `CommentsPanelItem.category`. */
  id: string;
  /** Tab label. */
  label: string;
  /** Optional count badge. It counts the open comments: resolving one in this category lowers it. */
  count?: number;
}

export type CommentsPanelSort = "newest" | "oldest";

/** Every piece of UI text, so the panel can be translated. */
export interface CommentsPanelLabels {
  /** Accessible name of the close button. */
  closeComments: string;
  /** Accessible name of the filter tabs. */
  filterComments: string;
  /** Accessible name of the filter-options button (shown when `sortable` is off and `onFilterMenu` is set). */
  filterOptions: string;
  /** Accessible name of the sort button. */
  sortComments: string;
  /** Sort menu entry. */
  newestFirst: string;
  /** Sort menu entry. */
  oldestFirst: string;
  /** Accessible name of the resolve button of a comment. */
  resolveComment: string;
  /** Accessible name of the resolve button of a resolved comment. */
  reopenComment: string;
  /** Shown after an action ran, e.g. "Edit applied". */
  actionApplied: string;
  /** Button that reverts an applied action. */
  undo: string;
  /** Empty state when no comment matches the filter. */
  noComments: string;
  /** Composer placeholder (the `placeholder` prop wins when set). */
  addCommentPlaceholder: string;
  /** Accessible name of the composer input. */
  addComment: string;
  /** Accessible name of the send button. */
  sendComment: string;
}

const defaultLabels: CommentsPanelLabels = {
  closeComments: "Close comments",
  filterComments: "Filter comments",
  filterOptions: "Filter options",
  sortComments: "Sort comments",
  newestFirst: "Newest first",
  oldestFirst: "Oldest first",
  resolveComment: "Resolve comment",
  reopenComment: "Reopen comment",
  actionApplied: "Edit applied",
  undo: "Undo",
  noComments: "No comments",
  addCommentPlaceholder: "Add a comment...",
  addComment: "Add a comment",
  sendComment: "Send comment",
};

export interface CommentsPanelProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "onSubmit"> {
  /** Header title. */
  title?: string;
  /** Comments in display order (newest first). */
  comments: CommentsPanelItem[];
  /** Filter tabs. Omit to hide the tab row. */
  filters?: CommentsPanelFilter[];
  /** Initially selected filter id (uncontrolled). */
  defaultFilter?: string;
  /** Selected filter id (controlled). */
  filter?: string;
  /** Called when the selected filter changes. */
  onFilterChange?: (id: string) => void;
  /** Shows the sort button with its newest / oldest menu (default `true`). */
  sortable?: boolean;
  /** Display order (controlled). */
  sort?: CommentsPanelSort;
  /** Initial display order when uncontrolled. */
  defaultSort?: CommentsPanelSort;
  /** Called when the display order changes. */
  onSortChange?: (sort: CommentsPanelSort) => void;
  /** Ids of the resolved comments (controlled). */
  resolved?: string[];
  /** Initially resolved comment ids when uncontrolled. */
  defaultResolved?: string[];
  /** Called with the resolved ids when a comment is resolved or reopened. */
  onResolvedChange?: (ids: string[]) => void;
  /** How long a comment's action shows its spinner before it counts as applied, in ms. */
  actionDuration?: number;
  /** The signed-in user, shown next to the composer. */
  currentUser?: CommentAuthor;
  /** Composer placeholder. Same as `labels.addCommentPlaceholder`; wins over it when both are set. */
  placeholder?: string;
  /** Composer text (controlled). */
  draft?: string;
  /** Initial composer text when uncontrolled. */
  defaultDraft?: string;
  /** Called as the composer text changes, and with "" after a comment is sent. */
  onDraftChange?: (draft: string) => void;
  /** Rows fade in when the panel mounts. */
  animateIn?: boolean;
  /** Override any UI text. */
  labels?: Partial<CommentsPanelLabels>;
  /** Called with the trimmed text when a comment is sent. */
  onSubmit?: (text: string) => void;
  /** Called when a comment's action button is pressed. */
  onAction?: (comment: CommentsPanelItem) => void;
  /** Called when an applied action is undone. */
  onUndo?: (comment: CommentsPanelItem) => void;
  /** Called when the filter-options button is pressed (only with `sortable={false}`). Hides the button when omitted. */
  onFilterMenu?: () => void;
  /** Called when the close button is pressed. Hides the button when omitted. */
  onClose?: () => void;
}

const iconButton =
  "grid size-7 shrink-0 cursor-pointer place-items-center rounded-[6px] text-white/50 transition-colors duration-[120ms] " +
  "hover:bg-white/4 hover:text-white/90 [&_svg]:size-4 [&_svg]:stroke-[1.75]";

/** Photo when there is one, else a soft gradient disc derived from the name. */
function Face({ author }: { author: CommentAuthor }) {
  if (author.kind === "agent") return <Avatar name={author.name} src={author.avatarSrc} kind={author.kind} size="xs" />;
  if (author.avatarSrc) {
    return <img src={author.avatarSrc} alt={author.name} className="size-5 shrink-0 rounded-full object-cover [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14)]" />;
  }
  let h = 0;
  for (const ch of author.name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  const disc =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" fill="hsl(${(h + 48) % 360} 34% 36%)"/>` +
    `<circle cx="6" cy="5" r="13" fill="hsl(${h} 38% 62%)" opacity=".7"/></svg>`;
  return (
    <img
      src={`data:image/svg+xml,${encodeURIComponent(disc)}`}
      alt={author.name}
      className="size-5 shrink-0 rounded-full [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14)]"
    />
  );
}

type RunState = "idle" | "running" | "applied";

function PanelComment({
  comment,
  index,
  animateIn,
  resolved,
  onResolve,
  state,
  onRun,
  onUndo,
  t,
}: {
  comment: CommentsPanelItem;
  index: number;
  animateIn: boolean;
  resolved: boolean;
  onResolve: () => void;
  state: RunState;
  onRun: () => void;
  onUndo: () => void;
  t: CommentsPanelLabels;
}) {
  const { author, time, command, body, action } = comment;
  return (
    <li
      style={{ "--in-y": "3px" } as CSSProperties}
      className={cn(
        "group/row border-t border-white/8 pb-3.5 pl-4 pr-3 pt-3 transition-opacity duration-[120ms] first:border-t-0",
        animateIn && "animate-[ui-in_0.36s_var(--ease-out-quint)_both]",
        resolved && "opacity-50",
      )}
    >
      <div className="flex h-5 items-center gap-2">
        <Face author={author} />
        <span className="truncate text-[13px] font-medium leading-4 text-white">{author.name}</span>
        <span className="ml-auto shrink-0 text-[12px] leading-[15px] tabular-nums text-subtle">{time}</span>
        <button
          type="button"
          aria-label={resolved ? t.reopenComment : t.resolveComment}
          aria-pressed={resolved}
          onClick={onResolve}
          className={cn(
            "-my-0.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-[6px] transition-[opacity,color,background-color] duration-[120ms] [&_svg]:size-4 [&_svg]:stroke-[1.75]",
            resolved
              ? "bg-[#7dcf9e]/15 text-[#5fc88a] opacity-100"
              : "text-white/50 light:text-black/60 opacity-0 hover:bg-white/4 hover:text-white/90 focus-visible:opacity-100 group-hover/row:opacity-100",
          )}
        >
          <Check />
        </button>
      </div>
      {(body || command) && (
        <p className="mt-1.5 pl-7 pr-[11px] text-[13px] leading-5 text-fg">
          {command && <span className="mr-1 font-medium text-muted">{command}</span>}
          {body}
        </p>
      )}
      {action && (
        <div className="mt-2.5 flex items-center gap-3.5 pl-7">
          {state === "applied" ? (
            <>
              <span className="inline-flex h-7 animate-[ui-in_0.3s_var(--ease-out-quint)_both] items-center gap-1.5 rounded-[6px] bg-[#5fc88a]/15 pl-2 pr-2.5 text-[13px] font-medium text-[#5fc88a] [&_svg]:size-4">
                <Check />
                {t.actionApplied}
              </span>
              <button
                type="button"
                onClick={onUndo}
                className="cursor-pointer text-[13px] text-muted transition-colors duration-[120ms] hover:text-fg"
              >
                {t.undo}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={state === "running"}
              onClick={onRun}
              className={cn(
                "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[6px] bg-surface pl-2 pr-2.5 text-[13px] font-medium text-white ring-card",
                "transition-[background-color,color] duration-[120ms] hover:bg-[#232326] disabled:pointer-events-none disabled:text-white/50",
              )}
            >
              {state === "running" ? (
                <Loader aria-hidden className="size-4 animate-[spin_0.7s_linear_infinite] stroke-[1.75] text-white/50" />
              ) : (
                <Play aria-hidden className="size-4 fill-white/50 stroke-white/50 p-[1.5px]" />
              )}
              {action.label}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** Side panel listing comments with filter tabs, sorting, resolving, per-comment actions and a composer. */
export const CommentsPanel = forwardRef<HTMLDivElement, CommentsPanelProps>(function CommentsPanel(
  {
    title = "Comments",
    comments,
    filters,
    defaultFilter = "all",
    filter,
    onFilterChange,
    sortable = true,
    sort: sortProp,
    defaultSort = "newest",
    onSortChange,
    resolved: resolvedProp,
    defaultResolved = [],
    onResolvedChange,
    actionDuration = 1050,
    currentUser,
    placeholder,
    draft,
    defaultDraft = "",
    onDraftChange,
    animateIn = false,
    labels: labelOverrides,
    onSubmit,
    onAction,
    onUndo,
    onFilterMenu,
    onClose,
    className,
    ...props
  },
  ref,
) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [active, setActiveState] = useControllableState({ value: filter, defaultValue: defaultFilter, onChange: onFilterChange });
  const setActive = (id: string) => {
    if (!id) return;
    setActiveState(id);
  };
  const [sort, setSort] = useControllableState<CommentsPanelSort>({ value: sortProp, defaultValue: defaultSort, onChange: onSortChange });
  const [resolvedIds, setResolvedIds] = useControllableState<string[]>({ value: resolvedProp, defaultValue: defaultResolved, onChange: onResolvedChange });
  const [runs, setRuns] = useState<Record<string, RunState>>({});
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const visible = useMemo(() => {
    const list = active === "all" ? comments : comments.filter((c) => c.category === active);
    return sort === "oldest" ? [...list].reverse() : list;
  }, [active, comments, sort]);
  const countOf = (f: CommentsPanelFilter) =>
    f.count === undefined
      ? undefined
      : Math.max(0, f.count - comments.filter((c) => (resolvedIds.includes(c.id) || runs[c.id] === "applied") && (f.id === "all" || c.category === f.id)).length);

  const [text, setText] = useControllableState({ value: draft, defaultValue: defaultDraft, onChange: onDraftChange });
  const send = () => {
    const v = text.trim();
    if (!v) return;
    onSubmit?.(v);
    setText("");
  };

  const toggleResolved = (id: string, on?: boolean) =>
    setResolvedIds((ids) => {
      const has = ids.includes(id);
      const next = on ?? !has;
      return next === has ? ids : next ? [...ids, id] : ids.filter((x) => x !== id);
    });
  const run = (c: CommentsPanelItem) => {
    onAction?.(c);
    setRuns((r) => ({ ...r, [c.id]: "running" }));
    timers.current.push(
      window.setTimeout(() => {
        setRuns((r) => ({ ...r, [c.id]: "applied" }));
      }, actionDuration),
    );
  };
  const undo = (c: CommentsPanelItem) => {
    onUndo?.(c);
    setRuns((r) => ({ ...r, [c.id]: "idle" }));
  };

  // The panel grows with its list up to the height of the story; the list scrolls past that.
  const innerRef = useRef<HTMLUListElement>(null);
  const [inner, setInner] = useState<number | null>(null);
  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setInner(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const showSortRow = (filters?.length ?? 0) > 0 || sortable || onFilterMenu;
  return (
    <section
      ref={ref}
      aria-label={title}
      className={cn("flex max-h-[396px] w-[400px] max-w-full flex-col overflow-hidden rounded-[10px] bg-surface ring-card", className)}
      {...props}
    >
      <header className="shrink-0 px-4 pb-[13px] pt-3">
        <div className="-mr-1 flex h-7 items-center">
          <h2 className="text-[15px] font-medium leading-[19px] text-white">{title}</h2>
          {onClose && (
            <button type="button" onClick={onClose} aria-label={t.closeComments} className={cn(iconButton, "ml-auto")}>
              <X />
            </button>
          )}
        </div>
        {showSortRow && (
          <div className="-mr-1 mt-2.5 flex h-7 items-center">
            {filters && filters.length > 0 && (
              <ToggleGroup.Root type="single" value={active} onValueChange={setActive} aria-label={t.filterComments} className="flex items-center gap-2">
                {filters.map((f) => {
                  const n = countOf(f);
                  return (
                    <ToggleGroup.Item
                      key={f.id}
                      value={f.id}
                      className={cn(
                        "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 text-[13px] font-medium leading-4 text-fg-soft transition-colors duration-[90ms]",
                        "[box-shadow:none] hover:bg-white/4 data-[state=on]:bg-white/8 data-[state=on]:text-white/90 data-[state=on]:[box-shadow:var(--ring-inset-soft)]",
                        n !== undefined && "pr-1.5",
                      )}
                    >
                      {f.label}
                      {n !== undefined && (
                        <span
                          key={n}
                          className="grid h-4 min-w-4 animate-[ui-pop_0.22s_var(--ease-out-quint)_both] place-items-center rounded-[5px] bg-white/8 px-1 text-[11px] font-medium leading-none tabular-nums text-fg-soft [--pop-from:0.8]"
                        >
                          {n}
                        </span>
                      )}
                    </ToggleGroup.Item>
                  );
                })}
              </ToggleGroup.Root>
            )}
            {sortable ? (
              <DropdownMenu.Root modal={false}>
                <DropdownMenu.Trigger asChild>
                  <button type="button" aria-label={t.sortComments} onClick={onFilterMenu} className={cn(iconButton, "ml-auto data-[state=open]:bg-white/4 data-[state=open]:text-white/90")}>
                    <ArrowUpDown />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 w-40 origin-top-right animate-[ui-in_0.18s_var(--ease-out-quint)_both] rounded-[10px] bg-overlay p-[5px] [--in-scale:0.98] [--in-y:-4px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]"
                  >
                    {(["newest", "oldest"] as const).map((id) => (
                      <DropdownMenu.Item
                        key={id}
                        onSelect={() => setSort(id)}
                        className="flex h-7 cursor-default select-none items-center justify-between rounded-[6px] pl-2.5 pr-2 text-[13px] text-white/90 outline-none transition-colors duration-[90ms] data-[highlighted]:bg-white/8 [&_svg]:size-4 [&_svg]:stroke-[1.75]"
                      >
                        {id === "newest" ? t.newestFirst : t.oldestFirst}
                        {sort === id && <Check />}
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            ) : (
              onFilterMenu && (
                <button type="button" onClick={onFilterMenu} aria-label={t.filterOptions} className={cn(iconButton, "ml-auto")}>
                  <ListFilter />
                </button>
              )
            )}
          </div>
        )}
      </header>

      <div
        style={{ height: inner ?? undefined }}
        className="min-h-0 flex-1 overflow-y-auto transition-[height] duration-[380ms] ease-out-quint"
      >
        <ul ref={innerRef} aria-live="polite">
          {visible.map((c, i) => (
            <PanelComment
              key={c.id}
              comment={c}
              index={i}
              animateIn={animateIn}
              resolved={resolvedIds.includes(c.id)}
              onResolve={() => toggleResolved(c.id)}
              state={runs[c.id] ?? "idle"}
              onRun={() => run(c)}
              onUndo={() => undo(c)}
              t={t}
            />
          ))}
          {visible.length === 0 && <li className="px-4 py-6 text-center text-[14px] text-subtle">{t.noComments}</li>}
        </ul>
      </div>

      <form
        className="flex h-[45px] shrink-0 items-center gap-2 border-t border-white/8 pl-4 pr-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {currentUser && <Face author={currentUser} />}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder ?? t.addCommentPlaceholder}
          aria-label={t.addComment}
          className="h-7 min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-subtle"
        />
        <button
          type="submit"
          aria-label={t.sendComment}
          disabled={!text.trim()}
          className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-[6px] bg-white/90 text-surface transition-[background-color,opacity] duration-[120ms] hover:bg-white disabled:cursor-default disabled:opacity-30"
        >
          <ArrowUp className="size-4 stroke-[2]" />
        </button>
      </form>
    </section>
  );
});
