import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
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
  /** Accessible name of the copy action (defaults to `copy`'s override, else "Copy message"). */
  copyAria?: string;
  /** Accessible name of the regenerate action (defaults to `regenerate`'s override, else "Regenerate response"). */
  regenerateAria?: string;
  /** Accessible name of the read-aloud action while it is playing. */
  stopReading: string;
  /** Tooltip of the read-aloud action while it is playing. */
  stop: string;
  /** Spoken confirmation after regenerate. */
  regenerating: string;
  /** Spoken confirmation after a thumbs-up. */
  markedGood: string;
  /** Spoken confirmation after a thumbs-down. */
  markedBad: string;
  /** Spoken confirmation while reading aloud. */
  reading: string;
}

const defaultLabels: MessageActionsLabels = {
  toolbar: "Message actions",
  copy: "Copy",
  regenerate: "Regenerate",
  goodResponse: "Good response",
  badResponse: "Bad response",
  readAloud: "Read aloud",
  closeFeedback: "Close feedback",
  stopReading: "Stop reading",
  stop: "Stop",
  regenerating: "Regenerating",
  markedGood: "Marked as good response",
  markedBad: "Marked as bad response. Tell us what went wrong below",
  reading: "Reading aloud",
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
  /** Plays a short scripted tour on mount (copy, thumbs-down, pick a reason) for showcases. Off by default. */
  demo?: boolean;
}

const CopyGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-4">
    <path d="M5.2 1.5h7a2.3 2.3 0 0 1 2.3 2.3v7a1.2 1.2 0 0 1-1.2 1.2H13V5.3A2.3 2.3 0 0 0 10.7 3H4V2.7a1.2 1.2 0 0 1 1.2-1.2Z" fill="currentColor" opacity=".55" />
    <rect x="1.5" y="4" width="10.5" height="10.5" rx="2.3" fill="currentColor" />
  </svg>
);

const SWAP = "[transition:opacity_200ms_ease,transform_300ms_cubic-bezier(0.22,1,0.36,1),filter_200ms_ease]";

/** Two glyphs stacked in the same 16 px box; `on` swaps them with a scale and blur. */
function Swap({ on, a, b }: { on: boolean; a: ReactNode; b: ReactNode }) {
  const hidden = "scale-[0.6] opacity-0 blur-[2px]";
  return (
    <span className="relative flex size-4 items-center justify-center">
      <span aria-hidden className={cn("absolute inset-0 flex items-center justify-center", SWAP, on && hidden)}>
        {a}
      </span>
      <span aria-hidden className={cn("absolute inset-0 flex items-center justify-center", SWAP, !on && hidden)}>
        {b}
      </span>
    </span>
  );
}

