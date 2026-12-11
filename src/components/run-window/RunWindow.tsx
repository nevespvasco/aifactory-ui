import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, CalendarMinus2 } from "lucide-react";
import { cn } from "@/lib/cn";

export interface RunWindowSlot {
  /** Start of the scheduled window, "HH:MM" (24h). */
  start: string;
  /** End of the scheduled window, "HH:MM" (24h). */
  end: string;
  /** Who runs in the window ("Indexer"). */
  label: ReactNode;
  /** Glyph before the label; defaults to a pixel grid. */
  icon?: ReactNode;
}

export interface RunWindowProps {
  /** Schedule title in the header. */
  title: ReactNode;
  /** Glyph in the header tile. */
  icon?: ReactNode;
  /** Left edge of the visible timeline, "HH:MM". */
  rangeStart: string;
  /** Right edge of the visible timeline, "HH:MM". */
  rangeEnd: string;
  /** The scheduled block. */
  window: RunWindowSlot;
  /** What the run does ("Reindex search"), shown under the timeline next to the duration. */
  task?: ReactNode;
  /** Current time, "HH:MM" (or "HH:MM:SS"). With `autoPlay` this is the starting time. */
  now: string;
  /** Self-running demo: advance the clock so the cursor sweeps into the window. */
  autoPlay?: boolean;
  /** Simulated seconds per real second while auto-playing (the recording runs at roughly 300x). */
  timeScale?: number;
  /** Minutes between tick marks. */
  tickMinutes?: number;
  /** Label of the header action; the button is hidden without `onOpen`. */
  openLabel?: ReactNode;
  /** Called when the header action is pressed. */
  onOpen?: () => void;
  className?: string;
}

const toSec = (t: string) => {
  const [h = 0, m = 0, s = 0] = t.split(":").map(Number);
  return h * 3600 + m * 60 + s;
};
const fmtDur = (sec: number) => {
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
};

function PixelGrid({ live }: { live?: boolean }) {
  return (
    <span aria-hidden className="grid size-[0.625rem] grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={cn("rounded-[0.5px] bg-white", live && "animate-pulse-soft")}
          style={live ? { animationDelay: `${-((i * 7) % 9) * 0.18}s`, animationDuration: "1.1s" } : undefined}
        />
      ))}
    </span>
  );
}

