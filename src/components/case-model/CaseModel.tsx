import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import { Check, Clock, FileText, Flag, Folder, Play, RotateCcw } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export type CaseTaskStatus = "waiting" | "working" | "done" | "skipped";
export type CaseTone = "blue" | "purple" | "pink" | "teal" | "orange";

export interface CaseTab {
  /** Stable id. */
  id: string;
  /** Tab label, e.g. "Claim #4821". */
  label: string;
  /** Colour of the folder tile. */
  tone?: CaseTone;
  /** Stages of this case. Without it the case shows the top-level `stages`. */
  stages?: CaseStage[];
  /** Case file chips of this case. Without it the case shows the top-level `files`. */
  files?: CaseFile[];
}

export interface CaseFile {
  /** Stable id, referenced from `requires`. */
  id: string;
  /** Chip label. */
  label: string;
  /** Seconds into the run at which the file arrives. Omit when present from the start. */
  arrivesAt?: number;
}

export interface CaseTask {
  kind: "task";
  /** Stable id. */
  id: string;
  /** Task title. */
  title: string;
  /** Who performs it (agent, person or service). */
  subtitle?: string;
  /** Icon / avatar / brand mark. A function receives the live status. */
  icon?: ReactNode | ((status: CaseTaskStatus) => ReactNode);
  /** Ids of files, tasks or milestones that must be available before the task starts. */
  requires?: string[];
  /** Seconds the task spends working. */
  duration?: number;
  /** Discretionary task: dashed outline, never starts on its own. */
  optional?: boolean;
  /** Note shown on the right of an optional task, e.g. "Not planned". */
  note?: string;
}

export interface CaseMilestone {
  kind: "milestone";
  /** Stable id. */
  id: string;
  /** Milestone title. */
  title: string;
  /** Ids that must be done for the milestone to be reached. */
  requires?: string[];
}

export type CaseItem = CaseTask | CaseMilestone;

export interface CaseStage {
  /** Stable id. */
  id: string;
  /** Stage label. */
  label: string;
  /** Tasks and milestones, top to bottom. */
  items: CaseItem[];
}

export interface CaseModelLabels {
  waiting: string;
  working: string;
  done: string;
  optional: string;
  pause: string;
  play: string;
  restart: string;
  /** Accessible name of the case tab list. */
  cases: string;
  /** Accessible name of the case file list. */
  caseFiles: string;
  /** Screen-reader suffix of a file or milestone that is not there yet (keep the leading space). */
  pending: string;
  /** Screen-reader suffix of a milestone that was reached (keep the leading space). */
  reached: string;
  /** Words for task statuses in a task's accessible name. */
  taskStatuses: Record<CaseTaskStatus, string>;
  /** Accessible name of a task card; `status` is already translated. */
  task: (title: string, status: string) => string;
  /** Time a task spent working, e.g. "3s". */
  seconds: (seconds: number) => string;
}

export interface CaseModelProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "dir"> {
  /** Case tabs. */
  cases: CaseTab[];
  /** Selected case (controlled). */
  caseId?: string;
  /** Initial case when uncontrolled. */
  defaultCaseId?: string;
  /** Fired when another case tab is chosen. The run restarts, and the stages and files swap to those of the chosen case. */
  onCaseChange?: (id: string) => void;
  /** Case file chips, top right. Used by every case that has no `files` of its own. */
  files?: CaseFile[];
  /** Stages, left to right. Used by every case that has no `stages` of its own. */
  stages?: CaseStage[];
  /** Least height in px of the stage columns. The panel is always at least as tall as the tallest case, so switching tabs does not make it jump. */
  minStageHeight?: number;
  /** Runs the case on mount. Same as `defaultPlaying`; `defaultPlaying` wins when both are set. */
  autoPlay?: boolean;
  /** Controlled play state. While `true` the run advances; the app pauses or resumes it. */
  playing?: boolean;
  /** Initial play state when uncontrolled. Defaults to `autoPlay`. */
  defaultPlaying?: boolean;
  /** Called when the run starts, pauses, resumes, restarts or finishes. */
  onPlayingChange?: (playing: boolean) => void;
  /** Called when the restart button is pressed, in addition to restarting. */
  onRestart?: () => void;
  /** Seconds between a task becoming ready and starting work. */
  startDelay?: number;
  /** Freeze the run at this many seconds (useful for static states). */
  time?: number;
  /** Fired once every non-optional task is done. */
  onComplete?: () => void;
  /** Status / control copy. */
  labels?: Partial<CaseModelLabels>;
}

