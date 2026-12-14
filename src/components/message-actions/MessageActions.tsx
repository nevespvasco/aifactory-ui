import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Download, X } from "lucide-react";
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
  /** Tooltip of the regenerate action while the new answer is being written. */
  writing?: string;
  /** Accessible name of the version switcher. */
  versions?: string;
  /** Accessible name of the previous-version button. */
  previousVersion?: string;
  /** Accessible name of the next-version button. */
  nextVersion?: string;
  /** Accessible name of the version counter; `{current}` and `{total}` are replaced. */
  versionOf?: string;
  /** Placeholder of the free-text note offered with the `noteReason` chip. */
  notePlaceholder?: string;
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
  writing: "Writing…",
  versions: "Versions",
  previousVersion: "Previous version",
  nextVersion: "Next version",
  versionOf: "Version {current} of {total}",
  notePlaceholder: "Tell us more",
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
  /** Called with the selected reasons (and the free-text note, if any) when feedback is sent. */
  onFeedback?: (reasons: string[], note?: string) => void;
  /** How long a copy confirmation stays, in ms. */
  copiedDuration?: number;
  /** How long a regeneration takes before the new version is announced, in ms. */
  regenerateDuration?: number;
  /** Version shown by the switcher (controlled). The switcher appears once there is more than one version. */
  version?: number;
  /** Initial version when uncontrolled. */
  defaultVersion?: number;
  /** Number of versions (controlled). Uncontrolled, it grows by one after every regeneration. */
  versionCount?: number;
  /** Called with the version the user switches to, and with the new one after a regeneration. */
  onVersionChange?: (version: number) => void;
  /** Reason chip that opens a free-text note when selected. */
  noteReason?: string;
  /** Plays a scripted tour for showcases (copy, thumbs-down, pick a reason, send) and repeats it every 5 s until the first pointer press. Off by default. */
  demo?: boolean;
}

const CopyGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="currentColor" className="size-4">
    <path d="M4.8 2.2H9.6A2.4 2.4 0 0 1 12 4.6V10.4H10.6V6.8A3 3 0 0 0 7.6 3.8H4.8ZM4.8 4.4H9.6A2.4 2.4 0 0 1 12 6.8V11.6A2.4 2.4 0 0 1 9.6 14H4.8A2.4 2.4 0 0 1 2.4 11.6V6.8A2.4 2.4 0 0 1 4.8 4.4Z" />
  </svg>
);

const CheckGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="currentColor" className="size-4">
    <path d="M3.4 8.9 4.7 7.6 7.5 10.4 12.2 4.4 13.5 5.8 7.6 12.4Z" />
  </svg>
);

const Regen = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" className="size-4">
    <path
      transform="translate(1 1) scale(0.5833)"
      strokeWidth="2.57"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5"
    />
  </svg>
);

const THUMB = "M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z";

const Thumb = ({ down }: { down?: boolean }) => (
  <svg viewBox="0 0 16 16" aria-hidden fill="currentColor" className="size-4">
    <path transform={`${down ? "rotate(180 8 8) " : ""}translate(1.45 1.425) scale(0.545 0.575)`} d={THUMB} />
  </svg>
);

const Speaker = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="currentColor" stroke="currentColor" className="size-4">
    <path stroke="none" d="M1.9 6.1h1.9l3.1-2.6a.5.5 0 0 1 .8.4v8.2a.5.5 0 0 1-.8.4L3.8 9.9H1.9a.5.5 0 0 1-.5-.5V6.6a.5.5 0 0 1 .5-.5Z" />
    <path fill="none" strokeWidth="1.4" strokeLinecap="round" d="M10.4 6.2a2.6 2.6 0 0 1 0 3.6M12.2 4.5a5 5 0 0 1 0 7" />
  </svg>
);

const SWAP = "[transition:opacity_200ms_ease,transform_300ms_cubic-bezier(0.22,1,0.36,1),filter_200ms_ease]";

/** Two glyphs stacked in the same 16 px box; `on` swaps them with a scale and blur. With `lazy` the second glyph is only built once it is first needed. */
function Swap({ on, a, b, lazy, className, bClassName }: { on: boolean; a: ReactNode; b: ReactNode; lazy?: boolean; className?: string; bClassName?: string }) {
  const hidden = "[transform:scale(0.6)] opacity-0 blur-[2px]";
  const [built, setBuilt] = useState(!lazy);
  const [shown, setShown] = useState(on);
  if (on && !built) setBuilt(true);
  useEffect(() => {
    if (!lazy) {
      setShown(on);
      return;
    }
    const id = requestAnimationFrame(() => setShown(on));
    return () => cancelAnimationFrame(id);
  }, [on, lazy]);
  const live = lazy ? shown : on;
  return (
    <span className={cn("relative flex size-4 items-center justify-center", className)}>
      <span aria-hidden className={cn("absolute inset-0 flex items-center justify-center gap-[2px]", SWAP, live && hidden)}>
        {a}
      </span>
      {built && (
        <span aria-hidden className={cn("absolute inset-0 flex items-center justify-center gap-[2px]", SWAP, !live && hidden, bClassName)}>
          {b}
        </span>
      )}
    </span>
  );
}

