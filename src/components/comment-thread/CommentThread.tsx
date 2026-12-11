import { forwardRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Collapsible } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUp, Check, ChevronDown, X } from "lucide-react";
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
    return (
      <span aria-hidden className="size-3.5 animate-spin rounded-full border-[1.5px] border-muted border-r-transparent" />
    );
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-3.5 place-items-center rounded-full text-[#1b1b1d]",
        state === "error" ? "bg-danger" : "bg-[#79cb9d]",
      )}
    >
      {state === "error" ? <X className="size-2.5 stroke-[2.5]" /> : <Check className="size-2.5 stroke-[3]" />}
    </span>
  );
}

function StatusLine({ status }: { status: CommentStatus }) {
  const [open, setOpen] = useState(false);
  const state = status.state ?? "done";
  const label = (
    <>
      <StatusIcon state={state} />
      <span>{status.label}</span>
    </>
  );
  if (!status.details)
    return <div className="flex items-center gap-2 text-[0.8125rem] text-fg">{label}</div>;
  return (
    <Collapsible.Root open={open} onOpenChange={setOpen}>
      <Collapsible.Trigger
        className="group -ml-1 flex cursor-pointer items-center gap-2 rounded-md px-1 text-[0.8125rem] text-fg transition-colors duration-150 hover:text-white"
      >
        {label}
        <ChevronDown className="size-3 text-muted transition-transform duration-200 ease-out-quint group-data-[state=open]:rotate-180" />
      </Collapsible.Trigger>
      <Collapsible.Content className="pt-1.5 text-sm text-muted">{status.details}</Collapsible.Content>
    </Collapsible.Root>
  );
}

/** A single message row: avatar, author, time, optional command chip, body and status. */
export const Comment = forwardRef<HTMLDivElement, CommentProps>(function Comment(
  { comment, animate = false, className, ...props },
  ref,
) {
  const reduced = useReducedMotion();
  const { author, time, command, body, status } = comment;
  const isAgent = author.kind === "agent";
  const motionProps =
    animate && !reduced
      ? {
          initial: { opacity: 0, y: 6 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const, delay: comment.delay ?? 0 },
        }
      : {};
  return (
    <motion.div
      ref={ref}
      className={cn("flex flex-col", className)}
      {...(props as object)}
      {...motionProps}
    >
      <div className="flex h-5 items-center gap-2">
        {isAgent ? (
          <span
            aria-hidden
            className="size-5 shrink-0 rounded-full bg-[linear-gradient(135deg,#3b82f6_10%,#7c5cf6_100%)]"
          />
        ) : (
          <Avatar name={author.name} src={author.avatarSrc} size="xs" />
        )}
        <span className="text-[0.875rem] font-medium text-fg">{author.name}</span>
        <span className="ml-auto text-[0.8125rem] text-subtle">{time}</span>
      </div>
      {(body || command) && (
        <p className="mt-0.5 pl-7 text-[0.8125rem] leading-5 text-fg-soft">
          {command && (
            <code className="mr-1 rounded-[0.3125rem] bg-raised px-1.5 py-px font-sans text-[0.8125rem] text-muted">
              {command}
            </code>
          )}
          {body}
        </p>
      )}
      {status && (
        <div className="mt-1.5 pl-7">
          <StatusLine status={status} />
        </div>
      )}
    </motion.div>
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
  closeThread: "Close thread",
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
      className={cn(
        "flex h-[23.8125rem] w-[26.25rem] max-w-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card",
        className,
      )}
      {...props}
    >
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line pl-4 pr-3.5">
        <h3 className="text-[0.875rem] font-medium text-fg">{title}</h3>
        <span className="text-[0.8125rem] text-subtle">
          {t.messageCount(count)}
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeThread}
            className="ml-auto grid size-6 cursor-pointer place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-fg"
          >
            <X className="size-4 stroke-[1.5]" />
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pt-4" role="log" aria-live="polite">
        {comments.map((c) => (
          <Comment key={c.id} comment={c} animate={animate} />
        ))}
      </div>
      <form
        className="flex shrink-0 items-center gap-2 pl-4 pr-2.5 pb-2.5 pt-2"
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
          className="h-7 min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-subtle"
        />
        <button
          type="submit"
          aria-label={t.sendReply}
          disabled={!text.trim()}
          className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md bg-hover text-muted transition-[background-color,color,opacity] duration-150 hover:text-fg enabled:bg-solid enabled:text-solid-fg disabled:cursor-default"
        >
          <ArrowUp className="size-4 stroke-[1.5]" />
        </button>
      </form>
    </div>
  );
});
