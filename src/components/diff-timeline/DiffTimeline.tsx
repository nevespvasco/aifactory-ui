import { useEffect, useId, useMemo, useRef, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { FileText } from "lucide-react";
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
}

/** Every piece of UI text, so the chart can be translated. The status line before the first edit is `emptyLabel`. */
export interface DiffTimelineLabels {
  /** Accessible name of the card; `title` is the card title. */
  timeline: (title: string) => string;
  /** Prefix of the status line while a file is being edited. */
  editing: string;
  /** Header counter, e.g. "across 3 files". */
  acrossFiles: (files: number) => string;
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
}

export interface DiffTimelineProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Who is editing. */
  title: string;
  /** Muted suffix after the title, e.g. "PR #214". */
  subtitle?: string;
  /** Glyph before the title. */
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
  /** Status line shown before the first edit. */
  emptyLabel?: string;
  /** Called as the playhead moves (about 60 times a second while playing). */
  onTimeChange?: (time: number) => void;
  /** Called once the playhead reaches the end of the axis. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<DiffTimelineLabels>;
}

const defaultLabels: DiffTimelineLabels = {
  timeline: (title) => `${title} diff timeline`,
  editing: "Editing",
  acrossFiles: (n) => `across ${n} ${n === 1 ? "file" : "files"}`,
  chart: (added, removed, time) => `${added} lines added and ${removed} removed after ${time}`,
  filesChanged: "Files changed",
  added: "Added",
  removed: "Removed",
  net: "Net",
};

const PW = 524;
const PH = 156;
const PX_PER_LINE = 2.6;

const smooth = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p));
const prog = (e: DiffEdit, t: number) => smooth((t - e.at) / (e.duration ?? 8));
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

function Path({ path, className }: { path: string; className?: string }) {
  const i = path.lastIndexOf("/") + 1;
  return (
    <span className={className}>
      <span className="text-subtle">{path.slice(0, i)}</span>
      <span className="text-fg">{path.slice(i)}</span>
    </span>
  );
}

/**
 * Lines added and removed by an agent over the course of a run, with a per-file breakdown
 * that fills in as the playhead passes each edit.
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
  speed = 15,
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
  const [inner, setInner] = useControllableState({
    value: time,
    defaultValue: reduce && autoPlay ? duration : defaultTime,
    onChange: onTimeChange,
  });
  const t = Math.min(duration, inner);
  const cb = useRef({ onComplete });
  cb.current = { onComplete };

  useEffect(() => {
    if (!autoPlay || time !== undefined || reduce) return;
    let raf = 0;
    let last = -1;
    let cur = defaultTime;
    const tick = (now: number) => {
      if (last >= 0) cur = Math.min(duration, cur + ((now - last) / 1000) * speed);
      last = now;
      setInner(cur);
      if (cur < duration) raf = requestAnimationFrame(tick);
      else cb.current.onComplete?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoPlay, time, reduce, duration, speed, defaultTime, setInner]);

  const x = (s: number) => (s / duration) * PW;
  const y = (v: number) => PH - (Math.min(v, yMax) / yMax) * PH;

  const series = useMemo(() => {
    const pts: { s: number; a: number; r: number }[] = [];
    const step = duration / 240;
    for (let s = 0; s <= t + 1e-6; s += step) {
      let a = 0;
      let r = 0;
      for (const e of edits) {
        const p = prog(e, s);
        a += e.added * p;
        r += e.removed * p;
      }
      pts.push({ s, a, r });
    }
    let a = 0;
    let r = 0;
    for (const e of edits) {
      const p = prog(e, t);
      a += e.added * p;
      r += e.removed * p;
    }
    pts.push({ s: t, a, r });
    return pts;
  }, [edits, t, duration]);

  const end = series[series.length - 1];
  const line = (f: (p: (typeof series)[number]) => number) => series.map((p, i) => `${i ? "L" : "M"}${x(p.s).toFixed(1)} ${y(f(p)).toFixed(1)}`).join("");
  const area = (f: (p: (typeof series)[number]) => number) => `${line(f)}L${x(end.s).toFixed(1)} ${PH}L0 ${PH}Z`;

  const started = edits.filter((e) => e.at <= t);
  const files = [...new Set(started.map((e) => e.file))];
  const current = started[started.length - 1];
  const added = Math.round(end.a);
  const removed = Math.round(end.r);
  const ticks = Array.from({ length: Math.round(yMax / 100) + 1 }, (_, i) => yMax - i * 100);
  const xticks = Array.from({ length: Math.floor(duration / 60) + 1 }, (_, i) => i * 60);

  return (
    <section
      {...rest}
      ref={fit.ref}
      style={{ ...rest.style, ...fit.style }}
      aria-label={l.timeline(title)}
      className={cn("flex h-[32rem] w-[36.25rem] flex-col rounded-2xl border border-line bg-surface shadow-card", className)}
    >
      <header className="flex items-center gap-3 px-[1.0625rem] pt-[0.875rem]">
        {icon && <span className="grid size-3.5 shrink-0 place-items-center text-accent [&_svg]:size-3.5">{icon}</span>}
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[0.8125rem] leading-[1.0625rem] font-medium text-fg">
            {title}
            {subtitle && <span className="font-normal text-muted"> · {subtitle}</span>}
          </h3>
          <p className="truncate text-[0.78125rem] leading-[1.0625rem] text-muted" aria-live="polite">
            {current ? (
              <>
                {l.editing} <Path path={current.file} />
              </>
            ) : (
              emptyLabel
            )}
          </p>
        </div>
        <span className="rounded-sm bg-success-bg px-1.5 text-[0.78125rem] leading-[1.3125rem] font-medium text-success tabular-nums">+{added}</span>
        <span className="-ml-1.5 rounded-sm bg-danger-bg px-1.5 text-[0.78125rem] leading-[1.3125rem] font-medium text-danger tabular-nums">−{removed}</span>
        <span className="-ml-1 text-[0.78125rem] text-muted">
          {l.acrossFiles(files.length)}
        </span>
      </header>

      <div className="relative mt-[1.375rem] ml-[2.5rem] h-[11.6875rem]" style={{ width: PW }}>
        {ticks.map((v) => (
          <span key={v} className="absolute right-full mr-2.5 -translate-y-1/2 text-xs text-subtle tabular-nums" style={{ top: y(v) }}>
            {v}
          </span>
        ))}
        {xticks.map((s, i) => (
          <span
            key={s}
            className={cn(
              "absolute top-[10.125rem] text-xs text-subtle tabular-nums",
              i === 0 ? "" : i === xticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
            )}
            style={{ left: x(s) }}
          >
            {fmt(s)}
          </span>
        ))}
        <svg
          width={PW}
          height={PH}
          className="overflow-visible"
          fill="none"
          role="img"
          aria-label={l.chart(added, removed, fmt(t))}
        >
          <defs>
            <linearGradient id={`${gid}a`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7fcf9b" stopOpacity=".22" />
              <stop offset="1" stopColor="#7fcf9b" stopOpacity=".03" />
            </linearGradient>
            <linearGradient id={`${gid}r`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e8776c" stopOpacity=".25" />
              <stop offset="1" stopColor="#e8776c" stopOpacity=".03" />
            </linearGradient>
          </defs>
          {ticks.slice(0, -1).map((v) => (
            <line key={v} x1={0} x2={PW} y1={y(v)} y2={y(v)} stroke="rgb(255 255 255 / 0.13)" strokeDasharray="2 3" />
          ))}
          <line x1={0} x2={PW} y1={PH} y2={PH} stroke="rgb(255 255 255 / 0.2)" />
          {t > 0 && (
            <>
              <line x1={x(t)} x2={x(t)} y1={0} y2={PH} stroke="rgb(255 255 255 / 0.2)" strokeDasharray="2 3" />
              <path d={area((p) => p.a)} fill={`url(#${gid}a)`} />
              <path d={area((p) => p.r)} fill={`url(#${gid}r)`} />
              <path d={line((p) => p.a - p.r)} stroke="#77777d" strokeDasharray="4 3" />
              <path d={line((p) => p.a)} stroke="#7fcf9b" strokeWidth={1.5} strokeLinejoin="round" />
              <path d={line((p) => p.r)} stroke="#e8776c" strokeWidth={1.5} strokeLinejoin="round" />
              <circle cx={x(t)} cy={y(end.a - end.r)} r={2.5} fill="#77777d" stroke="#1b1b1d" />
            </>
          )}
          <circle cx={x(t)} cy={y(end.r)} r={t > 0 ? 6 : 0} fill="#e8776c" opacity={0.2} />
          <circle cx={x(t)} cy={y(end.a)} r={t > 0 ? 6 : 0} fill="#7fcf9b" opacity={0.2} />
          <circle cx={x(t)} cy={y(end.r)} r={3} fill={t > 0 ? "#e8776c" : "#77777d"} />
          {t > 0 && <circle cx={x(t)} cy={y(end.a)} r={3} fill="#7fcf9b" />}
        </svg>
      </div>

      <ul className="mx-2 flex-1 list-none p-0" aria-label={l.filesChanged}>
        {files.map((file) => {
          const mine = started.filter((e) => e.file === file);
          const a = Math.round(mine.reduce((n, e) => n + e.added * prog(e, t), 0));
          const r = Math.round(mine.reduce((n, e) => n + e.removed * prog(e, t), 0));
          return (
            <motion.li
              key={file}
              initial={reduce ? false : { opacity: 0, y: 6, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.35 }}
              className={cn(
                "flex h-[1.875rem] items-center rounded-md pr-2 pl-[0.6875rem] transition-colors duration-300",
                current?.file === file && "bg-white/[0.045]",
              )}
            >
              <FileText className="size-3 shrink-0 fill-[#2f6fd0] text-[#8ab6f5]" strokeWidth={1.5} aria-hidden />
              <Path path={file} className="ml-[0.5625rem] w-[13.875rem] shrink-0 truncate text-[0.8125rem]" />
              <span className="flex flex-1 gap-0.5" aria-hidden>
                {mine.map((e, i) => {
                  const p = prog(e, t);
                  return (
                    <span key={i} className="flex h-[0.3125rem] overflow-hidden rounded-[0.125rem]">
                      <span className="bg-[#5fa57b]" style={{ width: e.added * p * PX_PER_LINE }} />
                      <span className="bg-[#c9544d]" style={{ width: e.removed * p * PX_PER_LINE }} />
                    </span>
                  );
                })}
              </span>
              <span className="text-[0.8125rem] tabular-nums">
                <span className="text-success">+{a}</span>
                <span className={cn("ml-1.5", r > 0 ? "text-danger" : "text-subtle")}>−{r}</span>
              </span>
            </motion.li>
          );
        })}
      </ul>

      <footer className="flex h-11 items-center gap-4 px-4 text-[0.78125rem] text-muted">
        <span className="flex items-center gap-1.5">
          <i className="h-0.5 w-3 rounded-full bg-success" />
          {l.added}
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-0.5 w-3 rounded-full bg-[#e8776c]" />
          {l.removed}
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-px w-3 bg-subtle" />
          {l.net} <span className="text-fg tabular-nums">{added - removed >= 0 ? "+" : "−"}{Math.abs(added - removed)}</span>
        </span>
      </footer>
    </section>
  );
}
