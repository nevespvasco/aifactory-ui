import { forwardRef, useId, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { ArrowUp, ChevronDown, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type CommentStatusState = "done" | "running" | "error";

export interface CommentAuthor {
  /** Display name. */
  name: string;
  /** Avatar image URL; falls back to initials. */
  avatarSrc?: string;
  /** Agents get a gradient orb instead of a photo/initials avatar. */
  kind?: "person" | "agent";
}

export interface CommentStatus {
  /** Status text, e.g. "Edit completed". */
  label: string;
  /** Visual state of the leading icon. */
  state?: CommentStatusState;
  /** Optional expandable details shown under the status. */
  details?: ReactNode;
  /** Optional expandable list shown under the status; the rows slide in one after another. */
  items?: ReactNode[];
}

export interface CommentData {
  id: string;
  author: CommentAuthor;
  /** Relative timestamp, e.g. "3min ago". */
  time: string;
  /** Slash command shown as an inline chip before the body. */
  command?: string;
  /** Message text. */
  body?: ReactNode;
  /** Agent status line (collapsible). */
  status?: CommentStatus;
  /** Entrance delay in seconds when the row mounts (staged replies). */
  delay?: number;
}

export interface CommentThreadData {
  /** Thread kind shown in the header, e.g. "Comment". */
  title: string;
  comments: CommentData[];
}

export interface CommentProps extends Omit<HTMLAttributes<HTMLDivElement>, "id"> {
  /** The comment to render. */
  comment: CommentData;
  /** Animate the row in on mount. */
  animate?: boolean;
}

function StatusIcon({ state }: { state: CommentStatusState }) {
  if (state === "running")
    return <span aria-hidden className="size-4 animate-spin rounded-full border-[1.5px] border-white/46 border-r-transparent" />;
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0">
      <circle cx="8" cy="8" r="7" className={state === "error" ? "fill-danger" : "fill-[#79cb9d]"} />
      <path
        d={state === "error" ? "m5.6 5.6 4.8 4.8m0-4.8-4.8 4.8" : "m5 8.2 2.1 2.1 3.9-4.4"}
        className="fill-none stroke-[#1b1b1d] stroke-[1.6]"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AgentOrb({ id }: { id: string }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="size-5 shrink-0">
      <defs>
        <linearGradient id={id} x1="0.1" y1="0.1" x2="0.9" y2="0.9">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#7c5cf6" />
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="10" fill={`url(#${id})`} />
    </svg>
  );
}

function StatusLine({ status, delay, animate }: { status: CommentStatus; delay: number; animate: boolean }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const state = status.state ?? "done";
  const expandable = Boolean(status.details || status.items?.length);
  const entrance = animate
    ? "animate-[ui-in_0.42s_var(--ease-out-quint)_both] motion-reduce:animate-none"
    : undefined;
  const style = animate ? { animationDelay: `${delay}s` } : undefined;
  if (!expandable)
    return (
      <div className={cn("flex h-7 items-center gap-1.5 px-1.5 text-[13px] font-medium text-white/90", entrance)} style={style}>
        <StatusIcon state={state} />
        <span>{status.label}</span>
      </div>
    );
  return (
    <div className={entrance} style={style}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
        className="group flex h-7 cursor-pointer items-center gap-1.5 rounded-md pl-1.5 pr-1 text-[13px] font-medium text-white/90 transition-colors duration-[160ms] hover:bg-white/4"
      >
        <StatusIcon state={state} />
        <span>{status.label}</span>
        <span
          aria-hidden
          className="grid size-4 place-items-center text-white/50 transition-[color,transform] duration-[160ms,260ms] ease-[ease,var(--ease-out-quint)] group-hover:text-white/90"
          style={open ? { transform: "rotate(180deg)" } : undefined}
        >
          <ChevronDown className="size-4 stroke-[1.5]" />
        </span>
      </button>
      <div
        id={bodyId}
        inert={!open}
        className={cn("grid transition-[grid-template-rows] duration-[320ms] ease-out-quint", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="pl-7 pt-0.5 text-[13px] leading-5 text-white/62">
            {status.details}
            {status.items?.length ? (
              <ul className="flex flex-col gap-1">
                {status.items.map((item, i) => (
                  <li
                    key={i}
                    className={cn(
                      "[transition:transform_0.42s_var(--ease-out-quint)_var(--d),opacity_0.32s_ease_var(--d)]",
                      open ? "opacity-100 [transform:none]" : "opacity-0 [transform:translateY(-4px)]",
                    )}
                    style={{ "--d": `${0.06 * (i + 1)}s` } as CSSProperties}
                  >
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A single message row: avatar, author, time, optional command chip, body and status. */
export const Comment = forwardRef<HTMLDivElement, CommentProps>(function Comment(
  { comment, animate = false, className, ...props },
  ref,
) {
  const orbId = useId();
  const { author, time, command, body, status } = comment;
  const isAgent = author.kind === "agent";
  const delay = comment.delay ?? 0;
  const entrance = animate ? "animate-[ui-in_0.42s_var(--ease-out-quint)_both] motion-reduce:animate-none" : undefined;
  const at = (extra: number) => (animate ? { animationDelay: `${delay + extra}s` } : undefined);
  return (
    <article ref={ref as Ref<HTMLElement>} className={cn("flex flex-col", className)} {...props}>
      <div className={cn("flex h-5 items-center gap-2", entrance)} style={at(0)}>
        {isAgent ? (
          <AgentOrb id={orbId} />
        ) : author.avatarSrc ? (
          <img src={author.avatarSrc} alt="" className="size-5 shrink-0 rounded-full object-cover shadow-[0_0_0_0.5px_rgb(255_255_255/0.1)]" />
        ) : (
          <Avatar name={author.name} size="xs" />
        )}
        <span className="text-[13px] font-medium text-white">{author.name}</span>
        <time className="ml-auto text-xs tabular-nums text-white/50 light:text-black/60">{time}</time>
      </div>
      {(body || command) && (
        <p className={cn("mt-1 pl-7 text-[13px] leading-5 text-white/90", entrance)} style={at(0.08)}>
          {command && (
            <span className="mr-[5px] rounded-[5px] bg-white/8 px-[5px] py-px text-xs font-medium text-white/62">{command}</span>
          )}
          {body}
        </p>
      )}
      {status && (
        <div className="mt-1 pl-[22px]">
          <StatusLine status={status} delay={delay + 0.08} animate={animate} />
        </div>
      )}
    </article>
  );
});

/** Every piece of UI text, so the thread can be translated. */
export interface CommentThreadLabels {
  /** Accessible name of the close button. */
  closeThread: string;
  /** Message count in the header, e.g. "2 messages". */
  messageCount: (count: number) => string;
  /** Composer placeholder (the `placeholder` prop wins when set). */
  replyPlaceholder: string;
  /** Accessible name of the composer input. */
  reply: string;
  /** Accessible name of the send button. */
  sendReply: string;
}

const defaultLabels: CommentThreadLabels = {
  closeThread: "Close comment",
  messageCount: (n) => `${n} ${n === 1 ? "message" : "messages"}`,
  replyPlaceholder: "Reply...",
  reply: "Reply",
  sendReply: "Send reply",
};

export interface CommentThreadProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "onSubmit"> {
  /** Header title, e.g. "Comment". */
  title: string;
  /** Messages in order. */
  comments: CommentData[];
  /** Composer placeholder. Same as `labels.replyPlaceholder`; wins over it when both are set. */
  placeholder?: string;
  /** Composer text (controlled). */
  draft?: string;
  /** Initial composer text when uncontrolled. */
  defaultDraft?: string;
  /** Called as the composer text changes, and with "" after a reply is sent. */
  onDraftChange?: (draft: string) => void;
  /** Override any UI text. */
  labels?: Partial<CommentThreadLabels>;
  /** Called with the trimmed text when the reply is sent. */
  onSubmit?: (text: string) => void;
  /** Called when the close button is pressed. Hides the button when omitted. */
  onClose?: () => void;
  /** Animate message rows in on mount (honours each comment's `delay`). */
  animate?: boolean;
}

/** Floating comment thread card: header, message list and a reply composer. */
export const CommentThread = forwardRef<HTMLDivElement, CommentThreadProps>(function CommentThread(
  { title, comments, placeholder, draft, defaultDraft = "", onDraftChange, labels: labelOverrides, onSubmit, onClose, animate = true, className, ...props },
  ref,
) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [text, setText] = useControllableState({ value: draft, defaultValue: defaultDraft, onChange: onDraftChange });
  const send = () => {
    const v = text.trim();
    if (!v) return;
    onSubmit?.(v);
    setText("");
  };
  const count = comments.length;
  return (
    <div
      ref={ref}
      role="region"
      aria-label={title}
      className={cn("flex h-[23.8125rem] w-[26.25rem] max-w-full flex-col overflow-hidden rounded-[10px] bg-surface ring-card", className)}
      {...props}
    >
      <div className="flex h-[49px] shrink-0 items-center gap-2 border-b border-white/8 pl-4 pr-2.5">
        <h3 className="text-[13px] font-medium text-white">{title}</h3>
        <span className="text-xs tabular-nums text-muted">{t.messageCount(count)}</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeThread}
            className="ml-auto grid size-7 cursor-pointer place-items-center rounded-md text-white/50 transition-[background-color,color] duration-[160ms] hover:bg-white/4 hover:text-white/90"
          >
            <X className="size-4 stroke-[1.5]" />
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4" aria-live="polite">
        {comments.map((c) => (
          <Comment key={c.id} comment={c} animate={animate} />
        ))}
      </div>
      <form
        className="flex shrink-0 items-center gap-2 pb-2.5 pl-4 pr-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder ?? t.replyPlaceholder}
          aria-label={t.reply}
          className="h-7 min-w-0 flex-1 bg-transparent text-[13px] text-white/90 outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          aria-label={t.sendReply}
          disabled={!text.trim()}
          className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-[6px] bg-white/8 text-white/30 transition-[background-color,color,opacity] duration-[160ms] enabled:bg-solid enabled:text-solid-fg disabled:cursor-default"
        >
          <ArrowUp className="size-4 stroke-[1.5]" />
        </button>
      </form>
    </div>
  );
});
