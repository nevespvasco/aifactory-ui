import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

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
  /** Tool marks shown bottom right. */
  tools?: ReactNode[];
}

export interface MachineTransition {
  from: string;
  to: string;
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
  /** Accessible name of the diagram, e.g. "Atlas state machine". */
  stateMachine: (agentName: string) => string;
  /** Header counter, e.g. "1 transition" / "3 transitions". */
  transitions: (count: number) => ReactNode;
  /** Header status once the run reached a final state. */
  done: string;
  /** Header status while running, e.g. "Running · Planning"; `stateLabel` is "–" before the first state. */
  running: (stateLabel: string) => string;
  /** Placeholder for the current state before the run started. */
  none: string;
  /** Accessible description of a state that was entered, e.g. "6s, entered 2 times". */
  entered: (seconds: number, visits: number) => string;
  /** Suffix of the description of the current state, e.g. ", current". */
  current: string;
  /** Time and visits on a state's node, e.g. "6s · 2×". */
  visits: (seconds: number, visits: number) => string;
  /** Count on an edge, e.g. "3×". */
  count: (count: number) => ReactNode;
}

export interface AgentStateMachineProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Agent name. */
  name: string;
  /** Glyph before the name. */
  icon?: ReactNode;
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
  /** Override any UI text. */
  labels?: Partial<AgentStateMachineLabels>;
}

const defaultLabels: AgentStateMachineLabels = {
  stateMachine: (name) => `${name} state machine`,
  transitions: (n) => <>{n} {n === 1 ? "transition" : "transitions"}</>,
  done: "Done",
  running: (label) => `Running · ${label}`,
  none: "–",
  entered: (seconds, visits) => `${seconds}s, entered ${visits} times`,
  current: ", current",
  visits: (seconds, visits) => `${seconds}s · ${visits}×`,
  count: (n) => <>{n}×</>,
};

const NW = 151;
const NH = 58.5;
const X0 = 65.5;
const Y0 = 122;
const DX = 187.5;
const DY = 116;
const EDGE = "#4b4b50";
const HOT = "#4f7fe8";

const Marker = ({ s }: { s: MachineState }) => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke={s.color} strokeWidth="1.5" aria-hidden>
    <circle cx="5" cy="5" r="3.75" />
    {s.marker === "final" && <circle cx="5" cy="5" r="1.500" fill={s.color} stroke="none" />}
    {s.marker === "clock" && <path d="M5 3v2.200l1.300.800" strokeWidth="1" strokeLinecap="round" />}
    {s.marker === "error" && <path d="m3.700 3.700 2.600 2.600m0-2.600-2.600 2.600" strokeWidth="1" strokeLinecap="round" />}
  </svg>
);

