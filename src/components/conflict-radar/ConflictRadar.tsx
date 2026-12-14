import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Radar } from "lucide-react";
import { cn } from "@/lib/cn";

export interface RadarAgent {
  /** Stable id. */
  id: string;
  /** Column label. */
  name: string;
  /** Agent mark, rendered in an 18px tile. */
  icon?: ReactNode;
}

export interface RadarFile {
  /** Stable id. */
  id: string;
  /** Full path; the directory part is dimmed. */
  path: string;
}

export interface RadarChange {
  /** File id. */
  file: string;
  /** Agent id. */
  agent: string;
  /** With `autoPlay`, when the change appears, in ms after mount. */
  at?: number;
}

export interface RadarConflictDetail {
  /** Extra context after the file name, e.g. "lines 40–80". */
  detail?: string;
  /** What each agent's version does, keyed by agent id. */
  summaries: Record<string, string>;
}

export interface ConflictRadarProps {
  /** Card title. */
  title: string;
  /** Icon before the title. */
  icon?: ReactNode;
  /** Agents, one column each. */
  agents: RadarAgent[];
  /** Files, one row each. */
  files: RadarFile[];
  /** Which agent changed which file. Two agents on one file is a conflict. */
  changes: RadarChange[];
  /** Copy for the "pick a way" panel, keyed by file id. */
  conflicts?: Record<string, RadarConflictDetail>;
  /** Reveals changes over time using their `at` offsets. */
  autoPlay?: boolean;
  /** Controlled resolutions: file id → kept agent id. */
  resolutions?: Record<string, string>;
  /** Called when the user picks a side for a conflicted file. */
  onResolve?: (fileId: string, agentId: string) => void;
  /** Status chip while there is nothing to settle. Defaults to "Waiting for N agents". */
  waitingLabel?: string;
  /** Message in the lower panel while there is nothing to settle. */
  idleMessage?: string;
  /** Heading of the resolution panel. */
  pickLabel?: string;
  /** Accessible name of the matrix. */
  tableLabel?: string;
  /** Screen-reader name of the file column. */
  fileLabel?: string;
  /** Screen-reader suffix after the name of an agent that has changes. */
  workingLabel?: string;
  /** Called when the status chip is pressed. */
  onStatusClick?: () => void;
  /** Legend labels. */
  legend?: { changed: string; conflict: string; kept: string };
  className?: string;
}

type CellState = "empty" | "changed" | "conflict" | "kept" | "dropped";

const tone = {
  changed: {
    ring: "[box-shadow:inset_0_0_0_0.5px_color(srgb_0.309804_0.690196_0.996078/0.5)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_96_226/0.32)]",
    fill: "bg-[linear-gradient(rgb(79_176_254/0.2),rgb(79_176_254/0.08))]",
  },
  conflict: {
    ring: "[box-shadow:inset_0_0_0_0.5px_color(srgb_0.94902_0.631373_0.360784/0.55)] light:[box-shadow:inset_0_0_0_0.5px_color(srgb_0.94902_0.541176_0.180392/0.6)]",
    fill: "bg-[linear-gradient(rgb(242_161_92/0.2),rgb(242_161_92/0.08))]",
  },
  kept: {
    ring: "[box-shadow:inset_0_0_0_0.5px_color(srgb_0.490196_0.811765_0.623529/0.5)] light:[box-shadow:inset_0_0_0_0.5px_color(srgb_0.372549_0.784314_0.541176/0.4)]",
    fill: "bg-[linear-gradient(rgb(125_207_159/0.18),rgb(125_207_159/0.07))]",
  },
} as const;

const dot =
  "bg-[linear-gradient(rgb(255_255_255/0.1),rgb(255_255_255/0.04))] [box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0)]";

function Mark({ state, small }: { state: CellState; small?: boolean }) {
  const live = state === "empty" || state === "dropped" ? null : state;
  const [armed, setArmed] = useState(!!small || !!live);
  useEffect(() => {
    if (small) return;
    if (!live) {
      setArmed(false);
      return;
    }
    const id = setTimeout(() => setArmed(true), 180);
    return () => clearTimeout(id);
  }, [live, small]);
  const t = live && armed ? tone[live] : live ? tone.changed : null;
  const grown = !!live && armed;
  return (
    <span
      aria-hidden
      className={cn(
        "relative block overflow-hidden bg-card [transition:width_0.3s_var(--ease-out-quint),height_0.3s_var(--ease-out-quint),box-shadow_0.3s_ease]",
        small ? "h-1.5 w-3 rounded-[3px]" : grown ? "h-2 w-8 rounded-[4px]" : "size-1 rounded-[50%]",
        grown || small ? [t!.fill, t!.ring] : dot,
        grown &&
          !small &&
          "animate-[ui-crc-grow_0.52s_cubic-bezier(0.22,1,0.36,1)_both] after:absolute after:inset-0 after:animate-[ui-crc-sheen_0.52s_cubic-bezier(0.22,1,0.36,1)_both] after:bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.22),transparent)]",
      )}
    >
    </span>
  );
}

