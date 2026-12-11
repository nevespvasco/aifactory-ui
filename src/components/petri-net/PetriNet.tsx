import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Check, CircleCheck, Pause, Play, RotateCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

/** The agent that runs a transition: shown as a coloured dot-grid tile plus a name. */
export interface PetriAgent {
  /** Agent name shown above the transition label, e.g. "Backend agent". */
  name: string;
  /** Agent colour (dots, tinted tile background). */
  color: string;
  /** Lit cells of the 3x3 dot grid (indices 0-8, row-major). Defaults to a 3x2 block. */
  pattern?: number[];
}

/** A place (circle) that holds tokens. */
export interface PetriPlace {
  id: string;
  /** Caption under the circle. */
  label: string;
  /** Column index (0 = leftmost place column). */
  col: number;
  /** Row position; fractional rows sit between rows (e.g. 0.5). */
  row: number;
  /** Tokens held at the start of a run. */
  tokens?: number;
  /** Marks the goal place (double ring). The run is complete once it holds a token. */
  final?: boolean;
}

/** A transition (agent step) that consumes a token from each input place and produces one in each output place. */
export interface PetriTransition {
  id: string;
  /** Step label, e.g. "Build API". */
  label: string;
  agent: PetriAgent;
  /** Column index: the transition sits between place columns `col` and `col + 1`. */
  col: number;
  /** Row position (fractional allowed). */
  row: number;
  /** Input place ids. */
  inputs: string[];
  /** Output place ids. */
  outputs: string[];
  /** Milliseconds the transition waits once enabled before it fires. */
  delay?: number;
}

export type PetriPhase = "idle" | "ready" | "starting" | "working" | "finishing" | "done";

export interface PetriTiming {
  /** ms tokens travel the input arcs. */
  start: number;
  /** ms the agent works. */
  work: number;
  /** ms the produced tokens travel the output arcs. */
  finish: number;
  /** ms to wait after completion before looping. */
  loopDelay: number;
}

/** Every piece of UI text, so the net can be translated. The per-phase status words are `statusLabels`, the input nouns `inputNoun`. */
export interface PetriNetLabels {
  /** Noun after the token counter and in each place's screen-reader text. */
  tokens: (count: number) => string;
  /** Word after the fired counter. */
  fired: string;
  /** Accessible name of the play button (shown while paused). */
  play: string;
  /** Accessible name of the pause button (shown while playing). */
  pause: string;
  /** Accessible name of the reset button. */
  reset: string;
  /** Accessible name of a transition card; `status` is the phase word, absent while idle. */
  step: (label: string, agent: string, status?: string) => string;
  /** Shown in place of the graph when there are no places. */
  empty: string;
}

export interface PetriNetProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** Net title in the header. */
  title: string;
  places: PetriPlace[];
  transitions: PetriTransition[];
  /** Run the simulation on mount (the initial value of `playing`). */
  autoPlay?: boolean;
  /** Whether the simulation runs (controlled). */
  playing?: boolean;
  /** Initial `playing` when uncontrolled. Defaults to `autoPlay`. */
  defaultPlaying?: boolean;
  /** Restart once the final place receives a token. */
  loop?: boolean;
  /** Phase durations in ms. */
  timing?: Partial<PetriTiming>;
  /** Status copy per phase (idle shows nothing). */
  statusLabels?: Partial<Record<Exclude<PetriPhase, "idle">, string>>;
  /** Unit nouns: [singular, plural] for the input counter. */
  inputNoun?: [string, string];
  /** Called each time a transition finishes firing. */
  onFire?: (transitionId: string) => void;
  /** Called when the final place receives a token. */
  onComplete?: () => void;
  /** Called when play/pause is toggled. */
  onPlayingChange?: (playing: boolean) => void;
  /** Called when the run is reset. */
  onReset?: () => void;
  /** Override any UI text. */
  labels?: Partial<PetriNetLabels>;
}

