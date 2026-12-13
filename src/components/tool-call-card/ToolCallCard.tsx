import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, Copy, RotateCcw } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ToolCallStatus = "running" | "success" | "error";

export interface ToolCall {
  /** Unique id. */
  id: string;
  /** Tool / function name, shown in monospace. */
  name: string;
  /** Tool icon. */
  icon?: ReactNode;
  /** Current state. */
  status: ToolCallStatus;
  /** One-line description while running (e.g. "Searching the web…"). */
  runningLabel?: ReactNode;
  /** One-line description once finished; falls back to `runningLabel`. */
  label?: ReactNode;
  /** Final duration in ms; when omitted the time measured while `running` is shown. */
  durationMs?: number;
  /** Error message (status `error`). */
  error?: ReactNode;
  /** Arguments passed to the tool; rendered as highlighted JSON. */
  args?: unknown;
  /** Result payload; rendered as highlighted JSON. */
  result?: unknown;
}

/** Every UI text of the tool call card and group, so it can be translated. */
export interface ToolCallLabels {
  /** Screen-reader text of the status while a call runs. */
  running: string;
  /** Screen-reader text of the status once a call succeeded. */
  done: string;
  /** Status word of a failed call. */
  failed: string;
  /** Retry button of a failed call. */
  retry: string;
  /** Heading of the arguments block. */
  arguments: string;
  /** Heading of the result block. */
  result: string;
  /** Accessible name of the copy button right after copying. */
  copied: string;
  /** Accessible name of the copy button; receives the block heading (`labels.arguments` / `labels.result`). */
  copy: (heading: string) => string;
  /** Group summary once every call finished, e.g. "Used 2 tools". */
  used: (count: number) => ReactNode;
  /** Group summary suffix when calls failed, e.g. "· 1 failed". */
  failedCount: (count: number) => ReactNode;
}

const defaultLabels: ToolCallLabels = {
  running: "running",
  done: "finished",
  failed: "Failed",
  retry: "Retry",
  arguments: "Arguments",
  result: "Result",
  copied: "Copied",
  copy: (heading) => `Copy ${heading.toLowerCase()}`,
  used: (n) => <>Used {n} {n === 1 ? "tool" : "tools"}</>,
  failedCount: (n) => <>· {n} failed</>,
};

const fmtSec = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** Ms elapsed while `active`; resets each time `active` turns on. */
function useElapsed(active: boolean, resetKey?: unknown) {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!active) return;
    const start = Date.now();
    setMs(0);
    const t = window.setInterval(() => setMs(Date.now() - start), 100);
    return () => window.clearInterval(t);
  }, [active, resetKey]);
  return ms;
}

function Json({ value }: { value: unknown }) {
  const text = JSON.stringify(value, null, 2) ?? "";
  const parts = text.split(/("(?:\\.|[^"\\])*"\s*:?|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\btrue\b|\bfalse\b|\bnull\b)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return <span key={i} className="text-subtle">{p}</span>;
        if (p.endsWith(":"))
          return (
            <span key={i}>
              <span className="text-fg">{p.slice(0, -1).trimEnd()}</span>
              <span className="text-subtle">:</span>
            </span>
          );
        if (p.startsWith('"')) return <span key={i} className="text-[#5ab0e8]">{p}</span>;
        return <span key={i} className="text-[#e8a25a]">{p}</span>;
      })}
    </>
  );
}

function CodeBlock({ label, value, labels, onCodeCopy }: { label: string; value: unknown; labels: ToolCallLabels; onCodeCopy?: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(JSON.stringify(value, null, 2));
    onCodeCopy?.();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };
  return (
    <div>
      <div className="flex h-[1.875rem] items-center justify-between">
        <span className="text-[0.65625rem] font-medium uppercase tracking-[0.06em] text-subtle">{label}</span>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? labels.copied : labels.copy(label)}
          className="flex size-[1.875rem] items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:bg-hover hover:text-fg [&_svg]:size-3.5"
        >
          {copied ? <Check className="text-success" /> : <Copy />}
        </button>
      </div>
      <pre className="mt-[0.4375rem] overflow-x-auto rounded-lg border border-line bg-surface px-[0.8125rem] py-[0.625rem] font-mono text-[0.78125rem] leading-[1.34375rem] [scrollbar-width:none] max-[34rem]:whitespace-pre-wrap max-[34rem]:break-words">
        <Json value={value} />
      </pre>
    </div>
  );
}

