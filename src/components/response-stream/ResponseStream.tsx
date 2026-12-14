import { useCallback, useEffect, useMemo, useRef, type HTMLAttributes } from "react";
import { Play, Square, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ResponseStreamStatus = "streaming" | "stopped" | "done" | "dismissed";

export interface ResponseStreamLabels {
  /** Shown next to the agent name while streaming. */
  writing: string;
  /** Shimmering placeholder shown before the first word arrives. */
  thinking: string;
  /** Announced to screen readers while the answer is being written. */
  writingAnswer: string;
  /** Announced to screen readers once the answer was stopped. */
  answerStopped: string;
  /** Stop button label. */
  stop: string;
  /** Key hint inside the stop button. */
  stopKey: string;
  /** Shown above the Continue / Dismiss buttons after the stream was stopped. */
  stopped: string;
  /** Resume button label. */
  continue: string;
  /** Dismiss button label. */
  dismiss: string;
}

const defaultLabels: ResponseStreamLabels = {
  writing: "Writing",
  thinking: "Thinking",
  writingAnswer: "Writing an answer",
  answerStopped: "Answer stopped",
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
  /** Milliseconds between words. An array gives the gap before each word in turn (the last value repeats). */
  wordInterval?: number | number[];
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
  return (
    <span aria-hidden className="grid size-3 shrink-0 grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => {
        const d = (i % 3) + Math.floor(i / 3);
        return (
          <i
            key={i}
            style={active ? { animationDelay: `${d * 0.12}s` } : undefined}
            className={cn(
              "rounded-[1px] bg-[#4d8dff]/85 light:bg-[#0060e2]/78",
              active && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
            )}
          />
        );
      })}
    </span>
  );
}

const KEYFRAMES =
  "@keyframes ui-response-stream-word{from{opacity:0;filter:blur(4px)}to{opacity:1;filter:blur(0)}}" +
  "@keyframes ui-response-stream-breathe{50%{opacity:.5;box-shadow:0 0 6px 1px var(--rs-glow-dim)}}" +
  "@keyframes ui-response-stream-shine{from{background-position:0 0}to{background-position:-200% 0}}";

const ctrlBtn =
  "inline-flex h-7 items-center gap-1.5 rounded-[6px] bg-hover px-2 light:bg-[#fff] text-[13px] text-fg ring-card " +
  "[transition:box-shadow_0.16s_ease,transform_0.14s_ease] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.4)] " +
  "light:hover:[box-shadow:var(--ring-card-strong)] active:scale-[0.97] " +
  "disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:stroke-[2]";

const gapAt = (interval: number | number[], i: number) =>
  typeof interval === "number" ? interval : (interval[Math.min(i, interval.length - 1)] ?? 95);

const trailing = (words: string[]) => {
  let start = words.length;
  while (start > 0 && !/[.!?]$/.test(words[start - 1]!)) start--;
  return words.slice(start).join(" ");
};