function AgentTile({ icon, breathe }: { icon?: ReactNode; breathe?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-[1.125rem] shrink-0 place-items-center rounded-[5px] bg-card ring-card [&_svg]:size-[0.6875rem]",
        breathe && "animate-[ui-crc-breathe_1.4s_ease-in-out_infinite]",
      )}
    >
      {icon}
    </span>
  );
}

/** File × agent matrix that surfaces overlapping edits and lets the user pick which version to keep. */
export function ConflictRadar({
  title,
  icon,
  agents,
  files,
  changes,
  conflicts,
  autoPlay = false,
  resolutions,
  onResolve,
  waitingLabel,
  idleMessage,
  pickLabel = "Pick a way",
  tableLabel = "Files by agent",
  fileLabel = "File",
  workingLabel = ", working",
  onStatusClick,
  legend = { changed: "Changed", conflict: "Conflict", kept: "Kept" },
  className,
}: ConflictRadarProps) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(() => (autoPlay ? 0 : changes.length));
  const [inner, setInner] = useState<Record<string, string>>({});
  const resolved = resolutions ?? inner;
  const ordered = useMemo(() => [...changes].sort((a, b) => (a.at ?? 0) - (b.at ?? 0)), [changes]);

  useEffect(() => {
    if (!autoPlay) {
      setShown(ordered.length);
      return;
    }
    setShown(0);
    const timers = ordered.map((c, i) => setTimeout(() => setShown((n) => Math.max(n, i + 1)), c.at ?? 0));
    return () => timers.forEach(clearTimeout);
  }, [autoPlay, ordered]);

  const visible = ordered.slice(0, shown);
  const byFile = new Map<string, string[]>();
  for (const c of visible) byFile.set(c.file, [...(byFile.get(c.file) ?? []), c.agent]);

  const cell = (file: string, agent: string): CellState => {
    const who = byFile.get(file) ?? [];
    if (!who.includes(agent)) return "empty";
    if (who.length < 2) return "changed";
    if (resolved[file]) return resolved[file] === agent ? "kept" : "dropped";
    return "conflict";
  };

  const open = files.filter((f) => (byFile.get(f.id)?.length ?? 0) > 1 && !resolved[f.id]);
  const active = open[0];
  const activeAgents = active ? agents.filter((a) => byFile.get(active.id)!.includes(a.id)) : [];
  const status = open.length
    ? `${open.length} conflict${open.length > 1 ? "s" : ""} to settle`
    : (waitingLabel ?? `Waiting for ${agents.length} agents`);
  const FIRST = "min(248px, 50%)"; // the file column gives way on narrow containers
  const cols = `${FIRST} repeat(${agents.length}, minmax(0, 1fr))`;
  const fileName = (p: string) => p.slice(p.lastIndexOf("/") + 1);

  const working = new Set(visible.map((c) => c.agent));

  return (
    <section className={cn("@container w-[35rem] max-w-full overflow-hidden rounded-[10px] bg-card ring-card", className)}>
      <header className="mb-px flex h-[3.1875rem] items-center gap-2.5 pl-4 pr-3">
        <span aria-hidden className="text-[#4fb0fe] [&_svg]:size-4">{icon ?? <Radar />}</span>
        <h3 className="m-0 flex-1 text-[13px] font-medium text-white">{title}</h3>
        <button
          type="button"
          aria-live="polite"
          onClick={onStatusClick}
          className="inline-flex h-6 cursor-default items-center rounded-[6px] bg-card px-2 text-[12px] font-medium text-white/50 light:text-black/60 ring-card outline-none focus-visible:ring-2 focus-visible:ring-[#4fb0fe]/60"
        >
          <span key={status} className="animate-[ui-crc-swap_0.32s_cubic-bezier(0.22,1,0.36,1)]">
            {status}
          </span>
        </button>
      </header>

      <div role="table" aria-label={tableLabel}>
        <div role="row" className="grid h-8" style={{ gridTemplateColumns: cols }}>
          <span role="columnheader" className="flex items-center gap-3 pl-4 text-[11px] text-white/50 light:text-black/60 @max-[30rem]:gap-1.5 @max-[30rem]:pl-3 @max-[30rem]:text-[10px]">
            <span className="sr-only text-[13px] text-white/62">{fileLabel}</span>
            {(["changed", "conflict", "kept"] as const).map((k) => (
              <span key={k} className="inline-flex items-center gap-[5px]">
                <Mark state={k} small />
                {legend[k]}
              </span>
            ))}
          </span>
          {agents.map((a) => (
            <span key={a.id} role="columnheader" className="flex items-center justify-center gap-1.5 pl-px text-[12px] text-white/50 light:text-black/60">
              <AgentTile icon={a.icon} breathe />
              <span className="@max-[30rem]:sr-only">{a.name}</span>
              {working.has(a.id) && <span className="sr-only text-[13px] text-white/62">{workingLabel}</span>}
            </span>
          ))}
        </div>

        {files.map((f, row) => {
          const who = byFile.get(f.id) ?? [];
          const conflicted = who.length > 1 && !resolved[f.id];
          const idx = agents.map((a, i) => (who.includes(a.id) ? i : -1)).filter((i) => i >= 0);
          const slash = f.path.lastIndexOf("/") + 1;
          return (
            <div
              key={f.id}
              role="row"
              className={cn(
                "relative grid h-9 border-t border-white/8 transition-colors duration-300",
                row % 2 === 1 && "bg-white/[0.016]",
                conflicted && "bg-[#27221f]",
              )}
              style={{ gridTemplateColumns: cols }}
            >
              <span role="cell" className="flex min-w-0 items-center pl-4 text-[13px] font-normal">
                <span
                  aria-hidden
                  className={cn("mr-2.5 size-1.5 shrink-0 rounded-[50%] transition-colors duration-300", conflicted ? "bg-[#ffb15f]" : "bg-white/10 light:bg-black/6")}
                />
                <span className="truncate">
                  <span className="text-white/50 light:text-black/60">{f.path.slice(0, slash)}</span>
                  <span className="text-white/62">{f.path.slice(slash)}</span>
                </span>
              </span>
              {agents.map((a) => {
                const s = cell(f.id, a.id);
                return (
                  <span
                    key={a.id}
                    role="cell"
                    aria-description={s === "empty" ? "No change" : s === "dropped" ? "Dropped" : legend[s]}
                    className="grid place-items-center pl-px"
                  >
                    <Mark state={s} />
                  </span>
                );
              })}
              {conflicted && idx.length > 1 && (
                <motion.span
                  aria-hidden
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute top-1/2 h-[1.5px] origin-left -translate-y-1/2 bg-[#996842]"
                  style={{
                    left: `calc(${FIRST} + (100% - ${FIRST}) * ${(idx[0] + 0.5) / agents.length} + 16px)`,
                    width: `calc((100% - ${FIRST}) * ${(idx[idx.length - 1] - idx[0]) / agents.length} - 32px)`,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="relative h-[10.25rem] border-t border-white/8">
        <style href="ui-conflict-radar-kf" precedence="default">
          {"@keyframes ui-crc-swap{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}@keyframes ui-crc-grow{from{clip-path:inset(0 100% 0 0 round 4px)}to{clip-path:inset(0 0% 0 0 round 4px)}}@keyframes ui-crc-sheen{from{transform:translateX(-100%)}to{transform:translateX(100%)}}@keyframes ui-crc-breathe{0%,100%{opacity:.5}50%{opacity:1}}"}
        </style>
        <AnimatePresence mode="wait" initial={false}>
          {active ? (
            <motion.div
              key={active.id}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 px-3 pb-4 pt-[0.875rem]"
            >
              <p className="m-0 flex items-baseline gap-2 px-1 text-[0.75rem] text-subtle">
                <span className="text-[0.828125rem] font-medium text-fg">{pickLabel}</span>
                {fileName(active.path)}
                {conflicts?.[active.id]?.detail ? ` · ${conflicts[active.id].detail}` : ""}
              </p>
              <div className="mt-[0.625rem] grid gap-2" style={{ gridTemplateColumns: `repeat(${activeAgents.length}, minmax(0, 1fr))` }}>
                {activeAgents.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setInner((r) => ({ ...r, [active.id]: a.id }));
                      onResolve?.(active.id, a.id);
                    }}
                    className="flex h-[6.5rem] flex-col items-start rounded-lg border border-line bg-[#242326] px-3 pt-3 text-left transition-colors hover:border-line-strong hover:bg-[#2a2a2d] active:scale-[0.99]"
                  >
                    <span className="flex items-center gap-2 text-[0.8125rem] font-medium text-fg">
                      <AgentTile icon={a.icon} />
                      {a.name}
                    </span>
                    <span className="mt-[0.5rem] text-[0.75rem] leading-[1.125rem] text-[#a4a4a8]">{conflicts?.[active.id]?.summaries[a.id]}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.p
              key="idle"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 m-0 grid place-items-center text-[12px] text-white/50 light:text-black/60"
            >
              <span className="animate-[ui-crc-swap_0.32s_cubic-bezier(0.22,1,0.36,1)]">{idleMessage ?? `Watching ${agents.length} agents for overlaps`}</span>
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