/** Text that blurs out and in when it changes: the old text leaves on top of the new one for 300 ms. */
function Fade({ text, className, animateIn = true }: { text: string; className?: string; animateIn?: boolean }) {
  const [initial] = useState(text);
  const [prev, setPrev] = useState(text);
  const [leaving, setLeaving] = useState<string | null>(null);
  if (prev !== text) {
    setPrev(text);
    setLeaving(prev);
  }
  useEffect(() => {
    if (leaving === null) return;
    const id = setTimeout(() => setLeaving(null), 300);
    return () => clearTimeout(id);
  }, [leaving, text]);
  return (
    <span className={cn("inline-grid", className)}>
      {leaving !== null && (
        <span key={`out-${leaving}-${text}`} aria-hidden className="pointer-events-none whitespace-nowrap [grid-area:1/1] animate-[ui-message-actions-out_0.22s_ease_both]">
          {leaving}
        </span>
      )}
      <span key={text} className={cn("whitespace-nowrap [grid-area:1/1]", (animateIn || text === initial) && "animate-[ui-message-actions-in_0.3s_ease_backwards]")}>
        {text}
      </span>
    </span>
  );
}

const PRESS = "[transition:transform_160ms_cubic-bezier(0.22,1,0.36,1)]";
const POP = "animate-[ui-message-actions-pop_0.42s_cubic-bezier(0.22,1,0.36,1)]";

function ActionButton({
  label,
  tip,
  showTip,
  pressed,
  on,
  done,
  fadeTip = true,
  children,
  className,
  ...props
}: {
  label: string;
  tip: string;
  showTip?: boolean;
  pressed?: boolean;
  on?: boolean;
  done?: boolean;
  fadeTip?: boolean;
  children: ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <span className={cn("relative", className)}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        data-done={done || undefined}
        data-on={on || undefined}
        className={cn(
          "peer flex size-7 items-center justify-center rounded-[6px] text-white/50 transition-[color,background-color,box-shadow] duration-[160ms]",
          "hover:bg-white/4 hover:text-white/90 disabled:pointer-events-none disabled:opacity-40",
          "aria-pressed:bg-fill aria-pressed:text-white/90 aria-pressed:ring-inset-soft data-[on]:bg-fill data-[on]:ring-inset-soft data-[done]:text-[#5fc88a]",
        )}
        {...props}
      >
        {children}
      </button>
      <span
        aria-hidden
        data-show={showTip || undefined}
        className={cn(
          "pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-10 flex h-6 items-center whitespace-nowrap rounded-[6px] bg-surface px-2 text-[12px] font-medium text-fg shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]",
          "opacity-0 [transform:translate(-50%,3px)] [transition:opacity_140ms_ease,transform_200ms_cubic-bezier(0.22,1,0.36,1)]",
          "peer-hover:opacity-100 peer-hover:[transform:translate(-50%,0)] peer-hover:[transition-delay:380ms,380ms]",
          "peer-focus-visible:opacity-100 peer-focus-visible:[transform:translate(-50%,0)]",
          "data-[show]:opacity-100 data-[show]:[transform:translate(-50%,0)] data-[show]:[transition-delay:0ms,0ms]",
        )}
      >
        <Fade text={tip} animateIn={fadeTip} />
      </span>
    </span>
  );
}

