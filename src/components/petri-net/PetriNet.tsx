import { useCallback, useEffect, useMemo, useRef, useState, type HTMLAttributes } from "react";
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
  /** Opacity of the resting dots, 0-1. Lower it for dark colours. Defaults to 1. */
  dotAlpha?: number;
  /** Opacity of the tinted tile, 0-1. Defaults to 0.12. */
  tileAlpha?: number;
  /** Brighter colour for the dots in the details dialog. Defaults to `color`. */
  accent?: string;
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
  /** Milliseconds the input tokens travel; overrides `timing.start`. */
  start?: number;
  /** Milliseconds this step works; overrides `timing.work`. */
  work?: number;
}

export type PetriPhase = "idle" | "ready" | "starting" | "working" | "finishing" | "done";

/** What a transition is doing, in the words a screen reader announces. */
export type PetriState = "idle" | "ready" | "working" | "firing" | "done";

export interface PetriTiming {
  /** ms before the first step becomes ready. */
  lead: number;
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
  /**
   * Accessible name of a transition card; `status` is the announced state word (see `states`). `shown` is what the card
   * displays (agent name, step label, "have/need input", status word): the name must contain it in that order.
   */
  step: (label: string, agent: string, status?: string, shown?: { have: number; need: number; noun: string; phase?: string }) => string;
  /** Announced and dialog-badge words for each state. */
  states: Record<PetriState, string>;
  /** Accessible name of the whole net. */
  net: (title: string) => string;
  /** Heading of the inputs row in the details dialog. */
  needs: string;
  /** Heading of the outputs row in the details dialog. */
  gives: string;
  /** Live-region sentence when a step starts working or has fired (`outputs` are the labels of the places it filled). */
  announce: (label: string, kind: "working" | "fired", outputs: string[]) => string;
  /** Shown in place of the graph when there are no places. */
  empty: string;
}

export interface PetriNetProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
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
  /** Status copy per phase (idle shows nothing; an empty string shows nothing too, as `starting` does by default). */
  statusLabels?: Partial<Record<Exclude<PetriPhase, "idle">, string>>;
  /** Unit nouns: [singular, plural] for the input counter. */
  inputNoun?: [string, string];
  /** Id of the transition whose details dialog is open (controlled). `null` closes it. */
  selectedId?: string | null;
  /** Initial open transition when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called when a transition is opened or the dialog closes. */
  onSelectedChange?: (id: string | null) => void;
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
  step: (label, agent, status, shown) =>
    shown
      ? `${agent} ${label} ${shown.have}/${shown.need} ${shown.noun}${shown.phase ? ` ${shown.phase}` : ""}${status ? `, ${status}` : ""}`
      : `${label}, ${agent}${status ? ` – ${status}` : ""}`,
  states: { idle: "needs inputs", ready: "can fire", working: "working", firing: "firing", done: "fired" },
  net: (title) => `Petri net: ${title}`,
  needs: "Needs",
  gives: "Gives",
  announce: (label, kind, outputs) => (kind === "working" ? `${label} working` : `${label} fired – ${outputs.join(", ")}`),
  empty: "Nothing to show",
};

const DEFAULT_TIMING: PetriTiming = { lead: 0, start: 250, work: 1300, finish: 500, loopDelay: 2400 };
const DEFAULT_LABELS: Record<Exclude<PetriPhase, "idle">, string> = {
  ready: "Ready",
  starting: "",
  working: "Working",
  finishing: "Starting",
  done: "Done",
};

/* Geometry (CSS px, relative to the graph's top-left; the graph sits 1px in and 50px down inside the card). */
const PLACE_X0 = 41;
const PITCH = 224;
const BOX_OFF = 39;
const BOX_W = 146;
const BOX_H = 80;
const ROW_Y0 = 54.5;
const ROW_H = 100;
const PLACE = 24;
const GRAPH_X = 1;
const GRAPH_Y = 50;
const DIALOG_W = 280;
const DIALOG_H = 128;

const placeX = (col: number) => PLACE_X0 + PITCH * col;
const rowY = (row: number) => ROW_Y0 + ROW_H * row;
const boxX = (col: number) => PLACE_X0 + BOX_OFF + PITCH * col;

