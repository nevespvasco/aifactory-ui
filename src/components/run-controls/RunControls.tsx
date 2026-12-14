import { Fragment, useCallback, useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { ArrowUp, Check, ChevronDown, CornerDownRight, Shield } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface RunBlock {
  /** A steering instruction the user gave mid-run; rendered as a chip at the start of the paragraph. */
  steer?: string;
  /** Paragraph text, streamed character by character. */
  text: string;
}

export interface QueuedPrompt {
  /** Stable id passed to `onRemoveQueued`. */
  id: string;
  /** The prompt waiting for the current run to finish. */
  text: string;
}

export interface RunControlsOption {
  value: string;
  label: string;
  /** Secondary line under the label in the permission menu. */
  description?: string;
  /** For modes: the agent only talks in this mode, so the permission menu is dimmed and disabled. */
  readOnly?: boolean;
}

/** A moment of the auto-played run where it waits, e.g. for the user to steer it. */
export interface RunPause {
  /** Number of characters already streamed when the wait starts. */
  at: number;
  /** How long it waits, in ms. */
  ms: number;
}

/** One recorded moment of a streamed reply: by `at` ms after mount, `chars` characters are shown. */
export interface RunStreamStep {
  /** Milliseconds after mount. */
  at: number;
  /** Characters of the reply visible from this moment. */
  chars: number;
}

export type RunStatus = "thinking" | "writing" | "done" | "stopped";

/** Every UI text of the panel, so it can be translated. Entries with values are functions. */
export interface RunControlsLabels {
  /** Accessible name of the transcript. */
  conversation: string;
  /** Status next to the agent name while thinking (also the accessible name of the typing dots). */
  thinking: string;
  /** Status next to the agent name while writing; `steered` is true once a steering chip is visible. */
  writing: (steered: boolean) => string;
  /** Status next to the agent name once stopped (also in the status line). */
  stopped: string;
  /** Status next to the agent name once done. */
  done: string;
  /** Status line after a finished run; `time` is already formatted (see `formatElapsed`). */
  doneIn: (time: string) => string;
  /** Key hint in the status line while a run is active. */
  escKey: string;
  /** Text after the key hint, e.g. "to stop". */
  toStop: string;
  /** Marker on the first queued prompt. */
  next: string;
  /** Accessible name of a queued prompt's remove button. */
  removeQueued: (text: string) => string;
  /** Retry button after a run ends. */
  retry: string;
  /** Accessible name of the composer while a run is active. */
  steerAgent: string;
  /** Accessible name of the composer while idle. */
  messageAgent: string;
  /** Composer placeholder while a run is active. */
  steerPlaceholder: string;
  /** Composer placeholder while idle. */
  idlePlaceholder: string;
  /** Accessible name of the mode switch. */
  mode: string;
  /** Accessible name of the context ring. */
  contextUsed: (percent: number) => string;
  /** Accessible name of the stop button. */
  stop: string;
  /** Accessible name of the run panel. `agent` is the agent name when it is plain text. */
  run: (agent: string) => string;
  /** Polite status line for screen readers: agent, state label and queue length. */
  status: (info: { agent: string; status: string; queued: number }) => string;
  /** Hidden hint on the composer while a run is active. */
  hintRunning: string;
  /** Hidden hint on the composer while idle or stopped. */
  hintIdle: string;
  /** Accessible name of the permission menu button. */
  permissions: (current: string) => string;
  /** Heading of the permission menu. */
  permissionsTitle: string;
  /** Hidden text after the context percentage. */
  contextOf: string;
  /** Status line after a stop; `words` is how many words were written. */
  stoppedAt: (words: number) => string;
  /** Button that continues a stopped run. */
  resume: string;
  /** Button that hides the stopped notice. */
  dismiss: string;
  /** Accessible name of the send button. */
  send: string;
}

const defaultLabels: RunControlsLabels = {
  conversation: "Conversation",
  thinking: "Thinking",
  writing: (steered) => `Writing${steered ? " · steered" : ""}`,
  stopped: "Stopped",
  done: "Done",
  doneIn: (time) => `Done in ${time}`,
  escKey: "Esc",
  toStop: "to stop",
  next: "Next",
  removeQueued: (text) => `Remove “${text}” from the queue`,
  retry: "Retry",
  steerAgent: "Steer or queue a message",
  messageAgent: "Message the agent",
  steerPlaceholder: "Steer the agent, or queue what's next…",
  idlePlaceholder: "Ask the agent…",
  mode: "Mode",
  contextUsed: (percent) => `${percent}% of context used`,
  stop: "Stop the run (Esc)",
  send: "Send (Enter)",
  run: (agent) => `${agent} run`,
  status: ({ agent, status, queued }) => `${agent}: ${status}${queued > 0 ? `, ${queued} queued` : ""}`,
  hintRunning: "Enter steers the agent now, Option Enter queues the message, Escape stops the run",
  hintIdle: "Enter sends, Shift Enter adds a line",
  permissions: (current) => `Permissions: ${current}`,
  permissionsTitle: "What the agent may do",
  contextOf: "of the context in use",
  stoppedAt: (words) => (words === 0 ? "Stopped before it answered" : `Stopped at ${words} words`),
  resume: "Resume",
  dismiss: "Dismiss",
};

export interface RunControlsProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** The user message that started the run. */
  prompt: ReactNode;
  /** Agent display name. */
  agentName: ReactNode;
  /** Agent glyph; defaults to a pixel grid. */
  agentIcon?: ReactNode;
  /** The agent's reply, paragraph by paragraph. */
  blocks: RunBlock[];
  /** Run state when not auto-playing. */
  status?: RunStatus;
  /** Called with the run state whenever the auto-played run changes it (thinking, writing, done, stopped). */
  onStatusChange?: (status: RunStatus) => void;
  /** Duration shown in "Done in ..." in ms. Defaults to the measured time of an auto-played run. */
  elapsedMs?: number;
  /** Formats the duration of "Done in ...". Defaults to `m:ss`. */
  formatElapsed?: (ms: number) => string;
  /** Self-running demo: think, then stream `blocks`, then finish. */
  autoPlay?: boolean;
  /** Milliseconds spent "thinking" before the first character. */
  thinkingMs?: number;
  /** Streaming speed while auto-playing. */
  charsPerSecond?: number;
  /** Waits during the auto-played run. */
  pauses?: RunPause[];
  /** Recorded stream: the reply grows in these steps (stepwise, by time), then continues at `charsPerSecond`. */
  steps?: RunStreamStep[];
  /** Prompts queued behind the current run (controlled). */
  queue?: QueuedPrompt[];
  /** Initial queue when uncontrolled; removing a prompt then removes it from the panel. */
  defaultQueue?: QueuedPrompt[];
  /** Called when a queued prompt's remove button is pressed. */
  onRemoveQueued?: (id: string) => void;
  /** Interaction modes shown in the segmented switch. */
  modes?: RunControlsOption[];
  /** Selected mode (controlled). */
  mode?: string;
  /** Initial mode when uncontrolled. */
  defaultMode?: string;
  /** Called when the mode changes. */
  onModeChange?: (mode: string) => void;
  /** Permission policies offered in the shield menu. */
  permissions?: RunControlsOption[];
  /** Selected permission policy (controlled). */
  permission?: string;
  /** Initial permission policy when uncontrolled. */
  defaultPermission?: string;
  /** Called when the permission policy changes. */
  onPermissionChange?: (permission: string) => void;
  /** Context window used, in percent. With `autoPlay` this is the value when the run starts. */
  contextPercent?: number;
  /** Context window used when the auto-played run finishes (interpolated in between). */
  contextPercentEnd?: number;
  /** Composer placeholder while a run is active. Same as `labels.steerPlaceholder`; wins when both are set. */
  steerPlaceholder?: string;
  /** Composer placeholder while idle. Same as `labels.idlePlaceholder`; wins when both are set. */
  idlePlaceholder?: string;
  /** Override any UI text. */
  labels?: Partial<RunControlsLabels>;
  /** Called when the run is stopped (stop button or Esc). */
  onStop?: () => void;
  /** Called with the composer text when submitted during a run. */
  onSteer?: (text: string) => void;
  /** Called with the composer text when submitted while idle. */
  onSend?: (text: string) => void;
  /** Called when Retry is pressed after a run ends. */
  onRetry?: () => void;
  /** Called when Resume is pressed on a stopped run. */
  onResume?: () => void;
  /** Called when the stopped notice is dismissed. */
  onDismiss?: () => void;
}

