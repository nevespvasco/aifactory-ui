import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import { Check, Clock, Folder, Play, RotateCcw } from "lucide-react";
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

/** A 3x3 dot-matrix agent glyph, drawn by the card itself (it pulses while the task works). */
export interface CaseGlyph {
  /** Dot colour (any CSS colour). */
  color: string;
  /** 3x3 mask of lit cells, row by row. */
  pattern: boolean[];
  /** Dot colour in the light theme. Defaults to `color`. */
  lightColor?: string;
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
  /** Dot-matrix agent glyph, used when there is no `icon`. */
  glyph?: CaseGlyph;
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
  /** Screen-reader suffix of a file chip whose file has not arrived yet. */
  pending: string;
  /** @deprecated No longer read: a milestone's accessible name comes from `milestone(title, reached)`. */
  reached: string;
  /** Words for task statuses in a task's accessible name. */
  taskStatuses: Record<CaseTaskStatus, string>;
  /** Accessible name of a task card; `status` is already translated. */
  task: (title: string, status: string, subtitle?: string, optional?: boolean) => string;
  /** Accessible name of a milestone. */
  milestone: (title: string, reached: boolean) => string;
  /** Live announcement when a task starts. */
  started: (title: string) => string;
  /** Live announcement when a task finishes. */
  finished: (title: string) => string;
  /** Time a task spent working, e.g. "3s". */
  seconds: (seconds: number) => string;
  /** Details popover: stage row. */
  stage: string;
  /** Details popover: start row. */
  startedAt: string;
  /** Details popover: how long ago the task started. */
  ago: (seconds: number) => string;
  /** Details popover: not started / not reached yet. */
  notYet: string;
  /** Details popover: heading of a task's entry criteria. */
  startsWhen: string;
  /** Details popover: heading of a milestone's criteria. */
  reachedWhen: string;
  /** Details popover: kind of a criterion that is a task. */
  kindTask: string;
  /** Details popover / subtitle: kind of a criterion that is a milestone. */
  kindMilestone: string;
  /** Details popover: a file criterion that is in the case file. */
  inFile: string;
  /** Details popover: a file criterion that has not arrived. */
  notInYet: string;
  /** Details popover: status of a reached milestone. */
  reachedStatus: string;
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
  /** Seconds before the tasks that are ready from the start begin working. Plays on mount only: a restart or a case change starts the run at this point. */
  leadIn?: number;
  /** Seconds the link from a finished task or reached milestone takes to reach the items that wait on it. */
  handoff?: number;
  /** Freeze the run at this many seconds (useful for static states). */
  time?: number;
  /** Fired once every non-optional task is done. */
  onComplete?: () => void;
  /** Item whose details popover is open (controlled); `null` closes it. */
  openItemId?: string | null;
  /** Initial open item when uncontrolled. */
  defaultOpenItemId?: string | null;
  /** Fired when a card's details popover opens or closes. */
  onOpenItemChange?: (id: string | null) => void;
  /** Fired when a task or milestone card is pressed. */
  onItemClick?: (id: string, item: CaseItem) => void;
  /** Plays the panel's entrance (fade, rise and unblur) on mount. */
  intro?: boolean;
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
  caseFiles: "Case file",
  pending: " (pending)",
  reached: " (reached)",
  taskStatuses: { waiting: "Waiting", working: "Working", done: "Done", skipped: "Optional" },
  task: (title, status, subtitle, optional) => [title, subtitle, status].filter(Boolean).join(", ") + (optional ? ", optional" : ""),
  milestone: (title, reached) => `Milestone ${title}, ${reached ? "reached" : "not reached yet"}`,
  started: (title) => `${title} started`,
  finished: (title) => `${title} done`,
  seconds: (s) => `${s}s`,
  stage: "Stage",
  startedAt: "Started",
  ago: (s) => `${s}s ago`,
  notYet: "Not yet",
  startsWhen: "Starts when",
  reachedWhen: "Reached when",
  kindTask: "Task",
  kindMilestone: "Milestone",
  inFile: "In the file",
  notInYet: "Not in yet",
  reachedStatus: "Reached",
};

const tabTones: Record<CaseTone, string> = {
  blue: "#0190fe",
  purple: "#a651f0",
  pink: "#ee3e9e",
  teal: "#13b3a0",
  orange: "#f28a2e",
};

const W = 754;
const TAB_H = 41.5;
const PANEL_H_PAD = 27.5;
const STAGE_X = 14;
const STAGE_Y = 55.5;
const STAGE_W = 207.5;
const STAGE_GAP = 51.75;
const CARD_DX = 13.5;
const CARD_DY = 39.5;
const CARD_W = 180;
const TASK_H = 72.5;
const MILE_H = 29.5;
const GAP = 24.25;
const BOTTOM = 25;
const POP_W = 259.5;
const SETTLE = 0.7;

