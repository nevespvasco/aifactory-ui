import { useCallback, useEffect, useMemo, useRef, type HTMLAttributes } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Play, Square, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ResponseStreamStatus = "streaming" | "stopped" | "done" | "dismissed";

export interface ResponseStreamLabels {
  /** Shown next to the agent name while streaming. */
  writing: string;
  /** Stop button label. */
  stop: string;
  /** Key hint inside the stop button. */
  stopKey: string;
  /** Divider label after the stream was stopped. */
  stopped: string;
  /** Resume button label. */
  continue: string;
  /** Dismiss button label. */
  dismiss: string;
}

const defaultLabels: ResponseStreamLabels = {
  writing: "Writing",
  stop: "Stop",
  stopKey: "Esc",
  stopped: "Stopped",
  continue: "Continue",
  dismiss: "Dismiss",
};

export interface ResponseStreamProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** The user's message, shown as a bubble above the response. Omit to hide. */
  prompt?: string;
  /** Name of the responding agent. */
  agentName: string;
  /** Full response text; it is revealed word by word. */
  text: string;
  /** Controlled status. When set the app owns it and updates it from `onStatusChange`. */
  status?: ResponseStreamStatus;
  /** Initial status. `streaming` starts revealing words immediately. */
  defaultStatus?: ResponseStreamStatus;
  /** Called with the next status whenever it changes (stop, continue, dismiss, completion). */
  onStatusChange?: (status: ResponseStreamStatus) => void;
  /** Controlled number of revealed words. When set the app advances it from `onRevealedChange`. */
  revealed?: number;
  /** Number of words already revealed on mount (defaults to all when not streaming). */
  defaultRevealed?: number;
  /** Called with the revealed word count each time a word is revealed. */
  onRevealedChange?: (revealed: number) => void;
  /** Milliseconds between words. */
  wordInterval?: number;
  /** Delay before the first word, in ms. */
  startDelay?: number;
  /** Demo: stop automatically once this many words are revealed (as if Stop was pressed). */
  autoStopAt?: number;
  /** Demo: after an automatic stop, continue again after this many ms. */
  autoResumeMs?: number;
  /** UI copy. */
  labels?: Partial<ResponseStreamLabels>;
  /** Called when the stream is stopped (button or Esc). */
  onStop?: () => void;
  /** Called when a stopped stream is resumed. */
  onContinue?: () => void;
  /** Called when a stopped stream is dismissed. */
  onDismiss?: () => void;
  /** Called once every word has been revealed. */
  onComplete?: () => void;
}

/** 3x3 dot grid; ripples while the agent writes. */
function AgentMark({ active }: { active: boolean }) {
  const reduce = useReducedMotion();
  return (
    <span aria-hidden className="grid size-3 shrink-0 grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => {
        const d = (i % 3) + Math.floor(i / 3);
        return (
          <motion.span
            key={i}
            className="rounded-[0.5px] bg-accent"
            initial={false}
            animate={active && !reduce ? { opacity: [1, 0.25, 1] } : { opacity: 1 }}
            transition={
              active && !reduce
                ? { duration: 1.2, repeat: Infinity, ease: "easeInOut", delay: d * 0.12 }
                : { duration: 0.3 }
            }
          />
        );
      })}
    </span>
  );
}

const ctrlBtn =
  "inline-flex h-7 items-center gap-2 rounded-md bg-hover px-2.5 text-[0.8125rem] text-fg " +
  "transition-[background-color,transform] duration-150 ease-out-quint hover:bg-[#353538] active:scale-[0.97] " +
  "disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-3 [&_svg]:shrink-0 [&_svg]:stroke-[2] [&_svg]:text-fg-soft";

