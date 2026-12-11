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
  /** Legend labels. */
  legend?: { changed: string; conflict: string; kept: string };
  className?: string;
}

type CellState = "empty" | "changed" | "conflict" | "kept" | "dropped";

const pillTone: Record<Exclude<CellState, "empty" | "dropped">, string> = {
  changed: "bg-[#253a4d] border-[#35506b]",
  conflict: "bg-[#483529] border-[#996842]",
  kept: "bg-[#27382f] border-[#3f6a52]",
};

function Pill({ state, small, delay = 0 }: { state: "changed" | "conflict" | "kept"; small?: boolean; delay?: number }) {
  return (
    <span
      className={cn(
        "relative block overflow-hidden rounded-full border transition-colors duration-300",
        small ? "h-[0.3125rem] w-3" : "h-[0.5rem] w-8",
        pillTone[state],
      )}
    >
      {!small && state !== "kept" && (
        <span
          aria-hidden
          className="absolute inset-0 animate-shimmer bg-[linear-gradient(90deg,transparent_38%,rgb(255_255_255/0.28)_50%,transparent_62%)] bg-[length:300%_100%]"
          style={{ animationDuration: "2.6s", animationDelay: `${delay}s` }}
        />
      )}
    </span>
  );
}

function AgentTile({ icon }: { icon?: ReactNode }) {
  return (
    <span aria-hidden className="grid size-[1.125rem] shrink-0 place-items-center rounded-[0.3125rem] border border-line bg-[#19191b] [&_svg]:size-3">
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
  const cols = `248px repeat(${agents.length}, minmax(0, 1fr))`;
  const fileName = (p: string) => p.slice(p.lastIndexOf("/") + 1);

  return (
    <section className={cn("w-[35rem] max-w-full overflow-hidden rounded-xl border border-line bg-[#1c1c1e]", className)}>
      <header className="flex h-[3.25rem] items-center gap-2.5 pl-4 pr-3">
        <span aria-hidden className="text-[#4c9fe8] [&_svg]:size-4">{icon ?? <Radar />}</span>
        <h3 className="m-0 flex-1 text-[0.828125rem] font-medium text-fg">{title}</h3>
        <span role="status" className="inline-flex h-6 items-center rounded-md border border-line px-2 text-[0.75rem] text-muted">
          {status}
        </span>
      </header>

      <div role="table" aria-label={title} className="border-t border-line">
        <div role="row" className="grid h-8 border-b border-line" style={{ gridTemplateColumns: cols }}>
          <div role="columnheader" className="flex items-center gap-3 pl-4 text-[0.6875rem] text-subtle">
            {(["changed", "conflict", "kept"] as const).map((k) => (
              <span key={k} className="inline-flex items-center gap-[0.3125rem]">
                <Pill state={k} small />
                {legend[k]}
              </span>
            ))}
          </div>
          {agents.map((a) => (
            <div key={a.id} role="columnheader" className="flex items-center justify-center gap-1.5 border-l border-line text-[0.75rem] text-muted">
              <AgentTile icon={a.icon} />
              {a.name}
            </div>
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
              className={cn("relative grid h-9 border-b border-line transition-colors duration-300", conflicted && "bg-[#27221f]")}
              style={{ gridTemplateColumns: cols }}
            >
              <div role="rowheader" className="flex min-w-0 items-center pl-[1.0625rem] text-[0.8125rem] font-normal">
                <span
                  aria-hidden
                  className={cn("mr-[0.6875rem] size-[0.3125rem] shrink-0 rounded-full transition-colors duration-300", conflicted ? "bg-[#ffb15f]" : "bg-[#343436]")}
                />
                <span className="truncate">
                  <span className="text-subtle">{f.path.slice(0, slash)}</span>
                  <span className={conflicted ? "text-fg" : "text-[#b4b4b8]"}>{f.path.slice(slash)}</span>
                </span>
              </div>
              {agents.map((a, col) => {
                const s = cell(f.id, a.id);
                return (
                  <div key={a.id} role="cell" className="grid place-items-center border-l border-line">
                    {s === "empty" || s === "dropped" ? (
                      <span className="size-[0.1875rem] rounded-full bg-[#343436]">
                        <span className="sr-only">{s === "dropped" ? "Dropped" : "No change"}</span>
                      </span>
                    ) : (
                      <motion.span
                        initial={reduce ? false : { opacity: 0, scaleX: 0.4 }}
                        animate={{ opacity: 1, scaleX: 1 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="relative z-10"
                      >
                        <Pill state={s} delay={-((row * 3 + col) % 5) * 0.52} />
                        <span className="sr-only">{legend[s]}</span>
                      </motion.span>
                    )}
                  </div>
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
                    left: `calc(248px + (100% - 248px) * ${(idx[0] + 0.5) / agents.length} + 16px)`,
                    width: `calc((100% - 248px) * ${(idx[idx.length - 1] - idx[0]) / agents.length} - 32px)`,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="relative h-[10.25rem]">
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
                    className="flex h-[6.5rem] flex-col items-start rounded-lg border border-line bg-[#242326] px-3 pt-3 text-left transition-colors duration-150 hover:border-line-strong hover:bg-[#2a2a2d] active:scale-[0.99]"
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
              className="absolute inset-0 m-0 grid place-items-center text-[0.75rem] text-[#808085]"
            >
              {idleMessage ?? `Watching ${agents.length} agents for overlaps`}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