const PHASE_STATE: Record<PetriPhase, PetriState> = {
  idle: "idle",
  ready: "ready",
  starting: "ready",
  working: "working",
  finishing: "firing",
  done: "done",
};

interface TState {
  phase: PetriPhase;
  since: number;
}
interface SimEvent {
  id: string;
  kind: "working" | "fired";
}
interface SimState {
  now: number;
  marking: Record<string, number>;
  t: Record<string, TState>;
  fired: number;
  completeAt: number | null;
  last: SimEvent | null;
}

function initial(places: PetriPlace[], transitions: PetriTransition[]): SimState {
  const marking: Record<string, number> = {};
  places.forEach((p) => (marking[p.id] = p.tokens ?? 0));
  const t: Record<string, TState> = {};
  transitions.forEach((tr) => (t[tr.id] = { phase: "idle", since: 0 }));
  return { now: 0, marking, t, fired: 0, completeAt: null, last: null };
}

/** Advance the net to time `now`. With `dispatch` off, steps already running finish but no ready step starts. Pure apart from the returned event lists. */
function step(
  s: SimState,
  now: number,
  places: PetriPlace[],
  transitions: PetriTransition[],
  timing: PetriTiming,
  dispatch: boolean,
): { next: SimState; fired: string[]; completed: boolean } {
  const marking = { ...s.marking };
  const t = { ...s.t };
  const firedIds: string[] = [];
  let fired = s.fired;
  let last = s.last;
  if (now < timing.lead) return { next: { ...s, now }, fired: firedIds, completed: false };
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
        else if (dispatch && age >= (tr.delay ?? 0)) {
          tr.inputs.forEach((id) => (marking[id] -= 1));
          t[tr.id] = { phase: "starting", since: cur.since + (tr.delay ?? 0) };
        } else continue;
        changed = true;
      } else if (cur.phase === "starting" && age >= (tr.start ?? timing.start)) {
        t[tr.id] = { phase: "working", since: cur.since + (tr.start ?? timing.start) };
        last = { id: tr.id, kind: "working" };
        changed = true;
      } else if (cur.phase === "working" && age >= (tr.work ?? timing.work)) {
        t[tr.id] = { phase: "finishing", since: cur.since + (tr.work ?? timing.work) };
        changed = true;
      } else if (cur.phase === "finishing" && age >= timing.finish) {
        tr.outputs.forEach((id) => (marking[id] = (marking[id] ?? 0) + 1));
        t[tr.id] = { phase: "done", since: cur.since + timing.finish };
        fired += 1;
        firedIds.push(tr.id);
        last = { id: tr.id, kind: "fired" };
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
  return { next: { now, marking, t, fired, completeAt, last }, fired: firedIds, completed };
}

/* ------------------------------------------------------------------ pieces */