/** The agent's control loop as a state machine, replaying which states a run entered and how often each edge fired. */
export function AgentStateMachine({
  name,
  icon,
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
  labels: labelOverrides,
  className,
  ...props
}: AgentStateMachineProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  // The replay only runs while the app does not control `step`.
  const playing = autoPlay && step === undefined;
  const [shown, setShown] = useControllableState<number>({
    value: step,
    defaultValue: playing ? Math.min(1, run.length) : run.length,
    onChange: onStepChange,
  });
  // Progress of the intro animation; it only counts while the replay plays, otherwise the diagram is fully drawn.
  const [introT, setIntro] = useState(0);
  const intro = playing ? introT : 1;
  useEffect(() => {
    if (!playing) {
      setShown(step ?? run.length);
      return;
    }
    setIntro(0);
    setShown(Math.min(1, run.length));
    const t0 = performance.now();
    const iv = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / 700);
      setIntro(p);
      if (p >= 1) window.clearInterval(iv);
    }, 1000 / 60);
    let at = 0;
    const ids = run.slice(0, -1).map((s, i) => {
      at += s.hold ?? 1.5;
      return window.setTimeout(() => setShown(i + 2), at * 1000);
    });
    return () => {
      window.clearInterval(iv);
      ids.forEach((id) => window.clearTimeout(id));
    };
  }, [playing, step, run, setShown]);

  const taken = run.slice(0, shown);
  const current = taken[taken.length - 1]?.state;
  const previous = taken[taken.length - 2]?.state;
  const byId = new Map(states.map((s) => [s.id, s]));
  const pos = (s: MachineState) => ({ x: X0 + s.col * DX, y: Y0 + s.row * DY });
  const stats = (id: string) => {
    const visits = taken.filter((t) => t.state === id);
    return { visits: visits.length, seconds: visits.reduce((a, v) => a + v.seconds, 0) };
  };
  const fired = (t: MachineTransition) => taken.filter((s, i) => i > 0 && taken[i - 1].state === t.from && s.state === t.to).length;
  const finished = byId.get(current ?? "")?.marker === "final";
  const cols = Math.max(0, ...states.map((s) => s.col));
  const rows = Math.max(0, ...states.map((s) => s.row));
  const width = X0 + cols * DX + NW + 25;
  const height = Y0 + rows * DY + NH + 39.5;
  const fit = useFitScale<HTMLElement>(width);
  const start = states[0];

  // Orthogonal routing by relative grid position. Returns the path, pill position, source dot and arrow.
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
      return { d: `M${x1} ${A.y - 3}V${y + r}q0 -${r} -${r} -${r}H${x2 + r}q-${r} 0 -${r} ${r}V${A.y - 6}`, pill: [(x1 + x2) / 2, y], dot: [x1, A.y], tip: [x2, A.y - 1, "down"] } as const;
    }
    if (a.col === b.col) {
      const down = b.row > a.row;
      const x = A.x + (down ? 93 : 57.5);
      const y1 = down ? A.y + NH : A.y;
      const y2 = down ? B.y : B.y + NH;
      return { d: `M${x} ${y1 + (down ? 3 : -3)}V${y2 + (down ? -6 : 6)}`, pill: [x, (y1 + y2) / 2], dot: [x, y1], tip: [x, y2 + (down ? -1 : 1), down ? "down" : "up"] } as const;
    }
    if (b.col > a.col) {
      const trunk = A.x + NW + 18;
      if (a.row === b.row) return { d: `M${A.x + NW + 3} ${am}H${B.x - 6}`, pill: [trunk, am], dot: [A.x + NW, am], tip: [B.x - 1, bm, "right"] } as const;
      const s = bm > am ? 1 : -1;
      return {
        d: `M${A.x + NW + 3} ${am}H${trunk - r}q${r} 0 ${r} ${s * r}V${bm - s * r}q0 ${s * r} ${r} ${s * r}H${B.x - 6}`,
        pill: [trunk, (am + bm) / 2],
        dot: [A.x + NW, am],
        tip: [B.x - 1, bm, "right"],
      } as const;
    }
    // Back to an earlier column: over the top.
    const x1 = A.x + 61;
    const x2 = B.x + 89.5;
    const y = Math.min(A.y, B.y) - 48;
    return { d: `M${x1} ${A.y - 3}V${y + r}q0 -${r} -${r} -${r}H${x2 + r}q-${r} 0 -${r} ${r}V${B.y - 6}`, pill: [(x1 + x2) / 2, y], dot: [x1, A.y], tip: [x2, B.y - 1, "down"] } as const;
  };
  const arrow = (x: number, y: number, dir: string) =>
    dir === "right" ? `M${x - 6} ${y - 3.5}L${x} ${y}L${x - 6} ${y + 3.5}Z` : dir === "down" ? `M${x - 3.5} ${y - 6}L${x} ${y}L${x + 3.5} ${y - 6}Z` : `M${x - 3.5} ${y + 6}L${x} ${y}L${x + 3.5} ${y + 6}Z`;

  const routed = transitions.map((t) => ({ t, r: route(t), n: fired(t), hot: t.from === previous && t.to === current }));

  return (
    <section {...props} ref={fit.ref} aria-label={text.stateMachine(name)} className={cn("relative max-w-full rounded-2xl border border-line bg-[#1c1c1e] shadow-card", className)} style={{ width, height, ...fit.style }}>
      <header className="absolute inset-x-0 top-5 flex h-5 items-center gap-2 pl-[1.4375rem] pr-[1.375rem]">
        {icon && <span className={cn("flex size-[0.8125rem] items-center justify-center", !finished && "animate-pulse-soft")}>{icon}</span>}
        <h3 className="ml-[0.1875rem] text-[0.84375rem] font-medium text-fg">{name}</h3>
        {modelIcon && <span className="flex size-[1.125rem] items-center justify-center rounded-[0.3125rem] border border-line bg-[#232325]">{modelIcon}</span>}
        {model && <span className="-ml-[0.1875rem] text-[0.78125rem] text-muted">{model}</span>}
        <span className="ml-auto text-[0.78125rem] tabular-nums text-muted">
          {text.transitions(Math.max(0, taken.length - 1))}
        </span>
        <span role="status" className={cn("ml-[0.125rem] flex h-[1.1875rem] items-center gap-[0.375rem] rounded-[0.3125rem] px-[0.4375rem] text-[0.75rem] font-medium", finished ? "bg-[#1f3a2b] text-[#6fd39a]" : "bg-[#1b2c4d] text-[#6ea6fb]")}>
          <span className={cn("size-[0.3125rem] rounded-full bg-current", !finished && "animate-pulse-soft")} />
          {finished ? text.done : text.running(byId.get(current ?? "")?.label ?? text.none)}
        </span>
      </header>

      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full" fill="none" strokeWidth="1.25">
        {start && (
          <g>
            <circle cx={pos(start).x - 35.5} cy={pos(start).y + NH / 2} r="5.5" fill="#9b9ba0" />
            <path d={`M${pos(start).x - 30} ${pos(start).y + NH / 2}H${pos(start).x - 7}`} stroke="#6f6f75" />
            <path d={arrow(pos(start).x - 1, pos(start).y + NH / 2, "right")} fill="#6f6f75" />
          </g>
        )}
        {routed.map(({ t, r, hot }) =>
          r ? (
            <g key={`${t.from}-${t.to}`}>
              <path d={r.d} stroke={hot ? HOT : EDGE} className="transition-[stroke] duration-300" pathLength={1} strokeDasharray={`${intro} 1`} />
              <path d={arrow(r.tip[0], r.tip[1], r.tip[2])} fill={hot ? HOT : "#5c5c61"} className="transition-[fill,opacity] duration-300" opacity={intro >= 1 ? 1 : 0} />
            </g>
          ) : null,
        )}
      </svg>

      {states.map((s) => {
        const p = pos(s);
        const st = stats(s.id);
        const active = s.id === current;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onStateSelect?.(s)}
            aria-current={active ? "step" : undefined}
            aria-description={`${st.visits ? text.entered(st.seconds, st.visits) : idleLabel}${active ? text.current : ""}`}
            className={cn(
              "absolute rounded-[0.625rem] border pl-[0.75rem] pr-[0.625rem] pt-[0.5rem] text-left transition-[background-color,border-color,box-shadow] duration-300",
              active
                ? "border-[#3f5ea8] bg-[#232a3d] shadow-[0_0_0_3px_rgb(79_127_232/0.12),0_4px_14px_-4px_rgb(0_0_0/0.5)]"
                : "border-transparent bg-[#262628] hover:bg-[#2c2c2f]",
            )}
            style={{ left: p.x, top: p.y, width: NW, height: NH }}
          >
            <span className="flex h-5 items-center gap-[0.5rem]">
              <span className="flex size-[0.625rem] shrink-0 items-center justify-center">
                {active && icon && !finished ? <span className="flex scale-[0.8] animate-pulse-soft">{icon}</span> : <Marker s={s} />}
              </span>
              <span className={cn("truncate text-[0.78125rem] font-medium", active ? "text-fg" : "text-fg-soft")}>{s.label}</span>
            </span>
            <span className="mt-[0.125rem] flex h-5 items-center justify-between pl-[1.125rem]">
              <span className={cn("whitespace-nowrap text-[0.71875rem] tabular-nums", active ? "text-[#7fa4f0]" : st.visits ? "text-muted" : "text-subtle")}>
                {st.visits ? text.visits(st.seconds, st.visits) : idleLabel}
              </span>
              {s.tools && s.tools.length > 0 && (
                <span className="flex h-[1.0625rem] items-center rounded-[0.3125rem] border border-line bg-[#1c1c1e] px-[0.1875rem]">
                  {s.tools.map((t, k) => (
                    <span key={k} className={cn("flex size-[0.6875rem] items-center justify-center", k > 0 && "-ml-px")}>{t}</span>
                  ))}
                </span>
              )}
            </span>
          </button>
        );
      })}

      {/* Source dots and counters sit above the nodes. */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full" strokeWidth="1.25">
        {routed.map(({ t, r, hot }) => (r ? <circle key={`${t.from}-${t.to}`} cx={r.dot[0]} cy={r.dot[1]} r="3" fill="#1c1c1e" stroke={hot ? HOT : "#5c5c61"} opacity={intro >= 1 ? 1 : 0} className="transition-opacity duration-300" /> : null))}
      </svg>
      {routed.map(({ t, r, n }) =>
        r ? (
          <span
            key={`${t.from}-${t.to}`}
            className={cn(
              "absolute flex h-[1.125rem] min-w-[1.625rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#262628] px-[0.3125rem] text-[0.6875rem] tabular-nums transition-[opacity,color] duration-300",
              n > 0 ? "font-medium text-fg-soft" : "text-subtle",
            )}
            style={{ left: r.pill[0], top: r.pill[1], opacity: intro >= 1 ? 1 : 0 }}
          >
            {text.count(n)}
          </span>
        ) : null,
      )}
    </section>
  );
}