const KEYFRAMES =
  "@keyframes ui-case-model-front{from{transform:scale(.965)}}" +
  "@keyframes ui-case-model-back{from{transform:scale(1.015)}}" +
  "@keyframes ui-case-model-in{from{opacity:0;transform:translateY(3px) scale(.96);filter:blur(3px)}}" +
  "@keyframes ui-case-model-swap{from{opacity:0;transform:translateY(4px);filter:blur(4px)}70%{filter:blur(0)}to{opacity:1;transform:none;filter:blur(0)}}" +
  "@keyframes ui-case-model-pass{from{opacity:0;transform:translateX(-127.1%)}50%{opacity:1}to{opacity:0;transform:translateX(127.1%)}}" +
  "@keyframes ui-case-model-pass-y{from{opacity:0;transform:translateY(-127.1%)}50%{opacity:1}to{opacity:0;transform:translateY(127.1%)}}" +
  "@keyframes ui-case-model-drift{0%,100%{transform:translate(var(--x0),var(--y0)) rotate(var(--r0)) scale(var(--s0))}50%{transform:translate(var(--x1),var(--y1)) rotate(var(--r1)) scale(var(--s1))}}" +
  "@keyframes ui-case-model-morph{0%,100%{border-radius:50%}50%{border-radius:42% 58% 55% 45%}}" +
  "@keyframes ui-case-model-met{from{outline:3px solid color-mix(in srgb,#4fb0fe 45%,transparent);outline-offset:0}to{outline:3px solid transparent;outline-offset:3px}}" +
  
  "@keyframes ui-case-model-shimmer{from{background-position:0% 0}to{background-position:100% 0}}" +
  "@keyframes ui-case-model-pop{from{opacity:0;transform:translateY(-4px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}";

interface Timing {
  ready: number;
  start: number;
  end: number;
}

function schedule(stages: CaseStage[], files: CaseFile[], startDelay: number, leadIn: number, handoff: number) {
  const items = new Map<string, CaseItem>();
  stages.forEach((s) => s.items.forEach((i) => items.set(i.id, i)));
  const fileAt = new Map(files.map((f) => [f.id, f.arrivesAt ?? 0]));
  const memo = new Map<string, Timing>();
  const timing = (id: string, seen: string[] = []): Timing => {
    const hit = memo.get(id);
    if (hit) return hit;
    const item = items.get(id);
    let t: Timing;
    if (!item || seen.includes(id)) t = { ready: Infinity, start: Infinity, end: Infinity };
    else {
      const ready = Math.max(
        0,
        ...(item.requires ?? []).map((r) => (fileAt.has(r) ? fileAt.get(r)! : timing(r, [...seen, id]).end + handoff)),
      );
      if (item.kind === "milestone") t = { ready, start: ready, end: ready + 0.3 };
      else if (item.optional) t = { ready, start: Infinity, end: Infinity };
      else {
        const start = ready + (ready > 0 ? startDelay : leadIn);
        t = { ready, start, end: start + (item.duration ?? 2) };
      }
    }
    memo.set(id, t);
    return t;
  };
  items.forEach((_, id) => timing(id));
  const availableAt = (id: string): number => (fileAt.has(id) ? fileAt.get(id)! : (memo.get(id)?.end ?? Infinity) + handoff);
  return { timing: (id: string) => memo.get(id)!, availableAt, fileAt, items };
}

const NONE_STAGES: CaseStage[] = [];
const NONE_FILES: CaseFile[] = [];

/** Height of the stage columns for one set of stages. */
function stagesHeight(stages: CaseStage[]) {
  const tallest = stages.map((s) => s.items.reduce((y, item) => y + (item.kind === "task" ? TASK_H : MILE_H) + GAP, CARD_DY) - GAP);
  return Math.max(CARD_DY, ...tallest) + BOTTOM;
}

const PauseBars = () => (
  <svg viewBox="0 0 12 12" aria-hidden fill="currentColor">
    <path d="M3.5 2.5h1.5v7H3.5zM7 2.5h1.5v7H7z" />
  </svg>
);

const FileGlyph = () => (
  <svg viewBox="0 0 12 12" aria-hidden fill="none" stroke="currentColor" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 1.5H3.5a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1V4z M7 1.5V4h2.5" />
    <path d="M4.5 6.5h3M4.5 8.25h3" />
  </svg>
);

const StageGlyph = () => (
  <svg viewBox="0 0 12 12" aria-hidden fill="none" stroke="currentColor" strokeWidth={1}>
    <rect x="1.5" y="2.5" width="9" height="7" rx="1.5" strokeDasharray="1.6 1.4" />
  </svg>
);

const FlagGlyph = () => (
  <svg viewBox="0 0 12 12" aria-hidden fill="none" stroke="currentColor" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 10.5V2" />
    <path d="M2.5 2.5h6.5l-1.5 2.25L9 7H2.5" />
  </svg>
);