const EQ = [
  [0.9, 0],
  [0.76, -0.3],
  [1, -0.52],
  [0.82, -0.14],
] as const;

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
  copiedDuration = 1600,
  regenerateDuration = 1000,
  version: versionProp,
  defaultVersion = 1,
  versionCount,
  onVersionChange,
  noteReason = "Other",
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
  const t = { ...defaultLabels, ...labelOverrides } as Required<MessageActionsLabels>;
  const copyAria = labelOverrides?.copyAria ?? labelOverrides?.copy ?? "Copy message";
  const regenerateAria = labelOverrides?.regenerateAria ?? labelOverrides?.regenerate ?? "Regenerate response";
  const reduce = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useControllableState<MessageRating>({ value: ratingProp, defaultValue: defaultRating, onChange: onRatingChange });
  const [open, setOpen] = useControllableState({ value: feedbackOpen, defaultValue: defaultFeedbackOpen, onChange: onFeedbackOpenChange });
  const [selected, setSelected] = useState<string[]>(defaultReasons);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [reading, setReading] = useState(false);
  const [writing, setWriting] = useState(false);
  const [status, setStatus] = useState("");
  const [armed, setArmed] = useState(!demo);
  const [version, setVersion] = useControllableState({ value: versionProp, defaultValue: defaultVersion, onChange: onVersionChange });
  const [grown, setGrown] = useState(defaultVersion);
  const total = Math.max(versionCount ?? grown, version);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copiedRef = useRef(false);
  const writeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const totalRef = useRef(total);
  totalRef.current = total;
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      clearTimeout(copyTimer.current);
      clearTimeout(writeTimer.current);
    },
    [],
  );

  const flashCopied = () => {
    if (copiedRef.current) return;
    copiedRef.current = true;
    setCopied(true);
    setStatus(copiedLabel);
    copyTimer.current = setTimeout(() => {
      copiedRef.current = false;
      setCopied(false);
    }, copiedDuration);
  };
  const copy = () => {
    if (copyText) void navigator.clipboard?.writeText(copyText).catch(() => undefined);
    flashCopied();
    onCopy?.();
  };
  const regenerate = () => {
    setWriting(true);
    setStatus(t.regenerating);
    onRegenerate?.();
    clearTimeout(writeTimer.current);
    writeTimer.current = setTimeout(() => {
      setWriting(false);
      const next = totalRef.current + 1;
      setGrown(next);
      setVersion(next);
    }, regenerateDuration);
  };
  const rate = (next: Exclude<MessageRating, null>) => {
    const value = rating === next ? null : next;
    setRating(value);
    setSent(false);
    setOpen(value === "down" && reasons.length > 0);
    setStatus(value === "up" ? t.markedGood : value === "down" ? t.markedBad : "");
    onRate?.(value);
  };
  const noteOpen = !sent && selected.includes(noteReason);
  const send = () => {
    setSent(true);
    onFeedback?.(selected, noteOpen && note.trim() ? note.trim() : undefined);
    timers.current.push(setTimeout(() => setOpen(false), thanksDuration));
  };

  const demoTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rateRef = useRef(rate);
  rateRef.current = rate;
  const copyRef = useRef(flashCopied);
  copyRef.current = flashCopied;
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    if (!demo) return;
    const ids: ReturnType<typeof setTimeout>[] = (demoTimers.current = []);
    const play = () => {
      ids.push(
        setTimeout(() => {
          setArmed(true);
          copyRef.current();
        }, 700),
        setTimeout(() => rateRef.current("down"), 1700),
        setTimeout(() => setSelected(reasons.slice(1, 2)), 2300),
        setTimeout(() => sendRef.current(), 3200),
        setTimeout(() => {
          rateRef.current("down");
          setSelected([]);
          setSent(false);
          play();
        }, 5000),
      );
    };
    play();
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo]);

  const versioned = total > 1;
  const counter = t.versionOf.replace("{current}", String(version)).replace("{total}", String(total));
  const stepper = "flex h-7 w-5 shrink-0 items-center justify-center text-white/50 light:text-black/60 transition-[color,opacity] duration-[160ms] hover:text-white/90 disabled:pointer-events-none disabled:opacity-45";

  return (
    <div
      {...rest}
      className={cn("p-2", className)}
      onPointerDownCapture={(e) => {
        demoTimers.current.forEach(clearTimeout);
        rest.onPointerDownCapture?.(e);
      }}
    >
      <style href="ui-message-actions" precedence="default">
        {"@keyframes ui-message-actions-in{from{opacity:0;filter:blur(2px)}}@keyframes ui-message-actions-out{from{opacity:1;filter:blur(0px)}to{opacity:0;filter:blur(2px)}}@keyframes ui-message-actions-pop{0%{transform:scale(.7)}55%{transform:scale(1.1)}}@keyframes ui-message-actions-spin{to{transform:rotate(360deg)}}@keyframes ui-message-actions-eq{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}@keyframes ui-message-actions-writing{50%{opacity:.5}}"}
      </style>
      <div role="group" aria-label={t.toolbar} className={cn("flex h-7 items-center gap-0.5 transition-opacity duration-[240ms]", !armed && "opacity-60")}>
        <ActionButton data-copy label={copied ? copiedLabel : copyAria} tip={copied ? copiedLabel : t.copy} onClick={copy} disabled={disabled} done={copied} showTip={copied}>
          <Swap className={PRESS} on={copied} a={<CopyGlyph />} b={<CheckGlyph />} />
        </ActionButton>
        <ActionButton label={regenerateAria} tip={writing ? t.writing : t.regenerate} disabled={disabled} onClick={regenerate}>
          <span className={cn("flex", writing && !reduce && "animate-[ui-message-actions-spin_0.9s_linear_infinite]")}>
            <span className={cn("flex", PRESS)}>
              <Regen />
            </span>
          </span>
        </ActionButton>
        <span
          role="group"
          aria-label={t.versions}
          inert={!versioned}
          aria-hidden={!versioned || undefined}
          className={cn(
            "-ml-0.5 grid pr-0.5 [transition:grid-template-columns_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_100ms]",
            versioned ? "grid-cols-[1fr] opacity-100" : "grid-cols-[0fr] opacity-0 [transition-delay:0ms,0ms]",
          )}
        >
          <span className="flex min-w-0 items-center overflow-clip">
            <button type="button" aria-label={t.previousVersion} disabled={version <= 1} onClick={() => setVersion(version - 1)} className={stepper}>
              <ChevronLeft className="size-4" strokeWidth={1.75} />
            </button>
            <span aria-label={counter} className="mr-[1.5px] flex min-w-0 items-center gap-x-[2px] text-[12px] tabular-nums">
              <Fade text={String(version)} className="ml-[1.5px] min-w-0 grid-cols-[minmax(0,1fr)] font-medium text-fg" />
              <span className="font-normal text-white/50 light:text-black/60">/</span>
              <Fade text={String(total)} className="mr-[1.5px] min-w-0 grid-cols-[minmax(0,1fr)] font-normal text-muted" />
            </span>
            <button type="button" aria-label={t.nextVersion} disabled={version >= total} onClick={() => setVersion(version + 1)} className={stepper}>
              <ChevronRight className="size-4" strokeWidth={1.75} />
            </button>
          </span>
        </span>
        <ActionButton
          label={t.goodResponse}
          tip={rating === "up" ? thanksLabel : t.goodResponse}
          pressed={rating === "up"}
          fadeTip={false}
          disabled={disabled}
          onClick={() => rate("up")}
        >
          <span className={cn("flex", PRESS, rating === "up" && POP)}>
            <Thumb />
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
          <span className={cn("flex", PRESS, rating === "down" && POP)}>
            <Thumb down />
          </span>
        </ActionButton>
        <ActionButton
          label={reading ? t.stopReading : t.readAloud}
          tip={reading ? t.stop : t.readAloud}
          on={reading}
          disabled={disabled}
          onClick={() => {
            setReading((r) => !r);
            setStatus(reading ? "" : t.reading);
            onReadAloud?.(!reading);
          }}
        >
          <Swap
            lazy
            className={PRESS}
            bClassName="text-[#4fb0fe]"
            on={reading}
            a={<Speaker />}
            b={
              <>
                {EQ.map(([dur, delay]) => (
                  <i
                    key={dur}
                    style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}
                    className={cn("block h-[11px] w-[2px] rounded-[1px] bg-[#4fb0fe] text-[#4fb0fe] [transform:scaleY(0.3)]", reading && "animate-[ui-message-actions-eq_1s_ease-in-out_infinite]")}
                  />
                ))}
              </>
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
          "grid",
          open
            ? "grid-rows-[1fr] opacity-100 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_80ms]"
            : "grid-rows-[0fr] opacity-0 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease]",
        )}
      >
        <div className="min-h-0 overflow-clip">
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
                      "h-7 rounded-[6px] px-2.5 text-[0.8125rem] font-medium ring-inset-soft transition-[background-color,color,opacity] duration-[140ms]",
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
                  disabled={!selected.length}
                  onClick={send}
                  className="ml-auto h-7 shrink-0 rounded-[6px] bg-white/90 px-3.5 text-[0.8125rem] font-medium text-surface transition-opacity duration-200 disabled:pointer-events-none disabled:opacity-30"
                >
                  <Fade text={sendLabel} />
                </button>
              )}
            </div>
            <div
              inert={!noteOpen}
              className={cn(
                "grid [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_80ms]",
                noteOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 [transition-delay:0ms,0ms]",
              )}
            >
              <div className="min-h-0 overflow-clip">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.notePlaceholder}
                  aria-label={t.notePlaceholder}
                  className="mt-2 block h-8 w-full resize-none rounded-[6px] bg-white/4 px-2.5 py-1.5 text-[0.8125rem] text-fg ring-inset-soft outline-none placeholder:text-white/30"
                />
              </div>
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
