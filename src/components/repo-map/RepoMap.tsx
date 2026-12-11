import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Folder, GitBranch } from "lucide-react";
import { cn } from "@/lib/cn";

/** A rectangle in percent of its parent area: `[x, y, width, height]`. */
export type RepoMapRect = [number, number, number, number];

export interface RepoMapAgent {
  id: string;
  /** Label in the legend, e.g. "Auth agent". */
  name: string;
  /** Agent colour (hex). Tints the files it touches and its token. */
  color: string;
  /** Lit cells (0-8, row-major) of the 3x3 dot glyph that identifies the agent. */
  glyph: number[];
}

export interface RepoMapFile {
  id: string;
  /** File name shown in the tile. */
  name: string;
  /** Line count shown while the file is untouched. */
  lines: number;
  /** Tile placement in percent of the directory's tile area. */
  rect: RepoMapRect;
  /** Already changed before the timeline starts. */
  changed?: { agent: string; added: number; removed: number };
}

export interface RepoMapDirectory {
  /** Directory path shown above its files, e.g. "src/app". */
  name: string;
  /** Placement in percent of the map. */
  rect: RepoMapRect;
  files: RepoMapFile[];
}

/** Agent token waits on a file without editing it. */
export interface RepoMapParkEvent {
  type: "park";
  /** Start time in ms from the beginning of the timeline. */
  at: number;
  agent: string;
  file: string;
}

/** Agent edits a file; when `duration` elapses the file shows its diff. */
export interface RepoMapEditEvent {
  type: "edit";
  at: number;
  agent: string;
  file: string;
  duration: number;
  added: number;
  removed: number;
  /** When the agent picked up the file (counts towards its total). Defaults to `at`. */
  assignedAt?: number;
}

/** Two agents edit the same file; after `duration` the conflict resolves in favour of `resolvedBy`. */
export interface RepoMapConflictEvent {
  type: "conflict";
  at: number;
  agents: string[];
  file: string;
  duration: number;
  resolvedBy: string;
  added: number;
  removed: number;
}

export type RepoMapEvent = RepoMapParkEvent | RepoMapEditEvent | RepoMapConflictEvent;

/** Every UI text, so the map can be translated. Entries with numbers return nodes or strings as noted. */
export interface RepoMapLabels {
  /** Accessible name of the agent legend. */
  agents: string;
  /** Accessible name of the map. */
  fileMap: (repo: string) => string;
  /** Line count in an untouched tile, e.g. "120 lines" (the number stays its own text node). */
  lines: (count: number) => ReactNode;
  /** Accessible description of an untouched tile. */
  fileDescription: (file: string, lines: number) => string;
  /** Accessible description of a changed tile. */
  changedDescription: (file: string, added: number, removed: number, agent: string) => string;
  /** Accessible description of a tile being edited. */
  editingDescription: (file: string, agent: string) => string;
  /** Accessible description of a conflicted tile; `conflictText` is the `conflictText` prop. */
  conflictDescription: (file: string, conflictText: string) => string;
}

export interface RepoMapProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Repository name, e.g. "acme/web". */
  repo: string;
  /** Branch the agents work on. */
  branch?: string;
  agents: RepoMapAgent[];
  /** Directories and their files, laid out as a treemap. */
  directories: RepoMapDirectory[];
  /** Timeline of agent activity. */
  events?: RepoMapEvent[];
  /** Total file count in the header. Defaults to the number of files on the map. */
  totalFiles?: number;
  /** Play the timeline on mount. When false the map shows `time`. */
  autoPlay?: boolean;
  /** Restart the timeline after it ends. */
  loop?: boolean;
  /** Pause in ms before looping. */
  loopDelay?: number;
  /** Timeline position in ms when not auto-playing. */
  time?: number;
  /** Copy after the changed count. */
  changedLabel?: (changed: number, total: number) => string;
  /** Conflict badge copy. */
  conflictLabel?: (count: number) => string;
  /** Text shown in a conflicted tile. */
  conflictText?: string;
  /** Called when a file tile is clicked. */
  onFileSelect?: (file: RepoMapFile) => void;
  /** Override any UI text. */
  labels?: Partial<RepoMapLabels>;
}