/** 3x3 dot-matrix glyph; every cell pulses while the task works. */
function DotGlyph({ glyph, busy }: { glyph: CaseGlyph; busy: boolean }) {
  return (
    <span aria-hidden className="relative block size-[10px]">
      {glyph.pattern.map((on, i) => {
        const r = Math.floor(i / 3);
        const c = i % 3;
        if (!on && !busy) return null;
        return (
          <i
            key={i}
            className={cn("absolute size-[2.5px] rounded-[0.5px] bg-(--dot) light:bg-(--dot-light)", busy && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
            style={{
              left: c * 3.75,
              top: r * 3.75,
              ["--dot" as string]: glyph.color,
              ["--dot-light" as string]: glyph.lightColor ?? glyph.color,
              opacity: on || busy ? 1 : 0,
              animationDelay: busy ? `${(r + c) * 0.12}s` : undefined,
            }}
          />
        );
      })}
    </span>
  );
}

const BLOBS = [
  { x: "-31.9%", y: "-43%", size: "120%", drift: "1.5s", delay: "-0.3s", morph: "1.05s", from: ["14.38%", "9.26%", "26.66deg", 1.053], to: ["37.27%", "24.03%", "69.12deg", 1.138] },
  { x: "30.4%", y: "6%", size: "95%", drift: "1.1s", delay: "-0.6s", morph: "0.77s", from: ["31.9%", "20.6%", "59.2deg", 1.118], to: ["-2.79%", "33.19%", "-16.04deg", 0.953] },
  { x: "-13.3%", y: "33.5%", size: "80%", drift: "1.8s", delay: "-0.9s", morph: "1.26s", from: ["66.46%", "4.7%", "135.13deg", 1.287], to: ["8.04%", "29.38%", "7.39deg", 1.004] },
] as const;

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
  leadIn = 0,
  handoff = 0,
  time,
  onComplete,
  openItemId,
  defaultOpenItemId = null,
  onOpenItemChange,
  onItemClick,
  intro = false,
  labels: labelsProp,
  className,
  style,
  ...props
}: CaseModelProps) {
  const labels = { ...defaultLabels, ...labelsProp, taskStatuses: { ...defaultLabels.taskStatuses, ...labelsProp?.taskStatuses } };
  const uid = useId();
  const [active, setActive] = useControllableState<string | undefined>({
    value: caseId,
    defaultValue: defaultCaseId ?? cases[0]?.id,
    onChange: (id) => {
      if (id !== undefined) onCaseChange?.(id);
    },
  });
  const [playing, setPlaying] = useControllableState({ value: playingProp, defaultValue: defaultPlaying ?? autoPlay, onChange: onPlayingChange });
  const [open, setOpen] = useControllableState<string | null>({ value: openItemId, defaultValue: defaultOpenItemId, onChange: onOpenItemChange });
  const [clock, setClock] = useState(0);
  const [run, setRun] = useState(0);
  const [switched, setSwitched] = useState(false);
  const t = time ?? clock;
  const activeIndex = Math.max(0, cases.findIndex((c) => c.id === active));
  const activeCase = cases[activeIndex];
  const stages = activeCase?.stages ?? stagesProp ?? NONE_STAGES;
  const files = activeCase?.files ?? filesProp ?? NONE_FILES;
  const plan = useMemo(() => schedule(stages, files, startDelay, leadIn, handoff), [stages, files, startDelay, leadIn, handoff]);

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
    setSwitched(true);
    if (activeCase?.stages || activeCase?.files) {
      completed.current = false;
      setClock(leadIn);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  useEffect(() => {
    // The run holds while a card's details are open, so they do not change under the reader.
    if (!playing || time !== undefined || open != null) return;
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
  }, [playing, time, total, open]);

  useEffect(() => {
    if (t >= total && total > 0 && !completed.current) {
      completed.current = true;
      setPlaying(false);
      onComplete?.();
    }
  }, [t, total, onComplete]);

  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    const onDown = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (el?.closest?.("[data-case-pop],[data-case-card]")) return;
      setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, setOpen]);

  const restart = () => {
    completed.current = false;
    setRun((n) => n + 1);
    setClock(leadIn);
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
  /** Working, or winding down just after: the glyph wave and the title shimmer outlast the status by SETTLE. */
  const running = playing && time === undefined && open == null;
  const busyOf = (item: CaseItem) => {
    if (item.kind !== "task" || item.optional) return false;
    const tm = plan.timing(item.id);
    return t >= tm.start && t < tm.end + SETTLE;
  };

  // Latest start or finish, announced to screen readers.
  let announce = "";
  let latest = -1;
  stages.forEach((s) =>
    s.items.forEach((item) => {
      if (item.kind !== "task" || item.optional) return;
      const tm = plan.timing(item.id);
      if (t >= tm.end && tm.end > latest) {
        latest = tm.end;
        announce = labels.finished(item.title);
      } else if (t >= tm.start && t < tm.end && tm.start > latest) {
        latest = tm.start;
        announce = labels.started(item.title);
      }
    }),
  );

  // Layout, relative to the root.
  const layout = stages.map((s, si) => {
    let y = STAGE_Y + CARD_DY;
    const x = STAGE_X + si * (STAGE_W + STAGE_GAP) + CARD_DX;
    return s.items.map((item, i) => {
      const h = item.kind === "task" ? TASK_H : MILE_H;
      const box = { item, x, y, h, stage: si, index: i };
      y += h + GAP;
      return box;
    });
  });
  const boxes = new Map(layout.flat().map((b) => [b.item.id, b]));
  const sets = cases.some((c) => c.stages) ? [stages, ...cases.map((c) => c.stages ?? stagesProp ?? NONE_STAGES)] : [stages];
  const stageH = Math.max(minStageHeight, ...sets.map(stagesHeight));
  const panelH = stageH + PANEL_H_PAD;
  const H = TAB_H + panelH;
  const fit = useFitScale<HTMLDivElement>(W);

  /** A finished item's links start drawing at once; what waits on it counts it once the link arrives (`handoff`). */
  const sent = (id: string) => (plan.fileAt.has(id) ? isAvailable(id) : t >= (plan.timing(id)?.end ?? Infinity));
  const links: ReactNode[] = [];
  const link = (key: string, d: string, dot: [number, number], on: boolean) => {
    const mask = `${uid}-${key}`;
    links.push(
      <g key={key}>
        <path d={d} fill="none" stroke="currentColor" strokeOpacity={0.34} strokeDasharray="2 2" />
        <mask id={mask} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
          <path
            d={d}
            fill="none"
            stroke="#fff"
            strokeWidth={3}
            pathLength={1}
            strokeDasharray="1 1"
            style={{ strokeDashoffset: on ? 0 : 1, transition: on ? `stroke-dashoffset ${Math.max(handoff, 0.4)}s cubic-bezier(0.45, 0, 0.25, 1)` : undefined }}
          />
        </mask>
        <path d={d} fill="none" className="stroke-[#4fb0fe] light:stroke-[#0190fe]" strokeDasharray="2 2" mask={`url(#${mask})`} />
        <circle
          cx={dot[0]}
          cy={dot[1]}
          r={2.5}
          className={cn("fill-[#262628] light:fill-[#fff]", on && "stroke-[#4fb0fe] light:stroke-[#0190fe]")}
          stroke="currentColor"
          strokeOpacity={on ? 1 : 0.34}
          style={{ transition: "stroke 0.26s ease, stroke-opacity 0.26s ease" }}
        />
      </g>,
    );
  };
  layout.forEach((col) =>
    col.forEach((b, i) => {
      const cx = b.x + CARD_W / 2;
      const next = col[i + 1];
      if (next) link(`v-${b.item.id}`, `M${cx} ${b.y + b.h + 2.5}V${next.y - 6}`, [cx, b.y + b.h], sent(b.item.id));
      const reqs = b.item.requires ?? [];
      reqs
        .filter((r) => boxes.has(r) && boxes.get(r)!.stage !== b.stage)
        .forEach((r) => {
          const src = boxes.get(r)!;
          const x1 = src.x + CARD_W;
          const y1 = src.y + src.h / 2;
          const x2 = b.x - 6;
          const y2 = b.y + b.h / 2;
          const mx = x1 + 43.5;
          const rr = 8;
          const dir = y2 < y1 ? -1 : 1;
          const d =
            Math.abs(y1 - y2) < 1
              ? `M${x1 + 2.5} ${y1}H${x2}`
              : `M${x1 + 2.5} ${y1}H${mx - rr}Q${mx} ${y1} ${mx} ${y1 + dir * rr}V${y2 - dir * rr}Q${mx} ${y2} ${mx + rr} ${y2}H${x2}`;
          link(`x-${r}-${b.item.id}`, d, [x1, y1], sent(r));
        });
    }),
  );

  const openBox = open != null ? boxes.get(open) : undefined;
  const glyphBox = "grid size-6 shrink-0 place-items-center overflow-hidden rounded-[7px] bg-surface ring-card-soft [&_img]:size-full [&_img]:object-cover";
  const iconOf = (item: CaseItem, status: CaseTaskStatus, still = false) => {
    if (item.kind === "milestone")
      return (
        <span className="size-3 text-white/62">
          <FlagGlyph />
        </span>
      );
    if (item.icon) return typeof item.icon === "function" ? item.icon(status) : item.icon;
    if (item.glyph) return <DotGlyph key={run} glyph={item.glyph} busy={!still && running && busyOf(item)} />;
    return null;
  };
  const pill = (item: CaseItem, status: CaseTaskStatus) => {
    const base = "flex h-[17.5px] items-center gap-[3.5px] rounded-[4.5px] px-[5px] text-[9.51px] font-medium tabular-nums";
    if (item.kind === "milestone")
      return (
        <span className={cn(base, status === "done" ? "bg-[#4fb0fe]/14 text-[#4fb0fe] light:bg-[#0190fe]/12 light:text-[#0190fe]" : "bg-white/7 text-white/62")}>
          {status === "done" ? labels.reachedStatus : labels.notYet}
        </span>
      );
    if (item.optional) return <span className={cn(base, "text-white/50 light:text-black/60 [box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.18)]")}>{labels.optional}</span>;
    return (
      <span
        className={cn(
          base,
          status === "done" && "bg-[#7dcf9f]/14 text-[#7dcf9f] light:bg-[#1e8a4f]/10 light:text-[#197a45]",
          status === "working" && "bg-[#4fb0fe]/14 text-[#4fb0fe] light:bg-[#0190fe]/12 light:text-[#0190fe]",
          status === "waiting" && "bg-white/7 text-white/62",
        )}
      >
        {status === "done" && <Check className="size-[9.5px]" strokeWidth={2} />}
        {labels[status === "skipped" ? "waiting" : status]}
      </span>
    );
  };

  const iconBtn =
    "grid size-[22.5px] place-items-center rounded-[6px] text-white/50 transition-colors hover:bg-white/7 hover:text-white/90 disabled:opacity-40 [&_svg]:size-[11px]";

  return (
    <Tabs.Root
      value={active}
      onValueChange={(v) => {
        shownCase.current = v;
        setSwitched(true);
        setActive(v);
        setOpen(null);
        restart();
      }}
      {...props}
      ref={fit.ref}

      className={cn(
        "relative max-w-full text-[13px] text-white/62 tabular-nums",
        intro && "animate-[ui-case-model-swap_0.56s_cubic-bezier(0.45,0,0.2,1)_both]",
        className,
      )}
      style={{ ...style, width: W, height: H, ...fit.style }}
    >
      <style href="ui-case-model-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
      <div
        aria-hidden
        className="absolute inset-x-0 rounded-[14px] rounded-tl-none bg-[#262628] [box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.07)] light:bg-[#fff] light:[box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.05)]"
        style={{ top: TAB_H, height: panelH }}
      />
      <Tabs.List aria-label={labels.cases} tabIndex={-1} className="absolute left-0 top-0 flex h-[41.5px]">
        {cases.map((c, i) => {
          const tone = tabTones[c.tone ?? "blue"];
          const dist = Math.abs(i - activeIndex);
          const on = dist === 0;
          return (
            <Tabs.Trigger
              key={c.id}
              value={c.id}
              className={cn(
                "group relative flex h-[41.5px] items-start pt-[8.5px] outline-none",
                i === 0 ? "pl-[8.5px] pr-[16px]" : "-ml-[8.75px] pl-[15.75px] pr-[15.25px]",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4fb0fe]/60 rounded-t-[12px]",
              )}
              style={{ zIndex: 10 - dist }}
            >
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-0 top-0 rounded-[12px] transition-[background-color] duration-[380ms] ease-[cubic-bezier(0.45,0,0.2,1)]",
                  on
                    ? "h-[43px] bg-[#262628] [box-shadow:inset_1px_1px_0_0_rgb(255_255_255/0.12),inset_-1px_0_0_0_rgb(255_255_255/0.12)] light:bg-[#fff] light:[box-shadow:inset_1px_1px_0_0_rgb(0_0_0/0.09),inset_-1px_0_0_0_rgb(0_0_0/0.09)] animate-[ui-case-model-front_0.42s_cubic-bezier(0.45,0,0.2,1)]"
                    : "h-[41.5px] [box-shadow:inset_1px_1px_0_0_rgb(255_255_255/0.07),inset_-1px_0_0_0_rgb(255_255_255/0.07)] light:[box-shadow:inset_1px_1px_0_0_rgb(0_0_0/0.05),inset_-1px_0_0_0_rgb(0_0_0/0.05)] [clip-path:inset(0_-14px)] [filter:drop-shadow(0_0_4px_rgb(0_0_0/0.3))] animate-[ui-case-model-back_0.38s_cubic-bezier(0.45,0,0.2,1)]",
                  !on && (dist === 1 ? "bg-surface light:bg-[#f7f7f7]" : "bg-[#1a1a1b] light:bg-[#f3f3f3]"),
                )}
              />
              {on && (
                <span
                  key={`curve-${active}`}
                  aria-hidden
                  className="absolute inset-x-0 top-[14px] h-[29.5px] rounded-[12px] bg-[#262628] light:bg-[#fff] animate-[ui-case-model-front_0.42s_cubic-bezier(0.45,0,0.2,1)]"
                />
              )}
              <span className="relative flex h-6 items-center gap-2">
                <span
                  className={cn(
                    "grid size-6 place-items-center rounded-[7px] transition-opacity duration-[380ms] ease-[cubic-bezier(0.45,0,0.2,1)]",
                    !on && "opacity-60 group-hover:opacity-80",
                  )}
                  style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }}
                >
                  <Folder className="size-[14px]" strokeWidth={1.6} />
                </span>
                <b
                  className={cn(
                    "text-[11.24px] font-medium leading-[17.5px] text-white transition-opacity duration-[380ms] ease-[cubic-bezier(0.45,0,0.2,1)]",
                    !on && "opacity-60 group-hover:opacity-80",
                  )}
                >
                  {c.label}
                </b>
              </span>
            </Tabs.Trigger>
          );
        })}
      </Tabs.List>

      <div
        role="list"
        aria-label={labels.caseFiles}
        className="absolute right-0 top-0 flex h-[34.5px] items-center justify-end gap-[5px] pr-[55.5px]"
        style={{ left: 454.5 - 70 }}
      >
        {files.map((f) => {
          const here = isAvailable(f.id);
          return (
            <span
              key={`${f.id}-${here ? `in-${run}` : "out"}`}
              role="listitem"
              className={cn(
                "flex h-[21px] items-center gap-[4.5px] rounded-[6px] pl-[5px] pr-[7px] text-[10.38px] [&_svg]:size-[11px]",
                here
                  ? "bg-surface text-white/90 ring-card-soft animate-[ui-case-model-in_0.42s_cubic-bezier(0.32,0.72,0.24,1)]"
                  : "text-white/50 light:text-black/60 outline-1 -outline-offset-1 outline-dashed outline-white/14",
              )}
            >
              {here ? (
                <span className="text-[#4fb0fe] light:text-[#0190fe]">
                  <FileGlyph />
                </span>
              ) : (
                <Clock strokeWidth={1.25} />
              )}
              <span>{f.label}</span>
              {!here && <span className="sr-only">{labels.pending}</span>}
            </span>
          );
        })}
      </div>
      <div className="absolute right-0 top-[6px] flex gap-[1.5px]">
        <button
          type="button"
          className={iconBtn}
          aria-label={playing ? labels.pause : labels.play}
          disabled={time !== undefined || t >= total}
          onClick={() => setPlaying((p) => !p)}
        >
          {playing ? <PauseBars /> : <Play />}
        </button>
        <button
          type="button"
          className={iconBtn}
          aria-label={labels.restart}
          disabled={time !== undefined}
          onClick={() => {
            restart();
            onRestart?.();
          }}
        >
          <RotateCcw strokeWidth={1.5} />
        </button>
      </div>

      <Tabs.Content value={active ?? ""} className="outline-none" tabIndex={-1}>
        <div
          key={active}
          className={cn(
            "pointer-events-none absolute inset-0 [&>:not(svg)]:pointer-events-auto",
            switched && "animate-[ui-case-model-swap_0.56s_cubic-bezier(0.45,0,0.2,1)_both]",
          )}
        >
          {stages.map((s, si) => (
            <div
              key={s.id}
              className="absolute rounded-[14px] bg-white/2"
              style={{ left: STAGE_X + si * (STAGE_W + STAGE_GAP), top: STAGE_Y, width: STAGE_W, height: stageH }}
            >
              <span className="absolute left-[9.5px] top-[9.5px] flex h-[17.5px] items-center rounded-[4.5px] bg-surface px-[6px] text-[9.51px] font-medium text-white/62 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08)]">
                {s.label}
              </span>
            </div>
          ))}

          <svg aria-hidden className="pointer-events-none absolute left-0 top-0 overflow-visible text-white/62" width={W} height={H}>
            {stages.map((s, si) => (
              <rect
                key={s.id}
                x={STAGE_X + si * (STAGE_W + STAGE_GAP) + 0.5}
                y={STAGE_Y + 0.5}
                width={STAGE_W - 1}
                height={stageH - 1}
                rx={13.5}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.3}
                strokeDasharray="4 3"
              />
            ))}
            {links}
          </svg>

          {layout.flat().map(({ item, x, y, h, index }) => {
            const status = statusOf(item);
            const reqs = item.requires ?? [];
            const met = reqs.filter(isAvailable).length;
            const entryMet = reqs.length > 0 && met === reqs.length;
            const isOpen = open === item.id;
            const tm = plan.timing(item.id);
            const diamond = (
              <i
                aria-hidden
                className={cn(
                  "absolute size-[8.5px] rotate-45 rounded-[1px] transition-[background-color,box-shadow] duration-[260ms] ease-[ease]",
                  entryMet
                    ? "bg-[#4fb0fe] [box-shadow:inset_0_0_0_1.5px_#4fb0fe,0_0_0_3px_color-mix(in_srgb,#4fb0fe_16%,transparent)] light:bg-[#0190fe] light:[box-shadow:inset_0_0_0_1.5px_#0190fe,0_0_0_3px_color-mix(in_srgb,#0190fe_16%,transparent)] animate-[ui-case-model-met_0.42s_cubic-bezier(0.32,0.72,0.24,1)]"
                    : "bg-surface [box-shadow:inset_0_0_0_1.5px_rgb(255_255_255/0.3)] light:[box-shadow:inset_0_0_0_1.5px_rgb(0_0_0/0.3)]",
                )}
                style={index === 0 ? { left: -4.25, top: h / 2 - 4.25 } : { left: CARD_W / 2 - 4.25, top: -4.25 }}
              />
            );
            const press = () => {
              onItemClick?.(item.id, item);
              setOpen(isOpen ? null : item.id);
            };
            const cardShadow = isOpen
              ? "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_2px_10px_0_rgb(0_0_0/0.5)]"
              : "ring-card-soft hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_2px_0_rgb(0_0_0/0.4)]";

            if (item.kind === "milestone") {
              const reached = status === "done";
              return (
                <div
                  key={item.id}
                  data-case-card=""
                  className={cn("absolute rounded-[864px] bg-surface transition-shadow duration-200 ease-[ease]", cardShadow)}
                  style={{ left: x, top: y, width: CARD_W, height: h }}
                >
                  <button
                    type="button"
                    aria-label={labels.milestone(item.title, reached)}
                    aria-expanded={isOpen}
                    className="absolute inset-0 rounded-[inherit] outline-none focus-visible:[box-shadow:0_0_0_2px_rgb(79_176_254/0.6)]"
                    onClick={press}
                  />
                  {diamond}
                  <span
                    className={cn(
                      "pointer-events-none absolute left-[7px] top-[6px] grid size-[17.5px] place-items-center rounded-[864px] transition-colors duration-500 [&_svg]:size-[10.5px]",
                      reached ? "bg-[#4fb0fe]/14 text-[#4fb0fe] light:bg-[#0190fe]/12 light:text-[#0190fe]" : "bg-white/7 text-white/50",
                    )}
                  >
                    <FlagGlyph />
                  </span>
                  <span
                    className={cn(
                      "pointer-events-none absolute left-[31.5px] top-[7.5px] text-[10.38px] font-medium leading-[14px] transition-colors duration-500",
                      reached ? "text-white/90" : "text-white/62",
                    )}
                  >
                    {item.title}
                  </span>
                </div>
              );
            }
            const elapsed = status === "done" ? tm.end - tm.start : t - tm.start;
            return (
              <div
                key={item.id}
                data-case-card=""
                className={cn(
                  "absolute rounded-[10.5px] bg-surface transition-shadow duration-200 ease-[ease]",
                  item.optional ? "outline-1 -outline-offset-1 outline-dashed outline-white/18" : cardShadow,
                )}
                style={{ left: x, top: y, width: CARD_W, height: h }}
              >
                <button
                  type="button"
                  aria-label={labels.task(item.title, labels.taskStatuses[status], item.subtitle, item.optional)}
                  aria-expanded={isOpen}
                  className="absolute inset-0 rounded-[inherit] outline-none focus-visible:[box-shadow:0_0_0_2px_rgb(79_176_254/0.6)]"
                  onClick={press}
                />
                {diamond}
                <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <span
                    key={run}
                    className={cn(
                      "absolute",
                      index === 0 ? "left-[241px] top-0 h-full w-[140%]" : "left-0 top-[96.5px] h-[140%] w-full",
                      status !== "working"
                        ? cn("opacity-0", !(entryMet && status !== "skipped") && (index === 0 ? "[transform:translateX(-220%)]" : "[transform:translateY(-220%)]"))
                        : index === 0
                          ? "animate-[ui-case-model-pass_1.15s_cubic-bezier(0.35,0.05,0.45,0.95)_both]"
                          : "animate-[ui-case-model-pass-y_1.15s_cubic-bezier(0.35,0.05,0.45,0.95)_both]",
                    )}
                  >
                    {BLOBS.map((b, bi) => (
                      <i
                        key={bi}
                        className="absolute bg-[radial-gradient(closest-side,rgb(79_176_254/0.14),transparent)]"
                        style={{
                          left: b.x,
                          top: b.y,
                          width: b.size,
                          height: b.size,
                          ["--x0" as string]: b.from[0],
                          ["--y0" as string]: b.from[1],
                          ["--r0" as string]: b.from[2],
                          ["--s0" as string]: b.from[3],
                          ["--x1" as string]: b.to[0],
                          ["--y1" as string]: b.to[1],
                          ["--r1" as string]: b.to[2],
                          ["--s1" as string]: b.to[3],
                          animation: `ui-case-model-drift ${b.drift} ease-in-out ${b.delay} infinite, ui-case-model-morph ${b.morph} ease-in-out infinite`,
                        }}
                      />
                    ))}
                  </span>
                </span>
                <span className={cn("pointer-events-none absolute left-[10.5px] top-[10.5px]", glyphBox)}>{iconOf(item, status)}</span>
                <span className="pointer-events-none absolute left-[43.5px] right-[10px] top-[8px] flex flex-col">
                  <b
                    className={cn(
                      "block truncate text-[11.24px] font-medium leading-[14px]",
                      busyOf(item)
                        ? "bg-[linear-gradient(90deg,var(--color-white)_40%,color-mix(in_srgb,var(--color-white)_35%,transparent)_50%,var(--color-white)_60%)] bg-[length:250%_100%] bg-clip-text text-transparent animate-[ui-case-model-shimmer_1.8s_linear_infinite]"
                        : item.optional
                          ? "text-white/62"
                          : "text-white",
                    )}
                  >
                    {item.title}
                  </b>
                  {item.subtitle && (
                    <span className={cn("block truncate text-[10.38px] leading-[14px]", item.optional ? "text-white/50 light:text-[rgb(0_0_0/0.27)]" : "text-white/50")}>
                      {item.subtitle}
                    </span>
                  )}
                </span>
                <div className="pointer-events-none absolute bottom-[5px] left-[5.5px] right-[5px] flex h-[26px] items-center justify-between rounded-[7px] bg-white/3 pl-[3.5px] pr-[5px] text-[9.51px] font-medium ring-inset">
                  {pill(item, status)}
                  {item.optional ? (
                    <span className="text-white/50 light:text-black/60">{item.note}</span>
                  ) : status === "waiting" ? (
                    reqs.length > 0 && (
                      <span className="flex items-center gap-[4.5px] text-white/50 light:text-black/60">
                        <svg viewBox="0 0 12 12" className="size-3 -rotate-90" aria-hidden>
                          <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeOpacity={0.5} strokeWidth="1.5" />
                          <circle
                            cx="6"
                            cy="6"
                            r="4.5"
                            fill="none"
                            className="stroke-[#4fb0fe] light:stroke-[#0190fe]"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            style={{
                              strokeDasharray: `${(28.27 * met) / reqs.length} 28.27`,
                              transition: "stroke-dasharray 0.4s cubic-bezier(0.32, 0.72, 0.24, 1)",
                            }}
                          />
                        </svg>
                        {met}/{reqs.length}
                      </span>
                    )
                  ) : (
                    <span className="text-white/50 light:text-black/60">{labels.seconds(Math.max(1, Math.round(elapsed)))}</span>
                  )}
                </div>
              </div>
            );
          })}

          {openBox && (
            <Details
              box={openBox}
              stage={stages[openBox.stage]!}
              status={statusOf(openBox.item)}
              t={t}
              start={plan.timing(openBox.item.id).start}
              icon={iconOf(openBox.item, statusOf(openBox.item), true)}
              glyphBox={glyphBox}
              pill={pill(openBox.item, statusOf(openBox.item))}
              labels={labels}
              criteria={(openBox.item.requires ?? []).map((r) => {
                const isFile = plan.fileAt.has(r);
                const target = plan.items.get(r);
                const ok = isAvailable(r);
                const label = isFile ? (files.find((f) => f.id === r)?.label ?? r) : (target?.title ?? r);
                const kind =
                  openBox.item.kind === "milestone"
                    ? ok
                      ? labels.done
                      : labels.notYet
                    : isFile
                      ? ok
                        ? labels.inFile
                        : labels.notInYet
                      : target?.kind === "milestone"
                        ? labels.kindMilestone
                        : labels.kindTask;
                return { id: r, label, kind, ok };
              })}
            />
          )}
        </div>
      </Tabs.Content>

      <span aria-live="polite" className="sr-only" style={{ top: H }}>
        {announce}
      </span>
    </Tabs.Root>
  );
}