const lastSentence = (words: string[]) => {
  let end = -1;
  for (let i = 0; i < words.length; i++) if (/[.!?]$/.test(words[i]!)) end = i;
  if (end < 0) return "";
  let start = end;
  while (start > 0 && !/[.!?]$/.test(words[start - 1]!)) start--;
  return words.slice(start, end + 1).join(" ");
};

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

  // Reveal words while streaming: the next word is timed from the render that showed the last one.
  useEffect(() => {
    if (status !== "streaming" || revealed >= words.length) return;
    const t = setTimeout(
      () => {
        started.current = true;
        setRevealed((n) => Math.min(n + 1, words.length));
      },
      started.current ? gapAt(wordInterval, revealed) : startDelay,
    );
    return () => clearTimeout(t);
  }, [status, revealed, wordInterval, startDelay, words.length, setRevealed]);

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

  const shown = words.slice(0, revealed);
  const announced = (status === "stopped" && trailing(shown)) || lastSentence(shown);

  const streaming = status === "streaming";
  const thinking = streaming && revealed === 0;
  const fadeIn = "animate-[ui-in_0.26s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:0px] motion-reduce:animate-none";

  return (
    <div className={cn("@container flex h-[20.625rem] w-full max-w-[32.375rem] flex-col @max-[30rem]:h-auto @max-[30rem]:min-h-[20.625rem]", className)} {...props}>
      <style href="ui-response-stream" precedence="default">{KEYFRAMES}</style>
      {prompt && (
        <div className="self-end rounded-xl bg-surface py-2 pr-2.5 pl-3 ring-card text-[0.8125rem] leading-5 text-fg">
          {prompt}
        </div>
      )}

      <div className={cn("relative flex flex-col", prompt && "mt-4")}>
        <span className="sr-only top-[3px] left-px text-[13px] leading-4 text-fg" aria-live="polite">
          {announced}
        </span>
        {(streaming || status === "stopped") && (
          <span role="status" className="sr-only top-[3px] left-px text-[13px] leading-4 text-fg">
            {streaming ? labels.writingAnswer : labels.answerStopped}
          </span>
        )}
        <div className="flex h-5 items-center gap-2">
          <span className="grid size-4 shrink-0 place-items-center">
            <AgentMark active={streaming} />
          </span>
          <span className="text-[13px] font-medium text-white">{agentName}</span>
          {streaming && revealed > 0 && (
            <span className="text-xs text-muted">
              {labels.writing}
            </span>
          )}
        </div>

        <p className="mt-2 whitespace-pre-wrap pl-6 text-[13px] leading-5 text-fg" aria-hidden aria-busy={streaming}>
          {thinking && (
            <span className="bg-[linear-gradient(90deg,rgb(255_255_255/0.4)_0%,white_50%,rgb(255_255_255/0.4)_100%)] bg-[length:200%_100%] bg-clip-text text-transparent animate-[ui-response-stream-shine_1.8s_linear_infinite] motion-reduce:animate-none">
              {labels.thinking}
            </span>
          )}
          {words.slice(0, revealed).map((w, i) => (
            <span
              key={i}
              className={
                i < mountRevealed.current
                  ? undefined
                  : "animate-[ui-response-stream-word_0.18s_ease-out_both] motion-reduce:animate-none"
              }
            >
              {`${w} `}
            </span>
          ))}
          {streaming && (
            <span
              key={thinking ? "thinking" : "writing"}
              aria-hidden
              className={cn(
                "inline-block h-[15px] w-0.5 translate-y-[3px] rounded-[1px] bg-[#4d8dff]/90 align-top [box-shadow:0_0_6px_1px_color-mix(in_oklab,#4d8dff_40.6%,transparent)] [--rs-glow-dim:color-mix(in_oklab,#4d8dff_20%,transparent)] light:bg-[#0060e2]/78 light:[box-shadow:0_0_6px_1px_color-mix(in_oklab,#0060e2_35.1%,transparent)] light:[--rs-glow-dim:color-mix(in_oklab,#0060e2_17%,transparent)]",
                revealed > 0 ? "ml-[1.5px]" : "ml-0.5",
                "animate-[ui-response-stream-breathe_1.1s_ease-in-out_infinite] motion-reduce:animate-none",
              )}
            />
          )}
        </p>

        <div className={cn("pl-6", status === "stopped" ? "mt-2" : "mt-2.5")}>
          {streaming && (
            <button type="button" className={ctrlBtn} onClick={stop}>
              <Square />
              {labels.stop}
              <kbd className="ml-1 inline-flex h-3.5 items-center rounded-[4px] bg-white/5 px-px font-sans text-[11px] text-fg-soft ring-inset-soft">
                {labels.stopKey}
              </kbd>
            </button>
          )}
          {status === "stopped" && (
            <div className={fadeIn}>
              <span className="block text-[11px] leading-4 text-muted">{labels.stopped}</span>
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
