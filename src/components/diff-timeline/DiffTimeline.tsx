import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export interface DiffEdit {
  /** File path; the last segment is emphasised. */
  file: string;
  /** Second of the run at which the edit starts. */
  at: number;
  /** How long the edit takes to land, seconds. */
  duration?: number;
  /** Lines added. */
  added: number;
  /** Lines removed. */
  removed: number;
  /** Changed lines shown in the tooltip, each starting with `+` or `-`. */
  hunk?: string[];
}

/** Every piece of UI text, so the chart can be translated. The status line before the first edit is `emptyLabel`. */
export interface DiffTimelineLabels {
  /** Accessible name of the card; `title` is the card title. */
  timeline: (title: string) => string;
  /** Prefix of the status line while a file is being edited. */
  editing: string;
  /** Status line once the last edit has landed. */
  done: (edits: number, time: string) => string;
  /** Header counter, e.g. "across 3 files". */
  acrossFiles: (files: number) => string;
  /** Accessible name of the interactive chart, including how to step through it with the keyboard. */
  group: (title: string) => string;
  /** Accessible name of the chart image; `time` is the formatted playhead (e.g. `1:20`). */
  chart: (added: number, removed: number, time: string) => string;
  /** Accessible name of the per-file list. */
  filesChanged: string;
  /** Legend entry of the added line. */
  added: string;
  /** Legend entry of the removed line. */
  removed: string;
  /** Legend entry of the net line. */
  net: string;
  /** Shown instead of the counts of a file without line changes. */
  binary: string;
  /** Accessible name of the changed lines in the tooltip. */
  changedLines: string;
}

export interface DiffTimelineProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Who is editing. */
  title: string;
  /** Muted suffix after the title, e.g. "PR #214". */
  subtitle?: string;
  /** Glyph before the title; the pixel grid that pulses while the run plays when omitted. */
  icon?: ReactNode;
  /** Edits in chronological order. */
  edits: DiffEdit[];
  /** Length of the time axis, seconds. */
  duration?: number;
  /** Top of the line-count axis. */
  yMax?: number;
  /** Controlled playhead, seconds. */
  time?: number;
  /** Playhead at mount when uncontrolled. */
  defaultTime?: number;
  /** Advance the playhead automatically. */
  autoPlay?: boolean;
  /** Run seconds per real second. */
  speed?: number;
  /** Real seconds before the playhead starts moving. */
  startDelay?: number;
  /** Status line shown before the first edit. */
  emptyLabel?: string;
  /** Called as the playhead moves (about 60 times a second while playing). */
  onTimeChange?: (time: number) => void;
  /** Called once the playhead reaches the end of the last edit. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<DiffTimelineLabels>;
}

const defaultLabels: DiffTimelineLabels = {
  timeline: (title) => `${title} diff timeline`,
  editing: "Editing",
  done: (n, time) => `Done · ${n} ${n === 1 ? "edit" : "edits"} in ${time}`,
  acrossFiles: (n) => `across ${n} ${n === 1 ? "file" : "files"}`,
  group: (title) => `${title} – lines added and removed over time; use the arrow keys to step through the edits`,
  chart: (added, removed, time) => `${added} lines added and ${removed} removed after ${time}`,
  filesChanged: "Files changed",
  added: "Added",
  removed: "Removed",
  net: "Net",
  binary: "binary",
  changedLines: "Changed lines",
};

const PW = 524;
const PH = 156;
const PX_PER_LINE = 2.6;
const ROW = 30;
const GREEN = "#7dcf9f";
const RED = "#ff6b5f";
const QUINT = "cubic-bezier(0.22,1,0.36,1)";

const smooth = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p));
const len = (e: DiffEdit) => e.duration ?? 8;
const prog = (e: DiffEdit, t: number) => smooth((t - e.at) / len(e));
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const isImage = (file: string) => /\.(png|jpe?g|gif|webp|svg|ico)$/i.test(file);

function Path({ path, className }: { path: string; className?: string }) {
  const i = path.lastIndexOf("/") + 1;
  return (
    <span className={className}>
      <span className="text-faint">{path.slice(0, i)}</span>
      <span className="text-fg">{path.slice(i)}</span>
    </span>
  );
}

function FileGlyph({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 shrink-0" aria-hidden>
      <path d="M3 1h5.2L11.5 4.3V12a1 1 0 0 1-1 1h-7.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1Z" fill={color} fillOpacity=".78" />
      <path d="M4.5 7h5M4.5 9.5h3" stroke="#fff" strokeOpacity=".55" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

const X_PIXELS = [0, 2, 4, 6, 8];

function PixelGrid({ playing }: { playing: boolean }) {
  return (
    <span className="grid size-3 shrink-0 grid-cols-3 gap-[1.5px]" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn("rounded-[1px] bg-[#4d8dff]/85 transition-opacity duration-[90ms] ease-out", playing && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
          style={playing ? { animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.12}s` } : { opacity: X_PIXELS.includes(i) ? 1 : 0 }}
        />
      ))}
    </span>
  );
}

/**
 * Lines added and removed by an agent over the course of a run, with a per-file breakdown
 * that fills in as the playhead passes each edit. Hover or focus the chart to read any edit,
 * click it to jump to the end of the run.
 */