const BLOCK = [0, 1, 2, 3, 4, 5];
const ALL_CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** The nine-cell pixel grid: `cells` are the cells drawn, `active` runs the wave across them. */
function Pixels({
  cells,
  color,
  x0,
  y0,
  pitch,
  size,
  radius,
  active,
  paused,
  className,
}: {
  cells: number[];
  color?: string;
  className?: string;
  x0: number;
  y0: number;
  pitch: number;
  size: number;
  radius: number;
  active?: boolean;
  paused?: boolean;
}) {
  return (
    <>
      {cells.map((i) => {
        const cx = i % 3;
        const cy = Math.floor(i / 3);
        return (
          <i
            key={i}
            aria-hidden
            className={cn("absolute", active && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]", className)}
            style={{
              left: x0 + cx * pitch,
              top: y0 + cy * pitch,
              width: size,
              height: size,
              borderRadius: radius,
              background: color,
              animationDelay: active ? `${(cx + cy) * 0.12}s` : undefined,
              animationPlayState: paused ? "paused" : undefined,
            }}
          />
        );
      })}
    </>
  );
}

function AgentTile({ agent, active, working, paused }: { agent: PetriAgent; active: boolean; working: boolean; paused: boolean }) {
  const dot = agent.dotAlpha ?? 1;
  return (
    <span
      aria-hidden
      className="relative size-[18.5px] shrink-0 rounded-[6px]"
      style={{ background: `color-mix(in srgb, ${agent.color} ${(agent.tileAlpha ?? 0.12) * 100}%, transparent)` }}
    >
      <Pixels
        cells={working ? ALL_CELLS : (agent.pattern ?? BLOCK)}
        color={dot < 1 ? `color-mix(in srgb, ${agent.color} ${dot * 100}%, transparent)` : agent.color}
        x0={4}
        y0={4.5}
        pitch={3.75}
        size={2.5}
        radius={1}
        active={active}
        paused={paused}
      />
    </span>
  );
}

function InputRing({ have, need }: { have: number; need: number }) {
  const frac = need === 0 ? 1 : Math.min(1, have / need);
  const r = 4;
  const c = 2 * Math.PI * r;
  return (
    <svg width="9.5" height="9.5" viewBox="0 0 10 10" aria-hidden className="shrink-0 text-muted">
      <circle cx="5" cy="5" r={r} fill="none" stroke="currentColor" strokeWidth="1.2" className="opacity-60" />
      {frac > 0 && (
        <circle
          cx="5"
          cy="5"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          className="text-white"
          strokeDasharray={`${c * frac} ${c}`}
          transform="rotate(-90 5 5)"
          strokeLinecap={frac < 1 ? "round" : undefined}
        />
      )}
    </svg>
  );
}

function TokensGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden className="shrink-0">
      <circle cx="7" cy="4" r="2.4" fill="currentColor" />
      <circle cx="3.8" cy="9.8" r="2.4" fill="currentColor" />
      <circle cx="10.2" cy="9.8" r="2.4" fill="currentColor" />
    </svg>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Rounded orthogonal arc from (sx,sy) to (ex,ey), bending at `vx`. */
function arcPath(sx: number, sy: number, ex: number, ey: number, vx: number) {
  if (Math.abs(sy - ey) < 0.5) return `M${sx} ${sy}H${ex}`;
  const r = Math.min(7, Math.abs(ey - sy) / 2);
  const d = ey > sy ? 1 : -1;
  return `M${sx} ${sy}H${vx - r}Q${vx} ${sy} ${vx} ${sy + d * r}V${ey - d * r}Q${vx} ${ey} ${vx + r} ${ey}H${ex}`;
}

function Arc({ sx, sy, tipX, ey, vx, active, paused }: { sx: number; sy: number; tipX: number; ey: number; vx: number; active: boolean; paused: boolean }) {
  const d = arcPath(sx, sy, tipX - 4, ey, vx);
  const head = `M${tipX - 4} ${ey - 2}L${tipX} ${ey}L${tipX - 4} ${ey + 2}`;
  const dots = useRef<(SVGPathElement | null)[]>([]);
  const glow = useRef<SVGPathElement>(null);
  const running = useRef<Animation[]>([]);
  useEffect(() => {
    if (!active || !glow.current || typeof glow.current.animate !== "function") return;
    const anims = [
      ...TRAIL.map((from, i) =>
        dots.current[i]!.animate([{ strokeDashoffset: from }, { strokeDashoffset: from - 1.15 }], {
          duration: 812.5,
          iterations: Infinity,
          easing: "cubic-bezier(0.45,0,0.25,1)",
        }),
      ),
      glow.current.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: 812.5, iterations: Infinity, easing: "linear" }),
    ];
    running.current = anims;
    return () => anims.forEach((a) => a.cancel());
  }, [active]);
  useEffect(() => {
    running.current.forEach((a) => (paused ? a.pause() : a.play()));
  }, [paused, active]);
  return (
    <g>
      <path d={d} fill="none" strokeWidth={1} className="stroke-white/20" />
      <path d={head} fill="none" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" className="stroke-white/20" />
      <g className={active ? undefined : "hidden"}>
        {TRAIL.map((_, i) => (
          <path
            key={i}
            ref={(el) => {
              dots.current[i] = el;
            }}
            d={d}
            fill="none"
            stroke="#4d8dff"
            strokeWidth={1.8}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="0.001 3"
            opacity={1 - i * 0.22}
          />
        ))}
        <path ref={glow} d={head} fill="none" stroke="#4d8dff" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" opacity={0} />
      </g>
    </g>
  );
}