const defaultLabels: RepoMapLabels = {
  agents: "Agents",
  fileMap: (repo) => `${repo} file map`,
  lines: (n) => <>{n} lines</>,
  fileDescription: (file, lines) => `${file} ${lines} lines`,
  changedDescription: (file, added, removed, agent) => `${file}, +${added} -${removed} by ${agent}`,
  editingDescription: (file, agent) => `${file}, being edited by ${agent}`,
  conflictDescription: (file, conflictText) => `${file}, ${conflictText}`,
};

/* ---------- timeline ---------- */

type FileStatus =
  | { kind: "idle" }
  | { kind: "editing"; agent: string }
  | { kind: "conflict" }
  | { kind: "changed"; agent: string; added: number; removed: number; via?: "conflict" };

interface Snapshot {
  files: Record<string, FileStatus>;
  /** agent -> file it is on / heading to, plus whether it's done with everything. */
  tokens: Record<string, { file: string; done: boolean }>;
  counts: Record<string, number>;
}

function snapshot(dirs: RepoMapDirectory[], agents: RepoMapAgent[], events: RepoMapEvent[], t: number): Snapshot {
  const files: Record<string, FileStatus> = {};
  const touched: Record<string, Set<string>> = {};
  for (const a of agents) touched[a.id] = new Set();
  for (const d of dirs)
    for (const f of d.files) {
      files[f.id] = f.changed ? { kind: "changed", ...f.changed } : { kind: "idle" };
      if (f.changed) touched[f.changed.agent]?.add(f.id);
    }
  const tokens: Snapshot["tokens"] = {};
  const sorted = [...events].sort((a, b) => a.at - b.at);
  for (const e of sorted) {
    if (e.type === "edit" && (e.assignedAt ?? e.at) <= t) touched[e.agent]?.add(e.file);
    if (e.at > t) continue;
    if (e.type === "park") {
      tokens[e.agent] = { file: e.file, done: false };
    } else if (e.type === "edit") {
      const end = e.at + e.duration;
      tokens[e.agent] = { file: e.file, done: end <= t };
      files[e.file] =
        end <= t ? { kind: "changed", agent: e.agent, added: e.added, removed: e.removed } : { kind: "editing", agent: e.agent };
    } else {
      const end = e.at + e.duration;
      for (const a of e.agents) {
        touched[a]?.add(e.file);
        tokens[a] = { file: e.file, done: end <= t };
      }
      files[e.file] =
        end <= t
          ? { kind: "changed", agent: e.resolvedBy, added: e.added, removed: e.removed, via: "conflict" }
          : { kind: "conflict" };
    }
  }
  // An agent whose last event finished keeps its token only if a later event exists.
  for (const a of agents) {
    const tok = tokens[a.id];
    if (!tok?.done) continue;
    const later = sorted.some((e) => e.at > t && (e.type === "conflict" ? e.agents.includes(a.id) : e.agent === a.id));
    tok.done = !later;
  }
  const counts: Record<string, number> = {};
  for (const a of agents) counts[a.id] = touched[a.id].size;
  return { files, tokens, counts };
}

function boundaries(events: RepoMapEvent[]) {
  const set = new Set<number>([0]);
  for (const e of events) {
    set.add(e.at);
    if (e.type === "edit") {
      set.add(e.assignedAt ?? e.at);
      set.add(e.at + e.duration);
    }
    if (e.type === "conflict") set.add(e.at + e.duration);
  }
  return [...set].sort((a, b) => a - b);
}

function useTimeline(events: RepoMapEvent[], autoPlay: boolean, loop: boolean, loopDelay: number, time: number) {
  // api-audit-ignore mirror-state `t` is the timeline clock (an animation phase); `autoPlay` only picks its first frame, `time` is the controlled position.
  const [t, setT] = useState(autoPlay ? 0 : time);
  useEffect(() => {
    if (!autoPlay) {
      setT(time);
      return;
    }
    const marks = boundaries(events);
    const end = marks[marks.length - 1] ?? 0;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const run = () => {
      setT(0);
      timers = marks.map((m) => setTimeout(() => setT(m), m));
      if (loop) timers.push(setTimeout(run, end + loopDelay));
    };
    run();
    return () => timers.forEach(clearTimeout);
  }, [events, autoPlay, loop, loopDelay, time]);
  return t;
}

