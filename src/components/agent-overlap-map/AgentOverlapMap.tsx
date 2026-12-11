import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export type OverlapSeverity = "decision" | "heads-up" | "minor";

export interface OverlapAgent {
  id: string;
  /** Person the agent session belongs to. */
  name: string;
  /** Small glyph identifying the session. */
  icon?: ReactNode;
  /** Coding tool name, e.g. "Claude Code". */
  tool?: string;
  /** Vendor mark of the tool. */
  toolIcon?: ReactNode;
  /** Column the agent is drawn in. */
  side: "left" | "right";
}

export interface AgentOverlap {
  id: string;
  /** Kind of overlap, e.g. "Same files". */
  label: string;
  severity: OverlapSeverity;
  /** Ids of the agents involved (two or more). */
  agents: string[];
}

export interface AgentOverlapMapProps {
  title?: string;
  agents: OverlapAgent[];
  overlaps: AgentOverlap[];
  /** Names of agents with no overlaps, summarised in the footer. */
  inSync?: string[];
  /** Icon before the footer note. */
  inSyncIcon?: ReactNode;
  /** Legend copy per severity. */
  severityLabels?: Record<OverlapSeverity, string>;
  /** Stagger the nodes in on mount. */
  animate?: boolean;
  onOverlapSelect?: (overlap: AgentOverlap) => void;
  onAgentSelect?: (agent: OverlapAgent) => void;
  className?: string;
}

const tone: Record<OverlapSeverity, { pill: string; stroke: string; dot: string }> = {
  decision: { pill: "bg-[#45262a] text-[#f28b82] shadow-[inset_0_0_0_1px_rgb(242_139_130/0.12)]", stroke: "#8c4750", dot: "#f0625f" },
  "heads-up": { pill: "bg-[#3d2c19] text-[#f2b45c] shadow-[inset_0_0_0_1px_rgb(242_180_92/0.1)]", stroke: "#86703c", dot: "#f2c044" },
  minor: { pill: "bg-[#2c2c2f] text-fg-soft", stroke: "#5a5a60", dot: "#77777c" },
};

const NODE_W = 196;
const NODE_H = 32.5;
const NODE_PITCH = 44;
const PILL_PITCH = 38;
const WIDTH = 684;

