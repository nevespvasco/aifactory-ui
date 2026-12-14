import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Folder } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** A rectangle in percent of its parent area: `[x, y, width, height]`. */
export type RepoMapRect = [number, number, number, number];

export interface RepoMapAgent {
  id: string;
  /** Label in the legend, e.g. "Auth agent". */
  name: string;
  /** Agent colour (any CSS colour, alpha included). Tints the files it touches and its token. */
  color: string;
  /** Lit cells (0-8, row-major) of the 3x3 dot glyph that identifies the agent. */
  glyph: number[];
}

export interface RepoMapFile {
  id: string;
  /** File name shown in the tile. */
  name: string;
  /** Full path used in the tooltip and accessible name. Defaults to `<directory>/<name>`. */
  path?: string;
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
  /** @deprecated The map is no longer labelled; kept so existing `labels` objects still type-check. */
  fileMap: (repo: string) => string;
  /** Line count in an untouched tile and in the tooltip, e.g. "120 lines". */
  lines: (count: number) => ReactNode;
  /** Accessible name of an untouched tile (`file` is the full path). */
  fileDescription: (file: string, lines: number) => string;
  /** Accessible name of a changed tile. */
  changedDescription: (file: string, added: number, removed: number, agent: string, lines: number) => string;
  /** Accessible name of a tile being edited. */
  editingDescription: (file: string, agent: string, lines: number) => string;
  /** Accessible name of a conflicted tile; `conflictText` is the `conflictText` prop. */
  conflictDescription: (file: string, conflictText: string, lines: number) => string;
  /** Live status line announcing the latest edit. */
  editingStatus: (agent: string, file: string) => string;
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
  /** Agent whose files are highlighted (controlled). `null` highlights nothing. */
  selectedAgent?: string | null;
  /** Initially highlighted agent (uncontrolled). */
  defaultSelectedAgent?: string | null;
  /** Called when a legend button toggles the highlighted agent. */
  onSelectedAgentChange?: (agent: string | null) => void;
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
  lines: (n) => `${n} lines`,
  fileDescription: (file, lines) => `${file}, ${lines} lines`,
  changedDescription: (file, added, removed, agent, lines) =>
    `${file}, ${lines} lines, changed by ${agent}, +${added} −${removed}`,
  editingDescription: (file, agent, lines) => `${file}, ${lines} lines, ${agent} editing`,
  conflictDescription: (file, conflictText, lines) => `${file}, ${lines} lines, ${conflictText}`,
  editingStatus: (agent, file) => `${agent} is editing ${file}`,
};

const KEYFRAMES =
  "@keyframes ui-repo-map-fill{from{clip-path:inset(100% 0 0)}to{clip-path:inset(0% 0 0)}}" +
  "@keyframes ui-repo-map-sheen{from{background-position:-200% 0}to{background-position:300% 0}}" +
  "@keyframes ui-repo-map-pop{from{opacity:0;scale:0.6}}" +
  "@keyframes ui-repo-map-tip{from{opacity:0;transform:translateY(3px) scale(0.97)}}";

/* ---------- timeline ---------- */

type FileStatus =
  | { kind: "idle" }
  | { kind: "editing"; agent: string }
  | { kind: "conflict"; agents: string[] }
  | { kind: "changed"; agent: string; added: number; removed: number; via?: "conflict" };

