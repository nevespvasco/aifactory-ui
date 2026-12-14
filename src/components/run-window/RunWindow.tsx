import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowRight, CalendarMinus2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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

export interface RunWindowLabels {
  /** Accessible name of the whole window, `(start, end)`. */
  move: (start: string, end: string) => string;
  /** Accessible name of the start handle. */
  start: string;
  /** Accessible name of the end handle. */
  end: string;
  /** Countdown before the window, `(duration)`. */
  startsIn: (duration: string) => string;
  /** Text while the window is running, `(duration left)`. */
  running: (left: string) => string;
  /** Text after the window. */
  finished: string;
}

const DEFAULT_LABELS: RunWindowLabels = {
  move: (start, end) => `Move the window, ${start} to ${end}`,
  start: "Start",
  end: "End",
  startsIn: (d) => `Starts in ${d}`,
  running: (left) => `Running · ${left} left`,
  finished: "Finished",
};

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
  /** Controlled window ("HH:MM"). Without it the window follows `window` until the user drags or nudges it. */
  windowRange?: { start: string; end: string };
  /** Called when the window is moved or resized by dragging a handle or with the arrow keys. */
  onWindowChange?: (range: { start: string; end: string }) => void;
  /** Minutes the window snaps to while it is moved. */
  snapMinutes?: number;
  /** Seconds the auto-played clock advances at a time (the cursor and the countdown move in steps). */
  clockStepSeconds?: number;
  /** Translatable texts. */
  labels?: Partial<RunWindowLabels>;
  /** Fades the status line in on mount (it always fades in when the run starts or finishes). */
  entrance?: boolean;
  className?: string;
}

const toSec = (t: string) => {
  const [h = 0, m = 0, s = 0] = t.split(":").map(Number);
  return h * 3600 + m * 60 + s;
};
const fmtTime = (sec: number) => {
  const m = Math.round(sec / 60);
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const fmtDur = (sec: number, round: (n: number) => number = Math.round) => {
  const m = round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
};

function PixelGrid({ live }: { live?: boolean }) {
  return (
    <span aria-hidden className="grid size-[9.5px] grid-cols-3 gap-px">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={cn("size-[2.5px] rounded-[0.5px] bg-white light:bg-[#fff]", live && "animate-pulse-soft")}
          style={live ? { animationDelay: `${-((i * 7) % 9) * 0.18}s`, animationDuration: "1.1s" } : undefined}
        />
      ))}
    </span>
  );
}

