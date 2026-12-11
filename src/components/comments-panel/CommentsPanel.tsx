import { forwardRef, useMemo, type HTMLAttributes } from "react";
import { ToggleGroup } from "radix-ui";
import { ArrowUp, ListFilter, Play, X } from "lucide-react";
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
  /** Optional count badge. */
  count?: number;
}

/** Every piece of UI text, so the panel can be translated. */
export interface CommentsPanelLabels {
  /** Accessible name of the close button. */
  closeComments: string;
  /** Accessible name of the filter tabs. */
  filterComments: string;
  /** Accessible name of the filter-options button. */
  filterOptions: string;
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
  noComments: "No comments",
  addCommentPlaceholder: "Add a comment...",
  addComment: "Add a comment",
  sendComment: "Send comment",
};

export interface CommentsPanelProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "onSubmit"> {
  /** Header title. */
  title?: string;
  /** Comments in display order. */
  comments: CommentsPanelItem[];
  /** Filter tabs. Omit to hide the tab row. */
  filters?: CommentsPanelFilter[];
  /** Initially selected filter id (uncontrolled). */
  defaultFilter?: string;
  /** Selected filter id (controlled). */
  filter?: string;
  /** Called when the selected filter changes. */
  onFilterChange?: (id: string) => void;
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
  /** Override any UI text. */
  labels?: Partial<CommentsPanelLabels>;
  /** Called with the trimmed text when a comment is sent. */
  onSubmit?: (text: string) => void;
  /** Called when a comment's action button is pressed. */
  onAction?: (comment: CommentsPanelItem) => void;
  /** Called when the filter-options button is pressed. Hides the button when omitted. */
  onFilterMenu?: () => void;
  /** Called when the close button is pressed. Hides the button when omitted. */
  onClose?: () => void;
}

const iconButton =
  "grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-muted transition-colors duration-150 " +
  "hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[0.875rem] [&_svg]:stroke-[1.75]";

function PanelComment({ comment, onAction }: { comment: CommentsPanelItem; onAction?: (c: CommentsPanelItem) => void }) {
  const { author, time, command, body, action } = comment;
  return (
    <li className="border-b border-line pb-3.5 pl-4 pr-3.5 pt-3 last:border-b-0">
      <div className="flex h-5 items-center gap-2 pr-[1.875rem]">
        <Avatar name={author.name} src={author.avatarSrc} kind={author.kind} size="xs" />
        <span className="truncate text-[0.84375rem] font-medium text-fg">{author.name}</span>
        <span className="ml-auto shrink-0 text-[0.78125rem] text-subtle">{time}</span>
      </div>
      {(body || command) && (
        <p className="mt-1.5 pl-7 text-[0.8125rem] leading-[1.28125rem] text-fg">
          {command && <span className="mr-1 text-muted">{command}</span>}
          {body}
        </p>
      )}
      {action && (
        <div className="mt-2 pl-7">
          <button
            type="button"
            onClick={() => onAction?.(comment)}
            className={cn(
              "inline-flex h-7 cursor-pointer items-center gap-2 rounded-md border border-line pl-2.5 pr-3 text-[0.84375rem] font-medium text-fg",
              "transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97]",
              "disabled:pointer-events-none disabled:opacity-45",
            )}
          >
            <Play aria-hidden className="size-3 fill-muted stroke-muted text-muted" />
            {action.label}
          </button>
        </div>
      )}
    </li>
  );
}

/** Side panel listing comments with filter tabs, per-comment actions and a composer. */
export const CommentsPanel = forwardRef<HTMLDivElement, CommentsPanelProps>(function CommentsPanel(
  {
    title = "Comments",
    comments,
    filters,
    defaultFilter = "all",
    filter,
    onFilterChange,
    currentUser,
    placeholder,
    draft,
    defaultDraft = "",
    onDraftChange,
    labels: labelOverrides,
    onSubmit,
    onAction,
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
  const visible = useMemo(
    () => (active === "all" ? comments : comments.filter((c) => c.category === active)),
    [active, comments],
  );
  const [text, setText] = useControllableState({ value: draft, defaultValue: defaultDraft, onChange: onDraftChange });
  const send = () => {
    const v = text.trim();
    if (!v) return;
    onSubmit?.(v);
    setText("");
  };

  return (
    <section
      ref={ref}
      aria-label={title}
      className={cn(
        "flex h-[24.75rem] w-[25rem] max-w-full flex-col overflow-hidden rounded-xl border border-[rgb(255_255_255/0.09)] bg-surface shadow-card",
        className,
      )}
      {...props}
    >
      <header className="shrink-0 border-b border-line px-4 pb-3 pt-3.5">
        <div className="-mr-0.75 flex h-6 items-center">
          <h2 className="text-[0.9375rem] font-medium text-fg">{title}</h2>
          {onClose && (
            <button type="button" onClick={onClose} aria-label={t.closeComments} className={cn(iconButton, "ml-auto")}>
              <X />
            </button>
          )}
        </div>
        {(filters?.length || onFilterMenu) && (
          <div className="-mr-0.75 mt-3 flex h-7 items-center">
            {filters && filters.length > 0 && (
              <ToggleGroup.Root
                type="single"
                value={active}
                onValueChange={setActive}
                aria-label={t.filterComments}
                className="flex items-center gap-2"
              >
                {filters.map((f) => (
                  <ToggleGroup.Item
                    key={f.id}
                    value={f.id}
                    className={cn(
                      "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-[0.84375rem] transition-colors duration-150",
                      "border-line text-[#b3b3b7] hover:bg-raised hover:text-fg",
                      "data-[state=on]:border-transparent data-[state=on]:bg-hover data-[state=on]:text-fg",
                      f.count !== undefined && "pr-1.5",
                    )}
                  >
                    {f.label}
                    {f.count !== undefined && (
                      <span className="grid h-4 min-w-4 place-items-center rounded-[0.3125rem] bg-hover px-1 text-[0.75rem] leading-none text-[#b3b3b7]">
                        {f.count}
                      </span>
                    )}
                  </ToggleGroup.Item>
                ))}
              </ToggleGroup.Root>
            )}
            {onFilterMenu && (
              <button type="button" onClick={onFilterMenu} aria-label={t.filterOptions} className={cn(iconButton, "ml-auto")}>
                <ListFilter />
              </button>
            )}
          </div>
        )}
      </header>

      <ul className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
        {visible.map((c) => (
          <PanelComment key={c.id} comment={c} onAction={onAction} />
        ))}
        {visible.length === 0 && <li className="px-4 py-6 text-center text-[0.875rem] text-subtle">{t.noComments}</li>}
      </ul>

      <form
        className="flex h-[2.8125rem] shrink-0 items-center gap-2 border-t border-line pl-4 pr-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {currentUser && (
          <Avatar name={currentUser.name} src={currentUser.avatarSrc} kind={currentUser.kind} size="xs" />
        )}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder ?? t.addCommentPlaceholder}
          aria-label={t.addComment}
          className="h-7 min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle"
        />
        <button
          type="submit"
          aria-label={t.sendComment}
          disabled={!text.trim()}
          className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md bg-solid text-solid-fg transition-[background-color,opacity] duration-150 hover:bg-solid-hover disabled:cursor-default disabled:opacity-30"
        >
          <ArrowUp className="size-4 stroke-[2]" />
        </button>
      </form>
    </section>
  );
});