interface Snapshot {
  files: Record<string, FileStatus>;
  /** agent -> file it is on / heading to, plus whether it's done with everything. */
  tokens: Record<string, { file: string; done: boolean; editing: boolean }>;
  counts: Record<string, number>;
  /** Latest edit still running: who and where. */
  latest?: { agent: string; file: string };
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
  let latest: Snapshot["latest"];
  const sorted = [...events].sort((a, b) => a.at - b.at);
  for (const e of sorted) {
    if (e.type === "edit" && (e.assignedAt ?? e.at) <= t) touched[e.agent]?.add(e.file);
    if (e.at > t) continue;
    if (e.type === "park") {
      tokens[e.agent] = { file: e.file, done: false, editing: false };
    } else if (e.type === "edit") {
      const end = e.at + e.duration;
      tokens[e.agent] = { file: e.file, done: end <= t, editing: end > t };
      files[e.file] =
        end <= t ? { kind: "changed", agent: e.agent, added: e.added, removed: e.removed } : { kind: "editing", agent: e.agent };
      if (end > t) latest = { agent: e.agent, file: e.file };
    } else {
      const end = e.at + e.duration;
      for (const a of e.agents) {
        touched[a]?.add(e.file);
        tokens[a] = { file: e.file, done: end <= t, editing: end > t };
      }
      files[e.file] =
        end <= t
          ? { kind: "changed", agent: e.resolvedBy, added: e.added, removed: e.removed, via: "conflict" }
          : { kind: "conflict", agents: e.agents };
      if (end > t && e.agents.length) latest = { agent: e.agents[e.agents.length - 1], file: e.file };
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
  return { files, tokens, counts, latest };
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

const MAP_PAD = 2;
const DIR_GAP = 1; // half gap between directories
const DIR_HEADER = 21;
const DIR_PAD = 2;
const TILE_GAP = 1.5; // half gap between tiles
const TOKEN = 22;
const TOKEN_INSET = 4.5;
const TIP_W = 180;
const TIP_H = 57;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function place(rect: RepoMapRect, area: Box, gap: number): Box {
  return {
    x: area.x + (rect[0] / 100) * area.w + gap,
    y: area.y + (rect[1] / 100) * area.h + gap,
    w: (rect[2] / 100) * area.w - gap * 2,
    h: (rect[3] / 100) * area.h - gap * 2,
  };
}

/** `pct`% of the agent colour over transparent (keeps the colour's own alpha in the mix). */
const tint = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;

const WARN = "#f2a15c";

const pathOf = (dir: RepoMapDirectory, f: RepoMapFile) => f.path ?? (dir.name === "/" ? f.name : `${dir.name.replace(/\/$/, "")}/${f.name}`);

/* ---------- pieces ---------- */

function Glyph({ agent, animated }: { agent: RepoMapAgent; animated: boolean }) {
  const cells = [...agent.glyph].sort((a, b) => a - b);
  return (
    <span
      aria-hidden
      className="grid size-4 shrink-0 grid-cols-[repeat(3,3px)] grid-rows-[repeat(3,3px)] place-content-center gap-[1.5px]"
    >
      {cells.map((i) => {
        const row = Math.floor(i / 3);
        const col = i % 3;
        return (
          <i
            key={animated ? `${i}a` : i}
            className={cn("rounded-[1px]", animated && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both] [--pixel-min:0.2]")}
            style={{
              gridRow: row + 1,
              gridColumn: col + 1,
              backgroundColor: agent.color,
              animationDelay: animated ? `${(row + col) * 0.12}s` : undefined,
            }}
          />
        );
      })}
    </span>
  );
}

function Tile({
  file,
  path,
  box,
  status,
  agentById,
  conflictText,
  text,
  onSelect,
  labelMinWidth,
  hasToken,
  dimmed,
  onTip,
}: {
  file: RepoMapFile;
  path: string;
  box: Box;
  status: FileStatus;
  agentById: Record<string, RepoMapAgent>;
  conflictText: string;
  text: RepoMapLabels;
  onSelect?: (f: RepoMapFile) => void;
  /** Narrowest tile that still shows its label (wider when the whole map is squeezed). */
  labelMinWidth: number;
  hasToken: boolean;
  dimmed: boolean;
  onTip: (id: string | null, delay?: number) => void;
}) {
  const agent = status.kind === "editing" || status.kind === "changed" ? agentById[status.agent] : undefined;
  const conflict = status.kind === "conflict";
  const editing = status.kind === "editing" || conflict;
  const color = agent ? agent.color : conflict ? WARN : undefined;
  const showLabel = box.w >= labelMinWidth;
  const label =
    status.kind === "changed"
      ? text.changedDescription(path, status.added, status.removed, agentById[status.agent]?.name ?? status.agent, file.lines)
      : status.kind === "editing"
        ? text.editingDescription(path, agent?.name ?? status.agent, file.lines)
        : status.kind === "conflict"
          ? text.conflictDescription(path, conflictText, file.lines)
          : text.fileDescription(path, file.lines);
  // Same agent keeps the same overlay from editing to changed, so the fill doesn't replay.
  const overlayKey = conflict ? "conflict" : agent ? `${agent.id}${status.kind === "changed" && status.via ? "-r" : ""}` : null;
  const style: CSSProperties = {
    left: box.x,
    top: box.y,
    width: box.w,
    height: box.h,
    boxShadow: color ? `inset 0 0 0 0.5px ${tint(color, conflict ? 70 : editing ? 50 : 26)}` : undefined,
    backgroundColor: conflict ? tint(WARN, 18) : undefined,
    opacity: dimmed ? 0.4 : undefined,
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect?.(file);
    }
  };
  return (
    <div
      role="img"
      aria-label={label}
      tabIndex={0}
      onClick={() => onSelect?.(file)}
      onKeyDown={onKeyDown}
      onMouseEnter={() => onTip(file.id, 60)}
      onMouseLeave={() => onTip(null)}
      onFocus={() => onTip(file.id)}
      onBlur={() => onTip(null)}
      className="absolute cursor-default overflow-hidden rounded-sm bg-fill-soft pt-1.5 pl-2 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.07)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.06)] transition-[box-shadow,opacity] duration-300 focus-visible:outline-offset-1"
      style={style}
    >
      <AnimatePresence initial={false}>
        {overlayKey && color && (
          <motion.span
            key={overlayKey}
            aria-hidden
            className="absolute inset-0 animate-[ui-repo-map-fill_0.9s_var(--ease-grow)_both]"
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
            style={{ backgroundColor: tint(color, conflict ? 22 : editing ? 15 : 10) }}
          />
        )}
      </AnimatePresence>
      {editing && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 animate-[ui-repo-map-sheen_2.8s_cubic-bezier(0.45,0,0.55,1)_infinite] bg-no-repeat"
          style={{
            backgroundImage:
              "linear-gradient(100deg, transparent 15%, rgb(255 255 255 / 0.11) 50%, transparent 85%)",
            backgroundSize: "80% 100%",
          }}
        />
      )}
      {showLabel && (
        <span
          className={cn(
            "relative block whitespace-nowrap transition-opacity duration-[220ms]",
            hasToken && box.h < 48 && "opacity-0",
          )}
          style={{ maskImage: "linear-gradient(to right, black calc(100% - 14px), transparent calc(100% - 2px))" }}
        >
          <span className={cn("block text-[11.5px] leading-[15px] font-medium", conflict ? "text-[#ffb35c]" : "text-fg")}>
            {file.name}
          </span>
          {box.h >= 34 &&
            (status.kind === "changed" ? (
              <span key="diff" className="block text-[11px] leading-[15px] tabular-nums opacity-85">
                <span className="text-[#6fd398] light:text-[#0b7d3e]">+{status.added}</span>{" "}
                <span className="text-[#ff8a7a] light:text-[#c4320a]">{"−"}{status.removed}</span>
              </span>
            ) : conflict ? (
              <span key="conflict" className="block text-[11px] leading-[15px] text-[#ffb35c]">{conflictText}</span>
            ) : (
              <span key="lines" className="block text-[11px] leading-[15px] text-white/60 tabular-nums opacity-85">{text.lines(file.lines)}</span>
            ))}
        </span>
      )}
    </div>
  );
}

function BranchIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="5.5" cy="5" r="2.5" />
      <circle cx="18.5" cy="5" r="2.5" />
      <circle cx="5.5" cy="19" r="2.5" />
      <path d="M5.5 7.5v9" />
      <path d="M8 19h6.5a4 4 0 0 0 4-4V9.5m-2.5 2.5 2.5-2.5 2.5 2.5" />
    </svg>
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
  selectedAgent: selectedAgentProp,
  defaultSelectedAgent = null,
  onSelectedAgentChange,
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
  const [selected, setSelected] = useControllableState<string | null>({
    value: selectedAgentProp,
    defaultValue: defaultSelectedAgent,
    onChange: onSelectedAgentChange,
  });

  const mapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [tip, setTip] = useState<string | null>(null);
  const tipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(tipTimer.current), []);
  const showTip = (id: string | null, delay = 0) => {
    clearTimeout(tipTimer.current);
    if (id && delay) tipTimer.current = setTimeout(() => setTip(id), delay);
    else setTip(id);
  };

