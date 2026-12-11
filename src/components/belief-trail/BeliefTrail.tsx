import { useEffect, useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface BeliefStep {
  /** Stable id. */
  id: string;
  /** Title of the source the agent read. */
  title: string;
  /** Mark of the source. */
  icon?: ReactNode;
  /** How many points the source moved the belief towards "yes" (negative: towards "no"). */
  delta: number;
}

export type BeliefTrailStatus = "waiting" | "reading" | "done";

/** Every UI text of the trail that is not a prop of its own (card label and axis have props). Entries with values are functions. */
export interface BeliefTrailLabels {
  /** Header status before the first source is read. */
  waiting: string;
  /** Header status while reading, e.g. "Reading 2/6". */
  progress: (current: number, total: number) => string;
  /** Word before the source being read right now. */
  isReading: string;
  /** Word before a source that was read. */
  read: string;
  /** Word before the final verdict. */
  concluded: string;
  /** Accessible name of a source's delta, e.g. "plus 18 points". `delta` is signed. */
  delta: (delta: number) => string;
}

export interface BeliefTrailProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card label. */
  label?: string;
  /** The yes/no question the agent is settling. */
  question: string;
  /** Sources in reading order. */
  steps: BeliefStep[];
  /** Belief in "yes" before any source, 0–100. */
  start?: number;
  /** Left / right axis labels. */
  axis?: [no: string, yes: string];
  /** Number of sources already read (controlled). Ignored while `autoPlay` runs. */
  readCount?: number;
  /** Whether the next source is being read right now (controlled). */
  reading?: boolean;
  /** Plays the trail from "waiting" to the conclusion on mount. */
  autoPlay?: boolean;
  /** Auto-play pacing in milliseconds: before the first source, while reading one, and after each one. */
  timing?: { waitMs: number; readMs: number; settleMs: number };
  /** Called when auto-play reaches the conclusion. */
  onConclude?: (belief: number) => void;
  /** Override any UI text. */
  labels?: Partial<BeliefTrailLabels>;
}

const defaultLabels: BeliefTrailLabels = {
  waiting: "Waiting for sources",
  progress: (current, total) => `Reading ${current}/${total}`,
  isReading: "is reading",
  read: "read",
  concluded: "concluded",
  delta: (d) => `${d >= 0 ? "plus" : "minus"} ${Math.abs(d)} points`,
};

const W = 112; // chart width
const ROW = 36;
const UP = "#4786f7";
const DOWN = "#e753a7";
const x = (belief: number) => W / 2 + (Math.min(100, Math.max(0, belief)) - 50) * 0.94;
const skeleton = [50, 39, 57, 36, 45, 53, 27];
const defaultTiming = { waitMs: 900, readMs: 800, settleMs: 800 };

function Glyph({ busy }: { busy?: boolean }) {
  return (
    <span aria-hidden className={cn("grid shrink-0 grid-cols-3 gap-[1.5px]", busy && "animate-pulse-soft")}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="size-[0.1875rem] rounded-[0.5px]" style={{ background: busy && i % 2 === 1 ? "#2b3f6b" : "#4a74d4" }} />
      ))}
    </span>
  );
}

function Pie({ value }: { value: number }) {
  const r = 2.4;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
      <circle cx="6" cy="6" r="5" fill="none" stroke="#89898b" strokeWidth="1.2" />
      {value > 0 && (
        <circle
          cx="6"
          cy="6"
          r={r}
          fill="none"
          stroke="#89898b"
          strokeWidth={r * 2}
          strokeDasharray={`${c * value} ${c}`}
          transform="rotate(-90 6 6)"
          className="transition-[stroke-dasharray] duration-300"
        />
      )}
    </svg>
  );
}