function ActionButton({
  label,
  tip,
  tipKey,
  showTip,
  pressed,
  done,
  children,
  className,
  ...props
}: {
  label: string;
  tip: string;
  tipKey?: string;
  showTip?: boolean;
  pressed?: boolean;
  done?: boolean;
  children: ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <span className={cn("relative", className)}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        data-done={done || undefined}
        className={cn(
          "peer flex size-7 items-center justify-center rounded-[6px] text-white/50 transition-[color,background-color,box-shadow] duration-[160ms]",
          "hover:bg-white/4 hover:text-white/90 disabled:pointer-events-none disabled:opacity-40",
          "aria-pressed:bg-fill aria-pressed:text-white/90 aria-pressed:ring-inset-soft data-[done]:text-[#5fc88a]",
        )}
        {...props}
      >
        {children}
      </button>
      <span
        aria-hidden
        data-show={showTip || undefined}
        className={cn(
          "pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-10 flex h-6 items-center whitespace-nowrap rounded-[6px] border border-line bg-overlay px-[9px] text-[11.5px] text-fg shadow-overlay",
          "opacity-0 [transform:translate(-50%,3px)] [transition:opacity_140ms_ease,transform_200ms_cubic-bezier(0.22,1,0.36,1)]",
          "peer-hover:opacity-100 peer-hover:[transform:translate(-50%,0)] peer-hover:[transition-delay:380ms,380ms]",
          "peer-focus-visible:opacity-100 peer-focus-visible:[transform:translate(-50%,0)]",
          "data-[show]:opacity-100 data-[show]:[transform:translate(-50%,0)] data-[show]:[transition-delay:0ms,0ms]",
        )}
      >
        <span key={tipKey ?? tip} className="animate-[ui-in_0.3s_ease_both] [--in-blur:2px] [--in-y:0px]">
          {tip}
        </span>
      </span>
    </span>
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
  demo,
  className,
  ...rest
}: MessageActionsProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const copyAria = labelOverrides?.copyAria ?? labelOverrides?.copy ?? "Copy message";
  const regenerateAria = labelOverrides?.regenerateAria ?? labelOverrides?.regenerate ?? "Regenerate response";
  const reduce = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useControllableState<MessageRating>({ value: ratingProp, defaultValue: defaultRating, onChange: onRatingChange });
  const [open, setOpen] = useControllableState({ value: feedbackOpen, defaultValue: defaultFeedbackOpen, onChange: onFeedbackOpenChange });
  const [selected, setSelected] = useState<string[]>(defaultReasons);
  const [sent, setSent] = useState(false);
  const [reading, setReading] = useState(false);
  const [spin, setSpin] = useState(0);
  const [status, setStatus] = useState("");
  const [armed, setArmed] = useState(!demo);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const flashCopied = () => {
    setCopied(true);
    setStatus(copiedLabel);
    timers.current.push(setTimeout(() => setCopied(false), 1000));
  };
  const copy = () => {
    if (copyText) void navigator.clipboard?.writeText(copyText).catch(() => undefined);
    flashCopied();
    onCopy?.();
  };
  const rate = (next: Exclude<MessageRating, null>) => {
    const value = rating === next ? null : next;
    setRating(value);
    setSent(false);
    setOpen(value === "down" && reasons.length > 0);
    setStatus(value === "up" ? t.markedGood : value === "down" ? t.markedBad : "");
    onRate?.(value);
  };
  const send = () => {
    setSent(true);
    onFeedback?.(selected);
    timers.current.push(setTimeout(() => setOpen(false), thanksDuration));
  };

  const demoTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rateRef = useRef(rate);
  rateRef.current = rate;
  useEffect(() => {
    if (!demo) return;
    const ids = (demoTimers.current = [
      setTimeout(() => {
        setArmed(true);
        flashCopied();
      }, 700),
      setTimeout(() => rateRef.current("down"), 1700),
      setTimeout(() => setSelected(reasons.slice(1, 2)), 2300),
    ]);
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo]);

  return (
    <div
      {...rest}
      className={cn("p-2", className)}
      onPointerDownCapture={(e) => {
        demoTimers.current.forEach(clearTimeout);
        if (!(e.target as HTMLElement).closest("[data-copy]")) setCopied(false);
        rest.onPointerDownCapture?.(e);
      }}
    >
      <div role="group" aria-label={t.toolbar} className={cn("flex h-7 items-center gap-0.5 transition-opacity duration-[240ms]", !armed && "opacity-60")}>
        <ActionButton data-copy label={copyAria} tip={copied ? copiedLabel : t.copy} onClick={copy} disabled={disabled} done={copied} showTip={copied}>
          <Swap on={copied} a={<CopyGlyph />} b={<Check className="size-4" strokeWidth={2} />} />
        </ActionButton>
        <ActionButton
          label={regenerateAria}
          tip={t.regenerate}
          disabled={disabled}
          onClick={() => {
            setSpin((s) => s + 1);
            setStatus(t.regenerating);
            onRegenerate?.();
          }}
        >
          <motion.span animate={{ rotate: reduce ? 0 : spin * 360 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="flex">
            <RotateCw className="size-4" strokeWidth={1.75} />
          </motion.span>
        </ActionButton>
        <ActionButton
          className="ml-0.5"
          label={t.goodResponse}
          tip={rating === "up" ? thanksLabel : t.goodResponse}
          pressed={rating === "up"}
          disabled={disabled}
          onClick={() => rate("up")}
        >
          <span className={cn("flex", rating === "up" && "animate-[ui-pop_0.42s_cubic-bezier(0.22,1,0.36,1)] [--pop-from:0.7]")}>
            <ThumbsUp className="size-4" fill="currentColor" strokeWidth={1} />
          </span>
        </ActionButton>
        <ActionButton
          label={t.badResponse}
          tip={t.badResponse}
          pressed={rating === "down"}
          aria-expanded={reasons.length ? open : undefined}
          disabled={disabled}
          onClick={() => rate("down")}
        >
          <span className={cn("flex", rating === "down" && "animate-[ui-pop_0.42s_cubic-bezier(0.22,1,0.36,1)] [--pop-from:0.7]")}>
            <ThumbsDown className="size-4" fill="currentColor" strokeWidth={1} />
          </span>
        </ActionButton>
        <ActionButton
          label={reading ? t.stopReading : t.readAloud}
          tip={reading ? t.stop : t.readAloud}
          disabled={disabled}
          onClick={() => {
            setReading((r) => !r);
            setStatus(reading ? "" : t.reading);
            onReadAloud?.(!reading);
          }}
        >
          <Swap
            on={reading}
            a={<Volume2 className="size-4" fill="currentColor" strokeWidth={1.75} />}
            b={
              <span aria-hidden className="flex h-2.5 items-end gap-[2px]">
                {[0, 0.25, 0.5].map((d) => (
                  <span
                    key={d}
                    style={{ animationDelay: `-${d}s` }}
                    className={cn("h-2.5 w-[2px] origin-bottom rounded-full bg-current [--pulse-min:0.3]", reading && "animate-[ui-pulse_0.76s_ease-in-out_infinite]")}
                  />
                ))}
              </span>
            }
          />
        </ActionButton>
        {(showDownload || onDownload) && (
          <ActionButton label={downloadLabel} tip={downloadLabel} disabled={disabled} onClick={() => onDownload?.()}>
            <Download className="size-4" strokeWidth={1.75} />
          </ActionButton>
        )}
      </div>

      <div
        inert={!open}
        className={cn(
          "grid [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_80ms]",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 [transition-delay:0ms,0ms]",
        )}
      >
        <div className="overflow-hidden">
          <div role="group" className="p-2">
            <div className="flex h-7 items-center justify-between">
              <span className="text-[0.8125rem] font-medium text-white">{feedbackTitle}</span>
              <button
                type="button"
                aria-label={t.closeFeedback}
                onClick={() => setOpen(false)}
                className="-mr-1 flex size-6 items-center justify-center rounded-[6px] text-white/50 transition-[color,background-color] duration-[160ms] hover:text-white/90"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-2">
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
                      "h-7 rounded-[6px] px-2.5 text-[0.8125rem] font-medium ring-inset-soft transition-[background-color,color,opacity] duration-[160ms]",
                      on ? "bg-fill text-fg" : "text-fg-soft",
                      sent && !on && "opacity-45",
                    )}
                  >
                    {r}
                  </button>
                );
              })}
              {sent ? (
                <motion.span
                  role="status"
                  initial={reduce ? false : { scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.2 }}
                  className="ml-auto flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] bg-success-bg px-2.5 text-[0.8125rem] font-medium text-success"
                >
                  <Check className="size-3.5" strokeWidth={2} />
                  {thanksLabel}
                </motion.span>
              ) : (
                <button
                  type="button"
                  tabIndex={selected.length ? undefined : -1}
                  aria-hidden={selected.length ? undefined : true}
                  onClick={send}
                  className={cn(
                    "ml-auto h-7 shrink-0 rounded-[6px] bg-white/90 px-3.5 text-[0.8125rem] font-medium text-surface transition-[opacity,transform] duration-200 active:scale-[0.97]",
                    selected.length ? "opacity-100" : "pointer-events-none opacity-0",
                  )}
                >
                  <span key={selected.length > 0 ? "on" : "off"} className="inline-block animate-[ui-in_0.3s_ease_backwards] [--in-blur:2px] [--in-y:0px]">
                    {sendLabel}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      <span role="status" className="absolute size-px overflow-hidden whitespace-nowrap text-[13px] [clip-path:inset(50%)]">
        {status}
      </span>
    </div>
  );
}
