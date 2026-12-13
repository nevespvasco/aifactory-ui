import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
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
  /** Makes the chip a link. */
  href?: string;
  /** Called when the chip is activated; with no `href` the chip becomes a button. */
  onClick?: () => void;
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
  /** Screen-reader prefix for events without a target, e.g. "Tool:". */
  kind?: string;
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
  /** Time before the first streamed event, in ms. Defaults to `interval`. */
  firstDelay?: number;
  /** Header text while a new event is coming in. */
  workingLabel?: string;
  /** Maximum height of the scrolling list, in px. The list follows new events to the bottom. */
  maxHeight?: number;
}

const LANE_X0 = 21;
const LANE_GAP = 14;
const LINE = 24;
const PAD_X = 16;
const PAD_TOP = 12;
const PAD_BOTTOM = 14;
const GROW = "cubic-bezier(0.32,0.72,0.24,1)";
const RAIL_KEYFRAMES = [
  "@keyframes ui-aalc-in{from{opacity:0;transform:translateY(4px);filter:blur(4px)}to{opacity:1;transform:translateY(0);filter:blur(0)}}",
  "@keyframes ui-aalc-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}",
  "@keyframes ui-aalc-spark{from{stroke-dashoffset:var(--o,0.05)}to{stroke-dashoffset:calc(var(--o,0.05) - 1.5)}}",
  "@keyframes ui-aalc-pulse{from{opacity:0.35;transform:scale(1)}to{opacity:0;transform:scale(2.6)}}",
  "@keyframes ui-aalc-twinkle{0%,100%{opacity:1}50%{opacity:0.35}}",
  "@keyframes ui-aalc-shine{from{background-position:100% 0}to{background-position:0% 0}}",
  "@keyframes ui-aalc-sweep{from{-webkit-mask-position:100% 0;mask-position:100% 0}to{-webkit-mask-position:0% 0;mask-position:0% 0}}",
].join("");
const SPARKS = Array.from({ length: 10 }, (_, k) => 0.05 * (k + 1));
const SWEEP_MASK = "linear-gradient(90deg,#000 0%,#000 60%,transparent 100%)";