export function DiffTimeline({
  title,
  subtitle,
  icon,
  edits,
  duration = 240,
  yMax = 400,
  time,
  defaultTime = 0,
  autoPlay = true,
  speed = 17.86,
  startDelay = 0.92,
  emptyLabel = "Waiting for the first edit…",
  onTimeChange,
  onComplete,
  labels: labelOverrides,
  className,
  ...rest
}: DiffTimelineProps) {
  const l = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const gid = useId();
  const fit = useFitScale<HTMLElement>(580);
  const end = Math.min(duration, edits.reduce((m, e) => Math.max(m, e.at + len(e)), 0));
  const [inner, setInner] = useControllableState({
    value: time,
    defaultValue: reduce && autoPlay ? end : defaultTime,
    onChange: onTimeChange,
  });
  const [halted, setHalted] = useState(false);
  const [probe, setProbe] = useState<number | null>(null);
  const t = Math.min(end, inner);
  const done = t >= end && edits.length > 0;
  const cb = useRef({ onComplete });
  cb.current = { onComplete };
  const lastProbed = useRef<DiffEdit>(undefined);

  useEffect(() => {
    if (!autoPlay || time !== undefined || reduce || halted) return;
    let raf = 0;
    let first = -1;
    const tick = (now: number) => {
      if (first < 0) first = now;
      const cur = Math.min(end, Math.max(defaultTime, defaultTime + ((now - first) / 1000 - startDelay) * speed));
      setInner(cur);
      if (cur < end) raf = requestAnimationFrame(tick);
      else cb.current.onComplete?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoPlay, time, reduce, halted, end, speed, startDelay, defaultTime, setInner]);

  const x = (s: number) => (s / duration) * PW;
  const y = (v: number) => PH - (Math.min(v, yMax) / yMax) * PH;
  const at = (s: number) => {
    let a = 0;
    let r = 0;
    for (const e of edits) {
      const p = prog(e, s);
      a += e.added * p;
      r += e.removed * p;
    }
    return { s, a, r };
  };

  const series = useMemo(() => {
    const pts: { s: number; a: number; r: number }[] = [];
    const step = duration / 240;
    for (let s = 0; s < t; s += step) pts.push(at(s));
    pts.push(at(t));
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edits, t, duration]);

  const last = series[series.length - 1];
  const line = (f: (p: (typeof series)[number]) => number) => series.map((p, i) => `${i ? "L" : "M"}${x(p.s).toFixed(1)} ${y(f(p)).toFixed(1)}`).join("");
  const area = (f: (p: (typeof series)[number]) => number) => `${line(f)}L${x(last.s).toFixed(1)} ${PH}L0 ${PH}Z`;

  const started = edits.filter((e) => e.at <= t);
  const files = [...new Set(started.map((e) => e.file))];
  const current = started[started.length - 1];
  const added = started.reduce((n, e) => n + e.added, 0);
  const removed = started.reduce((n, e) => n + e.removed, 0);
  const ticks = Array.from({ length: Math.round(yMax / 100) + 1 }, (_, i) => yMax - i * 100);
  const xticks = Array.from({ length: Math.floor(duration / 60) + 1 }, (_, i) => i * 60);

  const ps = probe === null ? null : Math.min(probe, end);
  const probeIdx = ps === null ? -1 : started.reduce((k, e, i) => (e.at <= ps ? i : k), -1);
  const probed = probeIdx >= 0 ? started[probeIdx] : undefined;
  const pAt = ps === null ? last : at(ps);
  const cx = ps === null ? x(t) : x(ps);
  if (probed) lastProbed.current = probed;
  const shown = probed ?? lastProbed.current ?? edits[0];
  const rowIndex = current && !done ? files.indexOf(current.file) : -1;

  const seek = (e: MouseEvent<HTMLDivElement>, limit = t) => {
    const r = e.currentTarget.getBoundingClientRect();
    setProbe(Math.min(limit, Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duration));
  };
  const finish = () => {
    if (done) return;
    setHalted(true);
    setInner(end);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      finish();
    } else if (e.key === "Escape") setProbe(null);
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      if (!started.length) return;
      const next =
        e.key === "Home" ? 0 : e.key === "End" ? started.length - 1 : Math.max(0, Math.min(started.length - 1, (probeIdx < 0 ? started.length - 1 : probeIdx) + (e.key === "ArrowRight" ? 1 : -1)));
      setProbe(started[next].at);
    }
  };

  let cumA = 0;
  let cumR = 0;
  if (shown) {
    for (const e of edits.slice(0, edits.indexOf(shown) + 1)) {
      cumA += e.added;
      cumR += e.removed;
    }
  }

  return (
    <section
      {...rest}
      ref={fit.ref}
      style={{ ...rest.style, ...fit.style }}
      aria-label={l.timeline(title)}
      className={cn("flex h-[32rem] w-[36.25rem] flex-col rounded-[10px] bg-surface text-xs tabular-nums ring-card", className)}
    >
      <header className="flex items-center gap-3 pt-[15px] pr-4 pl-[18px]">
        {icon ? <span className="grid size-3 shrink-0 place-items-center text-accent [&_svg]:size-3">{icon}</span> : <PixelGrid playing={!done && !reduce} />}
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] leading-4 font-medium text-fg">
            {title}
            {subtitle && <span className="font-normal text-muted"> · {subtitle}</span>}
          </h3>
          <p className="mt-px truncate text-xs leading-[15px] text-muted" aria-live="polite">
            {done ? (
              l.done(edits.length, fmt(end))
            ) : current ? (
              <>
                {l.editing} <Path path={current.file} />
              </>
            ) : (
              emptyLabel
            )}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-[5px] bg-[#7dcf9f]/14 px-1.5 text-xs leading-5 font-medium text-[#7dcf9f]">+{added}</span>
          <span className="rounded-[5px] bg-[#ff6b5f]/14 px-1.5 text-xs leading-5 font-medium text-[#ff8a7a]">−{removed}</span>
          <span className="ml-0.5 text-xs text-muted">{l.acrossFiles(files.length)}</span>
        </div>
      </header>

      <div
        role="group"
        tabIndex={0}
        aria-label={l.group(title)}
        className="relative mt-[23px] ml-10 h-[180px] shrink-0 cursor-crosshair outline-none focus-visible:ring-1 focus-visible:ring-white/20"
        style={{ width: PW }}
        onPointerMove={seek}
        onPointerLeave={() => setProbe(null)}
        onFocus={() => setProbe((p) => p ?? t)}
        onBlur={() => setProbe(null)}
        onClick={(e) => {
          seek(e, end);
          finish();
        }}
        onKeyDown={onKey}
      >
        {ticks.map((v) => (
          <span key={v} className="absolute right-full mr-2.5 -translate-y-1/2 text-[11px] leading-3.5 text-faint" style={{ top: y(v) }}>
            {v}
          </span>
        ))}
        {xticks.map((s, i) => (
          <span
            key={s}
            className={cn("absolute top-[163px] text-[11px] leading-3.5 text-faint", i === 0 ? "" : i === xticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2")}
            style={{ left: x(s) }}
          >
            {fmt(s)}
          </span>
        ))}
        <svg width={PW} height={PH} className="overflow-visible" fill="none" role="img" aria-label={l.chart(Math.round(last.a), Math.round(last.r), fmt(t))}>
          <defs>
            <linearGradient id={`${gid}a`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={GREEN} stopOpacity=".22" />
              <stop offset="1" stopColor={GREEN} stopOpacity=".03" />
            </linearGradient>
            <linearGradient id={`${gid}r`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={RED} stopOpacity=".25" />
              <stop offset="1" stopColor={RED} stopOpacity=".03" />
            </linearGradient>
          </defs>
          {ticks.slice(0, -1).map((v) => (
            <line key={v} x1={0} x2={PW} y1={y(v)} y2={y(v)} stroke="rgb(255 255 255 / 0.13)" strokeDasharray="2 3" />
          ))}
          <line x1={0} x2={PW} y1={PH} y2={PH} stroke="rgb(255 255 255 / 0.2)" />
          {
            <>
              <line x1={cx} x2={cx} y1={0} y2={PH} stroke="rgb(255 255 255 / 0.2)" strokeDasharray="2 3" />
              <path d={area((p) => p.a)} fill={`url(#${gid}a)`} />
              <path d={area((p) => p.r)} fill={`url(#${gid}r)`} />
              <path d={line((p) => p.a - p.r)} stroke="rgb(255 255 255 / 0.3)" strokeDasharray="4 3" />
              <path d={line((p) => p.a)} stroke={GREEN} strokeWidth={1.5} strokeLinejoin="round" />
              <path d={line((p) => p.r)} stroke={RED} strokeWidth={1.5} strokeLinejoin="round" />
            </>
          }
        </svg>
        {
          <>
            <span className="absolute size-[5px] rounded-[50px] bg-white/30 [box-shadow:0_0_0_1.5px_#1c1c1e]" style={{ left: cx - 2.5, top: y(pAt.a - pAt.r) - 2.5 }} />
            <span className="absolute size-1.5 rounded-[50px] bg-[#ff6b5f] [box-shadow:0_0_0_1.5px_#1c1c1e]" style={{ left: cx - 3, top: y(pAt.r) - 3 }} />
            <span className="absolute size-1.5 rounded-[50px] bg-[#7dcf9f] [box-shadow:0_0_0_1.5px_#1c1c1e]" style={{ left: cx - 3, top: y(pAt.a) - 3 }} />
          </>
        }
        {shown && (
          <div
            aria-hidden={!probed}
            className={cn(
              "pointer-events-none absolute -top-2.5 z-10 w-[236px] rounded-[10px] bg-[#1f1f22] px-2.5 pt-2 pb-2.5 shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_32px_-8px_rgb(0_0_0/0.6)] transition-[opacity,transform] [transition-duration:140ms,180ms] [transition-timing-function:ease,cubic-bezier(0.22,1,0.36,1)]",
              probed ? "opacity-100 [transform:none]" : "opacity-0 [transform:scale(0.98)]",
            )}
            style={{ left: cx + 14 + 236 > PW ? cx - 14 - 236 : cx + 14 }}
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 text-xs leading-[18px]">
              <Path path={shown.file} className="truncate" />
              <span className="shrink-0 text-muted">{fmt(shown.at)}</span>
            </div>
            <div className="mt-0 border-t border-white/10 pt-1.5">
            {[
              { label: l.added, total: cumA, delta: `+${shown.added}`, color: GREEN, text: "text-[#7dcf9f]" },
              { label: l.removed, total: cumR, delta: `−${shown.removed}`, color: RED, text: "text-[#ff8a7a]" },
            ].map((m, i) => (
              <div key={m.label} className={cn("border-l-2 pl-[7px] text-xs leading-[18px]", i && "mt-1")} style={{ borderColor: m.color }}>
                <div className="text-muted">{m.label}</div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[13px] font-medium text-fg">{m.total}</span>
                  <span className={cn("font-medium", m.text)}>{m.delta}</span>
                </div>
              </div>
            ))}
            </div>
            {shown.hunk && shown.hunk.length > 0 && (
              <div role="group" aria-label={l.changedLines} className="mt-2 overflow-hidden rounded-[5px] bg-white/4 font-mono text-[10.5px] leading-[18px] whitespace-pre text-fg ring-inset">
                {shown.hunk.map((h, i) => (
                  <div key={i} className={cn("flex gap-1 overflow-hidden px-2", h.startsWith("-") ? "bg-[#ff6b5f]/15" : "bg-[#7dcf9f]/15")}>
                    <span className={h.startsWith("-") ? "text-[#ff8a7a]" : "text-[#7dcf9f]"}>{h[0] === "-" ? "−" : "+"}</span>
                    <span className="truncate">{h.slice(1).replace(/^ /, "")}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <ul className="relative mx-2 mt-2 flex-1 list-none p-0" aria-label={l.filesChanged}>
        {rowIndex >= 0 && (
          <span
            aria-hidden
            className="absolute top-0 left-0 h-[30px] w-full animate-[ui-fade_0.3s_ease_both] rounded-[7px] bg-white/4 transition-transform duration-[420ms] ease-out-quint"
            style={{ transform: `translateY(${rowIndex * ROW}px)` }}
          />
        )}
        {files.map((file) => {
          const mine = started.filter((e) => e.file === file);
          const a = mine.reduce((n, e) => n + e.added, 0);
          const r = mine.reduce((n, e) => n + e.removed, 0);
          const binary = a === 0 && r === 0;
          const dim = probed !== undefined && file !== probed.file;
          return (
            <li
              key={file}
              className={cn(
                "relative flex h-[30px] animate-[ui-in_0.52s_cubic-bezier(0.22,1,0.36,1)_both] items-center pr-2 pl-[9px] transition-opacity [--in-blur:4px] [--in-y:6px] motion-reduce:animate-none",
                dim && "opacity-45",
              )}
            >
              <FileGlyph color={isImage(file) ? "#d6619a" : "#4fb0fe"} />
              <Path path={file} className="ml-[9px] w-[221.5px] shrink-0 truncate text-[12.5px]" />
              {binary ? (
                <span className="flex flex-1" aria-hidden>
                  <span className="flex origin-left animate-[ui-diff-timeline-grow_0.7s_cubic-bezier(0.22,1,0.36,1)_both]">
                    <i className="size-1.5 animate-[ui-fade_0.4s_ease_both] rounded-[2px] bg-white/30" />
                  </span>
                </span>
              ) : (
                <span className="flex flex-1" aria-hidden>
                  <span key={mine.length} className="flex origin-left animate-[ui-diff-timeline-grow_0.7s_cubic-bezier(0.22,1,0.36,1)_both]">
                  {mine.map((e, i) => (
                    <span key={i} className="mr-0.5 flex h-1.5 animate-[ui-fade_0.6s_cubic-bezier(0.22,1,0.36,1)_both] overflow-hidden rounded-[3px]">
                      <i className={cn("bg-[#7dcf9f]/75", probed === e && "bg-[#7dcf9f]")} style={{ width: e.added * PX_PER_LINE }} />
                      <i className={cn("bg-[#ff6b5f]/75", probed === e && "bg-[#ff6b5f]")} style={{ width: e.removed * PX_PER_LINE }} />
                    </span>
                  ))}
                  </span>
                </span>
              )}
              {binary ? (
                <span className="text-xs text-faint">{l.binary}</span>
              ) : (
                <span className="flex gap-1.5 text-xs font-medium">
                  <span className="text-[#7dcf9f]">+{a}</span>
                  <span className={r > 0 ? "text-[#ff8a7a]" : "text-faint"}>−{r}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <footer className="flex h-11 shrink-0 items-center gap-[17px] pl-[17px] text-xs text-muted">
        <span className="flex items-center gap-[5px] before:block before:h-0.5 before:w-3 before:rounded-full before:bg-[#7dcf9f]">{l.added}</span>
        <span className="flex items-center gap-[5px] before:block before:h-0.5 before:w-3 before:rounded-full before:bg-[#ff6b5f]">{l.removed}</span>
        <span className="flex items-center gap-[5px] before:block before:h-px before:w-3 before:border-t before:border-dashed before:border-white/45">
          {l.net} <b className="ml-px font-medium text-fg">{added - removed >= 0 ? "+" : "−"}{Math.abs(added - removed)}</b>
        </span>
      </footer>
      <style href="ui-diff-timeline-grow" precedence="default">{"@keyframes ui-diff-timeline-grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}"}</style>
    </section>
  );
}
