import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import { Check, Clock, FileText, Flag, Folder, Pause, Play, RotateCcw } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type CaseTaskStatus = "waiting" | "working" | "done" | "skipped";
export type CaseTone = "blue" | "purple" | "pink" | "teal" | "orange";

export interface CaseTab {
  /** Stable id. */
  id: string;
  /** Tab label, e.g. "Claim #4821". */
  label: string;
  /** Colour of the folder tile. */
  tone?: CaseTone;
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
}

export interface CaseModelProps {
  /** Case tabs. */
  cases: CaseTab[];
  /** Selected case (controlled). */
  caseId?: string;
  /** Initial case when uncontrolled. */
  defaultCaseId?: string;
  /** Fired when another case tab is chosen. The run restarts. */
  onCaseChange?: (id: string) => void;
  /** Case file chips, top right. */
  files?: CaseFile[];
  /** Stages, left to right. */
  stages: CaseStage[];
  /** Runs the case on mount. */
  autoPlay?: boolean;
  /** Seconds between a task becoming ready and starting work. */
  startDelay?: number;
  /** Freeze the run at this many seconds (useful for static states). */
  time?: number;
  /** Fired once every non-optional task is done. */
  onComplete?: () => void;
  /** Status / control copy. */
  labels?: Partial<CaseModelLabels>;
  className?: string;
}

