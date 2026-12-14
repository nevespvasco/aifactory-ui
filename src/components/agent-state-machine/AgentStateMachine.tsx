import { isValidElement, useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

/** A tool a state uses: its logo, name and what it is used for. */
export interface MachineTool {
  /** Logo, shown on the node and in the detail panel. */
  icon: ReactNode;
  /** Tool name, e.g. "GitHub". */
  name: ReactNode;
  /** What the state does with it, e.g. "search_code, read_file". Shown after the name in the detail panel. */
  detail?: ReactNode;
}

export interface MachineState {
  id: string;
  label: string;
  /** Grid position. Columns and rows start at 0. */
  col: number;
  row: number;
  /** Colour of the state's marker. */
  color: string;
  /** Marker shape. */
  marker?: "ring" | "clock" | "final" | "error";
  /** Short description of what the agent does in this state, shown in the detail panel. */
  description?: ReactNode;
  /** Tools of the state, shown bottom right on the node (their logos) and listed in the detail panel. Bare nodes are logos only. */
  tools?: (ReactNode | MachineTool)[];
}

export interface MachineTransition {
  from: string;
  to: string;
  /** What triggers it, e.g. "timeout, retry". Listed in the detail panel of the state it leaves and named by its counter. */
  label?: ReactNode;
}

export interface MachineStep {
  /** State entered. */
  state: string;
  /** Seconds the agent spent there (shown on the node). */
  seconds: number;
  /** Real seconds the step stays on screen while auto-playing. */
  hold?: number;
}

/** Every UI text of the state machine, so it can be translated. Entries that carry values are functions. */
export interface AgentStateMachineLabels {
  /** Accessible name of the diagram, e.g. "Atlas – states". */
  stateMachine: (agentName: string) => string;
  /** Header counter, e.g. "1 transition" / "3 transitions". */
  transitions: (count: number) => ReactNode;
  /** Header status once the run reached a final state. */
  done: string;
  /** Header status while running, e.g. "Running · Planning"; `stateLabel` is "–" before the first state. */
  running: (stateLabel: string) => string;
  /** Placeholder for the current state before the run started. */
  none: string;
  /** Accessible description of a state that was entered, e.g. "entered 2 times, 6s". */
  entered: (seconds: number, visits: number) => string;
  /** Accessible description of a state the run has not entered. */
  notReached: string;
  /** Added before the entered / not-reached description of the current state (its accessible description), e.g. "current state". */
  current: string;
  /** Time and visits on a state's node, e.g. "6s · 2×". */
  visits: (seconds: number, visits: number) => string;
  /** Count on an edge, e.g. "3×". */
  count: (count: number) => ReactNode;
  /** Accessible name of an edge's counter, e.g. "1×, recall: Planning to Recalling memory". Start with the visible count (WCAG 2.5.3). */
  transition: (trigger: string, from: string, to: string, count: number) => string;
  /** Tag at the top of the detail panel. */
  stateTag: string;
  /** Tag next to the state tag when the panel's state is the current one. */
  nowTag: string;
  /** Tag of a state that waits for a person (clock marker). */
  waitingTag: string;
  /** Tag of an error state. */
  errorTag: string;
  /** Tag of a final state. */
  finalTag: string;
  /** Heading of the time a state was active in the detail panel. */
  timeHere: string;
  /** Heading of the visits of a state in the detail panel. */
  enteredHeading: string;
  /** Visits of a state the run did not enter, in the detail panel. */
  notYet: string;
  /** Time in a state the run did not enter, in the detail panel. */
  noTime: string;
  /** Time spent in a state in the detail panel, e.g. "6s". */
  seconds: (seconds: number) => string;
  /** Accessible name of the detail panel's close button. */
  close: string;
  /** Accessible name of the list of tools in the detail panel. */
  toolList: string;
  /** Accessible name of the list of outgoing transitions in the detail panel. */
  transitionList: string;
  /** Shown in the detail panel of a state no transition leaves. */
  runEnds: string;
}

export interface AgentStateMachineProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Agent name. */
  name: string;
  /** Glyph before the name. */
  icon?: ReactNode;
  /** Draw the agent glyph as the animated 3×3 pixel grid (header and current state) instead of `icon`. */
  pixelIcon?: boolean;
  /** Model label and vendor mark. */
  model?: string;
  modelIcon?: ReactNode;
  states: MachineState[];
  transitions: MachineTransition[];
  /** The run so far: states in the order they were entered. */
  run: MachineStep[];
  /** Replay the run step by step. Only while `step` is not set; it reports each step through `onStepChange`. */
  autoPlay?: boolean;
  /** Steps of the run shown (controlled). While set, `autoPlay` does not run. Defaults to the whole run. */
  step?: number;
  /** Called with the number of steps shown whenever it changes (also during `autoPlay`). */
  onStepChange?: (step: number) => void;
  /** Copy for states the run has not entered. */
  idleLabel?: string;
  /** Called when a state node is activated. */
  onStateSelect?: (state: MachineState) => void;
  /** Called when an edge's counter is activated, with `"<from>-><to>"` and the transition. */
  onTransitionSelect?: (id: string, transition: MachineTransition) => void;
  /**
   * Id of the state whose detail panel is open (controlled); `null` closes it. The panel shows the state's description, tools,
   * time here, visits and outgoing transitions; states and edges that do not touch it are dimmed.
   * Pressing a node only opens it when this prop, `defaultSelectedState` or `onSelectedStateChange` is set, so machines that
   * do not use it behave as before.
   */
  selectedState?: string | null;
  /** Initially selected state id when uncontrolled. Closed by default. */
  defaultSelectedState?: string | null;
  /** Called with the next selected state id (`null` when the panel closes: ×, Esc or outside press). */
  onSelectedStateChange?: (stateId: string | null) => void;
  /** Override any UI text. */
  labels?: Partial<AgentStateMachineLabels>;
}