const TRAIL = [0.22, 0.165, 0.11, 0.055];

const KEYFRAMES =
      "@keyframes ui-petri-shine{from{background-position:0% 0}to{background-position:200% 0}}";

const BADGE: Record<PetriState, string> = {
  idle: "bg-white/7 text-white/62",
  ready: "bg-[#4d8dff]/13 text-[#8ab4ff] light:bg-[#0060e2]/10 light:text-[#0060e2]",
  working: "bg-[#4d8dff]/13 text-[#8ab4ff] light:bg-[#0060e2]/10 light:text-[#0060e2]",
  firing: "bg-[#4d8dff]/13 text-[#8ab4ff] light:bg-[#0060e2]/10 light:text-[#0060e2]",
  done: "bg-[#72cf98]/13 text-[#72cf98]",
};

/* ------------------------------------------------------------------ component */

/**
 * Petri net of agents: places hold tokens, transitions (agent steps) fire when every input place
 * holds a token, consume them, work, then emit tokens into their output places. Selecting a step opens
 * a dialog with what it needs and what it gives.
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
  selectedId: selectedProp,
  defaultSelectedId = null,
  onSelectedChange,
  onFire,
  onComplete,
  onPlayingChange,
  onReset,
  labels: labelOverrides,
  className,
  style,
  ...rest
}: PetriNetProps) {
  const t = { ...defaultLabels, ...labelOverrides, states: { ...defaultLabels.states, ...labelOverrides?.states } };
  const timing = useMemo(() => ({ ...DEFAULT_TIMING, ...timingProp }), [timingProp]);
  const labels = { ...DEFAULT_LABELS, ...statusLabels };
  const [sim, setSim] = useState(() => initial(places, transitions));
  const [playing, setPlaying] = useControllableState({ value: playingProp, defaultValue: defaultPlaying ?? autoPlay, onChange: onPlayingChange });
  const [selected, setSelected] = useControllableState<string | null>({ value: selectedProp, defaultValue: defaultSelectedId, onChange: onSelectedChange });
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

  const playingRef = useRef(playing);
  playingRef.current = playing;

  useEffect(() => {
    let last = performance.now();
    const id = setInterval(() => {
      const n = performance.now();
      const dt = n - last;
      last = n;
      setSim((s) => {
        const { next, fired, completed } = step(s, s.now + dt, places, transitions, timing, playingRef.current);
        if (fired.length || completed)
          queueMicrotask(() => {
            fired.forEach((f) => cb.current.onFire?.(f));
            if (completed) cb.current.onComplete?.();
          });
        if (loop && playingRef.current && next.completeAt !== null && next.now - next.completeAt > timing.loopDelay) {
          queueMicrotask(() => setRunKey((k) => k + 1));
          return initial(places, transitions);
        }
        return next;
      });
    }, 16);
    return () => clearInterval(id);
  }, [places, transitions, timing, loop]);

  useEffect(() => {
    if (selected === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest("[data-petri-card],[data-petri-dialog]")) setSelected(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [selected, setSelected]);

  const placeById = useMemo(() => Object.fromEntries(places.map((p) => [p.id, p])), [places]);
  const busy = transitions.filter((tr) => ["starting", "working", "finishing"].includes(sim.t[tr.id]?.phase)).length;
  const tokenCount = Object.values(sim.marking).reduce((a, b) => a + b, 0) + busy;
  const running = playing && (busy > 0 || sim.completeAt === null);

  const graphW = Math.max(0, ...places.map((p) => placeX(p.col))) + PLACE_X0;
  const graphH = Math.max(0, ...places.map((p) => rowY(p.row)), ...transitions.map((tr) => rowY(tr.row))) + 54;
  const width = graphW + 2 * GRAPH_X;
  const height = GRAPH_Y + graphH + 4;
  const fit = useFitScale<HTMLElement>(width);

  const lastEvent = sim.last ? transitions.find((tr) => tr.id === sim.last?.id) : undefined;
  const workingNow = transitions.filter((tr) => sim.t[tr.id]?.phase === "working").sort((a, b) => sim.t[a.id].since - sim.t[b.id].since);
  const announce = lastEvent
    ? sim.last!.kind === "working" && workingNow.length > 0
      ? t.announce(workingNow.map((tr) => tr.label).join(", "), "working", [])
      : t.announce(
          lastEvent.label,
          sim.last!.kind,
          lastEvent.outputs.map((id) => placeById[id]?.label ?? id),
        )
    : "";

  const open = selected === null ? undefined : transitions.find((tr) => tr.id === selected);
  const openPhase: PetriPhase = open ? (sim.t[open.id]?.phase ?? "idle") : "idle";
  const openState = PHASE_STATE[openPhase];
  const openActive = open ? ["starting", "working", "finishing"].includes(sim.t[open.id]?.phase) : false;
  let dialogLeft = 0;
  let dialogTop = 0;
  let above = false;
  if (open) {
    const cardTop = rowY(open.row) - BOX_H / 2;
    const left = boxX(open.col) + BOX_W / 2 - DIALOG_W / 2;
    dialogLeft = GRAPH_X + Math.min(Math.max(left, 8), graphW - DIALOG_W - 8);
    const below = GRAPH_Y + cardTop + BOX_H + 9.5;
    above = below + DIALOG_H + 4 > height;
    dialogTop = above ? GRAPH_Y + cardTop - 10 - DIALOG_H : below;
  }

  return (
    <section
      {...rest}
      ref={fit.ref}
      aria-label={t.net(title)}
      className={cn("relative rounded-2xl bg-surface px-px pt-px pb-1 text-[13px] text-white/62 tabular-nums ring-card", className)}
      style={{ ...style, width, height, ...fit.style }}
    >
      <style href="ui-petri-net" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="flex h-[49px] items-center justify-between pt-[5px] pr-[13px] pl-[19px]">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="relative size-3">
            <Pixels cells={ALL_CELLS} className="bg-[#4d8dff]/85 light:bg-[#156de4]/85" x0={0} y0={0} pitch={4.5} size={3} radius={1} active paused={!running} />
          </span>
          <h3 className="text-[13px] leading-4 font-medium text-white">{title}</h3>
        </div>
        <div className="flex items-center text-[12px] leading-[15px] text-muted">
          <span className="flex items-center gap-[5px]" aria-live="polite">
            <TokensGlyph />
            <b className="font-medium text-white">{tokenCount}</b>
            {t.tokens(tokenCount)}
          </span>
          <span className="ml-3.5 flex items-center gap-[5px]">
            <CircleCheck className="size-[13px]" strokeWidth={1.75} />
            <b className="font-medium text-white">
              {sim.fired}/{transitions.length}
            </b>
            {t.fired}
          </span>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? t.pause : t.play}
            className={cn(
              "ml-2.5 inline-flex size-7 items-center justify-center rounded-[7px] transition-[color,background-color] duration-[160ms] outline-none focus-visible:outline-1 focus-visible:outline-white/40",
              playing ? "text-white/62 hover:bg-fill-soft hover:text-white/90" : "bg-white/2 text-white/90",
            )}
          >
            {playing ? <Pause className="size-[13px]" fill="currentColor" strokeWidth={0} /> : <Play className="size-[13px]" fill="currentColor" strokeWidth={0} />}
          </button>
          <button
            type="button"
            onClick={() => {
              reset();
              onReset?.();
            }}
            aria-label={t.reset}
            className="ml-0.5 inline-flex size-7 items-center justify-center rounded-[7px] text-white/62 transition-[color,background-color] duration-[160ms] outline-none hover:bg-fill-soft hover:text-white/90 focus-visible:outline-1 focus-visible:outline-white/40"
          >
            <RotateCw className="size-[13px]" strokeWidth={2} />
          </button>
        </div>
      </div>

      <div role="group" aria-label={title} className="relative" style={{ width: graphW, height: graphH }}>
        <svg width={graphW} height={graphH} className="absolute inset-0 overflow-visible text-white/62" aria-hidden>
          {transitions.map((tr) => {
            const phase = sim.t[tr.id]?.phase ?? "idle";
            const active = phase === "starting" || phase === "working" || phase === "finishing";
            const flowIn = active;
            const bx = boxX(tr.col);
            const by = rowY(tr.row);
            return (
              <g key={tr.id}>
                {tr.inputs.map((pid) => {
                  const p = placeById[pid];
                  if (!p) return null;
                  const sx = placeX(p.col) + 16;
                  return <Arc key={pid} sx={sx} sy={rowY(p.row)} tipX={bx - 5.5} ey={by} vx={sx + 7} active={flowIn} paused={false} />;
                })}
                {tr.outputs.map((pid) => {
                  const p = placeById[pid];
                  if (!p) return null;
                  const tip = placeX(p.col) - 17;
                  return <Arc key={pid} sx={bx + BOX_W + 4} sy={by} tipX={tip} ey={rowY(p.row)} vx={tip - 11} active={false} paused={false} />;
                })}
              </g>
            );
          })}
        </svg>

        {places.length === 0 && <p className="px-5 pt-3 text-[12px] text-muted">{t.empty}</p>}

        {places.map((p) => {
          const n = sim.marking[p.id] ?? 0;
          return (
            <span key={p.id}>
              <span
                className={cn("absolute flex items-center justify-center gap-px rounded-[42.5px] bg-surface ring-card", p.final && "after:absolute after:inset-[3.5px] after:rounded-full after:ring-inset-soft after:content-['']")}
                style={{ left: placeX(p.col) - PLACE / 2, top: rowY(p.row) - PLACE / 2, width: PLACE, height: PLACE }}
              >
                                {n > 0 &&
                  Array.from({ length: Math.min(n, 3) }, (_, i) => (
                    <i
                      key={`${runKey}-${n}-${i}`}
                      aria-hidden
                      className="relative size-1 rounded-[1px] bg-white/82 animate-[ui-pop_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both] [--pop-from:0.4]"
                    />
                  ))}
              </span>
              <span
                aria-label={`${p.label}, ${n} ${t.tokens(n)}`}
                className="absolute -translate-x-1/2 text-[10.19px] leading-3 whitespace-nowrap text-white/62"
                style={{ left: placeX(p.col), top: rowY(p.row) + 17.5 }}
              >
                {p.label}
              </span>
            </span>
          );
        })}

        {transitions.map((tr) => {
          const st = sim.t[tr.id] ?? { phase: "idle" as PetriPhase, since: 0 };
          const phase = st.phase;
          const active = phase === "starting" || phase === "working" || phase === "finishing";
          const need = tr.inputs.length;
          const have = active ? need : tr.inputs.filter((id) => (sim.marking[id] ?? 0) > 0).length;
          const label = phase === "idle" ? null : labels[phase] || null;
          const isOpen = selected === tr.id;
          const working = phase === "working";
          return (
            <button
              key={tr.id}
              type="button"
              data-petri-card
              aria-label={t.step(tr.label, tr.agent.name, t.states[PHASE_STATE[phase]], { have, need, noun: need === 1 ? inputNoun[0] : inputNoun[1], phase: label ?? undefined })}
              aria-haspopup="dialog"
              aria-expanded={isOpen}
              onClick={() => setSelected(isOpen ? null : tr.id)}
              className={cn(
                "absolute flex flex-col rounded-xl bg-surface px-[11px] pt-[9.5px] text-left transition-[opacity,box-shadow] duration-[220ms] outline-none focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/40 hover:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_16%,transparent),0_2px_8px_rgb(0_0_0/0.5)]",
                isOpen ? "shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_16%,transparent),0_2px_8px_rgb(0_0_0/0.5)]" : "ring-card",
              )}
              style={{ left: boxX(tr.col), top: rowY(tr.row) - BOX_H / 2, width: BOX_W, height: BOX_H }}
            >
              <span className="flex h-[18.5px] items-center gap-[7px]">
                <AgentTile agent={tr.agent} active={working || phase === "finishing"} working={working} paused={!playing} />
                <span className="relative -top-[0.5px] truncate text-[10.19px] leading-3 font-medium text-muted">{tr.agent.name}</span>
              </span>{" "}
              <span
                className={cn(
                  "mt-[5.5px] block h-[17px] w-full truncate pb-0.5 text-[11.89px] leading-[15px] font-medium text-white",
                  working &&
                    "[--sh:color-mix(in_srgb,var(--color-white)_62%,transparent)] [-webkit-text-fill-color:transparent] [background-clip:text] [background-image:linear-gradient(90deg,var(--sh)_0,var(--color-white)_50%,var(--sh)_100%)] [background-size:200%_100%] animate-[ui-petri-shine_1.8s_linear_infinite]",
                )}
                style={working && !playing ? { animationPlayState: "paused" } : undefined}
              >
                {tr.label}
              </span>{" "}
              <span className="mt-[5px] flex h-3 items-center gap-[5px] text-[10.19px] leading-3 text-muted">
                <span className="relative top-[0.5px] flex"><InputRing have={have} need={need} /></span>
                <span>
                  {have}/{need} {need === 1 ? inputNoun[0] : inputNoun[1]}
                </span>{" "}
                {label && (
                  <span className={cn("ml-auto flex items-center gap-[3.5px]", phase === "done" ? "text-[#72cf98]" : "text-[#8ab4ff] light:text-[#0060e2]")}>
                    {phase === "done" && <Check className="size-[7.5px]" strokeWidth={3} />}
                    {label}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {announce && (
        <span aria-live="polite" className="absolute top-0 left-0 size-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]">
          {announce}
        </span>
      )}

      {open && (
        <div
          key={open.id}
          role="dialog"
          aria-label={open.label}
          data-petri-dialog
          className={cn("absolute z-10 rounded-xl bg-surface p-3 shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_10%,transparent),0_16px_40px_-8px_rgb(0_0_0/0.7)] animate-[ui-in_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-scale:0.97] [--in-y:-4px]",
          )}
          style={{ left: dialogLeft, top: dialogTop, width: DIALOG_W, height: DIALOG_H }}
        >
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="relative size-7 shrink-0 rounded-[8px] bg-surface ring-card">
              <Pixels cells={openPhase === "working" ? ALL_CELLS : (open.agent.pattern ?? BLOCK)} color={open.agent.accent ?? open.agent.color} x0={8} y0={8} pitch={4.5} size={3} radius={1} active={openPhase === "working" || openPhase === "finishing"} paused={!playing} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="text-[13px] leading-4 font-medium text-white">{open.label}</b>
              <span className="text-[12px] leading-[15px] text-muted">{open.agent.name}</span>
            </span>
            <span className={cn("rounded-[5px] px-[7px] py-[3px] text-[11.5px] leading-3.5 font-medium", BADGE[openState])}>{cap(t.states[openState])}</span>
          </div>
          <dl className="mt-[11px] grid h-[62px] grid-cols-[56px_1fr] content-center gap-y-[11px] rounded-[8px] bg-white/2 px-2.5 text-[12px] leading-[15px] text-muted ring-inset-soft">
            <dt>{t.needs}</dt>
            <dd className="m-0 flex gap-2.5">
              {open.inputs.map((id) => (
                <span key={id} className="inline-flex items-center gap-[5px]">
                  <i
                    aria-hidden
                    className={cn(
                      "size-2 rounded-[50px] border border-white/24",
                      openActive && "border-dashed",
                      !openActive && (sim.marking[id] ?? 0) > 0 && "bg-white/82",
                    )}
                  />
                  {placeById[id]?.label ?? id}
                </span>
              ))}
            </dd>
            <dt>{t.gives}</dt>
            <dd className="m-0 flex gap-2.5 text-white/90">
              {open.outputs.map((id) => (
                <span key={id}>{placeById[id]?.label ?? id}</span>
              ))}
            </dd>
          </dl>
        </div>
      )}
    </section>
  );
}