interface DetailsProps {
  box: { item: CaseItem; x: number; y: number; h: number };
  stage: CaseStage;
  status: CaseTaskStatus;
  t: number;
  start: number;
  icon: ReactNode;
  glyphBox: string;
  pill: ReactNode;
  labels: CaseModelLabels;
  criteria: { id: string; label: string; kind: string; ok: boolean }[];
}

/** Details popover of a card: who, where, since when, and what it waits on. */
function Details({ box, stage, status, t, start, icon, glyphBox, pill, labels, criteria }: DetailsProps) {
  const { item } = box;
  const left = Math.min(Math.max(0, box.x - 20.5), W - POP_W);
  const row = "flex h-[19px] items-center justify-between";
  const started = status === "working" || status === "done";
  return (
    <div
      role="dialog"
      aria-label={item.title}
      data-case-pop=""
      className="absolute z-20 w-[259.5px] origin-top rounded-[10.5px] bg-[#232326] light:bg-[#fff] px-[5px] pb-[10px] pt-[9px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_16px_40px_-8px_rgb(0_0_0/0.7)] animate-[ui-case-model-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both]"
      style={{ left, top: box.y + box.h + 8 } as CSSProperties}
    >
      <div className="flex h-6 items-start justify-between pl-[5.5px] pr-[5px]">
        <div className="flex min-w-0 gap-[8.5px]">
          <span className={glyphBox}>{icon}</span>
          <span className="-mt-[1.5px] flex min-w-0 flex-col">
            <b className="truncate text-[11.24px] font-medium leading-[14px] text-white">{item.title}</b>
            <span className="truncate text-[10.38px] leading-[14px] text-white/50 light:text-black/60">
              {item.kind === "milestone" ? labels.kindMilestone : item.subtitle}
            </span>
          </span>
        </div>
        {pill}
      </div>
      {item.kind === "task" && (
        <dl className="mt-[14px] rounded-[7px] bg-white/3 px-[7.5px] py-[2.5px] text-[9.51px] ring-inset">
          <div className={row}>
            <dt className="flex items-center gap-[6px] text-white/50 [&_svg]:size-[11px]">
              <StageGlyph />
              {labels.stage}
            </dt>
            <dd className="text-white/90">{stage.label}</dd>
          </div>
          <div className={row}>
            <dt className="flex items-center gap-[6px] text-white/50 light:text-black/60">
              <Clock className="size-[11px]" strokeWidth={1.25} />
              {labels.startedAt}
            </dt>
            <dd className="text-white/90">{started ? labels.ago(Math.max(1, Math.round(t - start))) : labels.notYet}</dd>
          </div>
        </dl>
      )}
      {criteria.length > 0 && (
        <>
          <p className={cn("pl-[5.5px] text-[9.51px] leading-[12px] text-white/50 light:text-black/60", item.kind === "task" ? "mt-[7.5px]" : "mt-[16px]")}>
            {item.kind === "task" ? labels.startsWhen : labels.reachedWhen}
          </p>
          <ul className="mt-[9.5px] flex flex-col gap-[7px] pl-[5.5px] pr-[5px]">
            {criteria.map((c) => (
              <li key={c.id} className="flex h-[15.5px] items-center gap-[6px] text-[9.94px]">
                <span
                  className={cn(
                    "grid size-[15.5px] shrink-0 place-items-center rounded-[4.5px] [&_svg]:size-[9.5px]",
                    c.ok ? "bg-[#7dcf9f]/14 text-[#7dcf9f] light:bg-[#1e8a4f]/12 light:text-[#197a45]" : "bg-[#272729] light:bg-black/5 text-white/50",
                  )}
                >
                  {c.ok ? <Check strokeWidth={2} /> : <Clock strokeWidth={1.5} />}
                </span>
                <span className="min-w-0 flex-1 truncate text-white/62">{c.label}</span>
                <span className="text-white/50 light:text-black/60">{c.kind}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