/** Where parallel agent sessions collide: agents on both sides, the overlaps between them in the middle. */
export function AgentOverlapMap({
  title = "Agent overlaps",
  agents,
  overlaps,
  inSync = [],
  inSyncIcon,
  severityLabels = { decision: "Needs a decision", "heads-up": "Heads-up", minor: "Minor" },
  animate = true,
  onOverlapSelect,
  onAgentSelect,
  className,
}: AgentOverlapMapProps) {
  // 682 = the section's content width at its native 720px (the 684px map overhangs by 2px there).
  const fit = useFitScale<HTMLDivElement>(WIDTH - 2);
  const [hot, setHot] = useState<{ agent?: string; overlap?: string } | null>(null);
  const left = agents.filter((a) => a.side === "left");
  const right = agents.filter((a) => a.side === "right");
  const height = Math.max(left.length * NODE_PITCH, right.length * NODE_PITCH, overlaps.length * 40);
  const nodeY = (list: OverlapAgent[], i: number) => height / 2 + (i - (list.length - 1) / 2) * NODE_PITCH;
  const pillY = (i: number) => height / 2 + (i - (overlaps.length - 1) / 2) * PILL_PITCH;
  const pillHalf = (label: string) => (label.length * 6 + 21) / 2;
  const cx = WIDTH / 2;

  const overlapHot = (o: AgentOverlap) => !hot || hot.overlap === o.id || (!!hot.agent && o.agents.includes(hot.agent));
  const agentHot = (a: OverlapAgent) =>
    !hot || hot.agent === a.id || overlaps.some((o) => overlapHot(o) && (hot.overlap || hot.agent) && o.agents.includes(a.id) && (hot.overlap === o.id || o.agents.includes(hot.agent ?? "")));
  const delay = (ms: number) => (animate ? { animationDelay: `${ms}ms` } : undefined);
  const enter = animate && "animate-pop-in [animation-duration:420ms]";

  const sync =
    inSync.length === 0 ? null : inSync.length === 1 ? `${inSync[0]} is in sync` : `${inSync.slice(0, -1).join(", ")} and ${inSync[inSync.length - 1]} are in sync`;

  const renderAgent = (a: OverlapAgent, list: OverlapAgent[], i: number) => (
    <button
      key={a.id}
      type="button"
      onClick={() => onAgentSelect?.(a)}
      onMouseEnter={() => setHot({ agent: a.id })}
      onMouseLeave={() => setHot(null)}
      onFocus={() => setHot({ agent: a.id })}
      onBlur={() => setHot(null)}
      className={cn(
        "absolute flex items-center gap-[0.4375rem] rounded-lg border border-line bg-[#1e1e20] pl-[0.625rem] pr-2 text-left text-[0.78125rem] shadow-card transition-[opacity,background-color,border-color] duration-200 hover:border-line-strong hover:bg-[#242426]",
        enter,
        !agentHot(a) && "opacity-35",
      )}
      style={{
        left: a.side === "left" ? 0 : WIDTH - NODE_W,
        top: nodeY(list, i) - NODE_H / 2,
        width: NODE_W,
        height: NODE_H,
        ...delay((a.side === "left" ? 0 : 260) + i * 50),
      }}
    >
      {a.icon && <span className="flex size-[0.8125rem] shrink-0 items-center justify-center">{a.icon}</span>}
      <span className="ml-[0.125rem] font-medium text-fg">{a.name}</span>
      {a.toolIcon && <span className="ml-[1px] flex size-[0.875rem] shrink-0 items-center justify-center">{a.toolIcon}</span>}
      {a.tool && <span className="-ml-[0.1875rem] truncate text-muted">{a.tool}</span>}
    </button>
  );

  return (
    <section
      aria-label={title}
      className={cn("w-[45rem] max-w-full rounded-2xl border border-line bg-[#1c1c1e] px-[1.125rem] pt-4 shadow-card", className)}
    >
      <header className="flex h-5 items-center gap-2">
        <h3 className="text-[0.8125rem] font-medium text-fg">{title}</h3>
        <span className="rounded-[0.3125rem] bg-[#28282b] px-[0.375rem] text-[0.75rem] leading-[1.0625rem] text-muted tabular-nums">{overlaps.length}</span>
        <ul className="ml-auto flex items-center gap-3 text-[0.75rem] text-muted">
          {(Object.keys(tone) as OverlapSeverity[]).map((s) => (
            <li key={s} className="flex items-center gap-[0.4375rem]">
              <span className="size-[0.375rem] rounded-full" style={{ background: tone[s].dot }} />
              {severityLabels[s]}
            </li>
          ))}
        </ul>
      </header>

      <div ref={fit.ref} className="relative mx-auto mt-[1.125rem]" style={{ width: WIDTH, height, ...fit.style }}>
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none" strokeWidth="1">
          {overlaps.flatMap((o, j) => {
            const y = pillY(j);
            const half = pillHalf(o.label);
            const t = tone[o.severity];
            return o.agents.map((id) => {
              const a = agents.find((x) => x.id === id);
              if (!a) return null;
              const list = a.side === "left" ? left : right;
              const ay = nodeY(list, list.indexOf(a));
              const ax = a.side === "left" ? NODE_W : WIDTH - NODE_W;
              const px = a.side === "left" ? cx - half + 4 : cx + half - 4;
              const mid = (ax + px) / 2;
              const on = overlapHot(o) && (!hot?.agent || hot.agent === id || o.agents.includes(hot.agent));
              return (
                <path
                  key={`${o.id}-${id}`}
                  d={`M${ax} ${ay}C${mid} ${ay} ${mid} ${y} ${px} ${y}`}
                  stroke={t.stroke}
                  strokeDasharray={o.severity === "minor" ? "4 3" : undefined}
                  className={cn("transition-opacity duration-200", animate && "animate-fade-in [animation-duration:600ms]")}
                  opacity={on ? (hot ? 1 : 0.85) : 0.15}
                  strokeWidth={hot && on ? 1.5 : 1}
                />
              );
            });
          })}
        </svg>
        {left.map((a, i) => renderAgent(a, left, i))}
        {right.map((a, i) => renderAgent(a, right, i))}
        {overlaps.map((o, j) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onOverlapSelect?.(o)}
            onMouseEnter={() => setHot({ overlap: o.id })}
            onMouseLeave={() => setHot(null)}
            onFocus={() => setHot({ overlap: o.id })}
            onBlur={() => setHot(null)}
            aria-label={`${o.label}: ${o.agents.map((id) => agents.find((a) => a.id === id)?.name ?? id).join(", ")}`}
            className={cn("absolute -translate-x-1/2 transition-opacity duration-200", !overlapHot(o) && "opacity-35")}
            style={{ left: cx, top: pillY(j) - 13 }}
          >
            <span
              className={cn(
                "flex h-[1.625rem] items-center whitespace-nowrap rounded-lg px-[0.625rem] text-[0.78125rem] font-medium transition-[filter] duration-150 hover:brightness-125",
                tone[o.severity].pill,
                enter,
              )}
              style={delay(120 + j * 70)}
            >
              {o.label}
            </span>
          </button>
        ))}
      </div>

      <footer className="mt-[1.125rem] flex h-10 items-center gap-[0.625rem] border-t border-line pl-[0.125rem] text-[0.75rem] text-subtle">
        {sync && (
          <>
            {inSyncIcon && <span className="flex size-[0.8125rem] items-center justify-center">{inSyncIcon}</span>}
            {sync}
          </>
        )}
      </footer>
    </section>
  );
}