const defaultLabels: CaseModelLabels = {
  waiting: "Waiting",
  working: "Working",
  done: "Done",
  optional: "Optional",
  pause: "Pause",
  play: "Play",
  restart: "Restart",
  cases: "Cases",
  caseFiles: "Case files",
  pending: " (pending)",
  reached: " (reached)",
  taskStatuses: { waiting: "waiting", working: "working", done: "done", skipped: "skipped" },
  task: (title, status) => `${title}: ${status}`,
  seconds: (s) => `${s}s`,
};

const tabTones: Record<CaseTone, { bg: string; fg: string }> = {
  blue: { bg: "#1c3350", fg: "#4aa3f5" },
  purple: { bg: "#33264d", fg: "#9a6fe0" },
  pink: { bg: "#44203a", fg: "#d6529b" },
  teal: { bg: "#17393a", fg: "#2ec9a9" },
  orange: { bg: "#4a2a1a", fg: "#f27c31" },
};

const STAGE_W = 207;
const STAGE_GAP = 52;
const CARD_W = 179;
const PAD_X = 14;
const TOP = 39;
const TASK_H = 72;
const MILE_H = 29;
const GAP = 25;
const BLUE = "#4aa3f5";

interface Timing {
  ready: number;
  start: number;
  end: number;
}

function schedule(stages: CaseStage[], files: CaseFile[], startDelay: number) {
  const items = new Map<string, CaseItem>();
  stages.forEach((s) => s.items.forEach((i) => items.set(i.id, i)));
  const fileAt = new Map(files.map((f) => [f.id, f.arrivesAt ?? 0]));
  const memo = new Map<string, Timing>();
  const availableAt = (id: string): number => (fileAt.has(id) ? fileAt.get(id)! : timing(id).end);
  const timing = (id: string, seen: string[] = []): Timing => {
    const hit = memo.get(id);
    if (hit) return hit;
    const item = items.get(id);
    let t: Timing;
    if (!item || seen.includes(id)) t = { ready: Infinity, start: Infinity, end: Infinity };
    else {
      const ready = Math.max(
        0,
        ...(item.requires ?? []).map((r) => (fileAt.has(r) ? fileAt.get(r)! : timing(r, [...seen, id]).end)),
      );
      if (item.kind === "milestone") t = { ready, start: ready, end: ready + 0.3 };
      else if (item.optional) t = { ready, start: Infinity, end: Infinity };
      else {
        const start = ready + (ready > 0 ? startDelay : 0);
        t = { ready, start, end: start + (item.duration ?? 2) };
      }
    }
    memo.set(id, t);
    return t;
  };
  items.forEach((_, id) => timing(id));
  return { timing: (id: string) => memo.get(id)!, availableAt, fileAt };
}

const NONE_STAGES: CaseStage[] = [];
const NONE_FILES: CaseFile[] = [];

/** Height of the stage columns for one set of stages. */
function stagesHeight(stages: CaseStage[]) {
  const tallest = stages.map((s) => s.items.reduce((y, item) => y + (item.kind === "task" ? TASK_H : MILE_H) + GAP, TOP) - GAP);
  return Math.max(TOP, ...tallest) + 24;
}

/** Pause glyph with two thin solid bars, as in the recording (the lucide icon draws them as hollow outlines). */
const PauseBars = () => (
  <svg viewBox="0 0 12 12" aria-hidden fill="currentColor" stroke="none">
    <rect x="3.625" y="2.75" width="1.5" height="6.5" rx="0.4" />
    <rect x="6.875" y="2.75" width="1.5" height="6.5" rx="0.4" />
  </svg>
);