/* ---------- geometry ---------- */

const HEADER_H = 19;
const GAP = 2; // half gap between dirs / tiles
const TOKEN = 20;
const TOKEN_INSET = 6;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function place(rect: RepoMapRect, area: Box): Box {
  return {
    x: area.x + (rect[0] / 100) * area.w + GAP,
    y: area.y + (rect[1] / 100) * area.h + GAP,
    w: (rect[2] / 100) * area.w - GAP * 2,
    h: (rect[3] / 100) * area.h - GAP * 2,
  };
}

const mix = (color: string, pct: number, base = "#2c2c2e") => `color-mix(in srgb, ${color} ${pct}%, ${base})`;

const WARN = "#e2a35f";

/* ---------- pieces ---------- */

function Glyph({ agent, animated, className }: { agent: RepoMapAgent; animated: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("grid shrink-0 grid-cols-3 gap-[1.5px]", className)}>
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={cn("size-[0.1875rem] rounded-[0.5px]", animated && agent.glyph.includes(i) && "animate-pulse-soft")}
          style={{
            backgroundColor: agent.glyph.includes(i) ? agent.color : "transparent",
            animationDelay: `${-((i * 7 + agent.id.length * 3) % 9) * 0.19}s`,
            animationDuration: `${1.1 + ((i * 5) % 4) * 0.25}s`,
          }}
        />
      ))}
    </span>
  );
}

function Tile({
  file,
  box,
  status,
  agentById,
  conflictText,
  text,
  onSelect,
  reduced,
  labelMinWidth,
}: {
  file: RepoMapFile;
  box: Box;
  status: FileStatus;
  agentById: Record<string, RepoMapAgent>;
  conflictText: string;
  text: RepoMapLabels;
  onSelect?: (f: RepoMapFile) => void;
  reduced: boolean;
  /** Narrowest tile that still shows its label (wider when the whole map is squeezed). */
  labelMinWidth: number;
}) {
  const agent = status.kind === "editing" || status.kind === "changed" ? agentById[status.agent] : undefined;
  const conflict = status.kind === "conflict";
  const showLabel = box.w >= labelMinWidth;
  const tint = agent ? agent.color : conflict ? WARN : undefined;
  const style: CSSProperties = {
    left: box.x,
    top: box.y,
    width: box.w,
    height: box.h,
    borderColor: tint ? mix(tint, conflict ? 45 : 24, "#39393b") : undefined,
  };
  const desc =
    status.kind === "changed"
      ? text.changedDescription(file.name, status.added, status.removed, agentById[status.agent]?.name ?? status.agent)
      : status.kind === "editing"
        ? text.editingDescription(file.name, agent?.name ?? "")
        : status.kind === "conflict"
          ? text.conflictDescription(file.name, conflictText)
          : text.fileDescription(file.name, file.lines);
  // Overlay key: same agent keeps the same overlay from editing to changed, so it doesn't re-rise.
  const overlayKey = conflict ? "conflict" : agent ? `${agent.id}${status.kind === "changed" && status.via ? "-r" : ""}` : null;
  const editing = status.kind === "editing";
  return (
    <button
      type="button"
      title={file.name}
      aria-description={desc}
      onClick={() => onSelect?.(file)}
      className="group absolute flex flex-col justify-start overflow-hidden rounded-sm border border-[#39393b] bg-[#2c2c2e] text-left transition-[border-color,filter] duration-300 hover:brightness-[1.12] focus-visible:outline-offset-1"
      style={style}
    >
      <AnimatePresence initial={false}>
        {overlayKey && tint && (
          <motion.span
            key={overlayKey}
            aria-hidden
            className="absolute inset-x-0 bottom-0"
            initial={reduced ? { height: "100%", opacity: 0 } : { height: "0%", opacity: 1 }}
            animate={{ height: "100%", opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5 } }}
            transition={{ height: { duration: 0.7, ease: [0.33, 0, 0.2, 1] }, opacity: { duration: 0.3 } }}
            style={{ backgroundColor: mix(tint, conflict ? 26 : 12) }}
          >
            {/* leading edge glow */}
            <span
              className="absolute inset-x-0 top-0 h-10 transition-opacity duration-500"
              style={{
                opacity: editing || conflict ? 1 : 0,
                background: `linear-gradient(to bottom, ${mix(tint, 30, "#3a3a3c")}, transparent)`,
              }}
            />
          </motion.span>
        )}
      </AnimatePresence>
      {(editing || conflict) && !reduced && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 animate-shimmer"
          style={{
            backgroundImage:
              "linear-gradient(100deg, transparent 30%, rgb(255 255 255 / 0.07) 45%, rgb(255 255 255 / 0.1) 50%, transparent 65%)",
            backgroundSize: "250% 100%",
          }}
        />
      )}
      {showLabel && (
        <span
          className="relative block px-2 pt-[0.25rem] text-[0.75rem] leading-[0.9375rem] whitespace-nowrap"
          style={{ maskImage: "linear-gradient(to right, black calc(100% - 14px), transparent calc(100% - 2px))" }}
        >
          <span className={cn("block transition-colors duration-300", conflict ? "text-[#f5b878]" : "text-fg")}>
            {file.name}
          </span>
          {box.h >= 34 && (
            <span className="block">
              {status.kind === "changed" ? (
                <>
                  <span className="text-[#6cc48f]">+{status.added}</span>{" "}
                  <span className="text-[#e5817a]">−{status.removed}</span>
                </>
              ) : conflict ? (
                <span className="text-[#d9a066]">{conflictText}</span>
              ) : (
                <span className="text-muted">{text.lines(file.lines)}</span>
              )}
            </span>
          )}
        </span>
      )}
    </button>
  );
}

