import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { ArrowUp, Check, ChevronDown, CornerDownRight, RotateCw, Shield, X } from "lucide-react";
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
  removeQueued: (text) => `Remove queued prompt: ${text}`,
  retry: "Retry",
  steerAgent: "Steer the agent",
  messageAgent: "Message the agent",
  steerPlaceholder: "Steer the agent, or queue what's next…",
  idlePlaceholder: "Ask the agent…",
  mode: "Mode",
  contextUsed: (percent) => `${percent}% of context used`,
  stop: "Stop",
  send: "Send",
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
  /** Prompts queued behind the current run. */
  queue?: QueuedPrompt[];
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
}

function PixelGrid({ live }: { live?: boolean }) {
  return (
    <span aria-hidden className="grid size-3 shrink-0 grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={cn("rounded-[0.5px] bg-[#5b8def]", live && "animate-pulse-soft")}
          style={live ? { animationDelay: `${-((i * 7) % 9) * 0.17}s`, animationDuration: "1.2s" } : undefined}
        />
      ))}
    </span>
  );
}

function ContextRing({ value }: { value: number }) {
  const c = 2 * Math.PI * 5;
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 -rotate-90" aria-hidden>
      <circle cx="7" cy="7" r="5" fill="none" stroke="#3a3a3d" strokeWidth="2" />
      <circle
        cx="7"
        cy="7"
        r="5"
        fill="none"
        stroke="#9b9ba0"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={`${(Math.min(100, Math.max(0, value)) / 100) * c} ${c}`}
      />
    </svg>
  );
}