/** A scheduled run on a time ruler: the cursor shows now, the block shows when the agent is booked. */
export function RunWindow({
  title,
  icon,
  rangeStart,
  rangeEnd,
  window: slot,
  task,
  now,
  autoPlay = false,
  timeScale = 1,
  tickMinutes = 15,
  openLabel = "Open",
  onOpen,
  className,
}: RunWindowProps) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!autoPlay || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    const timer = setInterval(() => setElapsed(((performance.now() - start) / 1000) * timeScale), 16);
    return () => clearInterval(timer);
  }, [autoPlay, timeScale, now]);

  const r0 = toSec(rangeStart);
  const r1 = toSec(rangeEnd);
  const w0 = toSec(slot.start);
  const w1 = toSec(slot.end);
  const cur = Math.min(r1, toSec(now) + (autoPlay ? elapsed : 0));
  const pct = (t: number) => ((t - r0) / (r1 - r0)) * 100;

  const state = cur < w0 ? "upcoming" : cur < w1 ? "running" : "finished";
  const done = Math.min(1, Math.max(0, (cur - w0) / (w1 - w0)));
  const ticks: number[] = [];
  for (let t = r0; t <= r1 + 1; t += tickMinutes * 60) ticks.push(t);

  const labels = [
    { t: r0, text: rangeStart, strong: false, align: "left" as const },
    { t: w0, text: slot.start, strong: true, align: "center" as const },
    { t: w1, text: slot.end, strong: true, align: "center" as const },
    { t: r1, text: rangeEnd, strong: false, align: "right" as const },
  ].filter((l, i, a) => a.findIndex((x) => x.t === l.t) === i || l.strong);

  return (
    <section className={cn("@container w-[31.25rem] max-w-full rounded-[0.875rem] border border-line bg-[#232325] p-px shadow-card", className)}>
      <header className="flex h-[3rem] items-center gap-2.5 pl-3 pr-2.5">
        <span className="flex size-7 items-center justify-center rounded-md border border-line bg-surface text-[#f0645a] [&_svg]:size-4">
          {icon ?? <CalendarMinus2 className="!size-[1.0625rem]" strokeWidth={2.25} />}
        </span>
        <h3 className="m-0 flex-1 truncate text-[0.875rem] font-medium text-fg">{title}</h3>
        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            className="group inline-flex h-7 items-center gap-2 rounded-md border border-line bg-surface pl-2.5 pr-2 text-[0.8125rem] font-medium text-fg transition-colors duration-150 hover:bg-raised active:scale-[0.97]"
          >
            {openLabel}
            <ArrowRight className="size-3.5 text-muted transition-transform duration-200 ease-out-quint group-hover:translate-x-0.5" strokeWidth={1.5} />
          </button>
        )}
      </header>
      <div className="rounded-xl border border-line bg-[#1c1c1e] px-[1.0625rem] pb-[1.6875rem] pt-[1.5625rem]">
        {/* time labels */}
        <div className="relative h-[1.5rem] text-[0.6875rem] leading-4 tabular-nums">
          {labels.map((l) => (
            <span
              key={`${l.t}-${l.align}`}
              className={cn(
                "absolute top-0 flex flex-col",
                l.strong ? "font-medium text-fg" : "text-subtle",
                l.align === "center" && "-translate-x-1/2 items-center",
                l.align === "left" && "items-start",
                l.align === "right" && "-translate-x-full items-end",
              )}
              style={{ left: `${pct(l.t)}%` }}
            >
              <time>{l.text}</time>
              <span aria-hidden className={cn("mt-[0.1875rem] h-[0.3125rem] w-px", l.strong ? "bg-fg" : "bg-faint")} />
            </span>
          ))}
        </div>
        {/* ruler */}
        <div
          role="img"
          aria-label={`${typeof slot.label === "string" ? slot.label : "Run"} scheduled ${slot.start} to ${slot.end}`}
          className="relative mt-[0.625rem] h-[2.375rem]"
        >
          <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,#252527_12%,#252527_88%,transparent)]" />
          {ticks.map((t) => (
            <span
              key={t}
              aria-hidden
              className={cn(
                "absolute top-1/2 w-px -translate-x-1/2 -translate-y-1/2 bg-white/[0.13]",
                t % 3600 === 0 || (t - r0) % 7200 === 0 ? "h-[1.0625rem]" : "h-[0.75rem]",
              )}
              style={{ left: `${pct(t)}%` }}
            />
          ))}
          <div
            className="absolute inset-y-[0.125rem] flex items-center gap-2 overflow-hidden rounded-md pl-[0.9375rem] pr-2 shadow-[0_2px_14px_rgb(232_70_120/0.35)]"
            style={{
              left: `${pct(w0)}%`,
              width: `${pct(w1) - pct(w0)}%`,
              background: "linear-gradient(90deg,#e0409c 0%,#ec5670 55%,#f2614a 100%)",
            }}
          >
            {state !== "upcoming" && (
              <span
                aria-hidden
                className="absolute inset-y-0 right-0 bg-[#3a2030]/60 transition-opacity duration-500"
                style={{ left: `${done * 100}%` }}
              />
            )}
            <span className="relative">{slot.icon ?? <PixelGrid live={state === "running"} />}</span>
            <span className="relative flex-1 truncate text-[0.75rem] font-medium text-white">{slot.label}</span>
            <span aria-hidden className="relative h-4 w-[0.1875rem] rounded-full bg-white" />
          </div>
          <span
            aria-hidden
            className="absolute -bottom-1 -top-1 w-[1.5px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_6px_rgb(255_255_255/0.35)]"
            style={{ left: `${Math.max(0, pct(cur))}%` }}
          />
        </div>
        <div className="mt-[0.625rem] flex items-center justify-between text-[0.75rem] leading-4">
          <p className="m-0 text-fg-soft">
            {task}
            {task != null && <span className="px-[0.3125rem] text-faint">·</span>}
            <span className="text-subtle">{fmtDur(w1 - w0)}</span>
          </p>
          <p
            aria-live="off"
            className={cn("m-0 tabular-nums", state === "running" ? "text-[#e85fa3]" : "text-subtle")}
          >
            {state === "upcoming" && `Starts in ${fmtDur(w0 - cur)}`}
            {state === "running" && `Running · ${fmtDur(w1 - cur)} left`}
            {state === "finished" && "Finished"}
          </p>
        </div>
      </div>
    </section>
  );
}