/** A scheduled run on a time ruler: the cursor shows now, the block shows when the agent is booked. The block can be dragged, resized and nudged with the arrow keys. */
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
  windowRange,
  onWindowChange,
  snapMinutes = 5,
  clockStepSeconds = 0,
  labels: labelsProp,
  entrance = false,
  className,
}: RunWindowProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!autoPlay || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    const timer = setInterval(() => setElapsed(((performance.now() - start) / 1000) * timeScale), 16);
    return () => clearInterval(timer);
  }, [autoPlay, timeScale, now]);

  const [custom, setCustom] = useControllableState<{ start: string; end: string } | null>({
    value: windowRange,
    defaultValue: null,
    onChange: (v) => v && onWindowChange?.(v),
  });
  const rulerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "move" | "start" | "end"; x: number; w0: number; w1: number } | null>(null);

  const r0 = toSec(rangeStart);
  const r1 = toSec(rangeEnd);
  const w0 = toSec(custom?.start ?? slot.start);
  const w1 = toSec(custom?.end ?? slot.end);
  const stepped = clockStepSeconds > 0 ? Math.floor(elapsed / clockStepSeconds) * clockStepSeconds : elapsed;
  const cur = Math.min(r1, toSec(now) + (autoPlay ? stepped : 0));
  const pct = (t: number) => ((t - r0) / (r1 - r0)) * 100;

  const snap = Math.max(1, snapMinutes) * 60;
  const minLen = snap;
  const commit = (a: number, b: number) => {
    if (a === w0 && b === w1) return;
    setCustom({ start: fmtTime(a), end: fmtTime(b) });
  };
  const place = (mode: "move" | "start" | "end", a: number, b: number) => {
    const q = (t: number) => Math.round(t / snap) * snap;
    if (mode === "move") {
      const len = b - a;
      const s = Math.min(r1 - len, Math.max(r0, q(a)));
      commit(s, s + len);
    } else if (mode === "start") commit(Math.min(b - minLen, Math.max(r0, q(a))), b);
    else commit(a, Math.max(a + minLen, Math.min(r1, q(b))));
  };
  const onDown = (mode: "move" | "start" | "end") => (e: PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    drag.current = { mode, x: e.clientX, w0, w1 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    const box = rulerRef.current?.getBoundingClientRect();
    if (!d || !box || !box.width) return;
    const dt = ((e.clientX - d.x) / box.width) * (r1 - r0);
    place(d.mode, d.mode === "end" ? d.w0 : d.w0 + dt, d.mode === "start" ? d.w1 : d.w1 + dt);
  };
  const onUp = (e: PointerEvent<HTMLElement>) => {
    drag.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };
  const onKey = (mode: "move" | "start" | "end") => (e: KeyboardEvent<HTMLElement>) => {
    e.stopPropagation();
    const dir = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const dt = dir * snap;
    place(mode, mode === "end" ? w0 : w0 + dt, mode === "start" ? w1 : w1 + dt);
  };

  const state = cur < w0 ? "upcoming" : cur < w1 ? "running" : "finished";
  const ticks: number[] = [];
  for (let t = r0; t <= r1 + 1; t += tickMinutes * 60) ticks.push(t);

  const edge = [
    { t: r0, text: rangeStart, strong: false, align: "left" as const },
    { t: w0, text: fmtTime(w0), strong: true, align: "center" as const },
    { t: w1, text: fmtTime(w1), strong: true, align: "center" as const },
    { t: r1, text: rangeEnd, strong: false, align: "right" as const },
  ].filter((l, i, a) => a.findIndex((x) => x.t === l.t) === i || l.strong);

  const status =
    state === "upcoming"
      ? labels.startsIn(fmtDur(w0 - cur, Math.ceil))
      : state === "running"
        ? labels.running(fmtDur(w1 - cur, Math.ceil))
        : labels.finished;

  const firstState = useRef(state);
  const animateStatus = entrance || firstState.current !== state;

  return (
    <section className={cn("@container w-[31.25rem] max-w-full rounded-xl bg-white/2 p-0.5 ring-inset-soft", className)}>
      <header className="flex h-12 items-center gap-2.5 pl-3 pr-2.5">
        <span className="flex size-7 items-center justify-center rounded-[8px] bg-card text-[#ff6b5f] ring-card [&_svg]:size-4">
          {icon ?? <CalendarMinus2 />}
        </span>
        <h3 className="m-0 flex-1 truncate text-[14px]/[17px] font-medium text-white">{title}</h3>
        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            className="group inline-flex h-7 items-center gap-1.5 rounded-[6px] bg-card pl-2.5 pr-2 text-[13px]/4 font-medium text-white ring-card transition-colors duration-160 hover:bg-white/4"
          >
            {openLabel}
            <ArrowRight className="size-3.5 text-subtle transition-[transform] duration-200 ease-grow group-hover:[transform:translateX(2px)]" strokeWidth={1.5} />
          </button>
        )}
      </header>
      <div className="rounded-[10px] bg-card px-[18px] pb-7 pt-[27px] ring-card">
        <div className="relative h-3.5 text-[11px]/[14px] tabular-nums">
          {edge.map((l) => (
            <span
              key={`${l.t}-${l.align}`}
              className={cn(
                "absolute top-0 after:absolute after:top-[calc(100%+3px)] after:h-[5px] after:w-px after:content-['']",
                l.strong ? "font-medium text-fg after:bg-white/90" : "text-subtle after:bg-white/28",
                l.align === "left" && "after:left-0",
                l.align === "center" && "-translate-x-1/2 after:left-1/2",
                l.align === "right" && "-translate-x-full after:right-0",
              )}
              style={{ left: `${pct(l.t)}%` }}
            >
              {l.text}
            </span>
          ))}
        </div>
        <div
          ref={rulerRef}
          className="relative mt-5 h-[34px] before:absolute before:inset-x-0 before:-inset-y-0.5 before:bg-white/4 before:content-[''] before:[mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]"
        >
          {ticks.map((t) => (
            <span
              key={t}
              aria-hidden
              className={cn("absolute top-1/2 w-px -translate-y-1/2 bg-white/14 light:bg-[rgb(0_0_0/0.1)]", t % 3600 === 0 ? "h-[18px]" : "h-3")}
              style={{ left: `${pct(t)}%` }}
            />
          ))}
          <div className="absolute inset-y-0" style={{ left: `${pct(w0)}%`, width: `${pct(w1) - pct(w0)}%` }}>
            <span
              className="absolute inset-0 flex items-center gap-2 overflow-hidden rounded-[7px] pl-[15.5px] pr-2 shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.06),0_4px_14px_-6px_rgb(242_90_78/0.7)]"
              style={{ background: "linear-gradient(90deg,#e2449c 0%,#ec5670 55%,#f2614a 100%)" }}
            >
              {slot.icon ?? <PixelGrid live={state === "running"} />}
              <span className="flex-1 truncate text-[12px]/[15px] font-medium text-white light:text-[#fff]">{slot.label}</span>
            </span>
            <div
              role="slider"
              tabIndex={0}
              aria-label={labels.move(fmtTime(w0), fmtTime(w1))}
              aria-valuemin={r0}
              aria-valuemax={r1}
              aria-valuenow={w0}
              aria-valuetext={`${fmtTime(w0)} - ${fmtTime(w1)}`}
              onPointerDown={onDown("move")}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onKeyDown={onKey("move")}
              className="absolute inset-0 cursor-grab touch-none rounded-[7px] outline-none focus-visible:outline-2 focus-visible:outline-white/40 active:cursor-grabbing"
            />
            <span
              role="slider"
              tabIndex={0}
              aria-label={labels.start}
              aria-valuemin={r0}
              aria-valuemax={w1}
              aria-valuenow={w0}
              aria-valuetext={fmtTime(w0)}
              onPointerDown={onDown("start")}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onKeyDown={onKey("start")}
              className="absolute inset-y-1 left-0.5 w-3.5 cursor-ew-resize touch-none rounded-md outline-none focus-visible:outline-2 focus-visible:outline-white/60"
            />
            <span
              role="slider"
              tabIndex={0}
              aria-label={labels.end}
              aria-valuemin={w0}
              aria-valuemax={r1}
              aria-valuenow={w1}
              aria-valuetext={fmtTime(w1)}
              onPointerDown={onDown("end")}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onKeyDown={onKey("end")}
              className="absolute inset-y-1 right-0.5 w-3.5 cursor-ew-resize touch-none rounded-md outline-none after:absolute after:left-1/2 after:top-1/2 after:h-4 after:w-[3px] after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:bg-white after:shadow-[0_0_0_0.5px_rgb(0_0_0/0.12)] after:content-[''] light:after:bg-[#fff] focus-visible:outline-2 focus-visible:outline-white/60"
            />
          </div>
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 h-[46px] w-[1.5px] -translate-x-1/2 -translate-y-1/2 rounded-[1px] bg-white/90"
            style={{ left: `${Math.max(0, pct(cur))}%` }}
          />
        </div>
        <div className="mt-3 flex h-[15px] items-start justify-between text-[12px]/[15px]">
          <p className="m-0 text-white/90">
            {task}
            {task != null && <span className="text-white/50 light:text-black/60">{" · "}</span>}
            <span className="text-subtle tabular-nums">{fmtDur(w1 - w0)}</span>
          </p>
          <p
            key={state}
            aria-live="off"
            className={cn("m-0 text-[12px]/4 text-subtle tabular-nums [--in-y:2px]", animateStatus && "animate-[ui-in_0.22s_cubic-bezier(0.32,0.72,0.24,1)_both]")}
          >
            {status}
          </p>
        </div>
      </div>
    </section>
  );
}