const defaultLabels: PetriNetLabels = {
  tokens: (n) => (n === 1 ? "token" : "tokens"),
  fired: "fired",
  play: "Play",
  pause: "Pause",
  reset: "Reset",
  step: (label, agent, status) => `${label}, ${agent}${status ? `, ${status}` : ""}`,
  empty: "Nothing to show",
};

const DEFAULT_TIMING: PetriTiming = { start: 850, work: 1000, finish: 900, loopDelay: 2400 };
const DEFAULT_LABELS: Record<Exclude<PetriPhase, "idle">, string> = {
  ready: "Ready",
  starting: "Starting",
  working: "Working",
  finishing: "Finishing",
  done: "Done",
};

/* Geometry (CSS px, relative to the graph's top-left). */
const PLACE_X0 = 42;
const PITCH = 224;
const BOX_OFF = 39;
const BOX_W = 146;
const BOX_H = 80;
const ROW_Y0 = 48.5;
const ROW_H = 100;
const R = 12;
const HEADER_H = 56;

const placeX = (col: number) => PLACE_X0 + PITCH * col;
const rowY = (row: number) => ROW_Y0 + ROW_H * row;
const boxX = (col: number) => PLACE_X0 + BOX_OFF + PITCH * col;

interface TState {
  phase: PetriPhase;
  since: number;
}
interface SimState {
  now: number;
  marking: Record<string, number>;
  t: Record<string, TState>;
  fired: number;
  completeAt: number | null;
}

function initial(places: PetriPlace[], transitions: PetriTransition[]): SimState {
  const marking: Record<string, number> = {};
  places.forEach((p) => (marking[p.id] = p.tokens ?? 0));
  const t: Record<string, TState> = {};
  transitions.forEach((tr) => (t[tr.id] = { phase: "idle", since: 0 }));
  return { now: 0, marking, t, fired: 0, completeAt: null };
}

/** Advance the net to time `now`. Pure apart from the returned event lists. */
function step(
  s: SimState,
  now: number,
  places: PetriPlace[],
  transitions: PetriTransition[],
  timing: PetriTiming,
): { next: SimState; fired: string[]; completed: boolean } {
  const marking = { ...s.marking };
  const t = { ...s.t };
  const firedIds: string[] = [];
  let fired = s.fired;
  let changed = true;
  // Iterate until stable so zero-delay chains resolve in one tick.
  while (changed) {
    changed = false;
    for (const tr of transitions) {
      const cur = t[tr.id];
      const enabled = tr.inputs.every((id) => (marking[id] ?? 0) > 0);
      const age = now - cur.since;
      if ((cur.phase === "idle" || cur.phase === "done") && enabled) {
        t[tr.id] = { phase: "ready", since: now };
        changed = true;
      } else if (cur.phase === "ready") {
        if (!enabled) t[tr.id] = { phase: "idle", since: now };
        else if (age >= (tr.delay ?? 0)) {
          tr.inputs.forEach((id) => (marking[id] -= 1));
          t[tr.id] = { phase: "starting", since: cur.since + (tr.delay ?? 0) };
        } else continue;
        changed = true;
      } else if (cur.phase === "starting" && age >= timing.start) {
        t[tr.id] = { phase: "working", since: cur.since + timing.start };
        changed = true;
      } else if (cur.phase === "working" && age >= timing.work) {
        t[tr.id] = { phase: "finishing", since: cur.since + timing.work };
        changed = true;
      } else if (cur.phase === "finishing" && age >= timing.finish) {
        tr.outputs.forEach((id) => (marking[id] = (marking[id] ?? 0) + 1));
        t[tr.id] = { phase: "done", since: cur.since + timing.finish };
        fired += 1;
        firedIds.push(tr.id);
        changed = true;
      }
    }
  }
  let completeAt = s.completeAt;
  let completed = false;
  if (completeAt === null && places.some((p) => p.final && (marking[p.id] ?? 0) > 0)) {
    completeAt = now;
    completed = true;
  }
  return { next: { now, marking, t, fired, completeAt }, fired: firedIds, completed };
}

/* ------------------------------------------------------------------ pieces */