const defaultLabels: AgentStateMachineLabels = {
  stateMachine: (name) => `${name} – states`,
  transitions: (n) => <>{n} {n === 1 ? "transition" : "transitions"}</>,
  done: "Done",
  running: (label) => `Running · ${label}`,
  none: "–",
  entered: (seconds, visits) => `entered ${visits} ${visits === 1 ? "time" : "times"}, ${seconds}s`,
  notReached: "not reached yet",
  current: "current state",
  visits: (seconds, visits) => `${seconds}s · ${visits}×`,
  count: (n) => <>{n}×</>,
  transition: (trigger, from, to, n) => `${n}×, ${trigger}: ${from} to ${to}`,
  stateTag: "State",
  nowTag: "Now",
  waitingTag: "Waits for a person",
  errorTag: "Error",
  finalTag: "Final state",
  timeHere: "Time here",
  enteredHeading: "Entered",
  notYet: "Not yet",
  noTime: "–",
  seconds: (n) => `${n}s`,
  close: "Close",
  toolList: "Tools",
  transitionList: "Leaves to",
  runEnds: "The run ends here",
};

const isTool = (t: ReactNode | MachineTool): t is MachineTool => typeof t === "object" && t !== null && !isValidElement(t) && "icon" in t;
const toolIcon = (t: ReactNode | MachineTool) => (isTool(t) ? t.icon : (t as ReactNode));
const plain = (n: ReactNode) => (typeof n === "string" || typeof n === "number" ? String(n) : "");

const NW = 150;
const NH = 58;
const X0 = 66;
const Y0 = 122;
const DX = 562 / 3;
const DY = 116;
/** Edge colour per state: idle, fired, touching the highlighted state, last one taken. */
const EDGE = { idle: "text-white/16", fired: "text-white/50 light:text-black/60", lit: "text-white/56", hot: "text-[color-mix(in_srgb,#4d8dff_60%,transparent)]" };
/** Source dot stroke per state: idle, fired, touching the highlighted state. */
const DOT = { idle: "stroke-white/16", fired: "stroke-white/32", lit: "stroke-white/56" };
const CHIP = "flex size-[18px] shrink-0 items-center justify-center rounded-[5px] bg-[#2c2c2f] ring-card-strong light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.08)] [&_svg]:size-[11px]";
const KEYFRAMES =
  "@keyframes ui-agent-state-machine-in{from{opacity:0;transform:scale(.96)}}" +
  "@keyframes ui-agent-state-machine-chip{from{opacity:0;transform:translate(-50%,-50%) scale(.85)}}" +
  "@keyframes ui-agent-state-machine-tick{from{opacity:0;transform:translateY(5px)}}";