/** Shows how each source an agent read moved its belief on a yes/no question, ending in a conclusion. */
export function BeliefTrail({
  label = "Belief trail",
  question,
  steps,
  start = 50,
  axis = ["No", "Yes"],
  readCount: readCountProp,
  reading: readingProp = false,
  autoPlay = false,
  timing = defaultTiming,
  onConclude,
  labels: labelOverrides,
  className,
  ...props
}: BeliefTrailProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const id = useId();
  const n = steps.length;
  const [auto, setAuto] = useState({ count: 0, reading: false, concluded: false });

  useEffect(() => {
    if (!autoPlay) return;
    setAuto({ count: 0, reading: false, concluded: false });
    const timers: ReturnType<typeof setTimeout>[] = [];
    let t = timing.waitMs;
    for (let i = 0; i < n; i++) {
      timers.push(setTimeout(() => setAuto({ count: i, reading: true, concluded: false }), t));
      t += timing.readMs;
      timers.push(setTimeout(() => setAuto({ count: i + 1, reading: false, concluded: false }), t));
      t += timing.settleMs;
    }
    timers.push(setTimeout(() => setAuto({ count: n, reading: false, concluded: true }), n === 0 ? timing.waitMs : t - timing.settleMs / 2));
    return () => timers.forEach(clearTimeout);
  }, [autoPlay, n, timing.waitMs, timing.readMs, timing.settleMs]);

  const count = autoPlay ? auto.count : Math.min(n, readCountProp ?? n);
  const reading = autoPlay ? auto.reading : readingProp && count < n;
  const concluded = autoPlay ? auto.concluded : count >= n && !reading;

  const beliefs: number[] = [];
  steps.reduce((b, s) => {
    const next = b + s.delta;
    beliefs.push(next);
    return next;
  }, start);
  const final = beliefs[n - 1] ?? start;
  const verdict = final >= 50 ? `${axis[1]} · ${Math.round(final)}%` : `${axis[0]} · ${Math.round(100 - final)}%`;

  useEffect(() => {
    if (autoPlay && auto.concluded) onConclude?.(final);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto.concluded]);

  const rows = n + 1;
  const cy = (i: number) => ROW / 2 + ROW * i;
  const px = (i: number) => (i < 0 ? x(start) : x(beliefs[i]!));
  const segment = (i: number) => {
    const xp = px(i - 1);
    const xn = px(i);
    if (i === 0) return `M${xp} 0C${xp} 9 ${xn} 6 ${xn} 14L${xn} ${cy(0)}`;
    const y0 = cy(i - 1);
    return `M${xp} ${y0}L${xp} ${y0 + 5}C${xp} ${y0 + 14} ${xn} ${y0 + 9} ${xn} ${y0 + 18}L${xn} ${cy(i)}`;
  };

  const badge = "inline-flex h-[1.1875rem] items-center rounded-[0.3125rem] bg-[#20243d] px-[0.4375rem] text-[0.75rem] font-medium tabular-nums text-[#73a1ef]";
  const draw = { strokeDasharray: 1, animation: "belief-trail-draw 0.55s cubic-bezier(0.22,1,0.36,1) both" } as const;

  return (
    <section
      {...props}
      aria-labelledby={`${id}-label`}
      className={cn("w-[38.75rem] max-w-full rounded-[0.875rem] border border-line bg-[#1b1b1d] px-4 pb-[0.75rem] pt-[0.875rem] shadow-card", className)}
    >
      <style>{
        "@keyframes belief-trail-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}" +
        "@keyframes belief-trail-in{from{opacity:0;filter:blur(4px)}to{opacity:1;filter:blur(0)}}"
      }</style>
      <header className="flex h-5 items-center gap-2">
        <h3 id={`${id}-label`} className="shrink-0 text-[0.8125rem] font-medium text-fg">{label}</h3>
        <p className="min-w-0 flex-1 truncate text-[0.8125rem] text-[#89898b]">{question}</p>
        <span role="status" className="flex shrink-0 items-center">
          {concluded ? (
            <span key="verdict" className={cn(badge, "animate-pop-in")}>{verdict}</span>
          ) : (
            <span className="flex items-center gap-[0.4375rem] text-[0.75rem] tabular-nums text-[#89898b]">
              <Pie value={n ? count / n : 0} />
              {count === 0 && !reading ? text.waiting : text.progress(Math.min(n, count + (reading ? 1 : 0)), n)}
            </span>
          )}
        </span>
      </header>

      <div className="mt-[0.875rem] flex h-[1.125rem] w-[7rem] items-center text-[0.6875rem] text-[#828284]" aria-hidden>
        <span className="w-[1.1875rem] text-center">{axis[0]}</span>
        <span className="ml-auto w-[1.4375rem] text-center">{axis[1]}</span>
      </div>

      <div className="relative mt-[0.125rem]" style={{ height: rows * ROW }}>
        <svg aria-hidden width={W} height={rows * ROW} viewBox={`0 0 ${W} ${rows * ROW}`} fill="none" className="absolute left-0 top-0 overflow-visible">
          <line x1={W / 2} x2={W / 2} y1="0" y2={cy(rows - 1)} stroke="#363638" strokeWidth="1" />
          {steps.map((s, i) =>
            i < count || (i === count && reading) ? (
              <line key={`g-${s.id}`} x1="0" x2={W} y1={cy(i)} y2={cy(i)} stroke="#303032" strokeWidth="1" strokeDasharray="1.5 3" />
            ) : null,
          )}
          {steps.slice(0, count).map((s, i) => (
            <g key={s.id}>
              <path d={segment(i)} pathLength={1} stroke={s.delta >= 0 ? UP : DOWN} strokeWidth="1.3" strokeLinecap="round" style={autoPlay ? draw : undefined} />
              <circle cx={px(i)} cy={cy(i)} r="2.4" fill={s.delta >= 0 ? UP : DOWN} stroke="#1b1b1d" strokeWidth="1" style={autoPlay ? { animation: "belief-trail-in 0.3s 0.3s both" } : undefined} />
            </g>
          ))}
          {reading && count < n && (
            <g style={{ animation: "belief-trail-in 0.3s both" }}>
              <line x1={px(count - 1)} x2={px(count - 1)} y1={count === 0 ? 0 : cy(count - 1)} y2={cy(count)} stroke={UP} strokeWidth="1.25" strokeDasharray="2 2.5" />
              <circle cx={px(count - 1)} cy={cy(count)} r="2.4" fill={UP} stroke="#1b1b1d" strokeWidth="1" />
              <circle cx={px(count - 1)} cy={cy(count)} r="4.5" stroke={UP} strokeWidth="1" className="animate-pulse-soft" opacity=".6" />
            </g>
          )}
          {concluded && n > 0 && (
            <g>
              <path d={`M${px(n - 1)} ${cy(n - 1)}L${px(n - 1)} ${cy(n)}`} pathLength={1} stroke={UP} strokeWidth="1.3" strokeLinecap="round" style={autoPlay ? draw : undefined} />
              <circle cx={px(n - 1)} cy={cy(n)} r="2" fill={UP} style={autoPlay ? { animation: "belief-trail-in 0.3s 0.3s both" } : undefined} />
            </g>
          )}
        </svg>

        <ol className="pl-[8rem]">
          {steps.map((s, i) => {
            const isRead = i < count;
            const isReading = i === count && reading;
            if (!isRead && !isReading) {
              return (
                <li key={s.id} aria-hidden className="flex h-9 items-center">
                  <span
                    className="h-[0.1875rem] animate-shimmer rounded-full motion-reduce:animate-none"
                    style={{
                      width: `${skeleton[i % skeleton.length]}%`,
                      backgroundImage: "linear-gradient(90deg,#29292b 30%,#3a3a3d 50%,#29292b 70%)",
                      backgroundSize: "200% 100%",
                      animationDelay: `${i * -0.17}s`,
                    }}
                  />
                </li>
              );
            }
            return (
              <li key={s.id} className="flex h-9 items-center" style={autoPlay ? { animation: "belief-trail-in 0.35s ease-out both" } : undefined}>
                <Glyph busy={isReading} />
                <span className={cn("ml-2 shrink-0 text-[0.8125rem]", isReading ? "text-[#89898b]" : "text-[#a9a9ab]")}>{isReading ? text.isReading : text.read}</span>
                <span className="ml-[0.375rem] inline-flex h-[1.375rem] min-w-0 items-center gap-[0.4375rem] rounded-[0.375rem] bg-[#262628] pl-[0.3125rem] pr-[0.4375rem] text-[0.78125rem] text-fg">
                  {s.icon && <span className="flex shrink-0 text-[0.875rem] [&_svg]:size-[0.875rem]" aria-hidden>{s.icon}</span>}
                  <span className="truncate">{s.title}</span>
                </span>
                {isRead && (
                  <span
                    className="ml-auto shrink-0 pl-3 pr-[0.375rem] text-[0.78125rem] tabular-nums"
                    style={{ color: s.delta >= 0 ? "#4f86ea" : "#dd5f9c", animation: autoPlay ? "belief-trail-in 0.3s both" : undefined }}
                    aria-label={text.delta(s.delta)}
                  >
                    {s.delta >= 0 ? "+" : "−"}
                    {Math.abs(s.delta)}
                  </span>
                )}
              </li>
            );
          })}
          {concluded ? (
            <li className="flex h-9 items-center" style={autoPlay ? { animation: "belief-trail-in 0.35s ease-out both" } : undefined}>
              <Glyph />
              <span className="ml-2 text-[0.8125rem] text-[#a9a9ab]">{text.concluded}</span>
              <span className={cn(badge, "ml-[0.375rem] h-[1.375rem] rounded-[0.375rem] text-[0.8125rem] text-[#7a9ff7]")}>{verdict}</span>
            </li>
          ) : (
            <li aria-hidden className="flex h-9 items-center">
              <span
                className="h-[0.1875rem] animate-shimmer rounded-full motion-reduce:animate-none"
                style={{ width: `${skeleton[n % skeleton.length]}%`, backgroundImage: "linear-gradient(90deg,#29292b 30%,#3a3a3d 50%,#29292b 70%)", backgroundSize: "200% 100%" }}
              />
            </li>
          )}
        </ol>
      </div>
    </section>
  );
}