const fmtElapsed = (ms: number) => {
  const s = Math.max(1, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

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
  charsPerSecond = 105,
  queue = [],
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
  onKeyDown: onRootKeyDown,
  className,
  ...props
}: RunControlsProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const total = blocks.reduce((n, b) => n + b.text.length, 0);
  const [run, setRun] = useState(0); // bump to replay
  // api-audit-ignore mirror-state `chars` and `auto` are the auto-play clock (animation phases); `autoPlay` only picks their first frame, `status` drives the rest.
  const [chars, setChars] = useState(autoPlay ? 0 : total);
  const [auto, setAuto] = useState<RunStatus>(autoPlay ? "thinking" : statusProp);
  const [elapsed, setElapsed] = useState(0);
  const [draft, setDraft] = useState("");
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
  const stopped = useRef(false);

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
    stopped.current = false;
    setChars(0);
    setAuto("thinking");
    const start = performance.now();
    const tick = () => {
      if (stopped.current) return clearInterval(timer);
      const t = performance.now() - start;
      setElapsed(t);
      if (t >= thinkingMs) {
        const n = Math.min(total, Math.floor(((t - thinkingMs) / 1000) * charsPerSecond));
        setChars(n);
        if (n >= total) {
          setAuto("done");
          return clearInterval(timer);
        }
        setAuto("writing");
      }
    };
    const timer = setInterval(tick, 16);
    return () => clearInterval(timer);
  }, [autoPlay, run, total, thinkingMs, charsPerSecond]);

  // keep the newest text in view
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setScrolled(el.scrollTop > 2);
  }, [chars, status]);

  const stop = useCallback(() => {
    if (!active) return;
    stopped.current = true;
    setAuto("stopped");
    onStop?.();
  }, [active, onStop]);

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
  const steered = shown.some((b) => b.steer);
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

  return (
    <section
      {...props}
      onKeyDown={onKeyDown}
      className={cn("@container flex w-full max-w-[32.5rem] flex-col rounded-[0.875rem] border border-line bg-[#1c1c1e] text-[0.8125rem] shadow-card", className)}
    >
      {/* transcript */}
      <div
        ref={viewport}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 2)}
        tabIndex={0}
        role="log"
        aria-label={text.conversation}
        aria-live="polite"
        aria-busy={active}
        className="h-[13rem] overflow-y-auto rounded-t-[0.875rem] px-4 pb-0.5 pt-4 -outline-offset-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={
          scrolled
            ? { maskImage: "linear-gradient(to bottom, transparent 0, #000 22px)", WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 22px)" }
            : undefined
        }
      >
        <div className="flex justify-end">
          <p className="m-0 max-w-[25rem] rounded-xl border border-line bg-[#252527] px-3 py-[0.375rem] leading-5 text-fg">{prompt}</p>
        </div>
        <div className="mt-[0.875rem] flex h-5 items-center gap-2 text-[0.75rem]">
          <span className="flex w-4 justify-center">{agentIcon ?? <PixelGrid live={active} />}</span>
          <span className="font-medium text-fg">{agentName}</span>
          <span className="text-subtle">{statusLabel}</span>
        </div>
        <div className="pl-6 pt-[0.375rem] leading-5 text-fg">
          {status === "thinking" && (
            <span className="flex h-5 items-center gap-[0.3125rem]" aria-label={text.thinking}>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="size-1 animate-pulse-soft rounded-full bg-subtle"
                  style={{ animationDelay: `${i * 0.18}s`, animationDuration: "1s" }}
                />
              ))}
            </span>
          )}
          {status !== "thinking" &&
            shown.map((b, i) => {
              const last = i === shown.length - 1;
              return (
                <p key={i} className={cn("m-0", i > 0 && "mt-5", b.steer && "mt-[1.125rem] leading-[1.25rem]")}>
                  {b.steer && (
                    <span className="mr-1.5 inline-flex h-[1.1875rem] translate-y-[-0.125rem] items-center gap-1.5 rounded-full bg-info-bg pl-2 pr-2 align-middle text-[0.75rem] font-medium text-[#5aa9f2] animate-pop-in">
                      <CornerDownRight className="size-3" strokeWidth={1.75} />
                      {b.steer}
                    </span>
                  )}
                  {b.text}
                  {last && status === "writing" && (
                    <span aria-hidden className="ml-1 inline-block h-[0.8125rem] w-[0.4375rem] translate-y-[0.125rem] rounded-[0.125rem] bg-muted" />
                  )}
                </p>
              );
            })}
        </div>
      </div>
      {/* run status line */}
      <div className="flex h-11 items-center justify-between pl-10 pr-4 text-[0.75rem] text-subtle">
        {active ? (
          <span className="flex items-center gap-1.5">
            <kbd className="inline-flex h-[1.0625rem] items-center rounded-[0.25rem] border border-line-strong px-1 font-sans text-[0.65625rem] text-muted">
              {text.escKey}
            </kbd>
            {text.toStop}
          </span>
        ) : (
          <>
            <span>{status === "stopped" ? text.stopped : text.doneIn(formatElapsed(autoPlay ? elapsed : (elapsedMs ?? elapsed)))}</span>
            {onRetry && (
              <button
                type="button"
                onClick={() => {
                  onRetry();
                  if (autoPlay) setRun((r) => r + 1);
                }}
                className="-mr-1.5 inline-flex h-6 animate-fade-in items-center gap-1.5 rounded-md px-1.5 text-[0.75rem] font-medium text-muted transition-colors duration-150 hover:bg-raised hover:text-fg"
              >
                <RotateCw className="size-3.5" strokeWidth={1.5} />
                {text.retry}
              </button>
            )}
          </>
        )}
      </div>
      {/* queue + composer */}
      <div className="rounded-[0.875rem] bg-[#232325] p-1 pt-0 shadow-[0_-1px_0_rgb(255_255_255/0.03)]">
        {queue.map((q, i) => (
          <div key={q.id} className="flex h-10 items-center gap-2 pl-[0.6875rem] pr-1.5">
            <svg viewBox="0 0 12 12" className="size-3 shrink-0 text-subtle" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden>
              <path d="M1.5 3.500h9M1.500 6h9M1.500 8.500h9" />
            </svg>
            <span className="flex-1 truncate text-fg">{q.text}</span>
            {i === 0 && <span className="text-[0.75rem] text-subtle">{text.next}</span>}
            <button
              type="button"
              aria-label={text.removeQueued(q.text)}
              onClick={() => onRemoveQueued?.(q.id)}
              className="ml-1 inline-flex size-6 items-center justify-center rounded-md text-subtle transition-colors duration-150 hover:bg-hover hover:text-fg"
            >
              <X className="size-3.5" strokeWidth={1.5} />
            </button>
          </div>
        ))}
        <div className={cn("rounded-xl border border-line bg-[#1b1b1d] transition-colors duration-150 focus-within:border-line-strong", queue.length === 0 && "mt-1")}>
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
            placeholder={active ? (steerPlaceholder ?? text.steerPlaceholder) : (idlePlaceholder ?? text.idlePlaceholder)}
            className="block h-[3.125rem] w-full resize-none bg-transparent px-3 pt-[0.5625rem] leading-5 text-fg outline-none placeholder:text-subtle"
          />
          <div className="flex h-11 items-center gap-1 px-2 pb-[1px]">
            {modes.length > 0 && (
              <div role="radiogroup" aria-label={text.mode} className="flex h-7 items-center rounded-md border border-line bg-[#252527] p-px">
                {modes.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={mode === m.value}
                    onClick={() => setMode(m.value)}
                    className={cn(
                      "h-full rounded-[0.4375rem] px-2.5 font-medium transition-colors duration-150",
                      mode === m.value ? "bg-[#19191b] text-fg shadow-[0_0_0_1px_rgb(255_255_255/0.07)]" : "text-muted hover:text-fg",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
            {permissions.length > 0 && (
              <DropdownMenu.Root>
                <DropdownMenu.Trigger className="group ml-1 inline-flex h-7 items-center gap-2 rounded-md px-2 text-muted transition-colors duration-150 hover:bg-raised hover:text-fg data-[state=open]:bg-raised">
                  <Shield className="size-4" strokeWidth={1.5} />
                  {permissions.find((p) => p.value === permission)?.label}
                  <ChevronDown className="size-3 text-subtle transition-transform duration-200 group-data-[state=open]:rotate-180" strokeWidth={1.5} />
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={6}
                    className="z-50 min-w-[10rem] animate-pop-in rounded-lg border border-line bg-overlay p-1 text-[0.8125rem] shadow-overlay"
                  >
                    <DropdownMenu.RadioGroup
                      value={permission}
                      onValueChange={setPermission}
                    >
                      {permissions.map((p) => (
                        <DropdownMenu.RadioItem
                          key={p.value}
                          value={p.value}
                          className="flex h-8 cursor-default select-none items-center justify-between gap-4 rounded-md px-2 text-fg-soft outline-none data-[highlighted]:bg-hover data-[highlighted]:text-fg"
                        >
                          {p.label}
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
              <span className="mr-3 flex items-center gap-1.5 tabular-nums text-muted" aria-label={text.contextUsed(ctx)}>
                <ContextRing value={ctx} />
                {ctx}%
              </span>
            )}
            {active ? (
              <button
                type="button"
                aria-label={text.stop}
                onClick={stop}
                className="inline-flex size-7 items-center justify-center rounded-full bg-solid text-solid-fg transition-[background-color,transform] duration-150 hover:bg-solid-hover active:scale-[0.94]"
              >
                <span className="size-[0.5625rem] rounded-[0.125rem] bg-current" />
              </button>
            ) : (
              <button
                type="button"
                aria-label={text.send}
                disabled={!draft.trim()}
                onClick={submit}
                className="inline-flex size-7 items-center justify-center rounded-full bg-solid text-solid-fg transition-[background-color,transform] duration-150 hover:bg-solid-hover active:scale-[0.94] disabled:bg-[#262628] disabled:text-subtle"
              >
                <ArrowUp className="size-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
