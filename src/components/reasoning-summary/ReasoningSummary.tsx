import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { List } from "lucide-react";
import { cn } from "@/lib/cn";

export type ReasoningTone = "red" | "yellow" | "green" | "blue";

/** Bar colour, icon tile tint and icon colour per tone (sampled from the recording). */
const tones: Record<ReasoningTone, { bar: string; tile: string; icon: string }> = {
  red: { bar: "#ed4439", tile: "#301a19", icon: "#ec4a3f" },
  yellow: { bar: "#e5b101", tile: "#322d1d", icon: "#e0ad12" },
  green: { bar: "#60c78c", tile: "#242f28", icon: "#5fc78b" },
  blue: { bar: "#3aa5fd", tile: "#172a30", icon: "#3aa5fd" },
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
  /** Confidence shown as signal bars, 0-4. */
  signal: number;
}

export interface ReasoningSource {
  /** Unique id. */
  id: string;
  /** Accessible name of the source (e.g. "GitHub"). */
  name: string;
  /** Source logo. */
  icon: ReactNode;
}

/** Every piece of UI text that has no dedicated prop, so the summary can be translated. */
export interface ReasoningSummaryLabels {
  /** Accessible name of the timeline bar, given the title. */
  timeline: (title: string) => string;
  /** Accessible name of an agent's confidence signal. */
  signal: (level: number) => string;
  /** Accessible name of the signal of an agent that has not started. */
  queued: string;
  /** Accessible name of the sources list. */
  sources: string;
  /** Accessible name of the button that opens the sources. */
  showSources: string;
}

const defaultLabels: ReasoningSummaryLabels = {
  timeline: (title) => `${title} timeline`,
  signal: (level) => `Signal ${level} of 4`,
  queued: "Queued",
  sources: "Sources",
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
  /** Called when the sources list button is pressed. */
  onSourcesClick?: () => void;
  /** Called once the timeline has finished. */
  onComplete?: () => void;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<ReasoningSummaryLabels>;
}

const fmt = (s: number) => `${(Math.floor(s * 10 + 1e-6) / 10).toFixed(1)}s`;

function useClock(enabled: boolean, start: number, end: number, speed: number, onDone?: () => void) {
  const [t, setT] = useState(start);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const next = Math.min(end, start + ((now - t0) / 1000) * speed);
      setT(next);
      if (next < end) raf = requestAnimationFrame(tick);
      else done.current?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, start, end, speed]);
  return t;
}

/** Animated 3×3 dot grid shown next to the title while reasoning. */
function DotGrid({ active }: { active: boolean }) {
  const delays = [0, 0.5, 1.1, 0.8, 0.2, 1.3, 0.4, 1.0, 0.6];
  return (
    <span aria-hidden className="grid size-3 shrink-0 grid-cols-3 gap-[1.5px]">
      {delays.map((d, i) => (
        <span
          key={i}
          className={cn("rounded-[0.5px] bg-[#5a82d6]", active && "animate-pulse-soft")}
          style={active ? { animationDelay: `${d}s`, animationDuration: "1.2s" } : undefined}
        />
      ))}
    </span>
  );
}

function Signal({ level, color }: { level: number; color: string }) {
  return (
    <span aria-hidden className="flex h-[0.5625rem] items-end gap-[1.5px]">
      {[3, 5, 7, 9].map((h, i) => (
        <span
          key={i}
          className="w-[0.15625rem] rounded-[1px] transition-colors duration-300"
          style={{ height: h, backgroundColor: i < level ? color : "#3a393c" }}
        />
      ))}
    </span>
  );
}