const defaultLabels: CaseModelLabels = {
  waiting: "Waiting",
  working: "Working",
  done: "Done",
  optional: "Optional",
  pause: "Pause",
  play: "Play",
  restart: "Restart",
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
  files = [],
  stages,
  autoPlay = true,
  startDelay = 0.6,
  time,
  onComplete,
  labels: labelsProp,
  className,
}: CaseModelProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const reduce = useReducedMotion();
  const [innerCase, setInnerCase] = useState(defaultCaseId ?? cases[0]?.id);
  const active = caseId ?? innerCase;
  const [playing, setPlaying] = useState(autoPlay);
  const [clock, setClock] = useState(0);
  const t = time ?? clock;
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
  const stageH = Math.max(...layout.map((col) => (col.length ? col[col.length - 1].y + col[col.length - 1].h : TOP))) + 24;
  const W = stages.length * STAGE_W + (stages.length - 1) * STAGE_GAP;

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
        setInnerCase(v);
        onCaseChange?.(v);
        restart();
      }}
      className={cn("relative text-fg", className)}
      style={{ width: W + 28 }}
    >
      <div className="flex h-[41px] items-end justify-between">
        <Tabs.List aria-label="Cases" className="flex h-full items-end">
          {cases.map((c) => {
            const tone = tabTones[c.tone ?? "blue"];
            return (
              <Tabs.Trigger
                key={c.id}
                value={c.id}
                className="group relative -mr-px flex h-[46px] items-center gap-2 rounded-t-xl border border-b-0 border-line bg-[#1b1b1d] pl-2 pr-[15px] text-[12px] font-medium text-muted transition-colors duration-150 hover:text-fg-soft data-[state=active]:z-10 data-[state=active]:bg-[#252527] data-[state=active]:text-fg"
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
        <div className="flex items-center gap-1 pb-[8px]">
          <ul aria-label="Case files" className="mr-1.5 flex items-center gap-1">
            {files.map((f) => {
              const here = isAvailable(f.id);
              return (
                <li
                  key={f.id}
                  className={cn(
                    "flex h-5 items-center gap-1.5 rounded-[5px] border px-1.5 text-[11px] font-medium leading-none transition-colors duration-500",
                    here ? "border-line bg-[#1b1b1d] text-fg" : "border-dashed border-line-strong text-subtle",
                  )}
                >
                  {here ? <FileText className="size-[10px] text-[#4aa3f5]" strokeWidth={2} /> : <Clock className="size-[10px]" strokeWidth={2} />}
                  {f.label}
                  {!here && <span className="sr-only"> (pending)</span>}
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className={iconBtn}
            aria-label={playing ? labels.pause : labels.play}
            disabled={time !== undefined || t >= total}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button type="button" className={iconBtn} aria-label={labels.restart} disabled={time !== undefined} onClick={restart}>
            <RotateCcw />
          </button>
        </div>
      </div>

      <Tabs.Content
        value={active ?? ""}
        className="rounded-[14px] rounded-tl-none border border-line bg-[#252527] p-[13px] outline-none"
      >
        <div className="relative" style={{ width: W, height: stageH }}>
          {stages.map((s, si) => (
            <section
              key={s.id}
              aria-label={s.label}
              className="absolute top-0 rounded-xl border border-dashed border-white/[0.04] bg-white/[0.02]"
              style={{ left: si * (STAGE_W + STAGE_GAP), width: STAGE_W, height: stageH }}
            >
              <h4 className="absolute left-[9px] top-[9px] flex h-[17px] items-center rounded-[5px] border border-line bg-[#1b1b1d] px-[5px] text-[10px] font-medium text-fg-soft">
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
                      "grid size-[17px] place-items-center rounded-full bg-[#2a2a2c] text-subtle transition-colors duration-500",
                      reached && "bg-info-bg text-[#6cb6ff]",
                    )}
                  >
                    <Flag className="size-[9px]" strokeWidth={2} />
                  </span>
                  <span className={cn("truncate text-[11px] transition-colors duration-500", reached ? "text-fg" : "text-fg-soft")}>
                    {item.title}
                  </span>
                  <span className="sr-only">{reached ? " (reached)" : " (pending)"}</span>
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
                aria-label={`${item.title}: ${status}`}
                className={cn(
                  "absolute overflow-hidden rounded-[10px] bg-[#1b1b1d] shadow-[0_1px_3px_rgb(0_0_0/0.4)]",
                  item.optional && "border border-dashed border-white/15 shadow-none",
                )}
                style={{ left: x, top: y, width: CARD_W, height: h }}
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-[linear-gradient(to_bottom,rgb(74_163_245/0.13),transparent)] transition-opacity duration-500"
                  style={{ opacity: status === "working" ? 1 : 0 }}
                />
                <div className={cn("relative flex items-center gap-[9px] pl-2.5 pr-2 pt-2.5", item.optional && "-m-px")}>
                  <span className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-sm bg-[#222224] [&_img]:size-full [&_img]:object-cover">
                    {typeof item.icon === "function" ? item.icon(status) : item.icon}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block truncate text-[12px] font-medium leading-[14px]", item.optional ? "text-fg-soft" : "text-fg")}>
                      {item.title}
                    </span>
                    {item.subtitle && (
                      <span className={cn("block truncate text-[10.5px] leading-[13px]", item.optional ? "text-subtle" : "text-muted")}>
                        {item.subtitle}
                      </span>
                    )}
                  </span>
                </div>
                <div
                  className={cn(
                    "absolute inset-x-[5px] bottom-[5px] flex h-[25px] items-center justify-between rounded-sm border border-line bg-[#1f1f21] pl-[3px] pr-[5px] text-[10.5px]",
                    item.optional && "inset-x-1 bottom-1",
                  )}
                >
                  {item.optional ? (
                    <span className="flex h-[17px] items-center rounded-[4px] border border-line-strong px-[5px] font-medium text-muted">
                      {labels.optional}
                    </span>
                  ) : (
                    <span
                      key={status}
                      className={cn(
                        "flex h-[17px] animate-fade-in items-center gap-1 rounded-[4px] px-[5px] font-medium",
                        status === "done" && "bg-success-bg text-success",
                        status === "working" && "bg-info-bg text-[#6cb6ff]",
                        status === "waiting" && "bg-[#2c2c2f] text-fg-soft",
                      )}
                    >
                      {status === "done" && <Check className="size-[9px]" strokeWidth={2.5} />}
                      {labels[status === "skipped" ? "waiting" : status]}
                    </span>
                  )}
                  {item.optional ? (
                    <span className="text-muted">{item.note}</span>
                  ) : status === "waiting" ? (
                    reqs.length > 0 && (
                      <span className="flex items-center gap-1.5 text-muted tabular-nums">
                        <svg viewBox="0 0 12 12" className="size-[10px] -rotate-90" aria-hidden>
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
                    <span className="text-muted tabular-nums">{Math.max(1, Math.round(elapsed))}s</span>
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