const BLOCK = [0, 1, 2, 3, 4, 5];

function DotGrid({
  color,
  pattern = BLOCK,
  active,
  size = 18,
  tile = true,
}: {
  color: string;
  pattern?: number[];
  active?: boolean;
  size?: number;
  tile?: boolean;
}) {
  const reduce = useReducedMotion();
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!active || reduce) return;
    const id = setInterval(() => setFrame((f) => f + 1), 140);
    return () => clearInterval(id);
  }, [active, reduce]);
  const lit = new Set(pattern);
  const cell = 2.9;
  const gap = 1.6;
  const span = cell * 3 + gap * 2;
  const inner = tile ? 10 : size;
  const off = (size - inner) / 2;
  const sc = inner / span;
  return (
    <span
      aria-hidden
      className={cn("relative inline-flex shrink-0 items-center justify-center", tile && "rounded-[0.3125rem]")}
      style={{ width: size, height: size, background: tile ? `color-mix(in srgb, ${color} 16%, transparent)` : undefined }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
        {Array.from({ length: 9 }, (_, i) => {
          const x = i % 3;
          const y = Math.floor(i / 3);
          let o = lit.has(i) ? 1 : 0;
          if (active && !reduce) {
            // pseudo-random flicker across all nine cells
            const h = Math.sin((i + 1) * 12.9898 + frame * 78.233) * 43758.5453;
            o = 0.25 + 0.75 * (h - Math.floor(h));
          }
          return (
            <rect
              key={i}
              x={off + x * (cell + gap) * sc}
              y={off + y * (cell + gap) * sc + (pattern.every((p) => p < 6) ? ((cell + gap) * sc) / 2 : 0)}
              width={cell * sc}
              height={cell * sc}
              rx={0.5}
              fill={color}
              opacity={o}
              style={{ transition: "opacity 120ms" }}
            />
          );
        })}
      </svg>
    </span>
  );
}

function InputRing({ have, need }: { have: number; need: number }) {
  const frac = need === 0 ? 1 : Math.min(1, have / need);
  const r = 4.25;
  const c = 2 * Math.PI * r;
  return (
    <svg width="9" height="9" viewBox="0 0 11 11" aria-hidden className="shrink-0">
      <circle cx="5.5" cy="5.5" r={r} fill="none" stroke="currentColor" strokeWidth="1.3" className="text-faint" />
      {frac > 0 && (
        <circle
          cx="5.5"
          cy="5.5"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          className="text-fg-soft"
          strokeDasharray={`${c * frac} ${c}`}
          transform="rotate(-90 5.5 5.5)"
          strokeLinecap={frac < 1 ? "round" : undefined}
        />
      )}
    </svg>
  );
}

function TokensGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className="text-subtle">
      <circle cx="7" cy="4" r="2.4" fill="currentColor" />
      <circle cx="3.8" cy="9.8" r="2.4" fill="currentColor" />
      <circle cx="10.2" cy="9.8" r="2.4" fill="currentColor" />
    </svg>
  );
}

/** Rounded orthogonal arc from (sx,sy) to (ex,ey), bending at `vx`. */
function arcPath(sx: number, sy: number, ex: number, ey: number, vx: number) {
  if (Math.abs(sy - ey) < 0.5) return `M${sx} ${sy}H${ex}`;
  const r = Math.min(6, Math.abs(ey - sy) / 2);
  const d = ey > sy ? 1 : -1;
  return `M${sx} ${sy}H${vx - r}Q${vx} ${sy} ${vx} ${sy + d * r}V${ey - d * r}Q${vx} ${ey} ${vx + r} ${ey}H${ex}`;
}

