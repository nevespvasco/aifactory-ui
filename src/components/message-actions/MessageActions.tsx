import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Download, RotateCw, ThumbsDown, ThumbsUp, Volume2, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type MessageRating = "up" | "down" | null;

/** Every piece of UI text that has no dedicated prop, so the row can be translated. */
export interface MessageActionsLabels {
  /** Accessible name of the toolbar. */
  toolbar: string;
  /** Accessible name of the copy action. */
  copy: string;
  /** Accessible name of the regenerate action. */
  regenerate: string;
  /** Accessible name of the thumbs-up action. */
  goodResponse: string;
  /** Accessible name of the thumbs-down action. */
  badResponse: string;
  /** Accessible name of the read-aloud action. */
  readAloud: string;
  /** Accessible name of the button that closes the feedback form. */
  closeFeedback: string;
}

const defaultLabels: MessageActionsLabels = {
  toolbar: "Message actions",
  copy: "Copy",
  regenerate: "Regenerate",
  goodResponse: "Good response",
  badResponse: "Bad response",
  readAloud: "Read aloud",
  closeFeedback: "Close feedback",
};

export interface MessageActionsProps extends Omit<HTMLAttributes<HTMLDivElement>, "onCopy"> {
  /** Text placed on the clipboard by the copy action. */
  copyText?: string;
  /** Rating (controlled). `null` is a real value: no rating. */
  rating?: MessageRating;
  /** Initial rating when uncontrolled. */
  defaultRating?: MessageRating;
  /** Called with the next rating, in addition to `onRate`. */
  onRatingChange?: (rating: MessageRating) => void;
  /** Whether the feedback form is open (controlled). */
  feedbackOpen?: boolean;
  /** Open the feedback form on mount (only meaningful with `defaultRating="down"`). */
  defaultFeedbackOpen?: boolean;
  /** Called when the feedback form opens or closes. */
  onFeedbackOpenChange?: (open: boolean) => void;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<MessageActionsLabels>;
  /** Reasons pre-selected in the feedback form. */
  defaultReasons?: string[];
  /** Heading of the feedback form. */
  feedbackTitle?: string;
  /** Reason chips offered after a thumbs-down. */
  reasons?: string[];
  /** Label of the submit button. */
  sendLabel?: string;
  /** Confirmation shown after sending. */
  thanksLabel?: string;
  /** Tooltip shown after copying. */
  copiedLabel?: string;
  /** How long the confirmation stays before the form closes, in ms. */
  thanksDuration?: number;
  /** Disables every action (e.g. while the answer is still streaming). */
  disabled?: boolean;
  /** Called after the text was copied. */
  onCopy?: () => void;
  /** Called when regenerate is pressed. */
  onRegenerate?: () => void;
  /** Called when the rating changes. */
  onRate?: (rating: MessageRating) => void;
  /** Shows a download action at the end of the row (off by default). Pressing it calls `onDownload`. */
  showDownload?: boolean;
  /** Accessible name of the download action. */
  downloadLabel?: string;
  /** Called when the download action is pressed. Providing it also shows the action. */
  onDownload?: () => void;
  /** Called when read-aloud is toggled. */
  onReadAloud?: (playing: boolean) => void;
  /** Called with the selected reasons when feedback is sent. */
  onFeedback?: (reasons: string[]) => void;
}

const CopyGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-[0.9375rem]">
    <path d="M5.2 1.5h7a2.3 2.3 0 0 1 2.3 2.3v7a1.2 1.2 0 0 1-1.2 1.2H13V5.3A2.3 2.3 0 0 0 10.7 3H4V2.7a1.2 1.2 0 0 1 1.2-1.2Z" fill="currentColor" opacity=".55" />
    <rect x="1.5" y="4" width="10.5" height="10.5" rx="2.3" fill="currentColor" />
  </svg>
);

