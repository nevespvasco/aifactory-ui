import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Check, ChevronDown, RotateCcw } from "lucide-react";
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
        if (i % 2 === 0) return p;
        if (p.endsWith(":"))
          return [<span key={i} className="text-white/90">{p.slice(0, -1).trimEnd()}</span>, ":"];
        if (p.startsWith('"')) return <span key={i} className="text-[#5cc6ee]">{p}</span>;
        return <span key={i} className="text-[#f2a15c]">{p}</span>;
      })}
    </>
  );
}

const MONO = "[font-family:ui-monospace,SFMono-Regular,Menlo,monospace]";

function CopyIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
      <rect width="14" height="14" x="8" y="8" rx="2.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CodeBlock({ label, value, labels, onCodeCopy, pending, tall }: { label: string; value: unknown; labels: ToolCallLabels; onCodeCopy?: () => void; pending?: boolean; tall?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(JSON.stringify(value, null, 2));
    onCodeCopy?.();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };
  return (
    <div>
      <div className="flex h-[30px] items-center justify-between">
        <span className="text-[10.8px] font-medium uppercase leading-[17.5px] tracking-[0.54px] text-white/50 light:text-black/60">{label}</span>
        <button
          type="button"
          onClick={copy}
          disabled={pending}
          aria-label={copied ? labels.copied : labels.copy(label)}
          className="flex size-[30px] items-center justify-center rounded-[6.5px] bg-surface text-white/50 ring-card transition-colors duration-160 ease-[ease] hover:text-white/90 [&_svg]:size-[17.5px]"
        >
          {copied ? <Check className="text-success" /> : <CopyIcon />}
        </button>
      </div>
      <pre
        className={cn(
          "mt-[7px] overflow-auto rounded-[8.5px] bg-[#212123] px-[13px] py-[10.8px] ring-inset-soft [scrollbar-width:none]",
          tall && "max-h-[237.5px]",
          tall && "transition-opacity duration-[420ms] ease-out-quint",
        )}
      >
        <code className={cn(MONO, "block text-[12.96px] leading-[21.6px] text-white/50 light:text-black/60 whitespace-pre-wrap break-words")}>
          {!pending && <Json value={value} />}
        </code>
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
  const expanded = open && hasDetails;

  return (
    <div {...props} className={cn("relative overflow-hidden rounded-[11px] bg-surface ring-card", className)}>
      <span role="status" className="absolute size-px overflow-hidden whitespace-nowrap text-[14.04px] leading-[21.5px] text-white/90 [clip-path:inset(50%)]">
        {`${call.name} ${running ? text.running : call.status === "success" ? text.done : text.failed}`}
      </span>
      <button
        type="button"
        onClick={toggle}
        disabled={!hasDetails}
        aria-expanded={hasDetails ? open : undefined}
        aria-controls={hasDetails ? panelId : undefined}
        className="flex h-[47.5px] w-full items-center rounded-[11px] px-[15px] text-left text-[14.04px] leading-[21.5px] outline-offset-[-0.125rem] transition-colors duration-160 ease-[ease] enabled:hover:bg-white/2"
      >
        <span aria-hidden className="flex size-[17.5px] shrink-0 items-center justify-center text-white/50 [&_svg]:size-[17.5px]">{call.icon}</span>
        <code className={cn(MONO, "ml-[10.5px] min-w-0 truncate text-[12.96px] font-medium text-white")}>{call.name}</code>
        <span className="-mt-px ml-[9px] min-w-0 flex-1 truncate text-fg-soft">{running ? (call.runningLabel ?? call.label) : (call.label ?? call.runningLabel)}</span>
        <span
          key={call.status}
          className="ml-3 flex shrink-0 animate-[ui-in_0.36s_var(--ease-out-quint)_backwards] items-center gap-1.5 text-[12.96px] leading-[17.5px] tabular-nums [--in-blur:2px] [--in-y:3px]"
        >
          {running && (
            <>
              <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-[17px] animate-[spin_0.8s_linear_infinite] text-white/50">
                <circle cx="12" cy="12" r="8" opacity="0.25" />
                <path d="M12 4a8 8 0 0 1 8 8" stroke="#4aa3f5" />
              </svg>
              <span className="min-w-[27px] text-white/50 light:text-black/60">{formatDuration(time)}</span>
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
                className="size-[15px] animate-[ui-pop_0.46s_cubic-bezier(0.34,1.56,0.64,1)_both] text-white/50 [--pop-from:0.6]"
              >
                <circle cx="12" cy="12" r="11" fill="#4aa3f5" stroke="none" />
                <path d="m7.5 12.5 3 3 6-6.5" stroke="white" pathLength="1" strokeDasharray="1" className="animate-[ui-draw_0.36s_var(--ease-out-quint)_0.16s_forwards]" />
              </svg>
              <span className="min-w-[27px] text-white/50 light:text-black/60">{formatDuration(time)}</span>
            </>
          )}
          {call.status === "error" && (
            <>
              <ErrorDot />
              <span className="font-medium text-[#f0796c]">{text.failed}</span>
            </>
          )}
        </span>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn(
            "ml-[11px] size-[13px] shrink-0 text-white/90 transition-transform duration-[360ms] ease-out-quint",
            open && "[transform:rotate(180deg)]",
            !hasDetails && "opacity-0",
          )}
        >
          <path d="m4.5 6.5 3.5 3.5 3.5-3.5" opacity="0.6" />
        </svg>
      </button>
      {hasDetails && (
        <div
          id={panelId}
          inert={!expanded}
          className={cn(
            "grid transition-[grid-template-rows] duration-[380ms] ease-out-quint",
            expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="flex flex-col gap-[15px] border-t border-white/8 px-[15px] pb-[43px] pt-[13px]">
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
              {(call.result !== undefined || running) && (
                <CodeBlock label={text.result} value={call.result} labels={text} pending={call.result === undefined} tall onCodeCopy={() => onCodeCopy?.(call.id, "result", call)} />
              )}
            </div>
          </div>
        </div>
      )}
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
    <div {...props} className={cn("relative flex w-full flex-col", className)}>
      <span role="status" className="absolute size-px overflow-hidden whitespace-nowrap text-[14.04px] leading-[21.5px] text-white/90 [clip-path:inset(50%)]">
        {anyRunning ? runningLabel : text.used(calls.length)}
      </span>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className="-ml-[6.5px] flex h-[34.5px] w-fit items-center rounded-[8.5px] pl-[7px] pr-[11px] text-[14.04px] leading-[21.5px] transition-colors duration-160 ease-[ease] hover:bg-white/4"
      >
        <span aria-hidden className="mr-[9px] flex">
          {calls.map((c, i) => (
            <span
              key={c.id}
              className={cn(
                "flex size-6 animate-[ui-pop_0.42s_var(--ease-out-quint)_both] items-center justify-center rounded-[6.5px] bg-surface text-white/50 ring-card [--pop-from:0.6] [&_svg]:size-[13px]",
                i > 0 && "-ml-[4.5px]",
              )}
            >
              {c.icon}
            </span>
          ))}
        </span>
        <span className="flex animate-[ui-in_0.36s_var(--ease-out-quint)_backwards] items-center [--in-blur:2px] [--in-y:3px]">
          {anyRunning ? (
            <span className="font-medium text-muted">{runningLabel}</span>
          ) : (
            <span className="font-medium text-fg">{text.used(calls.length)}</span>
          )}
          {!anyRunning && failed > 0 && <span className="ml-1.5 text-[#f0796c]">{text.failedCount(failed)}</span>}
          <span className="ml-1.5 tabular-nums text-subtle">· {formatDuration(total)}</span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn("ml-[9px] size-[13px] stroke-2 text-white/90 transition-transform duration-[360ms] ease-out-quint", open && "[transform:rotate(180deg)]")}
        />
      </button>
      <div
        id={listId}
        inert={!open}
        className={cn("grid [transition:grid-template-rows_0.38s_var(--ease-out-quint),opacity_0.24s_ease]", open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-col gap-[9px] pb-[2px] pt-[6.5px]">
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
        </div>
      </div>
    </div>
  );
}