/* ---------- main ---------- */

/** Treemap of a repository with agent tokens moving across files, tinting what they touch and flagging conflicts. */
export function RepoMap({
  repo,
  branch,
  agents,
  directories,
  events = [],
  totalFiles,
  autoPlay = true,
  loop = false,
  loopDelay = 1500,
  time = Number.POSITIVE_INFINITY,
  changedLabel = (_c, total) => `of ${total} files changed`,
  conflictLabel = (n) => `${n} conflict${n === 1 ? "" : "s"}`,
  conflictText = "Conflict",
  onFileSelect,
  labels,
  className,
  ...rest
}: RepoMapProps) {
  const text = { ...defaultLabels, ...labels };
  const reduced = !!useReducedMotion();
  const t = useTimeline(events, autoPlay && !reduced, loop, loopDelay, reduced && autoPlay ? Number.POSITIVE_INFINITY : time);
  const snap = useMemo(() => snapshot(directories, agents, events, t), [directories, agents, events, t]);
  const agentById = useMemo(() => Object.fromEntries(agents.map((a) => [a.id, a])), [agents]);
  const total = totalFiles ?? directories.reduce((n, d) => n + d.files.length, 0);
  const changed = Object.values(snap.files).filter((s) => s.kind !== "idle").length;
  const conflicts = Object.values(snap.files).filter((s) => s.kind === "conflict").length;

  const mapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth - 2, h: el.clientHeight - 2 });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => {
    const area: Box = { x: 1, y: 1, w: size.w, h: size.h };
    const fileBoxes: Record<string, Box> = {};
    const dirBoxes = directories.map((d) => {
      const box = place(d.rect, area);
      const tiles: Box = { x: box.x, y: box.y + HEADER_H, w: box.w, h: box.h - HEADER_H };
      for (const f of d.files) fileBoxes[f.id] = place(f.rect, tiles);
      return { dir: d, box };
    });
    return { dirBoxes, fileBoxes };
  }, [directories, size]);

  // Token slots: agents on the same file sit side by side.
  const tokenPos = useMemo(() => {
    const byFile: Record<string, string[]> = {};
    for (const a of agents) {
      const tok = snap.tokens[a.id];
      if (tok) (byFile[tok.file] ??= []).push(a.id);
    }
    const pos: Record<string, { x: number; y: number }> = {};
    for (const [file, ids] of Object.entries(byFile)) {
      const b = layout.fileBoxes[file];
      if (!b) continue;
      ids.forEach((id, i) => {
        pos[id] = {
          x: b.x + Math.min(TOKEN_INSET, (b.w - TOKEN) / 2) + i * (TOKEN + 2),
          y: b.y + b.h - TOKEN - Math.min(TOKEN_INSET, (b.h - TOKEN) / 2),
        };
      });
    }
    return pos;
  }, [agents, snap.tokens, layout]);

  return (
    <div {...rest} className={cn("flex w-[45rem] max-w-full animate-fade-in flex-col", className)}>
      <div className="flex h-5 items-center gap-2">
        <Folder aria-hidden className="size-4 text-[#5b8def]" strokeWidth={1.75} />
        <span className="text-[0.84375rem] font-semibold text-fg">{repo}</span>
        {branch && (
          <span className="ml-0.5 inline-flex h-5 items-center gap-1 rounded-sm bg-[#2c2c2e] px-1.5 text-[0.75rem] text-muted">
            <GitBranch aria-hidden className="size-3" strokeWidth={1.75} />
            {branch}
          </span>
        )}
        <span className="ml-auto flex items-center gap-2 text-[0.75rem]" aria-live="polite">
          <AnimatePresence>
            {conflicts > 0 && (
              <motion.span
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex h-5 items-center rounded-sm bg-[#423424] px-1.5 text-[#f5b878]"
              >
                {conflictLabel(conflicts)}
              </motion.span>
            )}
          </AnimatePresence>
          <span className="text-muted">
            <span className="font-semibold text-fg tabular-nums">{changed}</span> {changedLabel(changed, total)}
          </span>
        </span>
      </div>

      <ul className="mt-[0.5625rem] flex gap-[0.34375rem]" aria-label={text.agents}>
        {agents.map((a) => (
          <li
            key={a.id}
            className="flex h-[1.625rem] items-center gap-2 rounded-md bg-[#2b2b2d] pr-1 pl-2.5 text-[0.75rem] text-fg"
          >
            <Glyph agent={a} animated={!reduced && !!snap.tokens[a.id] && !snap.tokens[a.id].done} />
            <span className="ml-0.5">{a.name}</span>
            <span className="inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-[0.3125rem] bg-[#38383b] px-1 text-[0.71875rem] text-muted tabular-nums">
              {snap.counts[a.id] ?? 0}
            </span>
          </li>
        ))}
      </ul>

      <div
        ref={mapRef}
        className="relative mt-[0.9375rem] h-[21.125rem] rounded-xl border border-white/[0.035] bg-[#1c1c1e]"
        role="group"
        aria-label={text.fileMap(repo)}
      >
        {size.w > 0 &&
          layout.dirBoxes.map(({ dir, box }) => (
            <div
              key={dir.name}
              className="absolute rounded-md bg-[#212123]"
              style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
            >
              <div className="h-[1.1875rem] truncate pl-[0.4375rem] text-[0.71875rem] leading-[1.1875rem] text-muted">{dir.name}</div>
            </div>
          ))}
        {size.w > 0 &&
          directories.flatMap((d) =>
            d.files.map((f) => (
              <Tile
                key={f.id}
                file={f}
                box={layout.fileBoxes[f.id]}
                status={snap.files[f.id]}
                agentById={agentById}
                conflictText={conflictText}
                text={text}
                onSelect={onFileSelect}
                reduced={reduced}
                labelMinWidth={size.w < 700 ? 72 : 52}
              />
            )),
          )}
        {size.w > 0 &&
          agents.map((a) => {
            const p = tokenPos[a.id];
            const tok = snap.tokens[a.id];
            if (!p || !tok) return null;
            return (
              <motion.span
                key={a.id}
                aria-hidden
                className="pointer-events-none absolute top-0 left-0 grid place-items-center rounded-[0.3125rem] border"
                style={{
                  width: TOKEN,
                  height: TOKEN,
                  backgroundColor: mix(a.color, 26, "#1f1f21"),
                  borderColor: mix(a.color, 34, "#2c2c2e"),
                  boxShadow: "0 2px 6px rgb(0 0 0 / 0.35)",
                }}
                initial={{ x: p.x, y: p.y, opacity: 0 }}
                animate={{ x: p.x, y: p.y, opacity: tok.done ? 0 : 1 }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { x: { duration: 0.5, ease: [0.45, 0, 0.2, 1] }, y: { duration: 0.5, ease: [0.45, 0, 0.2, 1] }, opacity: { duration: 0.25 } }
                }
              >
                <Glyph agent={a} animated={!reduced} />
              </motion.span>
            );
          })}
      </div>
    </div>
  );
}