/** Agent response that streams in word by word, with Stop / Continue / Dismiss controls. */
export function ResponseStream({
  prompt,
  agentName,
  text,
  status: statusProp,
  defaultStatus = "streaming",
  onStatusChange,
  revealed: revealedProp,
  defaultRevealed,
  onRevealedChange,
  wordInterval = 95,
  startDelay = 0,
  autoStopAt,
  autoResumeMs,
  labels: labelsProp,
  onStop,
  onContinue,
  onDismiss,
  onComplete,
  className,
  ...props
}: ResponseStreamProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const reduce = useReducedMotion();
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const [status, setStatus] = useControllableState<ResponseStreamStatus>({
    value: statusProp,
    defaultValue: defaultStatus,
    onChange: onStatusChange,
  });
  const [revealed, setRevealed] = useControllableState<number>({
    value: revealedProp,
    defaultValue: defaultRevealed ?? ((statusProp ?? defaultStatus) === "streaming" ? 0 : words.length),
    onChange: onRevealedChange,
  });
  const autoStopped = useRef(false);
  // Words present on mount appear without the reveal animation.
  const mountRevealed = useRef(revealed);
  const started = useRef(startDelay <= 0);

  const stop = useCallback(() => {
    setStatus((s) => (s === "streaming" ? "stopped" : s));
    onStop?.();
  }, [onStop, setStatus]);

  const resume = useCallback(() => {
    setStatus("streaming");
    onContinue?.();
  }, [onContinue, setStatus]);

  // Reveal words while streaming.
  useEffect(() => {
    if (status !== "streaming") return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const tick = () => setRevealed((n) => Math.min(n + 1, words.length));
    const begin = () => {
      started.current = true;
      tick();
      interval = setInterval(tick, wordInterval);
    };
    const t = setTimeout(begin, started.current ? wordInterval : startDelay);
    return () => {
      clearTimeout(t);
      if (interval) clearInterval(interval);
    };
  }, [status, wordInterval, startDelay, words.length, setRevealed]);

  // Completion and demo auto-stop.
  useEffect(() => {
    if (status !== "streaming") return;
    if (revealed >= words.length) {
      setStatus("done");
      onComplete?.();
    } else if (autoStopAt !== undefined && !autoStopped.current && revealed >= autoStopAt) {
      autoStopped.current = true;
      stop();
    }
  }, [revealed, status, words.length, autoStopAt, stop, onComplete, setStatus]);

  useEffect(() => {
    if (status !== "stopped" || !autoStopped.current || autoResumeMs === undefined) return;
    const t = setTimeout(resume, autoResumeMs);
    return () => clearTimeout(t);
  }, [status, autoResumeMs, resume]);

  // Esc stops the stream.
  useEffect(() => {
    if (status !== "streaming") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status, stop]);

  const streaming = status === "streaming";
  const fade = { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className={cn("@container flex h-[20.625rem] w-full max-w-[32.375rem] flex-col @max-[30rem]:h-auto @max-[30rem]:min-h-[20.625rem]", className)} {...props}>
      {prompt && (
        <div className="self-end rounded-xl border border-line bg-surface px-3 py-2 text-[0.8125rem] leading-5 text-fg">
          {prompt}
        </div>
      )}

      <div className={cn("flex flex-col", prompt && "mt-[0.9375rem]")}>
        <div className="flex h-5 items-center gap-2.5">
          <AgentMark active={streaming} />
          <span className="text-[0.8125rem] font-medium text-fg">{agentName}</span>
          <AnimatePresence initial={false}>
            {streaming && (
              <motion.span
                key="writing"
                className="text-[0.8125rem] text-muted"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={fade}
              >
                {labels.writing}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <p
          className="mt-2 pl-[1.375rem] text-[0.8125rem] leading-5 text-fg"
          aria-live="polite"
          aria-busy={streaming}
        >
          {words.slice(0, revealed).map((w, i) => (
            <motion.span
              key={i}
              initial={reduce || i < mountRevealed.current ? false : { opacity: 0, filter: "blur(4px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            >
              {w}{" "}
            </motion.span>
          ))}
          {streaming && (
            <motion.span
              aria-hidden
              className="ml-1 inline-block h-4 w-[0.125rem] translate-y-[0.1875rem] rounded-full bg-accent"
              animate={reduce ? undefined : { opacity: [1, 1, 0.35, 1] }}
              transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
        </p>

        <div className="mt-2.5 pl-[1.375rem]">
          {streaming && (
            <button type="button" className={ctrlBtn} onClick={stop}>
              <Square />
              {labels.stop}
              <kbd className="-mr-1 inline-flex h-[1.125rem] items-center rounded-[0.25rem] border border-line-strong px-1 font-sans text-[0.6875rem] text-muted">
                {labels.stopKey}
              </kbd>
            </button>
          )}
          {status === "stopped" && (
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={fade}
            >
              <div className="flex items-center gap-2">
                <span className="text-[0.75rem] leading-4 text-subtle">{labels.stopped}</span>
                <span className="h-px flex-1 bg-line" />
              </div>
              <div className="mt-2.5 flex gap-2">
                <button type="button" className={ctrlBtn} onClick={resume}>
                  <Play />
                  {labels.continue}
                </button>
                <button
                  type="button"
                  className={ctrlBtn}
                  onClick={() => {
                    setStatus("dismissed");
                    onDismiss?.();
                  }}
                >
                  <X />
                  {labels.dismiss}
                </button>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