const Marker = ({ s }: { s: MachineState }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke={s.color} aria-hidden className="shrink-0">
    {s.marker === "final" ? (
      <>
        <circle cx="6" cy="6" r="4.5" strokeWidth="1.25" />
        <circle cx="6" cy="6" r="2" fill={s.color} stroke="none" />
      </>
    ) : s.marker === "clock" ? (
      <>
        <circle cx="6" cy="6" r="4.25" strokeWidth="1.25" />
        <path d="M6 3.9V6l1.4.9" strokeWidth="1.1" strokeLinecap="round" />
      </>
    ) : s.marker === "error" ? (
      <>
        <circle cx="6" cy="6" r="4.25" strokeWidth="1.25" />
        <path d="m4.6 4.6 2.8 2.8m0-2.8-2.8 2.8" strokeWidth="1.1" strokeLinecap="round" />
      </>
    ) : (
      <circle cx="6" cy="6" r="3" strokeWidth="1.5" />
    )}
  </svg>
);

/** The 3×3 pixel glyph, each pixel pulsing on a diagonal delay. */
const Pixels = ({ dot, pitch, animate }: { dot: number; pitch: number; animate: boolean }) => (
  <span aria-hidden className="relative block shrink-0" style={{ width: dot + pitch * 2, height: dot + pitch * 2 }}>
    {[0, 1, 2].flatMap((r) =>
      [0, 1, 2].map((c) => (
        <i
          key={`${r}${c}`}
          className={cn("absolute rounded-[1px] bg-[#4d8dff]/85 light:bg-[#0060e2]/78", animate && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
          style={{ left: c * pitch, top: r * pitch, width: dot, height: dot, animationDelay: animate ? `${(r + c) * 0.12}s` : undefined }}
        />
      )),
    )}
  </span>
);

/** The agent's control loop as a state machine, replaying which states a run entered and how often each edge fired. */
export function AgentStateMachine({
  name,
  icon,
  pixelIcon = false,
  model,
  modelIcon,
  states,
  transitions,
  run,
  autoPlay = true,
  step,
  onStepChange,
  idleLabel = "Not reached",
  onStateSelect,
  onTransitionSelect,
  selectedState: selectedProp,
  defaultSelectedState,
  onSelectedStateChange,
  labels: labelOverrides,
  className,
  ...props
}: AgentStateMachineProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  // The replay only runs while the app does not control `step`; the entrance plays with it.
  const playing = autoPlay && step === undefined;
  const [shown, setShown] = useControllableState<number>({
    value: step,
    defaultValue: playing ? Math.min(1, run.length) : run.length,
    onChange: onStepChange,
  });
  useEffect(() => {
    if (!playing) {
      setShown(step ?? run.length);
      return;
    }
    setShown(Math.min(1, run.length));
    let at = 0;
    const ids = run.slice(0, -1).map((s, i) => {
      at += s.hold ?? 1.5;
      return window.setTimeout(() => setShown(i + 2), at * 1000);
    });
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [playing, step, run, setShown]);

  const [selectedId, setSelectedId] = useControllableState<string | null>({
    value: selectedProp,
    defaultValue: defaultSelectedState ?? null,
    onChange: onSelectedStateChange,
  });
  // Nodes only open the panel for apps that use the selection API, so existing machines keep their behaviour.
  const selectable = selectedProp !== undefined || defaultSelectedState !== undefined || onSelectedStateChange !== undefined;
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const panelId = useId();
  const anchorRef = useRef<HTMLElement | null>(null);
  const outsideRef = useRef(false);

  const taken = run.slice(0, shown);
  const current = taken[taken.length - 1]?.state;
  const previous = taken[taken.length - 2]?.state;
  const byId = new Map(states.map((s) => [s.id, s]));
  const colX = (c: number) => X0 + Math.round(c * DX * 2) / 2;
  const pos = (s: MachineState) => ({ x: colX(s.col), y: Y0 + s.row * DY });
  const stats = (id: string) => {
    const visits = taken.filter((t) => t.state === id);
    return { visits: visits.length, seconds: visits.reduce((a, v) => a + v.seconds, 0) };
  };
  const fired = (t: MachineTransition) => taken.filter((s, i) => i > 0 && taken[i - 1].state === t.from && s.state === t.to).length;
  const finished = byId.get(current ?? "")?.marker === "final";
  const cols = Math.max(0, ...states.map((s) => s.col));
  const rows = Math.max(0, ...states.map((s) => s.row));
  const width = colX(cols) + NW + 26;
  const height = Y0 + rows * DY + NH + 40;
  const fit = useFitScale<HTMLElement>(width);
  const start = states[0];
  const glyph = (dot: number, pitch: number) => (pixelIcon ? <Pixels dot={dot} pitch={pitch} animate={!finished} /> : null);

  // Orthogonal routing by relative grid position. Returns the path, counter position, source dot and arrow tip.
  const route = (t: MachineTransition) => {
    const a = byId.get(t.from);
    const b = byId.get(t.to);
    if (!a || !b) return null;
    const A = pos(a);
    const B = pos(b);
    const am = A.y + NH / 2;
    const bm = B.y + NH / 2;
    const r = 5;
    if (a === b) {
      const x1 = A.x + 102;
      const x2 = A.x + 48;
      const y = A.y - 20;
      return { d: `M${x1} ${A.y - 3}V${y + r}q0 -${r} -${r} -${r}H${x2 + r}q-${r} 0 -${r} ${r}V${A.y - 6.5}`, pill: [(x1 + x2) / 2, y], dot: [x1, A.y], tip: [x2, A.y - 0.5, "down"] } as const;
    }
    if (a.col === b.col) {
      const down = b.row > a.row;
      const x = A.x + (down ? 93 : 57);
      const y1 = down ? A.y + NH : A.y;
      const y2 = down ? B.y - 1 : B.y + NH + 1;
      return { d: `M${x} ${y1 + (down ? 3 : -3)}V${y2 + (down ? -6.5 : 6.5)}`, pill: [x, (y1 + y2) / 2], dot: [x, y1], tip: [x, y2, down ? "down" : "up"] } as const;
    }
    if (b.col > a.col) {
      const x1 = A.x + NW;
      const x2 = B.x - 1;
      if (a.row === b.row) return { d: `M${x1 + 3} ${am}H${x2 - 6.5}`, pill: [(x1 + x2) / 2, am], dot: [x1, am], tip: [x2, bm, "right"] } as const;
      const trunk = (A.x + NW + B.x) / 2;
      const s = bm > am ? 1 : -1;
      return {
        d: `M${x1 + 3} ${am}H${trunk - r}q${r} 0 ${r} ${s * r}V${bm - s * r}q0 ${s * r} ${r} ${s * r}H${x2 - 6.5}`,
        pill: [trunk, (am + bm) / 2],
        dot: [x1, am],
        tip: [x2, bm, "right"],
      } as const;
    }
    // Back to an earlier column: over the top.
    const x1 = A.x + 61;
    const x2 = B.x + 89;
    const y = Math.min(A.y, B.y) - 48;
    return { d: `M${x1} ${A.y - 3}V${y + r}q0 -${r} -${r} -${r}H${x2 + r}q-${r} 0 -${r} ${r}V${B.y - 7.5}`, pill: [(x1 + x2) / 2, y], dot: [x1, A.y], tip: [x2, B.y - 1, "down"] } as const;
  };
  const arrow = (x: number, y: number, dir: string) =>
    dir === "right" ? `M${x - 7} ${y - 4}L${x} ${y}L${x - 7} ${y + 4}Z` : dir === "down" ? `M${x - 4} ${y - 7}L${x} ${y}L${x + 4} ${y - 7}Z` : `M${x - 4} ${y + 7}L${x} ${y}L${x + 4} ${y + 7}Z`;

  const sel = selectedId === null ? undefined : byId.get(selectedId);
  const selId = sel?.id ?? null;
  // Hover, keyboard focus or the open panel highlight one state: its transitions and neighbours stay, the rest recede.
  const focusState = [hoverId, focusId, selId].find((id) => id !== null && byId.has(id)) ?? null;
  const near = new Set<string>(focusState === null ? [] : transitions.flatMap((t) => (t.from === focusState ? [t.to] : t.to === focusState ? [t.from] : [])));
  const recedes = (id: string) => focusState !== null && id !== focusState && !near.has(id);
  const routed = transitions.map((t, i) => {
    const touches = focusState !== null && (t.from === focusState || t.to === focusState);
    const n = fired(t);
    const hot = t.from === previous && t.to === current;
    return { t, i, r: route(t), n, hot, lit: touches, dim: focusState !== null && !touches, tone: hot ? EDGE.hot : touches ? EDGE.lit : n > 0 ? EDGE.fired : EDGE.idle, ring: touches ? DOT.lit : n > 0 ? DOT.fired : DOT.idle };
  });
  const enter = (delay: number) => (playing ? { animationDelay: `${delay}s` } : undefined);
  const svgBox = { left: 22, top: 58, width: width - 44, height: height - 76 };
  const viewBox = `22 58 ${width - 44} ${height - 76}`;

  return (
    <section {...props} ref={fit.ref} aria-label={text.stateMachine(name)} className={cn("relative max-w-full rounded-[14px] bg-surface ring-card-soft [&_[data-radix-popper-content-wrapper]]:[zoom:calc(1/var(--fit-zoom,1))]", className)} style={{ width, height, ...fit.style, ...(fit.scale < 1 ? ({ "--fit-zoom": fit.scale } as CSSProperties) : null) }}>
      {playing && <style href="ui-agent-state-machine" precedence="default">{KEYFRAMES}</style>}
      <header className="absolute left-6 right-[22px] top-5 flex h-5 items-center">
        {pixelIcon ? glyph(3, 4.5) : icon && <span className={cn("flex size-[0.8125rem] items-center justify-center", !finished && "animate-pulse-soft")}>{icon}</span>}
        <h3 className="ml-2.5 text-[13px] font-medium leading-4 tracking-[-0.15px] text-white">{name}</h3>
        {modelIcon && <span className={cn(CHIP, "ml-2 text-white/50")}>{modelIcon}</span>}
        {model && <span className="ml-[5px] text-[12px] leading-4 tracking-[-0.15px] text-white/50 light:text-black/60">{model}</span>}
        <span className="ml-auto text-[12px] leading-4 tracking-[-0.15px] tabular-nums text-white/50 light:text-black/60">
          {text.transitions(Math.max(0, taken.length - 1))}
        </span>
        <span role="status" className={cn("ml-2.5 flex h-5 items-center gap-[5px] rounded-[5px] px-[7px] text-[12px] font-medium leading-4 tracking-[-0.15px]", finished ? "bg-[#1fa855]/14 text-[#4cd07d]" : "bg-[#4d8dff]/14 text-[#7fb0ff] light:text-[#0a62ad]")}>
          <span className={cn("size-1.5 shrink-0 rounded-[50%] bg-current", !finished && "animate-[ui-pulse_1.6s_ease-in-out_infinite]")} />
          {finished ? text.done : text.running(byId.get(current ?? "")?.label ?? text.none)}
        </span>
      </header>

      <svg aria-hidden className="pointer-events-none absolute overflow-visible text-white/62" style={svgBox} viewBox={viewBox} fill="none" strokeWidth="1.25">
        {start && (
          <g className={cn("[transition:opacity_0.28s_ease]", focusState !== null && "opacity-30")}>
            <circle cx={pos(start).x - 35.5} cy={pos(start).y + NH / 2} r="5.5" className="fill-white/55" />
            <path d={`M${pos(start).x - 30} ${pos(start).y + NH / 2}H${pos(start).x - 7}`} className={cn("stroke-white/37", playing && "animate-[ui-draw_0.56s_cubic-bezier(0.32,0.72,0.24,1)_0.14s_backwards]")} pathLength={1} strokeDasharray={playing ? 1 : undefined} />
            <path d={arrow(pos(start).x - 1, pos(start).y + NH / 2, "right")} className={cn("fill-white/37", playing && "animate-[ui-fade_0.24s_ease_0.56s_backwards]")} />
          </g>
        )}
        {routed.map(({ t, i, r, tone, dim }) =>
          r ? (
            <g key={`${t.from}-${t.to}`} className={cn(tone, "[transition:color_0.28s_ease,opacity_0.28s_ease]", dim && "opacity-30")}>
              <path d={r.d} stroke="currentColor" />
              <path d={arrow(r.tip[0], r.tip[1], r.tip[2])} fill="currentColor" className={cn(playing && "animate-[ui-fade_0.24s_ease_backwards]")} style={enter(0.56 + i * 0.05)} />
            </g>
          ) : null,
        )}
      </svg>

      {states.map((s, k) => {
        const p = pos(s);
        const st = stats(s.id);
        const active = s.id === current;
        const picked = s.id === selId;
        const tools = s.tools ?? [];
        return (
          <button
            key={s.id}
            ref={(el) => {
              // Keep the last selected node after the panel closes, so focus can return to it.
              if (picked && el) anchorRef.current = el;
            }}
            type="button"
            data-machine-node=""
            onClick={() => {
              if (selectable) setSelectedId((v) => (v === s.id ? null : s.id));
              onStateSelect?.(s);
            }}
            onPointerEnter={() => setHoverId(s.id)}
            onPointerLeave={() => setHoverId((v) => (v === s.id ? null : v))}
            onFocus={() => setFocusId(s.id)}
            onBlur={() => setFocusId((v) => (v === s.id ? null : v))}
            aria-current={active ? "step" : undefined}
            aria-haspopup={selectable ? "dialog" : undefined}
            aria-expanded={selectable ? picked : undefined}
            aria-controls={picked ? panelId : undefined}
            aria-label={`${s.label}, ${st.visits ? text.visits(st.seconds, st.visits) : idleLabel}`}
            aria-description={`${active ? `${text.current.replace(/^[\s–-]+/, "")}, ` : ""}${st.visits ? text.entered(st.seconds, st.visits) : text.notReached}`}
            className={cn(
              "absolute flex flex-col rounded-[9px] bg-[#2c2c2f] light:bg-[#fff] pl-[11px] pr-[10px] pt-[9px] text-left outline-none [transition:box-shadow_0.2s_ease,opacity_0.28s_ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d8dff]",
              active ? "text-white" : st.visits ? "text-white/90" : "text-white/62",
              active &&
                "[background-image:radial-gradient(90%_130%_at_0%_0%,color-mix(in_srgb,#4d8dff_16%,transparent),transparent_70%),linear-gradient(105deg,transparent_40%,rgb(255_255_255/0.06)_50%,transparent_60%),linear-gradient(rgb(255_255_255/0.02),transparent)] [background-position:0_0,0_0,0_0] [background-size:auto,250%_100%,auto] bg-no-repeat",
              active
                ? "[box-shadow:0_0_0_1px_color-mix(in_srgb,#4d8dff_47%,transparent),0_4px_14px_-4px_color-mix(in_srgb,#4d8dff_34%,transparent)] light:[box-shadow:0_0_0_1px_color-mix(in_srgb,#0060e2_43%,transparent),0_4px_14px_-4px_color-mix(in_srgb,#0060e2_31%,transparent)]"
                : picked || hoverId === s.id
                  ? "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_3px_0_rgb(0_0_0/0.5)]"
                  : "ring-card-soft",
              recedes(s.id) && "opacity-45",
              playing &&
                "animate-[ui-agent-state-machine-in_0.36s_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
            )}
            style={{ left: p.x, top: p.y, width: NW, height: NH, ...enter(0.06 * (k + 1)) }}
          >
            <span className="flex h-[18px] w-full items-center gap-1.5">
              {active && pixelIcon && !finished ? (
                <span className="flex size-3 shrink-0 items-center justify-center">{glyph(2.5, 3.5)}</span>
              ) : active && icon && !finished ? (
                <span className="flex size-3 shrink-0 scale-[0.8] items-center justify-center animate-pulse-soft">{icon}</span>
              ) : (
                <Marker s={s} />
              )}
              <span className="truncate text-[13px] font-medium leading-[18px] tracking-[-0.15px]">{s.label}</span>
            </span>{" "}
            <span className="mt-1 flex h-[18px] w-full items-center justify-between gap-[5px] overflow-x-clip">
              <span className={cn("shrink-0 whitespace-nowrap pl-[18px] text-[11px] leading-[14px] tracking-[-0.15px] tabular-nums", active ? "text-[#7fb0ff] light:text-[#0a62ad]" : "text-white/50")}>
                {st.visits ? text.visits(st.seconds, st.visits) : idleLabel}
              </span>
              {tools.length > 0 && (
                <span className="flex shrink-0 py-0.5 pl-0.5 pr-px">
                  {tools.map((t, j) => (
                    <span key={j} className={cn(CHIP, j > 0 && "-ml-[5px]", j % 2 === 1 && "-translate-y-px -rotate-3", j > 0 && j % 2 === 0 && "translate-x-[0.5px] rotate-3")}>
                      {toolIcon(t)}
                    </span>
                  ))}
                </span>
              )}
            </span>
          </button>
        );
      })}

      {/* Source dots sit above the nodes. */}
      <svg aria-hidden className="pointer-events-none absolute overflow-visible" style={svgBox} viewBox={viewBox} strokeWidth="1">
        {routed.map(({ t, r, ring, dim }) => (r ? <circle key={`${t.from}-${t.to}`} cx={r.dot[0]} cy={r.dot[1]} r="3.25" className={cn(ring, "fill-[#1c1c1e] [transition:stroke_0.28s_ease,opacity_0.28s_ease]", dim && "opacity-30")} /> : null))}
      </svg>
      {routed.map(({ t, i, r, n, dim }) => {
        if (!r) return null;
        const from = byId.get(t.from)?.label ?? t.from;
        const to = byId.get(t.to)?.label ?? t.to;
        return (
          <button
            key={`${t.from}-${t.to}`}
            type="button"
            onClick={() => onTransitionSelect?.(`${t.from}->${t.to}`, t)}
            aria-label={text.transition(plain(t.label) || `${from} to ${to}`, from, to, n)}
            className={cn(
              "absolute flex h-[18px] items-center [transform:translate(-50%,-50%)] rounded-[9px] bg-[#2c2c2f] light:bg-[#fff] px-[5px] text-[11px] font-medium leading-4 tracking-[-0.15px] tabular-nums outline-none ring-card-soft [transition:opacity_0.28s_ease,color_0.28s_ease] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#4d8dff]",
              n > 0 ? "text-white/62" : "text-white/50 light:text-black/60",
              dim && "opacity-35",
              playing && "animate-[ui-agent-state-machine-chip_0.3s_cubic-bezier(0.32,0.72,0.24,1)_0.7s_backwards]",
            )}
            style={{ left: r.pill[0], top: r.pill[1] }}
          >
            <span key={n} className={cn("inline-block", playing && "animate-[ui-agent-state-machine-tick_0.42s_cubic-bezier(0.32,0.72,0.24,1)]")}>
              {text.count(n)}
            </span>
          </button>
        );
      })}

      <Popover.Root
        open={!!sel}
        modal={false}
        onOpenChange={(o) => {
          if (!o) setSelectedId(null);
        }}
      >
        <Popover.Anchor virtualRef={anchorRef} />
        {sel && (() => {
          const st = stats(sel.id);
          const tools = sel.tools ?? [];
          const out = transitions.filter((t) => t.from === sel.id);
          const tag = sel.marker === "clock" ? text.waitingTag : sel.marker === "error" ? text.errorTag : sel.marker === "final" ? text.finalTag : text.stateTag;
          const tagTone = sel.marker === "clock" ? "bg-[#ffaa3c]/16 text-[#ffb35c]" : sel.marker === "error" ? "bg-[#e5484d]/16 text-[#ff8589]" : sel.marker === "final" ? "bg-[#1fa855]/16 text-[#4cd07d]" : "bg-white/7 text-white/62";
          return (
            <Popover.Content
              id={panelId}
              side="top"
              align="center"
              sideOffset={8}
              avoidCollisions={false}
              aria-label={sel.label}
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                outsideRef.current = false;
                (e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
              }}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                if (!outsideRef.current) anchorRef.current?.focus({ preventScroll: true });
              }}
              onInteractOutside={(e) => {
                // A node handles its own press (it toggles or switches the selected state).
                if ((e.target as HTMLElement | null)?.closest?.("[data-machine-node]")) e.preventDefault();
                else outsideRef.current = true;
              }}
              style={fit.style}
              className="z-50 w-64 origin-[var(--radix-popover-content-transform-origin)] animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-[8px] bg-surface p-2.5 text-left [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_12px_28px_-10px_rgb(0_0_0/0.6)] outline-none [--pop-from:0.98] [--pop-y:3px]"
            >
              <div className="flex h-5 items-center gap-1">
                <span className={cn("rounded-[5px] px-1.5 py-px text-[11px] leading-[14px] tracking-[-0.15px]", tagTone)}>{tag}</span>
                {sel.id === current && <span className="rounded-[5px] bg-[#4d8dff]/14 px-1.5 py-px text-[11px] leading-[14px] tracking-[-0.15px] text-[#7fb0ff] light:text-[#0a62ad]">{text.nowTag}</span>}
                <Popover.Close aria-label={text.close} className="-mr-1 ml-auto grid size-[22px] place-items-center rounded-md text-white/50 transition-colors hover:text-white/90">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden>
                    <path d="m3 3 6 6m0-6-6 6" />
                  </svg>
                </Popover.Close>
              </div>
              <p className="m-0 mt-2 text-[13px] font-medium leading-[18px] tracking-[-0.15px] text-white">
                {sel.label}
              </p>
              {sel.description && <p className="m-0 mt-2 text-[12px] leading-4 tracking-[-0.15px] text-white/62">{sel.description}</p>}
              {tools.length > 0 && (
                <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0" aria-label={text.toolList}>
                  {tools.map((t, k) => (
                    <li key={k} className="flex h-[18px] items-center gap-1.5 text-[12px] leading-4 tracking-[-0.15px] text-white/90">
                      <span className={CHIP}>{toolIcon(t)}</span>
                      {isTool(t) ? (
                        <span className="min-w-0 truncate">
                          {t.name}
                          {t.detail != null && <> – {t.detail}</>}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
              <dl className="m-0 mt-2 grid grid-cols-2 gap-x-1.5 border-t border-white/8 pt-2 tracking-[-0.15px]">
                <div>
                  <dt className="text-[11px] leading-[14px] text-white/50 light:text-black/60">{text.timeHere}</dt>
                  <dd className="m-0 text-[12px] font-medium leading-4 text-white/90 tabular-nums">{st.visits ? text.seconds(st.seconds) : text.noTime}</dd>
                </div>
                <div>
                  <dt className="text-[11px] leading-[14px] text-white/50 light:text-black/60">{text.enteredHeading}</dt>
                  <dd className="m-0 text-[12px] font-medium leading-4 text-white/90 tabular-nums">{st.visits ? text.count(st.visits) : text.notYet}</dd>
                </div>
              </dl>
              {out.length > 0 ? (
                <ul className="m-0 mt-2 flex list-none flex-col gap-1 border-t border-white/8 p-0 pt-2" aria-label={text.transitionList}>
                  {out.map((t) => (
                    <li key={`${t.from}-${t.to}`} className="flex h-4 items-center gap-[5px] text-[12px] leading-4 tracking-[-0.15px]">
                      {t.label != null && <span className="text-white/62">{t.label}</span>}
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-white/50" aria-hidden>
                        <path d="M2.5 6h7M6.5 3l3 3-3 3" />
                      </svg>
                      <span className="min-w-0 truncate font-medium text-white/90">{byId.get(t.to)?.label ?? t.to}</span>
                      <span className="ml-auto tabular-nums text-white/50 light:text-black/60">{text.count(fired(t))}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 mt-2 border-t border-white/8 pt-2 text-[12px] leading-4 tracking-[-0.15px] text-white/50 light:text-black/60">{text.runEnds}</p>
              )}
            </Popover.Content>
          );
        })()}
      </Popover.Root>
    </section>
  );
}
