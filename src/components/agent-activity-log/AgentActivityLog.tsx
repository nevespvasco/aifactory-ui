import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface ActivityAgent {
  /** Stable id, referenced by events. */
  id: string;
  /** Display name. */
  name: string;
  /** Glyph colour (any CSS colour). */
  color: string;
  /** Pixel glyph: rows of `1`/`0`, e.g. `["101", "101", "111"]`. */
  pattern: string[];
  /** Column in the branch rail: 0 is the lead agent, sub-agents use 1, 2, … */
  lane: number;
}

export interface ActivityTarget {
  /** Mark of the tool or file (14px glyph, e.g. a brand SVG). */
  icon?: ReactNode;
  /** Chip text, e.g. a channel, file or PR. */
  label: string;
  /** Screen-reader prefix naming what the chip is, e.g. "Read:" or "Edit:". */
  kind?: string;
}

export interface ActivityEvent {
  /** Stable id. */
  id: string;
  /** Agent that did this. */
  agentId: string;
  /** What it did, shown after the agent name ("read the brief in"). */
  action: string;
  /** Thing the action touched, shown as a chip. */
  target?: ActivityTarget;
  /** Trailing detail after the chip, e.g. a diff stat ("+62 −8"). */
  detail?: string;
  /** Timestamp, already formatted. */
  time: string;
  /** Longer note shown in a box under the row. */
  note?: ReactNode;
  /** Section heading shown above this event when it differs from the previous event's. */
  group?: string;
  /** Sub-agents (ids) this event hands work to: their lanes fork from here. */
  spawns?: string[];
  /** Sub-agents (ids) whose work is merged by this event: their lanes join here. */
  merges?: string[];
}

export interface AgentActivityLogProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Heading. */
  title?: string;
  /** Task the log belongs to. */
  subtitle?: string;
  /** Agents that appear in the log. */
  agents: ActivityAgent[];
  /** Events, oldest first. */
  events: ActivityEvent[];
  /** Stream the events in one by one as if the run were live. When false all are shown. */
  autoPlay?: boolean;
  /** Events already visible when auto-play starts. */
  initialCount?: number;
  /** Time between two events during auto-play, in ms. */
  interval?: number;
  /** Header text while a new event is coming in. */
  workingLabel?: string;
  /** Maximum height of the scrolling list, in px. The list follows new events to the bottom. */
  maxHeight?: number;
}

const LANE_X0 = 21;
const LANE_GAP = 14;
const LINE = 24;
const BLUE = "#0d8bf2";
const EASE = [0.22, 1, 0.36, 1] as const;

/** 12px pixel-dot agent glyph. */
export function ActivityGlyph({ pattern, color }: { pattern: string[]; color: string }) {
  const cols = Math.max(...pattern.map((r) => r.length), 1);
  const rows = pattern.length;
  const n = Math.max(cols, rows, 3);
  const cell = 12 / (n + (n - 1) * 0.5);
  const gap = cell / 2;
  return (
    <span
      aria-hidden
      className="mr-2 inline-grid align-middle"
      style={{
        width: 12,
        height: 12,
        marginTop: -2,
        gridTemplateColumns: `repeat(${cols}, ${cell}px)`,
        gridAutoRows: `${cell}px`,
        gap,
        justifyContent: "center",
        alignContent: "center",
      }}
    >
      {pattern.flatMap((row, y) =>
        [...row].map((c, x) => (
          <span key={`${x}-${y}`} style={{ borderRadius: 0.3, background: c === "1" ? color : "transparent" }} />
        )),
      )}
    </span>
  );
}

/** Highlighted @mention for use inside an event `note`. */
export function ActivityMention({ children }: { children: ReactNode }) {
  return <span style={{ color: "#5aa9f5" }}>{children}</span>;
}

/**
 * Live activity log of a lead agent and its sub-agents. A branch rail on the left shows which
 * agent each event belongs to, where work was handed off and where it was merged back.
 */