  const layout = useMemo(() => {
    const area: Box = { x: MAP_PAD, y: MAP_PAD, w: size.w - MAP_PAD * 2, h: size.h - MAP_PAD * 2 };
    const fileBoxes: Record<string, Box> = {};
    const paths: Record<string, string> = {};
    const dirBoxes = directories.map((d) => {
      const box = place(d.rect, area, DIR_GAP);
      const tiles: Box = { x: box.x + DIR_PAD, y: box.y + DIR_HEADER, w: box.w - DIR_PAD * 2, h: box.h - DIR_HEADER - DIR_PAD };
      for (const f of d.files) {
        fileBoxes[f.id] = place(f.rect, tiles, TILE_GAP);
        paths[f.id] = pathOf(d, f);
      }
      return { dir: d, box };
    });
    return { dirBoxes, fileBoxes, paths };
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
          x: Math.round(b.x + Math.min(TOKEN_INSET, (b.w - TOKEN) / 2) + i * TOKEN),
          y: Math.round(b.y + b.h - TOKEN - Math.min(TOKEN_INSET, (b.h - TOKEN) / 2)),
        };
      });
    }
    return { pos, byFile };
  }, [agents, snap.tokens, layout]);

  const fileAgents = (id: string): string[] => {
    const s = snap.files[id];
    if (!s) return [];
    if (s.kind === "changed" || s.kind === "editing") return [s.agent];
    if (s.kind === "conflict") return s.agents;
    return [];
  };
  const isMine = (id: string) => !selected || fileAgents(id).includes(selected);

  const tipBox = tip ? layout.fileBoxes[tip] : undefined;
  const tipFile = tip ? directories.flatMap((d) => d.files).find((f) => f.id === tip) : undefined;
  let tipStyle: CSSProperties | undefined;
  if (tipBox) {
    const left = Math.max(4, Math.min(size.w - TIP_W - 4, tipBox.x + tipBox.w / 2 - TIP_W / 2));
    const below = tipBox.y + tipBox.h + 9.5;
    tipStyle = { left, top: below + TIP_H > size.h ? Math.max(4, tipBox.y - 9.5 - TIP_H) : below };
  }
  const tipPath = tip ? layout.paths[tip] ?? "" : "";
  const tipDir = tipFile && tipPath.endsWith(tipFile.name) ? tipPath.slice(0, tipPath.length - tipFile.name.length) : "";

  return (
    <div {...rest} className={cn("relative flex w-[45rem] max-w-full flex-col", className)}>
      <style href="ui-repo-map-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="flex h-5 items-center">
        <Folder aria-hidden className="ml-[0.5px] size-[15px] shrink-0 text-[#4d8dff]/85" strokeWidth={1.75} />
        <span className="ml-[8.5px] text-[13px] leading-5 font-medium whitespace-nowrap text-white">{repo}</span>
        {branch && (
          <span className="ml-2 inline-flex h-5 min-w-0 items-center gap-1 rounded-sm bg-white/7 pr-[7px] pl-[5px] light:bg-black/[0.043]">
            <BranchIcon className="size-3 shrink-0 text-subtle" />
            <span className="truncate text-[11.5px] leading-5 font-medium text-fg-soft">{branch}</span>
          </span>
        )}
        <span className="ml-auto flex items-center gap-2 pl-3">
          <AnimatePresence>
            {conflicts > 0 && (
              <motion.span
                exit={{ opacity: 0, transition: { duration: 0.2 } }}
                className="inline-flex h-5 animate-[ui-fade_0.26s_ease_both] items-center rounded-sm bg-[#423424] px-2 text-[12px] whitespace-nowrap text-[#ffb35c]"
              >
                {conflictLabel(conflicts)}
              </motion.span>
            )}
          </AnimatePresence>
          <span className="text-[12px] leading-4 whitespace-nowrap text-subtle tabular-nums">
            <b className="font-medium text-fg">{changed}</b>
            {` ${changedLabel(changed, total)}`}
          </span>
        </span>
      </div>

      <span role="group" aria-label={text.agents} className="mt-2 flex flex-wrap gap-1.5">
        {agents.map((a) => {
          const on = selected === a.id;
          const editing = !!snap.tokens[a.id]?.editing;
          return (
            <button
              key={a.id}
              type="button"
              aria-pressed={on}
              onClick={() => setSelected((cur) => (cur === a.id ? null : a.id))}
              className={cn(
                "flex h-[26px] items-center gap-1.5 rounded-md bg-[#2a2a2e] pr-[5px] pl-1.5 light:bg-[#fff] [box-shadow:var(--ring-card-soft)] [transition:box-shadow_0.16s_ease,opacity_0.3s_ease] hover:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.12),0_1px_3px_rgb(0_0_0/0.08)]",
                selected && !on && "opacity-45",
              )}
              style={on ? { boxShadow: `0 0 0 1px ${tint(a.color, 60)}, 0 1px 3px rgb(0 0 0 / 0.08)` } : undefined}
            >
              <Glyph agent={a} animated={!reduced && editing} />
              <span className="text-[12px] leading-5 font-medium whitespace-nowrap text-fg">{a.name}</span>
              <span className="inline-flex size-[18px] items-center justify-center rounded-[4px] bg-white/7 text-[11px] light:bg-black/[0.043] font-medium text-fg-soft tabular-nums">
                {snap.counts[a.id] ?? 0}
              </span>
            </button>
          );
        })}
      </span>

      <div
        ref={mapRef}
        className="relative mt-3.5 h-[340px] rounded-lg bg-card ring-card-soft"
        role="group"
      >
        {size.w > 0 &&
          layout.dirBoxes.map(({ dir, box }) => (
            <div
              key={dir.name}
              className="absolute rounded-md bg-white/[0.024] transition-opacity duration-300"
              style={{
                left: box.x,
                top: box.y,
                width: box.w,
                height: box.h,
                opacity: selected && !dir.files.some((f) => isMine(f.id)) ? 0.4 : undefined,
              }}
            >
              <span className="block truncate px-2 pt-[3px] text-[11px] leading-4 font-medium text-subtle">{dir.name}</span>
            </div>
          ))}
        {size.w > 0 &&
          directories.flatMap((d) =>
            d.files.map((f) => (
              <Tile
                key={f.id}
                file={f}
                path={layout.paths[f.id]}
                box={layout.fileBoxes[f.id]}
                status={snap.files[f.id]}
                agentById={agentById}
                conflictText={conflictText}
                text={text}
                onSelect={onFileSelect}
                labelMinWidth={size.w < 700 ? 72 : 52}
                hasToken={!!tokenPos.byFile[f.id]?.some((id) => !snap.tokens[id]?.done)}
                dimmed={!isMine(f.id)}
                onTip={showTip}
              />
            )),
          )}
        {size.w > 0 &&
          agents.map((a) => {
            const p = tokenPos.pos[a.id];
            const tok = snap.tokens[a.id];
            if (!p || !tok) return null;
            return (
              <span
                key={a.id}
                aria-hidden
                className="pointer-events-none absolute top-0 left-0 grid size-[22px] animate-[ui-repo-map-pop_0.26s_var(--ease-grow)_both] place-items-center rounded-sm bg-[color-mix(in_srgb,var(--agent)_18%,#2a2a2e)] [box-shadow:0_0_0_0.5px_color-mix(in_srgb,var(--agent)_40%,transparent),0_2px_6px_rgb(0_0_0/0.4)] transition-transform duration-[560ms] ease-grow light:bg-[color-mix(in_srgb,var(--agent)_12%,white)] light:[box-shadow:0_0_0_0.5px_color-mix(in_srgb,var(--agent)_28%,transparent),0_1px_2px_rgb(0_0_0/0.06),0_2px_6px_-2px_rgb(0_0_0/0.08)]"
                style={{
                  transform: `translate(${p.x}px, ${p.y}px)`,
                  ["--agent" as string]: a.color,
                  opacity: tok.done ? 0 : selected && selected !== a.id ? 0.35 : undefined,
                }}
              >
                <Glyph agent={a} animated={!reduced && tok.editing} />
              </span>
            );
          })}
        {tipBox && tipFile && (
          <div
            key={tip}
            role="tooltip"
            className="pointer-events-none absolute z-10 w-[180px] animate-[ui-repo-map-tip_0.16s_var(--ease-grow)_both] rounded-lg bg-[#2a2a2e] px-3 light:bg-[#fff] pt-2.5 pb-[13px] shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_20px_44px_-12px_rgb(0_0_0/0.75),0_6px_14px_-4px_rgb(0_0_0/0.5),0_1px_2px_rgb(0_0_0/0.4)]"
            style={tipStyle}
          >
            <div className="truncate text-[12.5px] leading-[15px] whitespace-nowrap">
              {tipDir && <span className="text-subtle">{tipDir}</span>}
              <b className="font-medium text-fg">{tipFile.name}</b>
            </div>
            <span className="mt-1 block text-[11.5px] leading-[15px] text-subtle tabular-nums">{text.lines(tipFile.lines)}</span>
          </div>
        )}
      </div>

      <div
        aria-live="polite"
        className="absolute top-full left-0 size-px overflow-hidden text-[13px] whitespace-nowrap text-fg-soft [clip-path:inset(50%)]"
      >
        {snap.latest ? text.editingStatus(agentById[snap.latest.agent]?.name ?? snap.latest.agent, layout.paths[snap.latest.file] ?? snap.latest.file) : ""}
      </div>
    </div>
  );
}