const Tile = ({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) => (
  <span
    aria-hidden
    className={cn("grid shrink-0 place-items-center [&_svg]:shrink-0", className)}
    style={style}
  >
    {children}
  </span>
);

/** Live summary of a multi-model reasoning run: phase timeline bar, per-phase timings, agents and sources. */
export function ReasoningSummary({
  title = "Reasoning",
  phases,
  steps,
  agents,
  sources,
  sourcesLabel,
  scale,
  elapsed,
  autoPlay = true,
  startAt = 0,
  speed = 1,
  onSourcesClick,
  onComplete,
  labels: labelOverrides,
  className,
  ...rest
}: ReasoningSummaryProps) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const total = useMemo(() => steps.reduce((a, s) => a + s.duration, 0), [steps]);
  const clock = useClock(elapsed === undefined && autoPlay, Math.min(startAt, total), total, speed, onComplete);
  const t = Math.max(0, Math.min(total, elapsed ?? (autoPlay ? clock : total)));
  const running = t < total;
  const fullScale = scale ?? total * 1.4;
  const phaseById = useMemo(() => new Map(phases.map((p) => [p.id, p])), [phases]);

  // Per-step progress
  let acc = 0;
  const segs = steps.map((s) => {
    const start = acc;
    acc += s.duration;
    const done = Math.max(0, Math.min(s.duration, t - start));
    return { ...s, start, done, active: t >= start && t < start + s.duration };
  });
  const started = segs.filter((s) => t > s.start || (s.start === 0 && t >= 0));
  const phaseTime = new Map<string, number>();
  for (const s of segs) if (t > s.start || s.start === 0) phaseTime.set(s.phase, (phaseTime.get(s.phase) ?? 0) + s.done);
  const visiblePhases = phases.filter((p) => phaseTime.has(p.id));
  const rows: ReasoningPhase[][] = [];
  for (let i = 0; i < visiblePhases.length; i += 2) rows.push(visiblePhases.slice(i, i + 2));

  return (
    <section
      {...rest}
      aria-label={title}
      className={cn("@container w-full max-w-[26.3125rem] rounded-xl border border-line bg-surface text-[0.8125rem]", className)}
    >
      <div className="px-4 pb-[1.125rem] pt-[0.875rem]">
        <div className="flex h-5 items-center gap-2">
          <DotGrid active={running && !reduce} />
          <span
            className={cn("text-muted", running && !reduce && "animate-shimmer bg-clip-text text-transparent")}
            style={
              running && !reduce
                ? {
                    backgroundImage:
                      "linear-gradient(90deg, #9b9ba0 0%, #9b9ba0 35%, #ececee 50%, #9b9ba0 65%, #9b9ba0 100%)",
                    backgroundSize: "200% 100%",
                  }
                : undefined
            }
          >
            {title}
          </span>
          <span className="ml-auto font-medium tabular-nums text-fg" aria-live="off">
            {fmt(t)}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label={labels.timeline(title)}
          aria-valuemin={0}
          aria-valuemax={Math.round(total * 10) / 10}
          aria-valuenow={Math.round(t * 10) / 10}
          className="mt-3 flex h-1.5 gap-0.5"
        >
          {started.map((s, i) => {
            const c = tones[phaseById.get(s.phase)?.tone ?? "blue"].bar;
            const active = s.active && !reduce;
            return (
              <span
                key={i}
                className="relative h-full shrink-0 overflow-hidden rounded-[0.125rem]"
                style={{
                  width: `calc(${(s.done / fullScale) * 100}% - 2px)`,
                  minWidth: 3,
                  backgroundColor: c,
                  backgroundImage: active
                    ? `linear-gradient(90deg, ${c} 0%, color-mix(in srgb, ${c} 55%, white) 65%, color-mix(in srgb, ${c} 75%, white) 100%)`
                    : undefined,
                }}
              >
                {active && (
                  // Soft highlight sweeping left to right across the growing segment.
                  <motion.span
                    aria-hidden
                    className="absolute inset-y-0 left-0 w-2/5"
                    style={{ backgroundImage: "linear-gradient(90deg, transparent, rgb(255 255 255 / 0.32), transparent)" }}
                    initial={{ x: "-100%" }}
                    animate={{ x: "250%" }}
                    transition={{ duration: 1.3, ease: "linear", repeat: Infinity }}
                  />
                )}
              </span>
            );
          })}
          <span className="h-full min-w-0 flex-1 rounded-[0.125rem] bg-[#29282a]" />
        </div>

        <div className="mt-[1.0625rem] flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {rows.map((row, ri) => (
              <motion.div
                key={ri}
                initial={reduce ? false : { height: 0, opacity: 0 }}
                animate={{ height: 20, opacity: 1 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-2 gap-x-4"
              >
                {row.map((p) => {
                  const tone = tones[p.tone];
                  return (
                    <motion.div
                      key={p.id}
                      initial={reduce ? false : { opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="flex h-5 min-w-0 items-center gap-2"
                    >
                      <Tile
                        className="size-5 rounded-[0.3125rem] [&_svg]:size-3 [&_svg]:stroke-[1.75]"
                        style={{ backgroundColor: tone.tile, color: tone.icon }}
                      >
                        {p.icon}
                      </Tile>
                      <span className="truncate text-muted">{p.label}</span>
                      <span className="ml-auto tabular-nums text-fg-soft">{fmt(phaseTime.get(p.id) ?? 0)}</span>
                    </motion.div>
                  );
                })}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <ul className="flex flex-col gap-2.5 border-t border-line px-4 py-[0.8125rem]">
        {agents.map((a) => {
          const time = a.phases.reduce((sum, id) => sum + (phaseTime.get(id) ?? 0), 0);
          const startedAgent = a.phases.some((id) => phaseTime.has(id));
          const firstTone = phaseById.get(a.phases.find((id) => phaseTime.has(id)) ?? a.phases[0])?.tone ?? "blue";
          return (
            <li key={a.id} className="flex h-[1.375rem] items-center gap-2">
              <Tile className="size-[1.375rem] rounded-md border border-line bg-surface shadow-card [&_svg]:size-3.5">
                {a.icon}
              </Tile>
              <span className="truncate font-medium text-fg">{a.name}</span>
              <span className="ml-0.5" role="img" aria-label={startedAgent ? labels.signal(a.signal) : labels.queued}>
                <Signal level={startedAgent ? a.signal : 4} color={startedAgent ? tones[firstTone].bar : "#4f7fe0"} />
              </span>
              <span className="ml-auto text-muted">{a.activity}</span>
              <span className="w-[1.875rem] text-right font-medium tabular-nums text-fg">{fmt(time)}</span>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-2 border-t border-line px-4 py-[0.8125rem]">
        <ul className="flex shrink-0 items-center" aria-label={labels.sources}>
          {sources.map((s, i) => (
            <li
              key={s.id}
              title={s.name}
              className={cn(
                "grid size-[1.375rem] place-items-center rounded-md border border-line bg-surface [&_svg]:size-3.5",
                i > 0 && "-ml-1",
              )}
            >
              {s.icon}
              <span className="sr-only">{s.name}</span>
            </li>
          ))}
        </ul>
        <span className="ml-1 truncate text-muted">{sourcesLabel}</span>
        <button
          type="button"
          onClick={onSourcesClick}
          aria-label={labels.showSources}
          className="ml-auto grid size-6 place-items-center rounded-sm text-muted transition-colors hover:bg-raised hover:text-fg disabled:opacity-45 [&_svg]:size-4 [&_svg]:stroke-[1.5]"
        >
          <List />
        </button>
      </div>
    </section>
  );
}