/** 12px pixel-dot agent glyph. */
export function ActivityGlyph({ pattern, color, twinkle = false }: { pattern: string[]; color: string; twinkle?: boolean }) {
  const cols = Math.max(...pattern.map((r) => r.length), 1);
  const rows = pattern.length;
  const n = Math.max(cols, rows, 3);
  const cell = 12 / (n + (n - 1) * 0.5);
  const gap = cell / 2;
  return (
    <span
      aria-hidden
      className="mr-2 ml-0.5 inline-grid align-middle"
      style={{
        width: 12,
        height: 12,
        marginTop: -2,
        gridTemplateColumns: `repeat(${cols}, ${cell}px)`,
        gridAutoRows: `${cell}px`,
        gap,
        justifyContent: "center",
        alignContent: "start",
      }}
    >
      {pattern.flatMap((row, y) =>
        [...row].map((c, x) => (
          <i
            key={`${x}-${y}`}
            className={c === "1" && twinkle ? "animate-[ui-aalc-twinkle_1.2s_ease-in-out_infinite]" : undefined}
            style={{
              borderRadius: 0.5,
              background: c === "1" ? color : "transparent",
              animationDelay: c === "1" && twinkle ? `${(x + y) * 0.12}s` : undefined,
            }}
          />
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
  firstDelay,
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
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  /** Stay pinned to the newest event until the reader scrolls up. */
  const followRef = useRef(true);

  useEffect(() => {
    setCount(play ? start : total);
  }, [play, start, total]);

  useEffect(() => {
    if (!play || count >= total) return;
    const t = setTimeout(
      () => {
        setCount((c) => c + 1);
        setWorking(true);
      },
      count === start && firstDelay != null ? firstDelay : interval,
    );
    return () => clearTimeout(t);
  }, [play, count, start, total, interval, firstDelay]);

  useEffect(() => {
    if (!working) return;
    const t = setTimeout(() => setWorking(false), Math.min(700, interval * 0.65));
    return () => clearTimeout(t);
  }, [working, count, interval]);

  const visible = events.slice(0, count);
  const agentOf = (id: string) => agents.find((a) => a.id === id);
  const lanes = Math.max(1, ...visible.map((e) => (agentOf(e.agentId)?.lane ?? 0) + 1));
  const laneX = (lane: number) => LANE_X0 + lane * LANE_GAP - PAD_X;
  const indent = LANE_X0 + 5 + lanes * LANE_GAP - PAD_X;

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const next: Record<string, number> = {};
    rowRefs.current.forEach((el, id) => {
      next[id] = el.offsetTop;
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

  /* ---- branch rail geometry (svg origin = top-left of the list content) ---- */
  const DOT_GAP = 0;
  const CURVE = 22;
  const segs: { key: string; d: string; added: boolean }[] = [];
  const indexOf = (id: string) => visible.findIndex((v) => v.id === id);
  for (const a of agents) {
    const own = visible.filter((e) => e.agentId === a.id && ys[e.id] != null);
    if (!own.length) continue;
    const x = laneX(a.lane);
    const fork = visible.find((e) => e.spawns?.includes(a.id) && ys[e.id] != null);
    const merge = visible.find((e) => e.merges?.includes(a.id) && ys[e.id] != null);
    if (fork) {
      const x0 = laneX(agentOf(fork.agentId)?.lane ?? 0);
      const y0 = ys[fork.id];
      const y1 = ys[own[0].id] - DOT_GAP;
      segs.push({
        key: `${a.id}-fork`,
        d: `M${x0} ${y0} C${x0} ${y0 + CURVE * 0.7} ${x} ${y0 + CURVE * 0.3} ${x} ${y0 + CURVE} L${x} ${Math.max(y1, y0 + CURVE)}`,
        added: indexOf(own[0].id) >= start,
      });
    }
    for (let i = 1; i < own.length; i++) {
      segs.push({
        key: `${a.id}-${own[i].id}`,
        d: `M${x} ${ys[own[i - 1].id] + DOT_GAP} L${x} ${ys[own[i].id] - DOT_GAP}`,
        added: indexOf(own[i].id) >= start,
      });
    }
    if (merge) {
      const xm = laneX(agentOf(merge.agentId)?.lane ?? 0);
      const ym = ys[merge.id] - DOT_GAP;
      const ys0 = ys[own[own.length - 1].id] + DOT_GAP;
      segs.push({
        key: `${a.id}-merge`,
        d: `M${x} ${ys0} L${x} ${Math.min(ym - CURVE, ys0)} C${x} ${ym - CURVE * 0.3} ${xm} ${ym - CURVE * 0.7} ${xm} ${ym}`,
        added: indexOf(merge.id) >= start,
      });
    }
  }

  const lastId = visible[visible.length - 1]?.id;
  const live = play && count < total;
  const ease = "animate-[ui-aalc-in_0.24s_cubic-bezier(0.32,0.72,0.24,1)_both]";

  return (
    <div
      {...props}
      className={cn("max-w-full overflow-hidden rounded-xl bg-card ring-card", className)}
      style={{ width: 560, ...props.style }}
    >
      <style href="ui-agent-activity-log" precedence="default">
        {RAIL_KEYFRAMES}
      </style>
      <div className="flex h-[41px] items-start gap-2 px-4 pt-4">
        <h3 className="text-[13px]/4 font-medium text-white">{title}</h3>
        {subtitle && <p className="min-w-0 flex-1 truncate text-[13px]/4 text-subtle">{subtitle}</p>}
        <p aria-live="polite" className="mt-px ml-auto shrink-0 text-xs tabular-nums text-subtle">
          {working && play ? (
            <span
              key="working"
              className="animate-[ui-aalc-shine_1.1s_linear_infinite] bg-[linear-gradient(90deg,rgba(255,255,255,0.3)_0%,rgba(255,255,255,0.3)_35%,#fff_50%,rgba(255,255,255,0.3)_65%,rgba(255,255,255,0.3)_100%)] bg-[length:200%_100%] bg-clip-text text-transparent"
            >
              {workingLabel}
            </span>
          ) : (
            <span key="count">{`${count} ${count === 1 ? "event" : "events"}`}</span>
          )}
        </p>
      </div>

      <div
        ref={scrollRef}
        role="region"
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
          style={{ padding: `${PAD_TOP}px ${PAD_X}px ${PAD_BOTTOM}px` }}
        >
          {visible.map((e, i) => {
            const a = agentOf(e.agentId);
            const showGroup = !!e.group && e.group !== visible[i - 1]?.group;
            const fresh = live && count > start && e.id === lastId;
            const twinkle = fresh && working;
            const enter = play ? ease : "";
            const chipClass = cn(
              "mt-px inline-flex h-[22px] items-center gap-[5px] rounded-[6px] bg-white/7 pr-[7px] pl-1.5 align-top text-[12.5px] leading-[22px] text-fg [&_svg]:size-[13px] [&_svg]:shrink-0",
              (e.target?.href || e.target?.onClick) && "cursor-pointer transition-[background-color] duration-150 ease-[ease] hover:bg-white/12",
            );
            const chipBody = e.target && (
              <>
                {e.target.icon}
                <span>{e.target.label}</span>
              </>
            );
            return (
              <li key={e.id}>
                {showGroup && (
                  <h3
                    className={cn(
                      "text-xs/[18px] font-medium text-subtle transition-[margin-left] duration-[260ms]",
                      i === 0 ? "mb-1.5" : "mt-2.5 mb-1.5",
                      enter,
                    )}
                    style={{ marginLeft: indent, transitionTimingFunction: GROW }}
                  >
                    {e.group}
                  </h3>
                )}
                <div
                  ref={(el) => {
                    if (el) rowRefs.current.set(e.id, el);
                    else rowRefs.current.delete(e.id);
                  }}
                  className={cn("relative pb-3 transition-[padding-left] duration-[260ms]", enter)}
                  style={{
                    paddingLeft: indent,
                    transitionTimingFunction: GROW,
                    ...(play && i >= start
                      ? {
                          WebkitMaskImage: SWEEP_MASK,
                          maskImage: SWEEP_MASK,
                          WebkitMaskSize: "250% 100%",
                          maskSize: "250% 100%",
                          animation: `ui-aalc-in 0.24s ${GROW} both, ui-aalc-sweep 0.56s cubic-bezier(0.4,0,0.6,1) 0.04s both`,
                        }
                      : null),
                  }}
                >
                  <div className="relative pr-[62px]">
                    <div className="text-[13px] text-fg-soft" style={{ lineHeight: `${LINE}px` }}>
                      {(e.kind ?? e.target?.kind) && <span className="sr-only m-0">{e.kind ?? e.target?.kind}</span>}
                      {a && <ActivityGlyph pattern={a.pattern} color={a.color} twinkle={twinkle} />}
                      <span className="font-medium text-fg">{a?.name}</span> <span>{e.action}</span>
                      {e.target && (
                        <>
                          {" "}
                          {e.target.href ? (
                            <a href={e.target.href} onClick={e.target.onClick} className={chipClass}>
                              {chipBody}
                            </a>
                          ) : e.target.onClick ? (
                            <button type="button" onClick={e.target.onClick} className={chipClass}>
                              {chipBody}
                            </button>
                          ) : (
                            <span className={chipClass}>{chipBody}</span>
                          )}
                        </>
                      )}
                      {e.detail && <> <span className="whitespace-nowrap">{e.detail}</span></>}
                    </div>
                    <time className="absolute top-0 right-0 text-xs text-subtle tabular-nums" style={{ lineHeight: `${LINE}px` }}>
                      {e.time}
                    </time>
                  </div>
                  {e.note && (
                    <div
                      className="rounded-lg bg-raised text-[13px] text-fg-soft"
                      style={{ marginTop: 6.5, marginRight: 62, padding: "7.5px 12px", lineHeight: "20px" }}
                    >
                      {e.note}
                    </div>
                  )}
                </div>
              </li>
            );
          })}

          {/* branch rail */}
          <svg
            aria-hidden
            className="pointer-events-none absolute overflow-visible"
            style={{ left: PAD_X, top: PAD_TOP }}
            width={40}
            height={Math.max(listH - PAD_TOP - PAD_BOTTOM, 0)}
          >
            {segs.map((p) => (
              <g key={p.key}>
                <path
                  d={p.d}
                  pathLength={1}
                  fill="none"
                  stroke="#0190fe"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  className={play && p.added ? "[stroke-dasharray:1] animate-[ui-aalc-draw_0.36s_cubic-bezier(0.45,0,0.25,1)_both]" : undefined}
                />
                {play &&
                  p.added &&
                  SPARKS.map((o, k) => (
                    <path
                      key={k}
                      d={p.d}
                      pathLength={1}
                      fill="none"
                      stroke="#fff"
                      strokeOpacity={0.7 - k * 0.06}
                      strokeWidth={1.5}
                      strokeLinecap="round"
                      className="[stroke-dasharray:0.012_3] animate-[ui-aalc-spark_0.486s_cubic-bezier(0.45,0,0.25,1)_both]"
                      style={{ "--o": o } as CSSProperties}
                    />
                  ))}
              </g>
            ))}
            {visible.map((e, i) => {
              const y = ys[e.id];
              if (y == null) return null;
              const x = laneX(agentOf(e.agentId)?.lane ?? 0);
              const newest = live && e.id === lastId;
              const pulsing = newest && working;
              return (
                <g key={e.id}>
                  {pulsing && (
                    <circle
                      cx={x}
                      cy={y}
                      r={4}
                      fill="#0190fe"
                      className="animate-[ui-aalc-pulse_1.4s_ease-out_infinite] [transform-box:fill-box] [transform-origin:center]"
                    />
                  )}
                  <g
                    className={cn(
                      play && i >= start && "animate-[ui-pop_0.16s_cubic-bezier(0.32,0.72,0.24,1)_0.288s_both] [--pop-from:0.3] [transform-box:fill-box] [transform-origin:center]",
                    )}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={4}
                      strokeWidth={2}
                      className={cn("stroke-card transition-[fill] duration-200 ease-[ease]", newest ? "fill-[#4fb0fe]" : "fill-[#0190fe]")}
                    />
                  </g>
                </g>
              );
            })}
          </svg>
        </ol>
      </div>
    </div>
  );
}