function Diamond({ x, y, active }: { x: number; y: number; active: boolean }) {
  const s = active ? 4.6 : 3.6;
  return (
    <rect
      x={x - s}
      y={y - s}
      width={s * 2}
      height={s * 2}
      rx={1}
      transform={`rotate(45 ${x} ${y})`}
      fill={active ? BLUE : "#232325"}
      stroke={active ? "#7cc0ff" : "#77777c"}
      strokeWidth={1}
      style={{ transition: "fill .35s, stroke .35s", filter: active ? "drop-shadow(0 0 3px rgb(74 163 245 / .6))" : undefined }}
    />
  );
}

/** Case-management model: stages of tasks and milestones that run as their entry criteria are met. */
export function CaseModel({
  cases,
  caseId,
  defaultCaseId,
  onCaseChange,
  files: filesProp,
  stages: stagesProp,
  minStageHeight = 0,
  autoPlay = true,
  playing: playingProp,
  defaultPlaying,
  onPlayingChange,
  onRestart,
  startDelay = 0.6,
  time,
  onComplete,
  labels: labelsProp,
  className,
  style,
  ...props
}: CaseModelProps) {
  const labels = { ...defaultLabels, ...labelsProp, taskStatuses: { ...defaultLabels.taskStatuses, ...labelsProp?.taskStatuses } };
  const reduce = useReducedMotion();
  const [active, setActive] = useControllableState<string | undefined>({
    value: caseId,
    defaultValue: defaultCaseId ?? cases[0]?.id,
    onChange: (id) => {
      if (id !== undefined) onCaseChange?.(id);
    },
  });
  const [playing, setPlaying] = useControllableState({ value: playingProp, defaultValue: defaultPlaying ?? autoPlay, onChange: onPlayingChange });
  const [clock, setClock] = useState(0);
  const t = time ?? clock;
  const activeCase = cases.find((c) => c.id === active);
  const stages = activeCase?.stages ?? stagesProp ?? NONE_STAGES;
  const files = activeCase?.files ?? filesProp ?? NONE_FILES;
  const plan = useMemo(() => schedule(stages, files, startDelay), [stages, files, startDelay]);

  const total = useMemo(() => {
    let end = 0;
    stages.forEach((s) =>
      s.items.forEach((i) => {
        const e = plan.timing(i.id).end;
        if (Number.isFinite(e)) end = Math.max(end, e);
      }),
    );
    return end;
  }, [stages, plan]);

  const completed = useRef(false);

  // A case that brings its own data starts over when the app moves to it from outside (a tab click already restarts).
  const shownCase = useRef(active);
  useEffect(() => {
    if (shownCase.current === active) return;
    shownCase.current = active;
    if (activeCase?.stages || activeCase?.files) {
      completed.current = false;
      setClock(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  useEffect(() => {
    if (!playing || time !== undefined) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setClock((c) => Math.min(c + dt, total + 1));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, time, total]);

  useEffect(() => {
    if (t >= total && total > 0 && !completed.current) {
      completed.current = true;
      setPlaying(false);
      onComplete?.();
    }
  }, [t, total, onComplete]);

  const restart = () => {
    completed.current = false;
    setClock(0);
    setPlaying(true);
  };

  const statusOf = (item: CaseItem): CaseTaskStatus => {
    const tm = plan.timing(item.id);
    if (item.kind === "task" && item.optional) return "skipped";
    if (t >= tm.end) return "done";
    if (t >= tm.start && item.kind === "task") return "working";
    return "waiting";
  };
  const isAvailable = (id: string) => t >= plan.availableAt(id);

  // Layout
  const layout = stages.map((s, si) => {
    let y = TOP;
    const x = si * (STAGE_W + STAGE_GAP) + PAD_X;
    return s.items.map((item) => {
      const h = item.kind === "task" ? TASK_H : MILE_H;
      const box = { item, x, y, h, stage: si };
      y += h + GAP;
      return box;
    });
  });
  const boxes = new Map(layout.flat().map((b) => [b.item.id, b]));
  // The panel is as tall and as wide as the biggest case, so switching tabs never makes it jump.
  const sets = cases.some((c) => c.stages) ? [stages, ...cases.map((c) => c.stages ?? stagesProp ?? NONE_STAGES)] : [stages];
  const stageH = Math.max(minStageHeight, ...sets.map(stagesHeight));
  const columns = Math.max(1, ...sets.map((x) => x.length));
  const W = columns * STAGE_W + (columns - 1) * STAGE_GAP;
  const fit = useFitScale<HTMLDivElement>(W + 28);

  const links: ReactNode[] = [];
  layout.forEach((col) =>
    col.forEach((b, i) => {
      const cx = b.x + CARD_W / 2;
      const next = col[i + 1];
      if (next) {
        const on = statusOf(b.item) === "done";
        const c = on ? BLUE : "#5a5a5f";
        links.push(
          <g key={`v-${b.item.id}`}>
            <line x1={cx} y1={b.y + b.h + 3} x2={cx} y2={next.y - 5} stroke={c} strokeDasharray="2 2" style={{ transition: "stroke .35s" }} />
            <circle cx={cx} cy={b.y + b.h} r={2.5} fill="#232325" stroke={c} style={{ transition: "stroke .35s" }} />
            <Diamond x={cx} y={next.y} active={on} />
          </g>,
        );
      }
      const reqs = b.item.requires ?? [];
      const cross = reqs.filter((r) => boxes.has(r) && boxes.get(r)!.stage !== b.stage);
      const fileReqs = reqs.filter((r) => plan.fileAt.has(r));
      cross.forEach((r) => {
        const src = boxes.get(r)!;
        const on = isAvailable(r);
        const c = on ? BLUE : "#5a5a5f";
        const x1 = src.x + CARD_W;
        const y1 = src.y + src.h / 2;
        const x2 = b.x;
        const y2 = b.y + TASK_H / 2;
        const mx = x1 + 44.5;
        const rr = 6;
        const dir = y2 < y1 ? -1 : 1;
        const d =
          y1 === y2
            ? `M${x1 + 3} ${y1}H${x2 - 5}`
            : `M${x1 + 3} ${y1}H${mx - rr}Q${mx} ${y1} ${mx} ${y1 + dir * rr}V${y2 - dir * rr}Q${mx} ${y2} ${mx + rr} ${y2}H${x2 - 5}`;
        links.push(
          <g key={`x-${r}-${b.item.id}`}>
            <path d={d} fill="none" stroke={c} strokeDasharray="2 2" style={{ transition: "stroke .35s" }} />
            <circle cx={x1} cy={y1} r={2.5} fill="#232325" stroke={c} />
            <Diamond x={x2} y={y2} active={on} />
          </g>,
        );
      });
      if (i === 0 && cross.length === 0 && fileReqs.length > 0) {
        links.push(<Diamond key={`e-${b.item.id}`} x={b.x} y={b.y + TASK_H / 2} active={fileReqs.every(isAvailable)} />);
      }
    }),
  );

  const iconBtn =
    "grid size-6 place-items-center rounded-sm text-subtle transition-colors duration-150 hover:bg-raised hover:text-fg active:scale-95 disabled:opacity-40 [&_svg]:size-3";

  return (
    <Tabs.Root
      value={active}
      onValueChange={(v) => {
        shownCase.current = v;
        setActive(v);
        restart();
      }}
      {...props}
      ref={fit.ref}
      className={cn("relative max-w-full text-fg", className)}
      style={{ ...style, width: W + 28, ...fit.style }}
    >
      <div className="flex h-[2.5625rem] items-end justify-between">
        <Tabs.List aria-label={labels.cases} className="flex h-full items-end">
          {cases.map((c) => {
            const tone = tabTones[c.tone ?? "blue"];
            return (
              <Tabs.Trigger
                key={c.id}
                value={c.id}
                className="group relative -mr-px flex h-[2.875rem] items-center gap-2 rounded-t-xl border border-b-0 border-line bg-[#1b1b1d] pl-2 pr-[0.9375rem] text-[0.75rem] font-medium text-muted transition-colors duration-150 hover:text-fg-soft data-[state=active]:z-10 data-[state=active]:bg-[#252527] data-[state=active]:text-fg"
              >
                <span
                  className="grid size-6 place-items-center rounded-sm opacity-60 transition-opacity group-data-[state=active]:opacity-100"
                  style={{ background: tone.bg, color: tone.fg }}
                >
                  <Folder className="size-3" strokeWidth={2} />
                </span>
                {c.label}
                <span aria-hidden className="absolute inset-x-0 -bottom-px hidden h-px bg-[#252527] group-data-[state=active]:block" />
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>
        <div className="flex items-center pb-[0.5rem]">
          <ul aria-label={labels.caseFiles} className="mr-2 flex items-center gap-1">
            {files.map((f) => {
              const here = isAvailable(f.id);
              return (
                <li
                  key={f.id}
                  className={cn(
                    "flex h-5 items-center gap-1.5 rounded-[0.3125rem] border px-1.5 text-[0.6875rem] font-medium leading-none transition-colors duration-500",
                    here ? "border-line bg-[#1b1b1d] text-fg" : "border-dashed border-line-strong text-subtle",
                  )}
                >
                  {here ? <FileText className="size-[0.625rem] text-[#4aa3f5]" strokeWidth={2} /> : <Clock className="size-[0.625rem]" strokeWidth={2} />}
                  {f.label}
                  {!here && <span className="sr-only">{labels.pending}</span>}
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className={cn(iconBtn, "text-[#89898d]")}
            aria-label={playing ? labels.pause : labels.play}
            disabled={time !== undefined || t >= total}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <PauseBars /> : <Play />}
          </button>
          <button
            type="button"
            className={cn(iconBtn, "text-fg-soft")}
            aria-label={labels.restart}
            disabled={time !== undefined}
            onClick={() => {
              restart();
              onRestart?.();
            }}
          >
            <RotateCcw />
          </button>
        </div>
      </div>

      <Tabs.Content
        value={active ?? ""}
        className="rounded-[0.875rem] rounded-tl-none border border-line bg-[#252527] p-[0.8125rem] outline-none"
      >
        <div className="relative" style={{ width: W, height: stageH }}>
          {stages.map((s, si) => (
            <section
              key={s.id}
              aria-label={s.label}
              className="absolute top-0 rounded-xl border border-dashed border-white/[0.04] bg-white/[0.02]"
              style={{ left: si * (STAGE_W + STAGE_GAP), width: STAGE_W, height: stageH }}
            >
              <h4 className="absolute left-[0.5625rem] top-[0.5625rem] flex h-[1.0625rem] items-center rounded-[0.3125rem] border border-line bg-[#1b1b1d] px-[0.3125rem] text-[0.625rem] font-medium text-fg-soft">
                {s.label}
              </h4>
            </section>
          ))}

          {layout.flat().map(({ item, x, y, h }) => {
            const status = statusOf(item);
            if (item.kind === "milestone") {
              const reached = status === "done";
              return (
                <div
                  key={item.id}
                  className="absolute flex items-center gap-2 rounded-full bg-[#1b1b1d] pl-1.5 pr-3 shadow-[0_1px_3px_rgb(0_0_0/0.35)]"
                  style={{ left: x, top: y, width: CARD_W, height: h }}
                >
                  <span
                    className={cn(
                      "grid size-[1.0625rem] place-items-center rounded-full bg-[#2a2a2c] text-subtle transition-colors duration-500",
                      reached && "bg-info-bg text-[#6cb6ff]",
                    )}
                  >
                    <Flag className="size-[0.5625rem]" strokeWidth={2} />
                  </span>
                  <span className={cn("truncate text-[0.6875rem] transition-colors duration-500", reached ? "text-fg" : "text-fg-soft")}>
                    {item.title}
                  </span>
                  <span className="sr-only">{reached ? labels.reached : labels.pending}</span>
                </div>
              );
            }
            const tm = plan.timing(item.id);
            const reqs = item.requires ?? [];
            const met = reqs.filter(isAvailable).length;
            const elapsed = status === "done" ? tm.end - tm.start : t - tm.start;
            return (
              <article
                key={item.id}
                aria-label={labels.task(item.title, labels.taskStatuses[status])}
                className={cn(
                  "absolute overflow-hidden rounded-[0.625rem] bg-[#1b1b1d] shadow-[0_1px_3px_rgb(0_0_0/0.4)]",
                  item.optional && "border border-dashed border-white/15 shadow-none",
                )}
                style={{ left: x, top: y, width: CARD_W, height: h }}
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-[linear-gradient(to_bottom,rgb(74_163_245/0.13),transparent)] transition-opacity duration-500"
                  style={{ opacity: status === "working" ? 1 : 0 }}
                />
                <div className={cn("relative flex items-center gap-[0.5625rem] pl-2.5 pr-2 pt-2.5", item.optional && "-m-px")}>
                  <span className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-sm bg-[#222224] [&_img]:size-full [&_img]:object-cover">
                    {typeof item.icon === "function" ? item.icon(status) : item.icon}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block truncate text-[0.75rem] font-medium leading-[0.875rem]", item.optional ? "text-fg-soft" : "text-fg")}>
                      {item.title}
                    </span>
                    {item.subtitle && (
                      <span className={cn("block truncate text-[0.65625rem] leading-[0.8125rem]", item.optional ? "text-subtle" : "text-muted")}>
                        {item.subtitle}
                      </span>
                    )}
                  </span>
                </div>
                <div
                  className={cn(
                    "absolute inset-x-[0.3125rem] bottom-[0.3125rem] flex h-[1.5625rem] items-center justify-between rounded-sm border border-line bg-[#1f1f21] pl-[0.1875rem] pr-[0.3125rem] text-[0.65625rem]",
                    item.optional && "inset-x-1 bottom-1",
                  )}
                >
                  {item.optional ? (
                    <span className="flex h-[1.0625rem] items-center rounded-[0.25rem] border border-line-strong px-[0.3125rem] font-medium text-muted">
                      {labels.optional}
                    </span>
                  ) : (
                    <span
                      key={status}
                      className={cn(
                        "flex h-[1.0625rem] animate-fade-in items-center gap-1 rounded-[0.25rem] px-[0.3125rem] font-medium",
                        status === "done" && "bg-success-bg text-success",
                        status === "working" && "bg-info-bg text-[#6cb6ff]",
                        status === "waiting" && "bg-[#2c2c2f] text-fg-soft",
                      )}
                    >
                      {status === "done" && <Check className="size-[0.5625rem]" strokeWidth={2.5} />}
                      {labels[status === "skipped" ? "waiting" : status]}
                    </span>
                  )}
                  {item.optional ? (
                    <span className="text-muted">{item.note}</span>
                  ) : status === "waiting" ? (
                    reqs.length > 0 && (
                      <span className="flex items-center gap-1.5 text-muted tabular-nums">
                        <svg viewBox="0 0 12 12" className="size-[0.625rem] -rotate-90" aria-hidden>
                          <circle cx="6" cy="6" r="4.5" fill="none" stroke="#4d4d52" strokeWidth="1.5" />
                          <circle
                            cx="6"
                            cy="6"
                            r="4.5"
                            fill="none"
                            stroke={BLUE}
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeDasharray={28.3}
                            strokeDashoffset={28.3 * (1 - met / reqs.length)}
                            style={{ transition: reduce ? undefined : "stroke-dashoffset .5s cubic-bezier(.22,1,.36,1)" }}
                          />
                        </svg>
                        {met}/{reqs.length}
                      </span>
                    )
                  ) : (
                    <span className="text-muted tabular-nums">{labels.seconds(Math.max(1, Math.round(elapsed)))}</span>
                  )}
                </div>
              </article>
            );
          })}

          <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={W} height={stageH}>
            {links}
          </svg>
        </div>
      </Tabs.Content>
    </Tabs.Root>
  );
}