const pixelAnim = [
  "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]",
  "animate-[ui-pixel_1.2s_ease-in-out_0.12s_infinite_both]",
  "animate-[ui-pixel_1.2s_ease-in-out_0.24s_infinite_both]",
  "animate-[ui-pixel_1.2s_ease-in-out_0.36s_infinite_both]",
  "animate-[ui-pixel_1.2s_ease-in-out_0.48s_infinite_both]",
];

function PixelGrid({ live }: { live?: boolean }) {
  return (
    <span aria-hidden className="grid w-3 shrink-0 grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn("block size-[3px] rounded-[1px] bg-[#4d8dff]/85 light:bg-[#156de4]/85", live && pixelAnim[Math.floor(i / 3) + (i % 3)])}
        />
      ))}
    </span>
  );
}

function ContextRing({ value }: { value: number }) {
  const c = 2 * Math.PI * 6;
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0 -rotate-90" aria-hidden>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth="2" />
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={`${(Math.min(100, Math.max(0, value)) / 100) * c} ${c}`}
        className="transition-[stroke-dasharray] duration-400 ease-out-quint"
      />
    </svg>
  );
}

const fmtElapsed = (ms: number) => {
  const s = Math.max(1, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const plain = (node: ReactNode) => (typeof node === "string" || typeof node === "number" ? String(node) : "");

/** Live run panel: the streaming reply, stop/steer/queue controls and the composer toolbar. */
export function RunControls({
  prompt,
  agentName,
  agentIcon,
  blocks,
  status: statusProp = "done",
  onStatusChange,
  elapsedMs,
  formatElapsed = fmtElapsed,
  autoPlay = false,
  thinkingMs = 900,
  charsPerSecond = 95,
  pauses = [],
  steps,
  queue: queueProp,
  defaultQueue,
  onRemoveQueued,
  modes = [],
  mode: modeProp,
  defaultMode,
  onModeChange,
  permissions = [],
  permission: permissionProp,
  defaultPermission,
  onPermissionChange,
  contextPercent,
  contextPercentEnd,
  steerPlaceholder,
  idlePlaceholder,
  labels: labelOverrides,
  onStop,
  onSteer,
  onSend,
  onRetry,
  onResume,
  onDismiss,
  onKeyDown: onRootKeyDown,
  className,
  ...props
}: RunControlsProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const hintId = useId();
  const total = blocks.reduce((n, b) => n + b.text.length, 0);
  const [run, setRun] = useState(0); // bump to replay
  // api-audit-ignore mirror-state `chars` and `auto` are the auto-play clock (animation phases); `autoPlay` only picks their first frame, `status` drives the rest.
  const [chars, setChars] = useState(autoPlay ? 0 : total);
  const [auto, setAuto] = useState<RunStatus>(autoPlay ? "thinking" : statusProp);
  const [elapsed, setElapsed] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [draft, setDraft] = useState("");
  const [permOpen, setPermOpen] = useState(false);
  const [queue, setQueue] = useControllableState<QueuedPrompt[]>({ value: queueProp, defaultValue: defaultQueue ?? [] });
  const [mode, setMode] = useControllableState<string | undefined>({
    value: modeProp,
    defaultValue: defaultMode ?? modes[0]?.value,
    onChange: (v) => v !== undefined && onModeChange?.(v),
  });
  const [permission, setPermission] = useControllableState<string | undefined>({
    value: permissionProp,
    defaultValue: defaultPermission ?? permissions[0]?.value,
    onChange: (v) => v !== undefined && onPermissionChange?.(v),
  });
  const viewport = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const clock = useRef({ chars: autoPlay ? 0 : total, playing: autoPlay });
  const [playing, setPlaying] = useState(autoPlay);

  const status = autoPlay ? auto : statusProp;
  const active = status === "thinking" || status === "writing";

  const lastStatus = useRef(status);
  useEffect(() => {
    if (autoPlay && lastStatus.current !== status) onStatusChange?.(status);
    lastStatus.current = status;
  }, [autoPlay, status, onStatusChange]);

  useEffect(() => {
    if (!autoPlay) {
      setChars(total);
      return;
    }
    if (!playing) return;
    const waits = [...pauses].sort((a, b) => a.at - b.at);
    const rate = (ms: number) => {
      let t = ms - thinkingMs;
      if (t <= 0) return 0;
      let n = 0;
      for (const w of waits) {
        const run = ((w.at - n) / charsPerSecond) * 1000;
        if (t < run) return n + (t * charsPerSecond) / 1000;
        t -= run;
        n = w.at;
        if (t < w.ms) return n;
        t -= w.ms;
      }
      return Math.min(total, n + (t * charsPerSecond) / 1000);
    };
    const recorded = steps && steps.length > 0 && clock.current.chars === 0 ? [...steps].sort((a, b) => a.at - b.at) : undefined;
    const charsAt = (ms: number) => {
      if (!recorded) return rate(ms);
      const last = recorded[recorded.length - 1];
      if (ms <= last.at) {
        let n = 0;
        for (const st of recorded) if (st.at <= ms) n = st.chars;
        return n;
      }
      return rate(timeAt(last.chars) + (ms - last.at));
    };
    const timeAt = (count: number) => {
      let ms = thinkingMs;
      let n = 0;
      for (const w of waits) {
        if (w.at > count) break;
        ms += ((w.at - n) / charsPerSecond) * 1000 + w.ms;
        n = w.at;
      }
      return ms + ((count - n) / charsPerSecond) * 1000;
    };
    const resumeAt = clock.current.chars;
    const start = performance.now() - (resumeAt > 0 ? timeAt(resumeAt) : 0);
    if (resumeAt === 0) {
      setChars(0);
      setAuto("thinking");
    }
    const update = (t: number) => {
      setElapsed(t);
      if (t >= thinkingMs) {
        const n = Math.min(total, Math.floor(charsAt(t)));
        clock.current.chars = n;
        setChars(n);
        if (n >= total) {
          setAuto("done");
          setPlaying(false);
          return clearInterval(timer);
        }
        setAuto("writing");
      }
    };
    const tick = () => update(performance.now() - start);
    const marks = [thinkingMs, ...(recorded ? recorded.map((st) => st.at) : [])];
    const stamps = marks.map((at) => setTimeout(() => update(at), Math.max(0, at - (performance.now() - start))));
    const timer = setInterval(tick, 16);
    return () => {
      clearInterval(timer);
      stamps.forEach(clearTimeout);
    };
  }, [autoPlay, run, playing, total, thinkingMs, charsPerSecond, pauses, steps]);

  // keep the newest text in view
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setScrolled(el.scrollTop > 2);
  }, [chars, status]);

  const stop = useCallback(() => {
    if (!active) return;
    setPlaying(false);
    setDismissed(false);
    setAuto("stopped");
    onStop?.();
  }, [active, onStop]);

  const resume = () => {
    onResume?.();
    if (autoPlay) {
      setAuto("writing");
      setPlaying(true);
    }
  };

  const replay = () => {
    onRetry?.();
    if (autoPlay) {
      clock.current.chars = 0;
      setDismissed(false);
      setPlaying(true);
      setRun((r) => r + 1);
    }
  };

  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    if (active) onSteer?.(text);
    else onSend?.(text);
    setDraft("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    onRootKeyDown?.(e);
    if (e.key === "Escape" && active) {
      e.preventDefault();
      stop();
    }
  };

  // slice blocks to the streamed length
  let left = chars;
  const shown: (RunBlock & { partial: boolean })[] = [];
  for (const b of blocks) {
    if (left <= 0 && !(status !== "thinking" && shown.length === 0)) break;
    const take = Math.min(b.text.length, Math.max(0, left));
    if (take === 0 && shown.length > 0) break;
    shown.push({ ...b, text: b.text.slice(0, take), partial: take < b.text.length });
    left -= take;
  }
  const groups = shown.map((b) => [b]);
  const steered = shown.some((b) => b.steer);
  const words = shown.reduce((n, b) => n + (b.partial ? 0 : b.text.split(/\s+/).filter(Boolean).length), 0);
  const ctx =
    contextPercent == null
      ? undefined
      : autoPlay && contextPercentEnd != null
        ? Math.round(contextPercent + (contextPercentEnd - contextPercent) * (total ? chars / total : 1) * (status === "thinking" ? 0 : 1))
        : contextPercent;

  const statusLabel =
    status === "thinking"
      ? text.thinking
      : status === "writing"
        ? text.writing(steered)
        : status === "stopped"
          ? text.stopped
          : text.done;
  const agent = plain(agentName);
  const currentPermission = permissions.find((p) => p.value === permission);
  const lockPermissions = !!modes.find((m) => m.value === mode)?.readOnly;
  const ghost =
    "inline-flex h-6 items-center rounded-md px-1.5 text-xs font-medium text-muted transition-colors duration-[160ms] hover:bg-fill hover:text-fg";

  return (
    <section
      {...props}
      aria-label={props["aria-label"] ?? (agent ? text.run(agent) : undefined)}
      onKeyDown={onKeyDown}
      className={cn(
        "@container relative flex w-full max-w-[32.5rem] flex-col rounded-[10px] bg-surface text-[13px] text-fg ring-card",
        className,
      )}
    >
      <style href="ui-rclc-keyframes" precedence="default">
        {"@keyframes ui-rclc-dot{0%,100%{opacity:.3;transform:translateY(0)}50%{opacity:1;transform:translateY(-2px)}}@keyframes ui-rclc-caret{50%{opacity:.25}}"}
      </style>
      <p role="status" className="sr-only m-0!">
        {text.status({ agent, status: statusLabel, queued: queue.length })}
      </p>
      {/* transcript */}
      <div
        role="region"
        tabIndex={0}
        aria-label={text.conversation}
        className="relative h-[252px] shrink-0 px-4 pt-4 pb-2 outline-none focus-visible:-outline-offset-2"
      >
        <div
          ref={viewport}
          onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 2)}
          aria-busy={active}
          className="h-[228px] animate-[ui-in_0.42s_var(--ease-out-quint)_both] overflow-y-auto pb-[37px] [--in-blur:2px] [--in-y:6px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={
            scrolled
              ? { maskImage: "linear-gradient(to bottom, transparent 0, #000 22px)", WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 22px)" }
              : undefined
          }
        >
          <div className="flex justify-end">
            <p className="m-0 max-w-[25rem] rounded-[14px] bg-white/4 px-3 py-[7px] leading-5 whitespace-pre-wrap text-fg ring-inset">{prompt}</p>
          </div>
          <div className="mt-4 flex h-[15px] items-center gap-2 text-xs">
            <span className="flex w-4 justify-center">{agentIcon ?? <PixelGrid live={active} />}</span>
            <span className="font-medium text-fg">{agentName}</span>
            <span className="text-muted">{statusLabel}</span>
          </div>
          <div className="pt-2.5 pl-6 leading-[18.67px] text-fg">
            {status === "thinking" && (
              <span className="flex h-[18px] items-center gap-1 pt-1.5" aria-label={text.thinking}>
                {["", "[animation-delay:0.14s]", "[animation-delay:0.3s]"].map((d, i) => (
                  <i key={i} className={cn("block size-[5px] animate-[ui-rclc-dot_1.2s_ease-in-out_infinite] rounded-full bg-fg-soft", d)} />
                ))}
              </span>
            )}
            {status !== "thinking" &&
              groups.map((group, gi) => (
                <p key={gi} className={cn("m-0 whitespace-pre-wrap", gi > 0 && (group[0].steer ? "mt-[26px] leading-5" : "mt-5"))}>
                  {group.map((b, i) => {
                    const last = gi === groups.length - 1 && i === group.length - 1;
                    return (
                      <Fragment key={i}>
                        {b.steer && (
                          <>
                            <span className="relative -top-[4.5px] mr-1 ml-1 inline-flex h-5 items-center gap-1 rounded-[999px] bg-[#4fb0fe]/16 pr-[7px] pl-[5px] align-middle text-xs text-[#4fb0fe] light:text-[#0070d6] animate-pop-in">
                              <CornerDownRight className="size-3.5" strokeWidth={1.75} />
                              <span>{b.steer}</span>
                            </span>
                          </>
                        )}
                        <span>{b.text}</span>
                        {last && status === "writing" && (
                          <span aria-hidden className="ml-0.5 inline-block h-3.5 w-[7px] translate-y-[2px] animate-[ui-rclc-caret_1s_ease-in-out_infinite] rounded-[2px] bg-fg" />
                        )}
                      </Fragment>
                    );
                  })}
                </p>
              ))}
          </div>
        </div>
        {status === "stopped" && !dismissed && (
          <div className="absolute right-4 bottom-2 flex h-7 animate-[ui-fade_0.24s_ease_both] items-center gap-1.5 text-[12.5px] font-medium">
            <button
              type="button"
              onClick={resume}
              className="inline-flex h-7 items-center rounded-[7px] bg-white/90 px-2.5 text-[#161618] transition-colors duration-[160ms] hover:bg-white"
            >
              {text.resume}
            </button>
            {onRetry && (
              <button type="button" onClick={replay} className="inline-flex h-7 items-center rounded-[7px] bg-white/8 px-2.5 text-fg transition-colors duration-[160ms] hover:bg-white/12">
                {text.retry}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setDismissed(true);
                onDismiss?.();
              }}
              className="inline-flex h-7 items-center rounded-[7px] px-2.5 text-muted transition-colors duration-[160ms] hover:bg-fill hover:text-fg"
            >
              {text.dismiss}
            </button>
          </div>
        )}
        {/* run status line */}
        {!(status === "stopped" && dismissed) && (
          <div className="absolute bottom-3.5 left-10 flex h-4 items-center gap-1.5 text-xs leading-4 text-muted">
            {active ? (
              <span className="inline-flex animate-[ui-fade_0.24s_ease_both] items-center gap-0.5">
                <kbd className="inline-flex h-4 items-center rounded-[4px] bg-white/4 px-1 font-sans text-[11px] leading-4 text-muted [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.2)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.13)]">
                  {text.escKey}
                </kbd>
                <span className="whitespace-pre">{`${text.toStop} `}</span>
              </span>
            ) : status === "stopped" ? (
              <span className="animate-[ui-fade_0.24s_ease_both]">{text.stoppedAt(words)}</span>
            ) : (
              <>
                <span>{text.doneIn(formatElapsed(autoPlay ? elapsed : (elapsedMs ?? elapsed)))}</span>
                {onRetry && (
                  <button type="button" onClick={replay} className={cn(ghost, "animate-fade-in")}>
                    {text.retry}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
      {/* queue + composer */}
      <div className={cn("rounded-[10px] bg-raised p-1", queue.length > 0 && "pt-1.5")}>
        {queue.length > 0 && (
          <ul className="m-0 list-none px-1 p-0">
            {queue.map((q, i) => (
              <li
                key={q.id}
                className="flex h-[30px] animate-[ui-in_0.36s_var(--ease-out-quint)_both] items-center gap-2 pr-0.5 pl-2 [--in-blur:2px] [--in-y:6px]"
              >
                <svg viewBox="0 0 14 14" className="size-3.5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden>
                  <path d="M2.5 4.5h9" />
                  <path d="M2.5 7h9" />
                  <path d="M2.5 9.5h9" />
                </svg>
                <span className="flex-1 truncate text-[12.5px] text-fg">{q.text}</span>
                {i === 0 && <span className="text-[11.5px] text-faint">{text.next}</span>}
                <button
                  type="button"
                  aria-label={text.removeQueued(q.text)}
                  onClick={() => {
                    setQueue(queue.filter((x) => x.id !== q.id));
                    onRemoveQueued?.(q.id);
                  }}
                  className="inline-flex size-6 items-center justify-center rounded-md text-muted transition-colors duration-[160ms] hover:bg-fill hover:text-fg"
                >
                  <svg viewBox="0 0 14 14" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" aria-hidden>
                    <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div
          className={cn(
            "rounded-[8px] bg-surface px-2 pt-2.5 pb-2 transition-shadow duration-[160ms] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.04)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_rgb(0_0_0/0.04)] focus-within:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.3),0_1px_2px_rgb(0_0_0/0.04)] light:focus-within:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.3),0_1px_2px_rgb(0_0_0/0.04)]",
            permOpen && "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.3),0_1px_2px_rgb(0_0_0/0.04)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.3),0_1px_2px_rgb(0_0_0/0.04)]",
            queue.length > 0 && "mt-1",
          )}
        >
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            aria-label={active ? text.steerAgent : text.messageAgent}
            aria-describedby={hintId}
            placeholder={active ? (steerPlaceholder ?? text.steerPlaceholder) : (idlePlaceholder ?? text.idlePlaceholder)}
            className="block h-10 w-full resize-none bg-transparent text-[13px] leading-5 text-fg outline-none placeholder:text-muted"
          />
          <span id={hintId} className="sr-only m-0!">
            {active ? text.hintRunning : text.hintIdle}
          </span>
          <div className="mt-2 flex h-7 items-center gap-1.5">
            {modes.length > 0 && (
              <div role="radiogroup" aria-label={text.mode} className="flex h-7 items-center rounded-[7px] bg-white/4 p-0.5 ring-inset">
                {modes.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={mode === m.value}
                    onClick={() => setMode(m.value)}
                    className={cn(
                      "h-6 rounded-[5px] px-2.5 text-[12.5px] font-medium transition-[color,background-color,box-shadow] duration-[180ms]",
                      mode === m.value ? "bg-surface text-fg ring-card" : "text-muted",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
            {permissions.length > 0 && (
              <DropdownMenu.Root open={permOpen} onOpenChange={setPermOpen}>
                <DropdownMenu.Trigger
                  aria-label={text.permissions(currentPermission?.label ?? "")}
                  disabled={lockPermissions}
                  className="group inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2 text-[12.5px] text-muted transition-[color,background-color,opacity] duration-[160ms] hover:bg-fill hover:text-fg disabled:opacity-45 disabled:hover:bg-transparent disabled:hover:text-muted data-[state=open]:bg-fill data-[state=open]:text-fg"
                >
                  <Shield className="size-4 transition-colors duration-[160ms]" strokeWidth={1.5} />
                  <span>{currentPermission?.label}</span>
                  <ChevronDown className="size-3 transition-colors duration-[160ms]" strokeWidth={1.5} />
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    side="top"
                    sideOffset={6}
                    className="z-50 min-w-[15rem] animate-[ui-pop_0.18s_var(--ease-out-quint)_both] rounded-xl bg-overlay p-1 text-[13px] shadow-overlay ring-card-strong [--pop-from:0.96] [--pop-y:4px]"
                  >
                    <DropdownMenu.Label className="px-2 pt-1.5 pb-1 text-[11.5px] text-muted">{text.permissionsTitle}</DropdownMenu.Label>
                    <DropdownMenu.RadioGroup value={permission} onValueChange={setPermission}>
                      {permissions.map((p) => (
                        <DropdownMenu.RadioItem
                          key={p.value}
                          value={p.value}
                          className="flex cursor-default items-center justify-between gap-4 rounded-lg px-2 py-1.5 text-fg outline-none select-none data-[highlighted]:bg-hover"
                        >
                          <span className="flex flex-col">
                            <span>{p.label}</span>
                            {p.description && <span className="text-xs text-muted">{p.description}</span>}
                          </span>
                          <DropdownMenu.ItemIndicator>
                            <Check className="size-3.5" strokeWidth={1.75} />
                          </DropdownMenu.ItemIndicator>
                        </DropdownMenu.RadioItem>
                      ))}
                    </DropdownMenu.RadioGroup>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            )}
            <span className="flex-1" />
            {ctx != null && (
              <span className="relative mr-1.5 flex items-center gap-[5px] text-xs text-muted" aria-label={text.contextUsed(ctx)}>
                <ContextRing value={ctx} />
                <span className="tabular-nums">{`${ctx}%`}</span>
                <span className="sr-only top-[9.5px] left-0 m-0!">{text.contextOf}</span>
              </span>
            )}
            {active ? (
              <button
                type="button"
                aria-label={text.stop}
                onClick={stop}
                className="inline-flex size-7 animate-[ui-pop_0.26s_var(--ease-out-quint)_both] items-center justify-center rounded-[50%] bg-white/90 text-[#161618] transition-transform [--pop-from:0.9] active:scale-[0.94]"
              >
                <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
                  <rect x="4" y="4" width="8" height="8" rx="2" fill="currentColor" />
                </svg>
              </button>
            ) : (
              <button
                type="button"
                aria-label={text.send}
                disabled={!draft.trim()}
                onClick={submit}
                className="inline-flex size-7 items-center justify-center rounded-[50%] bg-white/90 text-[#161618] transition-[background-color] duration-[160ms] disabled:bg-white/8 disabled:text-white/30"
              >
                <ArrowUp className="size-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