function Arc({ d, ex, ey, active, reduce, cometId }: { d: string; ex: number; ey: number; active: boolean; reduce: boolean; cometId: string }) {
  return (
    <g>
      <path d={d} fill="none" strokeWidth={1} className={cn("transition-colors duration-300", active ? "stroke-[#3e5f9e]" : "stroke-[#3a3a3d]")} />
      <path
        d={`M${ex - 4} ${ey - 2.5}L${ex} ${ey}L${ex - 4} ${ey + 2.5}`}
        fill="none"
        strokeWidth={1}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn("transition-colors duration-300", active ? "stroke-[#5b8def]" : "stroke-[#4a4a4e]")}
      />
      {active && !reduce && (
        <motion.path
          d={d}
          fill="none"
          stroke={`url(#${cometId})`}
          strokeWidth={2}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="0.28 1.4"
          initial={{ strokeDashoffset: 0.28 }}
          animate={{ strokeDashoffset: -1 }}
          transition={{ duration: 0.75, ease: "easeIn", repeat: Infinity, repeatDelay: 0.05 }}
          style={{ stroke: "#6d9bff", filter: "drop-shadow(0 0 2px rgba(91,141,239,0.9))" }}
        />
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ component */

/**
 * Petri net of agents: places hold tokens, transitions (agent steps) fire when every input place
 * holds a token, consume them, work, then emit tokens into their output places.
 */
export function PetriNet({
  title,
  places,
  transitions,
  autoPlay = true,
  playing: playingProp,
  defaultPlaying,
  loop = true,
  timing: timingProp,
  statusLabels,
  inputNoun = ["input", "inputs"],
  onFire,
  onComplete,
  onPlayingChange,
  onReset,
  labels: labelOverrides,
  className,
  style,
  ...rest
}: PetriNetProps) {
  const reduce = !!useReducedMotion();
  const cometId = `${useId().replace(/:/g, "")}-comet`;
  const t = { ...defaultLabels, ...labelOverrides };
  const timing = useMemo(() => ({ ...DEFAULT_TIMING, ...timingProp }), [timingProp]);
  const labels = { ...DEFAULT_LABELS, ...statusLabels };
  const [sim, setSim] = useState(() => initial(places, transitions));
  const [playing, setPlaying] = useControllableState({ value: playingProp, defaultValue: defaultPlaying ?? autoPlay, onChange: onPlayingChange });
  const [runKey, setRunKey] = useState(0);
  const cb = useRef({ onFire, onComplete });
  cb.current = { onFire, onComplete };

  const reset = useCallback(() => {
    setSim(initial(places, transitions));
    setRunKey((k) => k + 1);
  }, [places, transitions]);

  useEffect(() => {
    reset();
  }, [reset]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const id = setInterval(() => {
      const n = performance.now();
      const dt = n - last;
      last = n;
      setSim((s) => {
        const { next, fired, completed } = step(s, s.now + dt, places, transitions, timing);
        if (fired.length || completed)
          queueMicrotask(() => {
            fired.forEach((f) => cb.current.onFire?.(f));
            if (completed) cb.current.onComplete?.();
          });
        if (loop && next.completeAt !== null && next.now - next.completeAt > timing.loopDelay) {
          queueMicrotask(() => setRunKey((k) => k + 1));
          return initial(places, transitions);
        }
        return next;
      });
    }, 40);
    return () => clearInterval(id);
  }, [playing, places, transitions, timing, loop]);

  const placeById = useMemo(() => Object.fromEntries(places.map((p) => [p.id, p])), [places]);
  const busy = transitions.filter((tr) => ["starting", "working", "finishing"].includes(sim.t[tr.id]?.phase)).length;
  const tokenCount = Object.values(sim.marking).reduce((a, b) => a + b, 0) + busy;
  const running = playing && (busy > 0 || sim.completeAt === null);

  const width = Math.max(0, ...places.map((p) => placeX(p.col))) + PLACE_X0;
  const fit = useFitScale<HTMLDivElement>(width + 2);
  const graphH = Math.max(0, ...places.map((p) => rowY(p.row)), ...transitions.map((tr) => rowY(tr.row))) + 58.5;

  const togglePlay = () => setPlaying((p) => !p);

  return (
    <div
      {...rest}
      ref={fit.ref}
      className={cn("relative overflow-hidden rounded-2xl border border-line bg-surface text-fg", className)}
      style={{ ...style, width: width + 2, ...fit.style }}
    >
      <div className="flex items-center justify-between pr-[0.9375rem] pl-5" style={{ height: HEADER_H }}>
        <div className="flex items-center gap-2.5">
          <DotGrid color="#4f7fe8" pattern={[0, 1, 2, 3, 5]} size={12} tile={false} active={running} />
          <h3 className="text-[0.8125rem] font-medium tracking-[-0.005em]">{title}</h3>
        </div>
        <div className="flex items-center text-[0.71875rem] text-subtle">
          <span className="flex items-center gap-1.5" aria-live="polite">
            <TokensGlyph />
            <span className="font-medium text-fg tabular-nums">{tokenCount}</span>
            {t.tokens(tokenCount)}
          </span>
          <span className="ml-4 flex items-center gap-1.5">
            <CircleCheck className="size-[0.8125rem]" strokeWidth={1.75} />
            <span className="font-medium text-fg tabular-nums">
              {sim.fired}/{transitions.length}
            </span>
            {t.fired}
          </span>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? t.pause : t.play}
            aria-pressed={!playing}
            className="ml-4 inline-flex size-6 items-center justify-center rounded-md text-fg-soft transition-colors hover:bg-raised hover:text-fg disabled:opacity-45"
          >
            {playing ? <Pause className="size-3" fill="currentColor" strokeWidth={0} /> : <Play className="size-3" fill="currentColor" strokeWidth={0} />}
          </button>
          <button
            type="button"
            onClick={() => {
              reset();
              onReset?.();
            }}
            aria-label={t.reset}
            className="ml-1.5 inline-flex size-6 items-center justify-center rounded-md text-fg-soft transition-colors hover:bg-raised hover:text-fg"
          >
            <RotateCw className="size-[0.8125rem]" strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="relative" style={{ width, height: graphH }}>
        <svg width={width} height={graphH} className="absolute inset-0 overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={cometId} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#5b8def" stopOpacity="0" />
              <stop offset="1" stopColor="#8fb4ff" />
            </linearGradient>
          </defs>
          {transitions.map((tr) => {
            const phase = sim.t[tr.id]?.phase ?? "idle";
            const bx = boxX(tr.col);
            const by = rowY(tr.row);
            return (
              <g key={tr.id}>
                {tr.inputs.map((pid) => {
                  const p = placeById[pid];
                  if (!p) return null;
                  const sx = placeX(p.col) + R + 3.5;
                  const sy = rowY(p.row);
                  const ex = bx - 6;
                  return (
                    <Arc
                      key={pid}
                      d={arcPath(sx, sy, ex, by, sx + 11.5)}
                      ex={ex}
                      ey={by}
                      active={phase === "starting" || phase === "working"}
                      reduce={reduce}
                      cometId={cometId}
                    />
                  );
                })}
                {tr.outputs.map((pid) => {
                  const p = placeById[pid];
                  if (!p) return null;
                  const sx = bx + BOX_W + 4;
                  const ex = placeX(p.col) - R - 4;
                  const ey = rowY(p.row);
                  return (
                    <Arc
                      key={pid}
                      d={arcPath(sx, by, ex, ey, ex - 11.5)}
                      ex={ex}
                      ey={ey}
                      active={phase === "finishing"}
                      reduce={reduce}
                      cometId={cometId}
                    />
                  );
                })}
              </g>
            );
          })}
          {places.map((p) => {
            const x = placeX(p.col);
            const y = rowY(p.row);
            const n = sim.marking[p.id] ?? 0;
            return (
              <g key={p.id}>
                <circle cx={x} cy={y} r={R} className="fill-[#1a1a1c] stroke-[#2a2a2d]" strokeWidth={1} />
                {p.final && <circle cx={x} cy={y} r={R - 3.5} fill="none" className="stroke-[#3a3a3d]" strokeWidth={1} />}
                <AnimatePresence>
                  {n > 0 && (
                    <motion.rect
                      key={`${runKey}-${p.id}`}
                      x={x - 2.75}
                      y={y - 2.75}
                      width={5.5}
                      height={5.5}
                      rx={1}
                      className="fill-fg"
                      style={{ originX: `${x}px`, originY: `${y}px` }}
                      initial={{ opacity: 0, scale: 0.2 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.2, transition: { duration: 0.18 } }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: sim.now < 100 ? 0.25 : 0 }}
                    />
                  )}
                </AnimatePresence>
              </g>
            );
          })}
        </svg>

        {places.length === 0 && <p className="px-5 pt-3 text-[0.75rem] text-subtle">{t.empty}</p>}

        {places.map((p) => (
          <span
            key={p.id}
            className="absolute -translate-x-1/2 text-[0.625rem] leading-4 whitespace-nowrap text-muted"
            style={{ left: placeX(p.col), top: rowY(p.row) + 16.5 }}
          >
            {p.label}
            <span className="sr-only">
              {`, ${sim.marking[p.id] ?? 0} ${t.tokens(sim.marking[p.id] ?? 0)}`}
            </span>
          </span>
        ))}

        {transitions.map((tr) => {
          const st = sim.t[tr.id] ?? { phase: "idle" as PetriPhase, since: 0 };
          const phase = st.phase;
          const active = phase === "starting" || phase === "working" || phase === "finishing";
          const need = tr.inputs.length;
          const have = active ? need : tr.inputs.filter((id) => (sim.marking[id] ?? 0) > 0).length;
          const label = phase === "idle" ? null : labels[phase];
          return (
            <div
              key={tr.id}
              role="group"
              aria-label={t.step(tr.label, tr.agent.name, label ?? undefined)}
              className="absolute overflow-hidden rounded-xl border border-line bg-surface"
              style={{ left: boxX(tr.col), top: rowY(tr.row) - BOX_H / 2, width: BOX_W, height: BOX_H }}
            >
              <AnimatePresence>
                {active && !reduce && (
                  <motion.span
                    key={`${runKey}-${tr.id}`}
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 w-[70%]"
                    style={{
                      background:
                        "linear-gradient(90deg, transparent, rgba(78,118,200,0.16) 45%, rgba(78,118,200,0.2) 60%, transparent)",
                    } as CSSProperties}
                    initial={{ x: "-100%", opacity: 0 }}
                    animate={{ x: ["-100%", "160%"], opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      x: { duration: 1.5, ease: "easeInOut", repeat: Infinity },
                      opacity: { duration: 0.3 },
                    }}
                  />
                )}
              </AnimatePresence>
              <div className="relative flex h-full flex-col px-[0.6875rem] pt-[0.625rem]">
                <div className="flex h-[1.125rem] items-center gap-[0.46875rem]">
                  <DotGrid color={tr.agent.color} pattern={tr.agent.pattern} active={phase === "working"} />
                  <span className="truncate text-[0.65625rem] text-subtle">{tr.agent.name}</span>
                </div>
                <div
                  className={cn(
                    "mt-[0.21875rem] truncate text-[0.75rem] leading-5 font-medium transition-colors duration-500",
                    phase === "working" ? "text-muted" : "text-fg",
                  )}
                >
                  {tr.label}
                </div>
                <div className="mt-[0.1875rem] flex h-4 items-center gap-[0.3125rem] text-[0.65625rem] leading-4 text-subtle">
                  <InputRing have={have} need={need} />
                  <span className="tabular-nums">
                    {have}/{need} {need === 1 ? inputNoun[0] : inputNoun[1]}
                  </span>
                  <AnimatePresence mode="wait" initial={false}>
                    {label && (
                      <motion.span
                        key={phase}
                        initial={{ opacity: 0, y: 3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -3 }}
                        transition={{ duration: 0.18 }}
                        className={cn(
                          "ml-auto flex items-center gap-1",
                          phase === "done" ? "text-success" : "text-[#8aa8ee]",
                        )}
                      >
                        {phase === "done" && <Check className="size-2.5" strokeWidth={2.25} />}
                        {label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