function ActionButton({
  label,
  pressed,
  children,
  className,
  ...props
}: { label: string; pressed?: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      className={cn(
        "relative flex size-7 items-center justify-center rounded-md text-muted transition-[background-color,color,transform] duration-150 ease-out-quint",
        "hover:bg-raised hover:text-fg active:scale-95 disabled:pointer-events-none disabled:opacity-40",
        "aria-pressed:bg-raised aria-pressed:text-fg [&_svg]:size-[0.9375rem]",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Action row under an assistant message: copy, regenerate, rate, read aloud, with an inline feedback form. */
export function MessageActions({
  copyText,
  rating: ratingProp,
  defaultRating = null,
  onRatingChange,
  feedbackOpen,
  defaultFeedbackOpen = false,
  onFeedbackOpenChange,
  labels: labelOverrides,
  defaultReasons = [],
  feedbackTitle = "What went wrong?",
  reasons = [],
  sendLabel = "Send",
  thanksLabel = "Thanks!",
  copiedLabel = "Copied",
  thanksDuration = 1400,
  disabled,
  onCopy,
  onRegenerate,
  onRate,
  onReadAloud,
  onFeedback,
  showDownload,
  downloadLabel = "Download",
  onDownload,
  className,
  ...rest
}: MessageActionsProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useControllableState<MessageRating>({ value: ratingProp, defaultValue: defaultRating, onChange: onRatingChange });
  const [open, setOpen] = useControllableState({ value: feedbackOpen, defaultValue: defaultFeedbackOpen, onChange: onFeedbackOpenChange });
  const [selected, setSelected] = useState<string[]>(defaultReasons);
  const [sent, setSent] = useState(false);
  const [reading, setReading] = useState(false);
  const [spin, setSpin] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const copy = () => {
    if (copyText) void navigator.clipboard?.writeText(copyText).catch(() => undefined);
    setCopied(true);
    onCopy?.();
    timers.current.push(setTimeout(() => setCopied(false), 1500));
  };
  const rate = (next: Exclude<MessageRating, null>) => {
    const value = rating === next ? null : next;
    setRating(value);
    setSent(false);
    setOpen(value === "down" && reasons.length > 0);
    onRate?.(value);
  };
  const send = () => {
    setSent(true);
    onFeedback?.(selected);
    timers.current.push(setTimeout(() => setOpen(false), thanksDuration));
  };

  return (
    <div {...rest} className={className}>
      <div role="toolbar" aria-label={t.toolbar} className="flex h-11 items-center gap-0.5 px-2">
        <span className="relative">
          <ActionButton label={t.copy} onClick={copy} disabled={disabled}>
            <AnimatePresence mode="wait" initial={false}>
              {copied ? (
                <motion.span
                  key="ok"
                  initial={reduce ? false : { scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className="flex size-[0.8125rem] items-center justify-center rounded-full bg-success text-surface"
                >
                  <Check className="!size-[0.5625rem]" strokeWidth={3.5} />
                </motion.span>
              ) : (
                <motion.span
                  key="copy"
                  initial={reduce ? false : { scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ duration: 0.16 }}
                >
                  <CopyGlyph />
                </motion.span>
              )}
            </AnimatePresence>
          </ActionButton>
          <AnimatePresence>
            {copied && (
              <motion.span
                role="status"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 2 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute bottom-[calc(100%+4px)] left-1/2 z-10 -ml-[1.8125rem] whitespace-nowrap rounded-md border border-line bg-overlay px-2 py-[0.1875rem] text-[0.78125rem] leading-[1.125rem] text-fg shadow-overlay"
              >
                {copiedLabel}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        <ActionButton
          label={t.regenerate}
          disabled={disabled}
          onClick={() => {
            setSpin((s) => s + 1);
            onRegenerate?.();
          }}
        >
          <motion.span animate={{ rotate: reduce ? 0 : spin * 360 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="flex">
            <RotateCw strokeWidth={1.75} />
          </motion.span>
        </ActionButton>
        <ActionButton label={t.goodResponse} pressed={rating === "up"} disabled={disabled} onClick={() => rate("up")}>
          <ThumbsUp fill="currentColor" strokeWidth={1.5} />
        </ActionButton>
        <ActionButton
          label={t.badResponse}
          pressed={rating === "down"}
          aria-expanded={reasons.length ? open : undefined}
          disabled={disabled}
          onClick={() => rate("down")}
        >
          <ThumbsDown fill="currentColor" strokeWidth={1.5} />
        </ActionButton>
        <ActionButton
          label={t.readAloud}
          pressed={reading}
          disabled={disabled}
          onClick={() => {
            setReading((r) => !r);
            onReadAloud?.(!reading);
          }}
        >
          <Volume2 fill="currentColor" strokeWidth={1.75} />
        </ActionButton>
        {(showDownload || onDownload) && (
          <ActionButton label={downloadLabel} disabled={disabled} onClick={() => onDownload?.()}>
            <Download strokeWidth={1.75} />
          </ActionButton>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="feedback"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <fieldset className="px-4 pb-4" aria-label={feedbackTitle}>
              <div className="flex h-[1.8125rem] items-center justify-between">
                <legend className="float-left text-[0.8125rem] font-medium text-fg">{feedbackTitle}</legend>
                <button
                  type="button"
                  aria-label={t.closeFeedback}
                  onClick={() => setOpen(false)}
                  className="-mr-1.5 flex size-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-fg"
                >
                  <X className="size-3.5" strokeWidth={1.75} />
                </button>
              </div>
              <div className="mt-[0.375rem] flex items-end gap-2">
                <div className="flex flex-1 flex-wrap gap-2">
                  {reasons.map((r) => {
                    const on = selected.includes(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={on}
                        disabled={sent}
                        onClick={() => setSelected((s) => (on ? s.filter((x) => x !== r) : [...s, r]))}
                        className={cn(
                          "h-7 rounded-[0.4375rem] border px-[0.625rem] text-[0.84375rem] transition-[background-color,color,opacity,border-color] duration-150",
                          on ? "border-line bg-raised text-fg" : "border-line text-muted hover:bg-raised hover:text-fg",
                          sent && !on && "opacity-45",
                        )}
                      >
                        {r}
                      </button>
                    );
                  })}
                </div>
                {sent ? (
                  <motion.span
                    role="status"
                    initial={reduce ? false : { scale: 0.94, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="flex h-7 shrink-0 items-center gap-1.5 rounded-[0.4375rem] bg-success-bg px-[0.625rem] text-[0.84375rem] font-medium text-success"
                  >
                    <Check className="size-3.5" strokeWidth={2} />
                    {thanksLabel}
                  </motion.span>
                ) : (
                  <button
                    type="button"
                    disabled={selected.length === 0}
                    onClick={send}
                    className="h-7 shrink-0 rounded-[0.4375rem] bg-solid px-[0.875rem] text-[0.84375rem] font-medium text-solid-fg shadow-button transition-[background-color,opacity,transform] duration-150 hover:bg-solid-hover active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
                  >
                    {sendLabel}
                  </button>
                )}
              </div>
            </fieldset>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
