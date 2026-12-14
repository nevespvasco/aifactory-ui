import { useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { List } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ReasoningTone = "red" | "yellow" | "green" | "blue";

/** Literal class names per tone so Tailwind can see them. */
const tones: Record<ReasoningTone, { bar: string; tile: string; icon: string }> = {
  red: { bar: "bg-[#f04438]", tile: "bg-[#f04438]/12", icon: "text-[#f04438]" },
  yellow: { bar: "bg-[#e8b000]", tile: "bg-[#e8b000]/12", icon: "text-[#e8b000]" },
  green: { bar: "bg-[#60c78c]", tile: "bg-[#60c78c]/12", icon: "text-[#60c78c]" },
  blue: { bar: "bg-[#4d8dff]", tile: "bg-[#4d8dff]/12", icon: "text-[#4d8dff]" },
};

export interface ReasoningPhase {
  /** Unique id, referenced by steps and agents. */
  id: string;
  /** Label shown in the phase grid (e.g. "Search"). */
  label: string;
  /** Icon rendered inside the tinted tile. */
  icon: ReactNode;
  /** Colour of the bar segment, tile and agent signal. */
  tone: ReasoningTone;
}

export interface ReasoningStep {
  /** Id of the phase this step belongs to. A phase may span several steps (one bar segment each). */
  phase: string;
  /** Step length in seconds. */
  duration: number;
  /** Text of the step in the steps list (e.g. "Searched the docs for rate limits"). Defaults to the phase label. */
  label?: string;
}

export interface ReasoningAgent {
  /** Unique id. */
  id: string;
  /** Model name (e.g. "Claude Opus 5.5"). */
  name: string;
  /** Model logo rendered in a bordered tile. */
  icon: ReactNode;
  /** Activity label shown on the right (e.g. "Researching"). */
  activity: string;
  /** Phase ids whose time is attributed to this agent. */
  phases: string[];
  /** Confidence / effort shown as signal bars, 0-4. */
  signal: number;
  /** Vendor shown in the detail line when the agent is opened (e.g. "xAI"). */
  vendor?: string;
  /** Token usage shown in the detail line (e.g. "10.8k tokens"). */
  tokens?: string;
  /** Cost shown in the detail line (e.g. "$0.03"). */
  cost?: string;
  /** Why this model was picked; shown under the detail line. */
  reason?: string;
}

export interface ReasoningSource {
  /** Unique id. */
  id: string;
  /** Accessible name of the source (e.g. "GitHub"). */
  name: string;
  /** Source logo. */
  icon: ReactNode;
  /** What was found there, shown at the right of the source in the sources list (e.g. "6 tickets"). */
  detail?: string;
}

export type ReasoningPanel = "steps" | "sources";

/** Every piece of UI text that has no dedicated prop, so the summary can be translated. */
export interface ReasoningSummaryLabels {
  /** Accessible name of the whole summary, given the title. */
  summary: (title: string) => string;
  /** Accessible name of the timeline bar, given the title and the phases so far ("Search 3.3s, Analyze 1.1s"). */
  timeline: (title: string, phases: string) => string;
  /** Joins a phase label and its time inside the timeline name. */
  phaseTime: (label: string, time: string) => string;
  /** Effort of an agent for its signal bars (1-4), part of the agent button's name. */
  signal: (level: number) => string;
  /** Accessible name of the signal of an agent that has not started. */
  queued: string;
  /** Accessible name of the models list. */
  models: string;
  /** Accessible name of an agent's button. */
  agent: (agent: { name: string; activity: string; time: string; effort: string }) => string;
  /** Step count in an opened agent's detail line. */
  stepCount: (count: number) => string;
  /** Accessible name of the sources list. */
  sources: string;
  /** Accessible name of the button that opens the steps list. */
  steps: string;
  /** Kept for compatibility: the footer button is now named `steps`. */
  showSources: string;
}

const EFFORT = ["low", "medium", "high", "max"];

const defaultLabels: ReasoningSummaryLabels = {
  summary: (title) => `${title} summary`,
  timeline: (_title, phases) => phases,
  phaseTime: (label, time) => `${label} ${time}`,
  signal: (level) => `${EFFORT[Math.max(0, Math.min(3, level - 1))]} effort`,
  queued: "Queued",
  models: "Models",
  agent: ({ name, activity, time, effort }) => `${name}, ${activity}, ${time}, ${effort}`,
  stepCount: (n) => `${n} ${n === 1 ? "step" : "steps"}`,
  sources: "Sources",
  steps: "Steps",
  showSources: "Show sources",
};

export interface ReasoningSummaryProps extends HTMLAttributes<HTMLElement> {
  /** Header label. */
  title?: string;
  /** Phase definitions, shown in the grid once they start. */
  phases: ReasoningPhase[];
  /** Ordered timeline of steps; drives the bar, phase times and agent times. */
  steps: ReasoningStep[];
  /** Models working on the task. */
  agents: ReasoningAgent[];
  /** Sources consulted, shown as overlapping tiles in the footer. */
  sources: ReasoningSource[];
  /** Footer text (e.g. "Searched 24 sources"). */
  sourcesLabel: string;
  /** Last line of the sources list (e.g. "+20 more"). */
  sourcesMore?: string;
  /** Seconds represented by the full bar width. Defaults to the total step time × 1.4. */
  scale?: number;
  /** Controlled elapsed time in seconds. When set, the internal clock is disabled. */
  elapsed?: number;
  /** Run the internal clock on mount. */
  autoPlay?: boolean;
  /** Elapsed seconds the internal clock starts from. */
  startAt?: number;
  /** Playback speed multiplier for the internal clock. */
  speed?: number;
  /** Pause the internal clock while the pointer is over the summary or focus is inside it, so the details can be read. */
  pauseOnInteract?: boolean;
  /** Id of the agent whose detail is open (controlled); `null` closes all. */
  openAgent?: string | null;
  /** Agent open on mount (uncontrolled). */
  defaultOpenAgent?: string | null;
  /** Called when an agent opens or closes. */
  onOpenAgentChange?: (id: string | null) => void;
  /** Open list below the footer (controlled): the steps or the sources; `null` closes it. */
  panel?: ReasoningPanel | null;
  /** List open on mount (uncontrolled). */
  defaultPanel?: ReasoningPanel | null;
  /** Called when the list opens or closes. */
  onPanelChange?: (panel: ReasoningPanel | null) => void;
  /** Called when the sources button is pressed. */
  onSourcesClick?: () => void;
  /** Called when a phase in the grid is pressed. */
  onPhaseClick?: (phase: ReasoningPhase) => void;
  /** Called once the timeline has finished. */
  onComplete?: () => void;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<ReasoningSummaryLabels>;
}

/** Seconds a step waits after its start before it is drawn (bar segment, phase row, agent). */
const STEP_LEAD = 0.04;

const fmt = (s: number) => `${(Math.floor(s * 10 + 1e-6) / 10).toFixed(1)}s`;

function useClock(enabled: boolean, paused: boolean, start: number, end: number, speed: number, onDone?: () => void) {
  const [t, setT] = useState(start);
  const cur = useRef(start);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    cur.current = start;
    setT(start);
  }, [start]);
  useEffect(() => {
    if (!enabled || paused) return;
    let raf = 0;
    const base = cur.current;
    const t0 = performance.now();
    const tick = (now: number) => {
      const next = Math.min(end, base + ((now - t0) / 1000) * speed);
      cur.current = next;
      setT(next);
      if (next < end) raf = requestAnimationFrame(tick);
      else done.current?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, paused, end, speed]);
  return t;
}