export function ToolSpinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-[0.8125rem] animate-spin rounded-full border-[1.5px] border-[#4aa3f5]/25 border-t-[#4aa3f5]", className)}
    />
  );
}

export interface ToolCallCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** The call to render. */
  call: ToolCall;
  /** Controlled expanded state. */
  open?: boolean;
  /** Initial expanded state; failed calls open by default. */
  defaultOpen?: boolean;
  /** Called when the row is toggled. */
  onOpenChange?: (open: boolean) => void;
  /** Called when Retry is pressed on a failed call; the button is hidden when omitted. */
  onRetry?: (id: string, call: ToolCall) => void;
  /** Called after the arguments or result block was copied to the clipboard. */
  onCodeCopy?: (id: string, part: "arguments" | "result", call: ToolCall) => void;
  /** Formats a duration in ms. Defaults to seconds with one decimal ("1.5s"). */
  formatDuration?: (ms: number) => string;
  /** Override any UI text. */
  labels?: Partial<ToolCallLabels>;
}

/** One tool call: status row that expands to the error, arguments and result. */
export function ToolCallCard({
  call,
  open: openProp,
  defaultOpen,
  onOpenChange,
  onRetry,
  onCodeCopy,
  formatDuration = fmtSec,
  labels: labelOverrides,
  className,
  ...props
}: ToolCallCardProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const panelId = useId();
  const [open, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen ?? call.status === "error",
    onChange: onOpenChange,
  });
  const prevStatus = useRef(call.status);
  useEffect(() => {
    // a call that just failed opens itself; a retried one closes again
    if (prevStatus.current !== call.status && openProp === undefined) {
      if (call.status === "error") setOpen(true);
      if (prevStatus.current === "error" && call.status === "running") setOpen(false);
    }
    prevStatus.current = call.status;
  }, [call.status, openProp, setOpen]);
  const running = call.status === "running";
  const elapsed = useElapsed(running);
  const measured = useRef(0);
  if (running) measured.current = elapsed;
  const time = running ? elapsed : (call.durationMs ?? measured.current);
  const hasDetails = call.error != null || call.args !== undefined || call.result !== undefined;
  const toggle = () => setOpen(!open);

  return (
    <div {...props} className={cn("relative overflow-hidden rounded-[11px] bg-surface ring-card", className)}>
      <span role="status" className="absolute size-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]">
        {`${call.name} ${running ? text.running : call.status === "success" ? text.done : text.failed}`}
      </span>
      <button
        type="button"
        onClick={toggle}
        disabled={!hasDetails}
        aria-expanded={hasDetails ? open : undefined}
        aria-controls={hasDetails ? panelId : undefined}
        className="flex w-full items-center h-[47.5px] px-[15px] text-left outline-offset-[-0.125rem] transition-colors enabled:hover:bg-white/4"
      >
        <span aria-hidden className="flex size-[17.5px] shrink-0 items-center justify-center text-white/50 [&_svg]:size-[17.5px] [&_svg]:stroke-[1.75]">{call.icon}</span>
        <code className="ml-[10.5px] shrink-0 font-mono text-[0.8125rem] font-medium leading-[15px] text-white">{call.name}</code>
        <span className="ml-[9px] min-w-0 flex-1 truncate text-sm leading-[17px] text-fg-soft">{running ? (call.runningLabel ?? call.label) : (call.label ?? call.runningLabel)}</span>
        <span
          key={call.status}
          className="ml-3 flex shrink-0 animate-[ui-in_0.36s_var(--ease-out-quint)_backwards] items-center gap-1.5 text-[0.8125rem] [--in-blur:2px] [--in-y:3px]"
        >
          {running && (
            <>
              <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-[17px] animate-[spin_0.8s_linear_infinite] text-white/46">
                <circle cx="12" cy="12" r="8.5" opacity="0.25" />
                <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" stroke="#4aa3f5" />
              </svg>
              <span className="min-w-[27px] text-[0.8125rem] leading-4 text-muted">{formatDuration(time)}</span>
            </>
          )}
          {call.status === "success" && (
            <>
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-[15px] animate-[ui-pop_0.46s_cubic-bezier(0.34,1.56,0.64,1)_both] text-white/46 [--pop-from:0.6]"
              >
                <circle cx="12" cy="12" r="11" fill="#4aa3f5" stroke="none" />
                <path d="m7.5 12.5 3 3 6-6.5" stroke="white" pathLength="1" strokeDasharray="1" className="animate-[ui-draw_0.36s_var(--ease-out-quint)_0.16s_forwards]" />
              </svg>
              <span className="min-w-[27px] text-[0.8125rem] leading-4 text-muted">{formatDuration(time)}</span>
            </>
          )}
          {call.status === "error" && (
            <>
              <ErrorDot />
              <span className="font-medium text-[#f0796c]">{text.failed}</span>
            </>
          )}
        </span>
        <ChevronDown
          aria-hidden
          className={cn("ml-[11px] size-[13px] shrink-0 stroke-2 text-white/90 transition-transform duration-200 ease-out-quint", open && "rotate-180", !hasDetails && "opacity-0")}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && hasDetails && (
          <motion.div
            id={panelId}
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-[0.9375rem] border-t border-white/8 p-[0.9375rem] pt-[0.8125rem]">
              {call.error != null && (
                <div role="alert" className="flex items-center gap-3 rounded-lg border border-[#5a2f2b]/70 bg-[#2d2120] py-[0.5625rem] pl-[0.8125rem] pr-2">
                  <ErrorDot className="size-[0.9375rem]" />
                  <p className="flex-1 text-sm leading-[1.34375rem] text-[#f0796c]">{call.error}</p>
                  {onRetry && (
                    <button
                      type="button"
                      onClick={() => onRetry(call.id, call)}
                      className="inline-flex h-[1.875rem] shrink-0 items-center gap-2 rounded-md border border-line bg-surface pl-2 pr-[0.6875rem] text-sm font-medium text-fg shadow-button transition-[background-color,transform] hover:bg-hover active:scale-[0.97]"
                    >
                      <RotateCcw aria-hidden className="size-3.5 stroke-[1.75] text-fg-soft" />
                      {text.retry}
                    </button>
                  )}
                </div>
              )}
              {call.args !== undefined && (
                <CodeBlock label={text.arguments} value={call.args} labels={text} onCodeCopy={() => onCodeCopy?.(call.id, "arguments", call)} />
              )}
              {call.result !== undefined && (
                <CodeBlock label={text.result} value={call.result} labels={text} onCodeCopy={() => onCodeCopy?.(call.id, "result", call)} />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ErrorDot({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-[0.8125rem] shrink-0 items-center justify-center rounded-full bg-[#f0796c] text-[0.5625rem] font-bold leading-none text-[#2d2120]", className)}>
      !
    </span>
  );
}

export interface ToolCallStep {
  /** Ms after mount at which the step applies. */
  at: number;
  /** Id of the call to patch, or of a new call to append. */
  id: string;
  /** Fields merged into the call (a full `ToolCall` minus `id` when adding). */
  patch: Partial<Omit<ToolCall, "id">>;
}

export interface ToolCallGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Calls, in order. */
  calls: ToolCall[];
  /** Scripted updates played over time when `autoPlay` is set (demo / replay of a recorded run). */
  steps?: ToolCallStep[];
  /** Play `steps` on mount. */
  autoPlay?: boolean;
  /** Time already spent before mount, in ms (added to the live total). */
  elapsedMs?: number;
  /** Controlled total in ms. When set the group does not count by itself; the app advances it. */
  elapsed?: number;
  /** Called with the total (ms) whenever it changes (every tick while the group counts by itself). */
  onElapsedChange?: (elapsed: number) => void;
  /** Summary text while any call is running. */
  runningLabel?: ReactNode;
  /** Controlled open state of the list. */
  open?: boolean;
  /** Initial open state of the list. */
  defaultOpen?: boolean;
  /** Called when the summary row is toggled. */
  onOpenChange?: (open: boolean) => void;
  /** Called when Retry is pressed on a failed call. */
  onRetry?: (id: string, call: ToolCall) => void;
  /** Called after the arguments or result block of a call was copied. */
  onCodeCopy?: (id: string, part: "arguments" | "result", call: ToolCall) => void;
  /** Called when a call's row is expanded or collapsed. */
  onCallOpenChange?: (id: string, open: boolean) => void;
  /** Formats a duration in ms. Defaults to seconds with one decimal ("1.5s"). */
  formatDuration?: (ms: number) => string;
  /** Override any UI text. */
  labels?: Partial<ToolCallLabels>;
}

/** Collapsible summary ("Using tools… · 2.1s" / "Used 2 tools · 1 failed") above a stack of `ToolCallCard`s. */
export function ToolCallGroup({
  calls: callsProp,
  steps,
  autoPlay,
  elapsedMs = 0,
  elapsed: elapsedProp,
  onElapsedChange,
  runningLabel = "Using tools…",
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  onRetry,
  onCodeCopy,
  onCallOpenChange,
  formatDuration = fmtSec,
  labels: labelOverrides,
  className,
  ...props
}: ToolCallGroupProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const [calls, setCalls] = useState(callsProp);
  useEffect(() => setCalls(callsProp), [callsProp]);
  useEffect(() => {
    if (!autoPlay || !steps?.length) return;
    const timers = steps.map((s) =>
      window.setTimeout(() => {
        setCalls((prev) =>
          prev.some((c) => c.id === s.id)
            ? prev.map((c) => (c.id === s.id ? { ...c, ...s.patch } : c))
            : [...prev, { name: s.id, status: "running", ...s.patch, id: s.id }],
        );
      }, s.at),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [autoPlay, steps]);

  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const listId = useId();
  const anyRunning = calls.some((c) => c.status === "running");
  const failed = calls.filter((c) => c.status === "error").length;

  // wall-clock total: accumulates only while something is running
  const [total, setTotal] = useControllableState({ value: elapsedProp, defaultValue: elapsedMs, onChange: onElapsedChange });
  const counting = elapsedProp === undefined;
  useEffect(() => {
    if (!anyRunning || !counting) return;
    let last = Date.now();
    const t = window.setInterval(() => {
      const now = Date.now();
      const delta = now - last;
      last = now;
      setTotal((v) => v + delta);
    }, 100);
    return () => window.clearInterval(t);
  }, [anyRunning, counting, setTotal]);

  const retry = (id: string, call: ToolCall) => {
    onRetry?.(id, call);
  };

  return (
    <div {...props} className={cn("flex w-full flex-col", className)}>
      <span role="status" className="sr-only">
        {anyRunning ? runningLabel : text.used(calls.length)}
      </span>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className="-ml-[6.5px] flex h-[34.5px] w-fit items-center rounded-lg pl-[7px] pr-[10.5px] text-sm"
      >
        <span aria-hidden className="mr-[9px] flex">
          {calls.map((c, i) => (
            <span
              key={c.id}
              className={cn(
                "flex size-6 animate-[ui-pop_0.42s_var(--ease-out-quint)_both] items-center justify-center rounded-[6.5px] bg-surface text-white/50 ring-card [--pop-from:0.6] [&_svg]:size-[13px] [&_svg]:stroke-2",
                i > 0 && "-ml-[4.5px]",
              )}
            >
              {c.icon}
            </span>
          ))}
        </span>
        <span aria-hidden className="flex animate-[ui-in_0.36s_var(--ease-out-quint)_backwards] items-center [--in-blur:2px] [--in-y:3px]">
          {anyRunning ? (
            <span className="font-medium text-muted">{runningLabel}</span>
          ) : (
            <span className="font-medium text-fg">{text.used(calls.length)}</span>
          )}
          {!anyRunning && failed > 0 && <span className="ml-1.5 text-[#f0796c]">{text.failedCount(failed)}</span>}
          <span className="ml-1.5 text-faint">· {formatDuration(total)}</span>
        </span>
        <ChevronDown aria-hidden className={cn("ml-[9px] size-[13px] stroke-2 text-white/90 transition-transform duration-200 ease-out-quint", open && "rotate-180")} />
      </button>
      {open && (
        <div id={listId} className="mt-[6.5px] flex flex-col gap-[9px]">
          {calls.map((c) => (
            <ToolCallCard
              key={c.id}
              call={c}
              onRetry={onRetry ? retry : undefined}
              onCodeCopy={onCodeCopy}
              onOpenChange={onCallOpenChange ? (o) => onCallOpenChange(c.id, o) : undefined}
              formatDuration={formatDuration}
              labels={labelOverrides}
            />
          ))}
        </div>
      )}
    </div>
  );
}