export function AgentActivityLog({
  title = "Activity",
  subtitle,
  agents,
  events,
  autoPlay = false,
  initialCount = 4,
  interval = 1150,
  workingLabel = "Working",
  maxHeight = 433,
  className,
  ...props
}: AgentActivityLogProps) {
  const reduced = useReducedMotion();
  const play = autoPlay && !reduced;
  const total = events.length;
  const start = Math.min(Math.max(initialCount, 0), total);
  const [count, setCount] = useState(play ? start : total);
  const [working, setWorking] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [ys, setYs] = useState<Record<string, number>>({});
  const [listH, setListH] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  /** Stay pinned to the newest event until the reader scrolls up. */
  const followRef = useRef(true);

  useEffect(() => {
    setCount(play ? start : total);
  }, [play, start, total]);

  useEffect(() => {
    if (!play || count >= total) return;
    const t = setTimeout(() => {
      setCount((c) => c + 1);
      setWorking(true);
    }, interval);
    return () => clearTimeout(t);
  }, [play, count, total, interval]);

  useEffect(() => {
    if (!working) return;
    const t = setTimeout(() => setWorking(false), Math.min(700, interval * 0.65));
    return () => clearTimeout(t);
  }, [working, count, interval]);

  const visible = events.slice(0, count);
  const agentOf = (id: string) => agents.find((a) => a.id === id);
  const lanes = Math.max(1, ...visible.map((e) => (agentOf(e.agentId)?.lane ?? 0) + 1));
  const laneX = (lane: number) => LANE_X0 + lane * LANE_GAP;
  const contentLeft = LANE_X0 + 5 + lanes * LANE_GAP;

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const next: Record<string, number> = {};
    rowRefs.current.forEach((el, id) => {
      if (el.offsetHeight < 14) return; // still opening: its dot and lane follow once the row has room
      const line = el.querySelector<HTMLElement>("[data-line]");
      const anchor = el.querySelector<HTMLElement>("[data-line-anchor]");
      next[id] = el.offsetTop + (line?.offsetTop ?? 0) + (anchor?.offsetTop ?? 0) + LINE / 2;
    });
    setYs((prev) => {
      const keys = Object.keys(next);
      if (keys.length === Object.keys(prev).length && keys.every((k) => Math.abs(prev[k] - next[k]) < 0.25)) return prev;
      return next;
    });
    setListH(list.offsetHeight);
    const sc = scrollRef.current;
    if (sc && followRef.current) sc.scrollTop = sc.scrollHeight; // follow the newest event
    if (sc) setScrolled(sc.scrollTop > 2);
  }, []);

  useLayoutEffect(() => {
    measure();
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [measure, count]);

  /* ---- branch rail geometry ---- */
  const paths: { key: string; d: string }[] = [];
  const CURVE = 22;
  for (const a of agents) {
    const own = visible.filter((e) => e.agentId === a.id && ys[e.id] != null);
    if (!own.length) continue;
    const x = laneX(a.lane);
    const fork = visible.find((e) => e.spawns?.includes(a.id) && ys[e.id] != null);
    const merge = visible.find((e) => e.merges?.includes(a.id) && ys[e.id] != null);
    const first = ys[own[0].id];
    const lastOwn = ys[own[own.length - 1].id];
    let d = "";
    if (fork) {
      const x0 = laneX(agentOf(fork.agentId)?.lane ?? 0);
      const y0 = ys[fork.id] + 6;
      d = `M${x0} ${y0} C${x0} ${y0 + CURVE * 0.7} ${x} ${y0 + CURVE * 0.3} ${x} ${y0 + CURVE}`;
    } else {
      d = `M${x} ${first}`;
    }
    if (merge) {
      const xm = laneX(agentOf(merge.agentId)?.lane ?? 0);
      const ym = ys[merge.id] - 8;
      d += ` L${x} ${ym - CURVE} C${x} ${ym - CURVE * 0.3} ${xm} ${ym - CURVE * 0.7} ${xm} ${ym}`;
    } else {
      d += ` L${x} ${lastOwn}`;
    }
    paths.push({ key: a.id, d });
  }

  const lastId = visible[visible.length - 1]?.id;
  const status = working && play ? workingLabel : `${count} ${count === 1 ? "event" : "events"}`;

  return (
    <div
      {...props}
      className={cn("max-w-full overflow-hidden rounded-xl bg-[#1c1c1e] [box-shadow:0_0_0_0.5px_rgba(255,255,255,0.1),0_1px_2px_0_rgba(0,0,0,0.4)]", className)}
      style={{ width: 560, ...props.style }}
    >
      <div className="flex h-12 items-center gap-2 px-4">
        <h3 className="text-[0.8125rem] font-medium text-white">{title}</h3>
        {subtitle && <p className="min-w-0 flex-1 truncate text-[0.8125rem] text-[#828284]">{subtitle}</p>}
        <p role="status" aria-live="polite" className="ml-auto shrink-0 text-xs tabular-nums text-[#828284]">
          {status}
        </p>
      </div>

      <div
        ref={scrollRef}
        role="log"
        aria-label={subtitle ? `${title} – ${subtitle}` : title}
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          setScrolled(el.scrollTop > 2);
          followRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 12;
        }}
        className="relative overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{
          maxHeight,
          maskImage: scrolled ? "linear-gradient(to bottom, transparent 0, #000 28px)" : undefined,
          WebkitMaskImage: scrolled ? "linear-gradient(to bottom, transparent 0, #000 28px)" : undefined,
        }}
      >
        <ol
          ref={listRef}
          className="relative"
          style={{
            paddingTop: 5,
            paddingBottom: 26,
            paddingRight: 16,
            paddingLeft: contentLeft,
            transition: "padding-left 400ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <AnimatePresence initial={false}>
            {visible.map((e, i) => {
              const a = agentOf(e.agentId);
              const showGroup = !!e.group && e.group !== visible[i - 1]?.group;
              return (
                <motion.li
                  key={e.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(e.id, el);
                    else rowRefs.current.delete(e.id);
                  }}
                  initial={play ? { height: 0, opacity: 0, filter: "blur(5px)" } : false}
                  animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className="relative overflow-hidden"
                >
                  {showGroup && (
                    <p
                      className="text-xs font-medium text-[#828284]"
                      style={{ paddingTop: i === 0 ? 0 : 23, paddingBottom: 7.5, lineHeight: "16px" }}
                    >
                      {e.group}
                    </p>
                  )}
                  <div
                    data-line
                    className="relative"
                    style={{ paddingTop: showGroup || i === 0 ? 0 : 12, marginTop: 0 }}
                  >
                    <div data-line-anchor className="relative" style={{ paddingRight: 62 }}>
                      <div className="text-[0.8125rem] text-[#a9a9aa]" style={{ lineHeight: `${LINE}px` }}>
                        {e.target?.kind && <span className="sr-only">{e.target.kind}</span>}
                        {a && <ActivityGlyph pattern={a.pattern} color={a.color} />}
                        <span className="font-medium text-fg">{a?.name}</span> {e.action}
                        {e.target && (
                          <span
                            className="ml-1 inline-flex items-center gap-1 rounded-md bg-[#2c2c2f] align-middle text-[0.78125rem] text-fg [&_svg]:size-3.5 [&_svg]:shrink-0"
                            style={{ height: 22, padding: "0 7px 0 5.5px", marginTop: -2, lineHeight: "22px" }}
                          >
                            {e.target.icon}
                            {e.target.label}
                          </span>
                        )}
                        {e.detail && <> <span className="whitespace-nowrap tabular-nums">{e.detail}</span></>}
                      </div>
                      <time
                        className="absolute right-0 top-0 tabular-nums text-[#828284]"
                        style={{ fontSize: 12, lineHeight: `${LINE}px` }}
                      >
                        {e.time}
                      </time>
                    </div>
                    {e.note && (
                      <div
                        className="rounded-lg bg-raised text-[0.8125rem] text-fg-soft"
                        style={{ marginTop: 6.5, marginRight: 62, padding: "7.5px 12px", lineHeight: "20px" }}
                      >
                        {e.note}
                      </div>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>

          {/* branch rail */}
          <svg
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
            width={LANE_X0 + agents.length * LANE_GAP + 8}
            height={listH}
          >
            {paths.map((p) => (
              <path key={p.key} d={p.d} fill="none" stroke={BLUE} strokeWidth={1.5} strokeLinecap="round" />
            ))}
            {visible.map((e) => {
              const y = ys[e.id];
              if (y == null) return null;
              const x = laneX(agentOf(e.agentId)?.lane ?? 0);
              return (
                <circle
                  key={e.id}
                  cx={x}
                  cy={y}
                  r={3}
                  fill={e.id === lastId && play && count < total ? "#45a6f5" : BLUE}
                  className={play ? "animate-fade-in" : undefined}
                />
              );
            })}
          </svg>
        </ol>
      </div>
    </div>
  );
}