const SHINE =
  "[background-image:linear-gradient(90deg,rgba(255,255,255,0.62)_0px,rgba(255,255,255,0.62)_calc(50%-24px),#fff_50%,rgba(255,255,255,0.62)_calc(50%+24px),rgba(255,255,255,0.62)_100%)] [background-size:200%_100%] bg-clip-text [-webkit-text-fill-color:transparent] animate-[ui-shine_2s_linear_infinite] motion-reduce:animate-none";

/** Animated 3×3 dot grid shown next to the title while reasoning. */
function DotGrid({ active }: { active: boolean }) {
  return (
    <span aria-hidden className="grid size-4 shrink-0 place-items-center">
      <span className="grid size-3 grid-cols-3 gap-[1.5px]">
        {Array.from({ length: 9 }, (_, i) => (
          <i
            key={i}
            className={cn(
              "size-[3px] rounded-[1px] bg-[#4d8dff]/85",
              active && "animate-[ui-pixel_1.2s_ease-in-out_both_infinite] motion-reduce:animate-none",
            )}
            style={active ? { animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.12}s` } : undefined}
          />
        ))}
      </span>
    </span>
  );
}

function Signal({ level, tone, queued }: { level: number; tone: string; queued: boolean }) {
  return (
    <span aria-hidden className="flex h-[9px] items-end gap-[1.5px]">
      {[4.5, 6, 7.5, 9].map((h, i) => (
        <i
          key={i}
          className={cn("w-[2.5px] rounded-[1px]", i < level ? (queued ? "bg-[#4d8dff]/85" : tone) : "bg-white/14")}
          style={{ height: h }}
        />
      ))}
    </span>
  );
}

const Tile = ({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) => (
  <span aria-hidden className={cn("grid shrink-0 place-items-center [&_svg]:shrink-0", className)} style={style}>
    {children}
  </span>
);

/** Height-animated disclosure: the content is mounted only while open and while it collapses, unless `keepMounted`. */
function Collapse({ open, keepMounted, children }: { open: boolean; keepMounted?: boolean; children: ReactNode }) {
  const [present, setPresent] = useState(open);
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) {
      setPresent(true);
      const raf = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(raf);
    }
    setShown(false);
    const id = setTimeout(() => setPresent(false), 320);
    return () => clearTimeout(id);
  }, [open]);
  if (!present && !keepMounted) return null;
  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows] duration-[320ms] ease-grow",
        shown ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
      inert={!open || undefined}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

/** Live summary of a multi-model reasoning run: phase timeline bar, per-phase timings, agents and sources. */
export function ReasoningSummary({
  title = "Reasoning",
  phases,
  steps,
  agents,
  sources,
  sourcesLabel,
  sourcesMore,
  scale,
  elapsed,
  autoPlay = true,
  startAt = 0,
  speed = 1,
  pauseOnInteract = false,
  openAgent: openAgentProp,
  defaultOpenAgent = null,
  onOpenAgentChange,
  panel: panelProp,
  defaultPanel = null,
  onPanelChange,
  onSourcesClick,
  onPhaseClick,
  onComplete,
  labels: labelOverrides,
  className,
  ...rest
}: ReasoningSummaryProps) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const total = useMemo(() => steps.reduce((a, s) => a + s.duration, 0), [steps]);
  const [hovered, setHovered] = useState(false);
  const [focusedWithin, setFocusedWithin] = useState(false);
  const clock = useClock(
    elapsed === undefined && autoPlay,
    pauseOnInteract && (hovered || focusedWithin),
    Math.min(startAt, total),
    total,
    speed,
    onComplete,
  );
  const t = Math.max(0, Math.min(total, elapsed ?? (autoPlay ? clock : total)));
  const running = t < total;
  const fullScale = scale ?? total * 1.4;
  const phaseById = useMemo(() => new Map(phases.map((p) => [p.id, p])), [phases]);
  const [openAgent, setOpenAgent] = useControllableState<string | null>({
    value: openAgentProp,
    defaultValue: defaultOpenAgent,
    onChange: onOpenAgentChange,
  });
  const [panel, setPanel] = useControllableState<ReasoningPanel | null>({
    value: panelProp,
    defaultValue: defaultPanel,
    onChange: onPanelChange,
  });
  const [hoverAgent, setHoverAgent] = useState<string | null>(null);
  const [hoverPhase, setHoverPhase] = useState<string | null>(null);
  const focusId = hoverAgent ?? (hoverPhase ? agents.find((a) => a.phases.includes(hoverPhase))?.id : undefined) ?? openAgent;
  const focused = agents.find((a) => a.id === focusId);
  const seen = useRef<Set<number> | null>(null);

  let acc = 0;
  const segs = steps.map((s, index) => {
    const start = acc;
    acc += s.duration;
    const done = Math.max(0, Math.min(s.duration, t - start));
    const lead = index > 0 ? STEP_LEAD : 0;
    return { ...s, index, start, done, active: t + 1e-6 >= start + lead && t + 1e-6 < start + s.duration, started: t + 1e-6 >= start + lead };
  });
  const started = segs.filter((s) => s.started);
  if (seen.current === null) seen.current = new Set(started.map((s) => s.index));
  const phaseTime = new Map<string, number>();
  for (const s of started) phaseTime.set(s.phase, (phaseTime.get(s.phase) ?? 0) + s.done);
  const visiblePhases = phases.filter((p) => phaseTime.has(p.id));
  const dimPhase = (id: string) => !!focused && !focused.phases.includes(id);
  const agentOf = (phase: string) => agents.find((a) => a.phases.includes(phase));
  const timeline = labels.timeline(
    title,
    visiblePhases.map((p) => labels.phaseTime(p.label, fmt(phaseTime.get(p.id) ?? 0))).join(", "),
  );

  return (
    <section
      {...rest}
      onPointerEnter={(e) => {
        rest.onPointerEnter?.(e);
        setHovered(true);
      }}
      onPointerLeave={(e) => {
        rest.onPointerLeave?.(e);
        setHovered(false);
      }}
      onFocus={(e) => {
        rest.onFocus?.(e);
        setFocusedWithin(true);
      }}
      onBlur={(e) => {
        rest.onBlur?.(e);
        if (!e.currentTarget.contains(e.relatedTarget)) setFocusedWithin(false);
      }}
      aria-label={labels.summary(title)}
      className={cn(
        "@container w-full max-w-[420px] overflow-hidden rounded-xl bg-surface text-[13px] leading-4 tabular-nums ring-card-soft",
        className,
      )}
    >
      <style href="ui-reasoning-summary-grow" precedence="default">
        {"@keyframes ui-reasoning-summary-grow{from{clip-path:inset(0 100% 0 0 round 2px)}to{clip-path:inset(0 0 0 0 round 2px)}}"}
      </style>
      <div className="px-4 pb-3.5 pt-4">
        <div className="flex h-4 items-center gap-1.5">
          <DotGrid active={running} />
          <span className={cn("text-white/62", running && SHINE)}>{title}</span>
          <span className="ml-auto font-medium text-white" aria-live="off">
            {fmt(t)}
          </span>
        </div>

        <div role="img" aria-label={timeline} className="mt-3.5 flex h-[7px] gap-0.5">
          {started.map((s) => {
            const tone = tones[phaseById.get(s.phase)?.tone ?? "blue"].bar;
            const fresh = !seen.current!.has(s.index);
            return (
              <span
                key={s.index}
                className={cn(
                  "h-full shrink-0 rounded-[2px] transition-opacity duration-200",
                  tone,
                  dimPhase(s.phase) && "opacity-25",
                  fresh &&
                    "animate-[ui-reasoning-summary-grow_0.7s_var(--ease-grow)_backwards] motion-reduce:animate-none",
                )}
                style={{ width: `calc(${(s.done / fullScale) * 100}% - 2px)` }}
              />
            );
          })}
          <span className="h-full min-w-0 flex-1 rounded-[2px] bg-white/6" />
        </div>

        <ul className="-mx-2 mt-3 grid grid-cols-2">
          {visiblePhases.map((p) => {
            const tone = tones[p.tone];
            return (
              <li key={p.id} className="animate-[ui-in_0.36s_var(--ease-grow)_both] [--in-y:4px]">
                <button
                  type="button"
                  onClick={() => onPhaseClick?.(p)}
                  onMouseEnter={() => setHoverPhase(p.id)}
                  onMouseLeave={() => setHoverPhase(null)}
                  onFocus={() => setHoverPhase(p.id)}
                  onBlur={() => setHoverPhase(null)}
                  className={cn(
                    "flex h-7 w-full items-center gap-2 rounded-[6px] px-2 text-left transition-opacity duration-200 hover:bg-white/6 focus-visible:bg-white/6",
                    dimPhase(p.id) && "opacity-45",
                  )}
                >
                  <Tile className={cn("size-5 rounded-[5px] [&_svg]:size-[13px] [&_svg]:stroke-[1.75]", tone.tile, tone.icon)}>
                    {p.icon}
                  </Tile>
                  <span className="truncate text-white/62">{p.label}</span>
                  <span className="ml-auto text-fg">{fmt(phaseTime.get(p.id) ?? 0)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <ul aria-label={labels.models} className="border-t border-white/8 p-2">
        {agents.map((a) => {
          const time = a.phases.reduce((sum, id) => sum + (phaseTime.get(id) ?? 0), 0);
          const startedPhases = a.phases.filter((id) => phaseTime.has(id));
          const startedAgent = startedPhases.length > 0;
          const firstTone = phaseById.get(startedPhases[0] ?? a.phases[0])?.tone ?? "blue";
          const live = segs.some((s) => s.active && a.phases.includes(s.phase));
          const open = openAgent === a.id;
          const stepCount = segs.filter((s) => s.started && a.phases.includes(s.phase)).length;
          const meta = [a.vendor, labels.stepCount(stepCount), a.tokens, a.cost].filter(Boolean);
          return (
            <li
              key={a.id}
              className={cn("transition-opacity duration-[240ms]", focused && (focused.id !== a.id || (!startedAgent && !open)) && "opacity-40")}
            >
              <button
                type="button"
                aria-expanded={open}
                aria-label={labels.agent({ name: a.name, activity: a.activity, time: fmt(time), effort: labels.signal(a.signal) })}
                onClick={() => setOpenAgent(open ? null : a.id)}
                onMouseEnter={() => setHoverAgent(a.id)}
                onMouseLeave={() => setHoverAgent(null)}
                onFocus={() => setHoverAgent(a.id)}
                onBlur={() => setHoverAgent(null)}
                className="flex h-8 w-full items-center px-2 text-left"
              >
                <Tile className="mr-2 size-[22px] rounded-[6px] bg-surface ring-card-soft [&_svg]:size-[13px]">{a.icon}</Tile>
                <span className="truncate font-medium text-white">{a.name}</span>{" "}
                <span className="ml-2.5">
                  <Signal level={a.signal} tone={tones[firstTone].bar} queued={!startedAgent} />
                </span>{" "}
                <span className={cn("ml-auto truncate", live ? cn("text-white/62", SHINE) : "text-white/62")}>
                  {a.activity}
                </span>{" "}
                <span className="ml-1.5 font-medium text-white">{fmt(time)}</span>
              </button>
              <Collapse open={open}>
                <div className="pl-[38px] pr-2">
                  {stepCount > 0 && (
                    <div className="mt-0.5 flex h-1 gap-0.5">
                      {segs
                        .filter((s) => s.started && a.phases.includes(s.phase))
                        .map((s) => (
                          <i
                            key={s.index}
                            className={cn("h-full min-w-0 rounded-[2px]", tones[phaseById.get(s.phase)?.tone ?? firstTone].bar)}
                            style={{ flexGrow: s.duration, flexBasis: 0 }}
                          />
                        ))}
                    </div>
                  )}
                  <div className={cn("flex items-center gap-[15.5px] text-xs leading-[15px] text-white/62", stepCount > 0 ? "mt-[7px]" : "mt-[3px]")}>
                    {meta.map((m, i) => (
                      <span key={i} className={cn("relative whitespace-nowrap", i > 0 && "before:absolute before:-left-[9.75px] before:text-white/50 before:content-['·']")}>
                        {m}
                      </span>
                    ))}
                  </div>
                  {a.reason && <p className="mt-[9px] text-xs leading-[15px] text-white/50 light:text-black/60">{a.reason}</p>}
                  <div className="h-[9px]" />
                </div>
              </Collapse>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center justify-between border-t border-white/8 p-2.5">
        <button
          type="button"
          aria-expanded={panel === "sources"}
          onClick={() => {
            setPanel(panel === "sources" ? null : "sources");
            onSourcesClick?.();
          }}
          className={cn("flex h-[30px] items-center gap-2 pl-1.5 pr-2 text-left hover:text-fg", panel === "sources" ? "text-fg" : "text-white/62")}
        >
          <span aria-hidden className="flex shrink-0 items-center">
            {sources.map((s, i) => (
              <Tile key={s.id} className={cn("size-[22px] rounded-[6px] bg-surface ring-card-soft [&_svg]:size-3", i > 0 && "-ml-1")}>
                {s.icon}
              </Tile>
            ))}
          </span>
          <span className="truncate">{sourcesLabel}</span>
        </button>
        <button
          type="button"
          aria-label={labels.steps}
          aria-expanded={panel === "steps"}
          onClick={() => setPanel(panel === "steps" ? null : "steps")}
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-[6px] text-white/62 transition-colors duration-[20ms] hover:bg-white/6 hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]",
            panel === "steps" && "bg-white/6",
          )}
        >
          <List />
        </button>
      </div>

      <Collapse open={panel === "steps"} keepMounted>
        <ul className="border-t border-white/8 px-2 pb-[11px] pt-[3px]">
          {started.map((s) => {
            const phase = phaseById.get(s.phase);
            const tone = tones[phase?.tone ?? "blue"];
            const agent = agentOf(s.phase);
            const finished = t + 1e-6 >= s.start + s.duration;
            return (
              <li key={s.index} className="flex h-8 items-center gap-2 px-2 text-xs">
                <Tile className={cn("size-5 rounded-[5px] [&_svg]:size-[13px] [&_svg]:stroke-[1.75]", tone.tile, tone.icon)}>
                  {phase?.icon}
                </Tile>
                <span className={cn("truncate", s.active ? cn("text-fg", SHINE) : "text-fg")}>
                  {s.label ?? phase?.label}
                </span>
                <span aria-hidden className="ml-auto grid size-3.5 shrink-0 place-items-center [&_svg]:size-3.5">
                  {agent?.icon}
                </span>
                <span className={cn("w-9 text-right leading-5", finished ? "text-white/50 light:text-black/60" : "text-fg")}>{fmt(s.done)}</span>
              </li>
            );
          })}
        </ul>
      </Collapse>

      <Collapse open={panel === "sources"}>
        <ul aria-label={labels.sources} className="border-t border-white/8 px-2 pb-[11px] pt-[3px]">
          {sources.map((s) => (
            <li key={s.id} className="flex h-8 items-center gap-2 px-2 text-xs">
              <Tile className="size-[22px] rounded-[6px] bg-surface ring-card-soft [&_svg]:size-3">{s.icon}</Tile>
              <span className="truncate text-fg">{s.name}</span>
              {s.detail && <span className="ml-auto truncate text-white/50 light:text-black/60">{s.detail}</span>}
            </li>
          ))}
          {sourcesMore && <li className="flex h-8 items-center px-2 text-xs text-white/50 light:text-black/60">{sourcesMore}</li>}
        </ul>
      </Collapse>
    </section>
  );
}
