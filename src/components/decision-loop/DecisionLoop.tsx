import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------ types */

/** Colour of a tag on the incoming message. */
export type LoopTagTone = "info" | "violet" | "teal";

/** A labelled value extracted from the incoming message, e.g. "Amount $38". */
export interface LoopTag {
  /** Field name, e.g. "Amount". */
  label: string;
  /** Field value, e.g. "$38". */
  value: string;
  /** Tag colour. Default `info`. */
  tone?: LoopTagTone;
}

/** The node the loop starts from: where work comes in. */
export interface LoopSource {
  /** Source name, e.g. "Intercom". */
  title: string;
  /** Caption under the title, e.g. "Input". */
  subtitle: string;
  /** Brand glyph shown in the header tile. */
  icon: ReactNode;
  /** The incoming message. */
  message: { title: string; body: string };
  /** Values pulled out of the message. */
  tags?: LoopTag[];
}

/** One answer the model can pick. Its `id` matches a destination. */
export interface LoopOption {
  /** Stable id; the destination with the same id receives the work. */
  id: string;
  /** Option label, e.g. "Refund". */
  label: string;
  /** Model confidence, 0..1. The highest score is the choice. */
  score: number;
}

/** The model step that classifies the input. */
export interface LoopClassifier {
  /** Step name, e.g. "Ticket triage". */
  title: string;
  /** Model name, e.g. "Claude Haiku 5.5". */
  subtitle: string;
  /** Pill in the header, e.g. "Typed output". Hidden when empty. */
  badge?: string;
  /** Label before the chosen answer, e.g. "Choice". */
  choiceLabel?: string;
  /** Shown while the model runs, e.g. "Deciding...". */
  pendingLabel?: string;
  /** Possible answers with their scores. */
  options: LoopOption[];
}

/** Comparison in a rule row. */
export type LoopOperator = "≥" | "≤" | "<" | ">" | "=";

/** One condition of the rules step. */
export interface LoopCondition {
  /** Stable id. */
  id: string;
  /** Joining keyword: `IF` for the first row, `AND` after. */
  keyword: "IF" | "AND";
  /** Field name, e.g. "amount". */
  field: string;
  /** Comparison operator. */
  operator: LoopOperator;
  /** Fixed value. Ignored when `threshold` is set. */
  value?: number;
  /** Compare the model score against an adjustable threshold (renders a ‹ › stepper). */
  threshold?: boolean;
  /** Actual value of `field` for this run. Omit for the model score. */
  actual?: number;
}

/** The deterministic rules step that runs before anything happens. */
export interface LoopRules {
  /** Step name, e.g. "Rules". */
  title: string;
  /** Caption, e.g. "Code, before anything happens". */
  subtitle: string;
  /** Conditions, all of which must pass. */
  conditions: LoopCondition[];
  /** THEN copy, e.g. "Act alone". */
  thenLabel: string;
  /** ELSE copy, e.g. "Ask a person". */
  elseLabel: string;
}

/** Where routed work ends up. */
export interface LoopDestination {
  /** Stable id (matches a classifier option, or `fallbackId`). */
  id: string;
  /** Name, e.g. "Refund". */
  title: string;
  /** Caption, e.g. "Stripe". */
  subtitle: string;
  /** Brand glyph, shown on the card and next to the matching option. */
  icon: ReactNode;
  /** Items handled so far. Goes up by one when this run lands here. */
  count: number;
}

/** Fixed UI texts of the loop. Titles, captions and the `learnLabel` / `pauseLabel` / `playLabel` props stay separate. */
export interface DecisionLoopLabels {
  /** Rule keyword `IF`. */
  if: string;
  /** Rule keyword `AND`. */
  and: string;
  /** Keyword before the "act alone" copy. */
  then: string;
  /** Keyword before the "ask a person" copy. */
  else: string;
  /** Accessible name of a passed check. */
  passed: string;
  /** Accessible name of a failed check. */
  failed: string;
  /** Label before the chosen answer when the classifier has no `choiceLabel`. */
  choice: string;
  /** Text while the model runs when the classifier has no `pendingLabel`. */
  deciding: string;
  /** Accessible name of the threshold stepper's lower button. */
  lowerThreshold: (field: string) => string;
  /** Accessible name of the threshold stepper's raise button. */
  raiseThreshold: (field: string) => string;
  /** Shown instead of the graph when the classifier has no options or there are no destinations. */
  empty: string;
}

const defaultLabels: DecisionLoopLabels = {
  if: "IF",
  and: "AND",
  then: "THEN",
  else: "ELSE",
  passed: "passed",
  failed: "failed",
  choice: "Choice",
  deciding: "Deciding...",
  lowerThreshold: (field) => `Lower ${field} threshold`,
  raiseThreshold: (field) => `Raise ${field} threshold`,
  empty: "Nothing to route",
};

export interface DecisionLoopProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Where work comes in. */
  source: LoopSource;
  /** The model that picks an answer. */
  classifier: LoopClassifier;
  /** Rules that gate acting alone. */
  rules: LoopRules;
  /** Destinations; the one with `fallbackId` takes everything the rules reject (dashed). */
  destinations: LoopDestination[];
  /** Destination for runs that fail the rules. Defaults to the last destination. */
  fallbackId?: string;
  /** Threshold for `threshold` conditions (controlled). */
  threshold?: number;
  /** Initial threshold (uncontrolled). */
  defaultThreshold?: number;
  /** Stepper increment. */
  thresholdStep?: number;
  /** Called when the threshold stepper changes. */
  onThresholdChange?: (value: number) => void;
  /** Pill on the feedback edge, e.g. "Learn". */
  learnLabel?: string;
  /** Plays the run on mount. Off shows the finished run. */
  autoPlay?: boolean;
  /** Replays the run after the feedback pulse. */
  loop?: boolean;
  /** Called when a run lands on a destination. */
  onRoute?: (destination: LoopDestination) => void;
  /** Whether the run is playing (controlled). */
  playing?: boolean;
  /** Called when play/pause is toggled, and when a run ends without `loop`. */
  onPlayingChange?: (playing: boolean) => void;
  /** Accessible label of the pause button (playing). */
  pauseLabel?: string;
  /** Accessible label of the play button (paused). */
  playLabel?: string;
  /** Override any fixed UI text. */
  labels?: Partial<DecisionLoopLabels>;
}

/* --------------------------------------------------------------- geometry */

const W = 772;
const H = 431;
const NODE_W = 253;
const SRC = { x: 0, y: 102, h: 192 };
const CLS = { x: 289, y: 0, h: 172 };
const RUL = { x: 289, y: 200, h: 196 };
const DST_X = 578;
const DST_W = 194;
const DST_H = 52;
const DST_Y = [76, 138, 200, 268];
const BUS_X = 560;
const LEARN_Y = 422;
const P_SRC_OUT = { x: 253, y: 198 };
const P_CLS_IN = { x: 289, y: 85.5 };
const P_CLS_OUT = { x: 415.5, y: 172 };
const P_RUL_IN = { x: 415.5, y: 200 };
const P_RUL_OUT = { x: 542, y: 298 };
const P_SRC_LEARN = { x: 126.5, y: 294 };
const portY = (i: number) => DST_Y[i] + 26;

const R = 8;
const WIRE_SRC = `M${P_SRC_OUT.x} ${P_SRC_OUT.y} H${271 - R} Q271 ${P_SRC_OUT.y} 271 ${P_SRC_OUT.y - R} V${P_CLS_IN.y + R} Q271 ${P_CLS_IN.y} ${271 + R} ${P_CLS_IN.y} H${P_CLS_IN.x}`;
const WIRE_CLS = `M${P_CLS_OUT.x} ${P_CLS_OUT.y} V${P_RUL_IN.y}`;
const busTo = (y: number) =>
  Math.abs(y - P_RUL_OUT.y) < 2 * R
    ? `M${P_RUL_OUT.x} ${P_RUL_OUT.y} H${BUS_X - 4} L${BUS_X + 4} ${y} H${DST_X}`
    : `M${P_RUL_OUT.x} ${P_RUL_OUT.y} H${BUS_X - R} Q${BUS_X} ${P_RUL_OUT.y} ${BUS_X} ${P_RUL_OUT.y - R} V${y + R} Q${BUS_X} ${y} ${BUS_X + R} ${y} H${DST_X}`;
const branch = (y: number) => `M${BUS_X} ${y + 2 * R} V${y + R} Q${BUS_X} ${y} ${BUS_X + R} ${y} H${DST_X}`;
const learnPath = (fromX: number, fromY: number) =>
  `M${fromX} ${fromY} V${LEARN_Y - R} Q${fromX} ${LEARN_Y} ${fromX - R} ${LEARN_Y} H${P_SRC_LEARN.x + R} Q${P_SRC_LEARN.x} ${LEARN_Y} ${P_SRC_LEARN.x} ${LEARN_Y - R} V${P_SRC_LEARN.y}`;

/* --------------------------------------------------------------- timeline */

/** Event times (ms) of one run, measured from the recording. */
const T = {
  srcGlowOff: 650,
  decide: 850,
  clsGlowOff: 1550,
  wireCls: 1800,
  rules: 2700,
  check2: 3100,
  rulGlowOff: 3200,
  check3: 3450,
  route: 3700,
  dest: 4100,
  dstGlowOff: 4550,
  count: 4700,
  learn: 4950,
  end: 6400,
};
const EVENTS = Object.values(T).sort((a, b) => a - b);
const SETTLED = T.learn - 1;

const WIRE_BASE = "#3b5266";
const WIRE_LIT = "#52affe";
const WIRE_ROUTE = "#4682bb";

/* ----------------------------------------------------------------- pieces */

function Glow({ on }: { on: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-[inherit]"
      style={{
        background:
          "radial-gradient(120% 90% at 55% 60%, rgb(70 130 200 / 0.26), rgb(70 130 200 / 0.08) 55%, transparent 80%)",
        boxShadow: "inset 0 0 0 1px rgb(120 170 230 / 0.12)",
      }}
      initial={false}
      animate={{ opacity: on ? 1 : 0 }}
      transition={{ duration: on ? 0.25 : 0.5, ease: "easeOut" }}
    />
  );
}

function Tile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-md border border-line bg-[#1c1c1e] shadow-[0_1px_2px_rgb(0_0_0/0.3)]",
        className,
      )}
    >
      {children}
    </span>
  );
}

function Header({ icon, title, subtitle, aside }: { icon: ReactNode; title: string; subtitle: string; aside?: ReactNode }) {
  return (
    <div className="relative flex items-center gap-[0.625rem] px-3 pt-[0.6875rem]">
      <Tile>{icon}</Tile>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.8125rem] leading-4 text-fg">{title}</span>
        <span className="block truncate text-[0.734375rem] leading-4 text-muted">{subtitle}</span>
      </span>
      {aside}
    </div>
  );
}

const nodeBase = "absolute overflow-hidden rounded-xl border border-line bg-[#1c1c1e] shadow-card";
const inner = "relative mx-1.5 rounded-[0.625rem] border border-line bg-[#242426]";

const tagTone: Record<LoopTagTone, string> = {
  info: "bg-[#1a2f42] text-[#699bc4] [&>b]:text-[#63b4f5]",
  violet: "bg-[#33223f] text-[#a584bf] [&>b]:text-[#c99cf0]",
  teal: "bg-[#183236] text-[#67a19a] [&>b]:text-[#7fd8c8]",
};

const kwTone = {
  IF: "bg-[#3c2736] text-[#d379ab]",
  AND: "bg-[#3f342b] text-[#efc08b]",
  THEN: "bg-[#29402f] text-[#92d1b2]",
  ELSE: "bg-[#363638] text-[#a0a0a4]",
} as const;

const chip = "inline-flex h-[1.1875rem] items-center rounded-[0.3125rem] px-[0.3125rem] font-mono text-[0.71875rem] leading-none";
const code = cn(chip, "border border-white/[0.1] bg-[#262628] px-[0.3125rem] text-[0.6875rem] text-fg-soft");

function TriageGlyph({ active }: { active: boolean }) {
  return (
    <span aria-hidden className="grid grid-cols-3 gap-x-[1.5px] gap-y-[0.125rem]">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={cn(
            "size-[0.1875rem] rounded-full bg-[#4d82e6] transition-opacity duration-300",
            i % 3 === 1 && !active && "opacity-0",
          )}
        />
      ))}
    </span>
  );
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="block size-[0.625rem] animate-spin rounded-full border-[1.5px] border-[#52affe]/25 border-l-[#52affe] border-t-[#52affe]"
    />
  );
}

function compare(a: number, op: LoopOperator, b: number) {
  switch (op) {
    case "≥":
      return a >= b;
    case "≤":
      return a <= b;
    case "<":
      return a < b;
    case ">":
      return a > b;
    default:
      return a === b;
  }
}

const fmt = (n: number) => n.toFixed(2);

/* ------------------------------------------------------------- component */

/**
 * An agent decision loop drawn as a graph: input → model choice → code rules →
 * destination, with a dashed feedback edge back to the input. Plays a run on its own.
 */
export function DecisionLoop({
  source,
  classifier,
  rules,
  destinations,
  fallbackId,
  threshold: thresholdProp,
  defaultThreshold = 0.85,
  thresholdStep = 0.05,
  onThresholdChange,
  learnLabel = "Learn",
  autoPlay = true,
  loop = true,
  onRoute,
  playing: playingProp,
  onPlayingChange,
  pauseLabel = "Pause loop",
  playLabel = "Play loop",
  labels,
  className,
  style,
  ...rest
}: DecisionLoopProps) {
  const text = { ...defaultLabels, ...labels };
  const reduce = useReducedMotion();
  const animated = autoPlay && !reduce;
  const [playing, setPlaying] = useControllableState({ value: playingProp, defaultValue: animated, onChange: onPlayingChange });
  const [t, setT] = useState(animated ? 0 : SETTLED);
  const fit = useFitScale<HTMLDivElement>(W);
  const [run, setRun] = useState(0);
  const tRef = useRef(t);
  tRef.current = t;

  const [threshold, setThresholdValue] = useControllableState({
    value: thresholdProp,
    defaultValue: defaultThreshold,
    onChange: onThresholdChange,
  });
  const setThreshold = (v: number) => setThresholdValue(Math.round(Math.min(1, Math.max(0, v)) * 100) / 100);

  /* outcome of the run */
  const choice = classifier.options.length ? classifier.options.reduce((a, b) => (b.score > a.score ? b : a)) : undefined;
  const passes = rules.conditions.map((c) =>
    compare(c.actual ?? choice?.score ?? 0, c.operator, c.threshold ? threshold : (c.value ?? 0)),
  );
  const fallback = destinations.find((d) => d.id === fallbackId) ?? destinations[destinations.length - 1];
  const target = passes.every(Boolean) ? (destinations.find((d) => d.id === choice?.id) ?? fallback) : fallback;
  const targetIndex = target ? destinations.indexOf(target) : -1;

  /* clock: jump between event times with timeouts */
  useEffect(() => {
    if (!playing) return;
    const next = EVENTS.find((e) => e > t);
    if (next === undefined) {
      if (!loop) {
        setPlaying(false);
        return;
      }
      setRun((r) => r + 1);
      setT(0);
      return;
    }
    const id = window.setTimeout(() => setT(next === T.end ? T.end : next), next - t);
    return () => window.clearTimeout(id);
  }, [playing, t, loop]);

  const routedRef = useRef(-1);
  const onRouteRef = useRef(onRoute);
  onRouteRef.current = onRoute;
  useEffect(() => {
    if (t >= T.route && target && routedRef.current !== run) {
      routedRef.current = run;
      onRouteRef.current?.(target);
    }
  }, [t, run, target]);

  const toggle = useCallback(() => {
    const next = !playing;
    if (next && (tRef.current >= T.end || tRef.current === SETTLED)) {
      setRun((r) => r + 1);
      setT(0);
    }
    setPlaying(next);
  }, [playing, setPlaying]);

  if (!choice || !target) {
    return (
      <div
        {...rest}
        ref={fit.ref}
        className={cn("relative grid shrink-0 place-items-center text-left text-[0.8125rem] text-muted", className)}
        style={{ width: W, height: H, ...style, ...fit.style }}
      >
        {text.empty}
      </div>
    );
  }

  /* derived state */
  const decided = t >= T.decide;
  const checks = [T.rules, T.check2, T.check3].filter((e) => e <= t).length;
  const routed = t >= T.route;
  const counted = t >= T.count;
  const glow = {
    src: playing && t < T.srcGlowOff,
    cls: t >= T.decide && t < T.clsGlowOff,
    rul: t >= T.rules && t < T.rulGlowOff,
    dst: t >= T.dest && t < T.dstGlowOff,
  };
  const pulse = {
    src: playing && t < T.decide,
    cls: playing && t >= T.wireCls && t < T.rules,
    route: playing && t >= T.route && t < T.learn,
    learn: playing && t >= T.learn,
  };
  const fallbackIndex = destinations.indexOf(fallback);
  const learnFrom = { x: DST_X + DST_W / 2 - 0.5, y: DST_Y[fallbackIndex] + DST_H };

  const port = (x: number, y: number, lit: boolean, key: string) => (
    <circle
      key={key}
      cx={x}
      cy={y}
      r={4}
      fill="#1f1f21"
      stroke={lit ? WIRE_LIT : "#4a7398"}
      strokeWidth={1.5}
      style={{ transition: "stroke 300ms" }}
    />
  );

  return (
    <div
      {...rest}
      ref={fit.ref}
      className={cn("relative shrink-0 select-none text-left", className)}
      style={{ width: W, height: H, ...style, ...fit.style }}
      data-step={t}
    >
      {/* wires */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={W} height={H} fill="none">
        <path d={WIRE_SRC} stroke={WIRE_BASE} strokeWidth={1.5} />
        <path d={WIRE_CLS} stroke={WIRE_BASE} strokeWidth={1.5} />
        {DST_Y.slice(0, destinations.length).map((_, i) =>
          i === 0 ? (
            <path key={i} d={busTo(portY(0))} stroke={WIRE_BASE} strokeWidth={1.5} />
          ) : i === fallbackIndex ? (
            <path
              key={i}
              d={`M${BUS_X} ${portY(i)} H${DST_X}`}
              stroke={WIRE_BASE}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
          ) : (
            <path key={i} d={branch(portY(i))} stroke={WIRE_BASE} strokeWidth={1.5} />
          ),
        )}
        <path d={learnPath(learnFrom.x, learnFrom.y)} stroke={WIRE_BASE} strokeWidth={1.5} strokeDasharray="4 4" />

        {routed && (
          <motion.path
            key={`r${run}`}
            d={busTo(portY(targetIndex))}
            stroke={WIRE_ROUTE}
            strokeWidth={1.5}
            strokeDasharray={targetIndex === fallbackIndex ? "4 4" : undefined}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          />
        )}
        {pulse.src && <Comet key={`s${run}`} d={WIRE_SRC} seg={0.45} duration={0.5} delay={0.05} hold />}
        {pulse.cls && <Comet key={`c${run}`} d={WIRE_CLS} seg={1} duration={0.35} hold />}
        {pulse.route && <Comet key={`b${run}`} d={busTo(portY(targetIndex))} seg={0.35} duration={0.4} delay={0.05} />}
        {pulse.learn && <Comet key={`l${run}`} d={learnPath(learnFrom.x, learnFrom.y)} seg={0.05} duration={1.3} ease="linear" />}

        {port(P_SRC_OUT.x, P_SRC_OUT.y, pulse.src, "so")}
        {port(P_CLS_IN.x, P_CLS_IN.y, pulse.src, "ci")}
        {port(P_CLS_OUT.x, P_CLS_OUT.y, pulse.cls, "co")}
        {port(P_RUL_IN.x, P_RUL_IN.y, pulse.cls, "ri")}
        {port(P_RUL_OUT.x, P_RUL_OUT.y, routed && t < T.learn, "ro")}
        {destinations.map((_, i) => port(DST_X, portY(i), routed && i === targetIndex, `d${i}`))}
        {port(learnFrom.x, learnFrom.y, pulse.learn, "lf")}
        {port(P_SRC_LEARN.x, P_SRC_LEARN.y, pulse.learn, "lt")}
      </svg>

      {/* learn pill */}
      <span
        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-[0.3125rem] bg-[#1f2b38] px-1.5 text-[0.71875rem] leading-[1.0625rem] text-[#63b4f5]"
        style={{ left: 400, top: LEARN_Y }}
      >
        {learnLabel}
      </span>

      {/* source */}
      <section
        aria-label={source.title}
        className={nodeBase}
        style={{ left: SRC.x, top: SRC.y, width: NODE_W, height: SRC.h }}
      >
        <Glow on={glow.src} />
        <Header
          icon={source.icon}
          title={source.title}
          subtitle={source.subtitle}
          aside={
            <button
              type="button"
              onClick={toggle}
              aria-label={playing ? pauseLabel : playLabel}
              aria-pressed={!playing}
              className="-mr-1 grid size-6 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-hover hover:text-fg disabled:opacity-45 [&_svg]:size-[0.6875rem]"
            >
              {playing ? <Pause className="fill-current" strokeWidth={0} /> : <Play className="fill-current" strokeWidth={0} />}
            </button>
          }
        />
        <div className={cn(inner, "mt-[0.5625rem] px-3 pb-[1rem] pt-[0.625rem]")}>
          <p className="truncate text-[0.75rem] font-medium leading-[1.125rem] text-fg">{source.message.title}</p>
          <p className="mt-[0.5rem] text-[0.734375rem] leading-[1.125rem] text-fg-soft/90">{source.message.body}</p>
          {source.tags && source.tags.length > 0 && (
            <div className="mt-[0.5rem] flex gap-1">
              {source.tags.map((tag) => (
                <span
                  key={tag.label}
                  className={cn("whitespace-nowrap rounded-[0.3125rem] px-1.5 text-[0.71875rem] leading-[1.125rem]", tagTone[tag.tone ?? "info"])}
                >
                  {tag.label} <b className="font-medium">{tag.value}</b>
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* classifier */}
      <section
        aria-label={classifier.title}
        aria-busy={!decided}
        className={nodeBase}
        style={{ left: CLS.x, top: CLS.y, width: NODE_W, height: CLS.h }}
      >
        <Glow on={glow.cls} />
        <Header
          icon={<TriageGlyph active={glow.cls} />}
          title={classifier.title}
          subtitle={classifier.subtitle}
          aside={
            classifier.badge && (
              <span className="self-start mt-[0.3125rem] rounded-[0.3125rem] bg-[#2c2c2e] px-1.5 text-[0.6875rem] leading-[1.0625rem] text-fg-soft">
                {classifier.badge}
              </span>
            )
          }
        />
        <div className={cn(inner, "mt-[0.5625rem] flex h-9 items-center gap-2 px-[0.6875rem]")}>
          <span className="text-[0.6875rem] text-muted">{classifier.choiceLabel ?? text.choice}</span>
          <span aria-live="polite" className="min-w-0 flex-1 truncate text-[0.75rem]">
            {decided ? (
              <motion.span
                key="c"
                className="font-medium text-fg"
                initial={reduce ? false : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                {choice.label}
              </motion.span>
            ) : (
              <span className="animate-pulse-soft text-muted">{classifier.pendingLabel ?? text.deciding}</span>
            )}
          </span>
          <span
            className={cn(
              "grid h-[1.0625rem] min-w-[1.0625rem] place-items-center rounded-[0.3125rem] bg-[#263a4b] px-[0.3125rem] text-[0.71875rem] tabular-nums text-[#6db3f0]",
              !decided && "px-0",
            )}
          >
            {decided ? fmt(choice.score) : <span className="block h-px w-[0.4375rem] bg-current" />}
          </span>
        </div>
        <ul className="relative mt-[0.625rem] flex flex-col px-3">
          {classifier.options.map((o) => {
            const dest = destinations.find((d) => d.id === o.id);
            const chosen = o.id === choice.id;
            return (
              <li key={o.id} className="flex h-[1.375rem] items-center gap-[0.4375rem] text-[0.75rem]">
                <span
                  aria-hidden
                  className={cn(
                    "grid size-[0.8125rem] shrink-0 place-items-center [&>*]:!size-[0.8125rem]",
                    !chosen && "opacity-45 grayscale-[0.4]",
                  )}
                >
                  {dest?.icon}
                </span>
                <span className={cn("w-[5.75rem] truncate", chosen ? "text-fg" : "text-muted")}>{o.label}</span>
                <span className="relative ml-auto h-1 w-[5.3125rem] overflow-hidden rounded-full bg-[#2d2d2f]">
                  <motion.span
                    className="absolute inset-y-0 left-0 rounded-full bg-[#4fb0fd]"
                    initial={false}
                    animate={{ width: decided ? `${Math.max(o.score * 100, 3)}%` : "0%" }}
                    transition={{ duration: reduce ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                  />
                </span>
                <span
                  className={cn(
                    "w-[2.4375rem] text-right tabular-nums text-muted transition-opacity duration-300",
                    !decided && "opacity-0",
                  )}
                >
                  {fmt(o.score)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* rules */}
      <section
        aria-label={rules.title}
        className={nodeBase}
        style={{ left: RUL.x, top: RUL.y, width: NODE_W, height: RUL.h }}
      >
        <Glow on={glow.rul} />
        <Header
          icon={
            <svg viewBox="0 0 16 16" className="size-3.5 text-fg-soft" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
              <path d="M6 4.5 2.5 8 6 11.5M10 4.5 13.5 8 10 11.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          }
          title={rules.title}
          subtitle={rules.subtitle}
        />
        <div className={cn(inner, "mt-[0.5625rem] px-2 pb-[0.1875rem]")}>
          <ul>
            {rules.conditions.map((c, i) => {
              const done = checks > i || (!animated && t >= SETTLED);
              const ok = passes[i];
              return (
                <li key={c.id} className="flex h-[2.125rem] items-center gap-[0.3125rem]">
                  <span className={cn(chip, "font-sans text-[0.6875rem]", kwTone[c.keyword])}>{text[c.keyword === "IF" ? "if" : "and"]}</span>
                  <span className={code}>{c.field}</span>
                  <span className="w-[0.6875rem] text-center text-[0.75rem] text-[#8fcfb0]">{c.operator}</span>
                  {c.threshold ? (
                    <span className={cn(chip, "gap-0.5 bg-[#263a4b] px-0.5 text-[#6db3f0]")}>
                      <button
                        type="button"
                        aria-label={text.lowerThreshold(c.field)}
                        disabled={threshold <= 0}
                        onClick={() => setThreshold(threshold - thresholdStep)}
                        className="grid h-[0.9375rem] w-3 place-items-center rounded-[0.1875rem] opacity-70 hover:bg-white/10 hover:opacity-100 disabled:opacity-30 [&_svg]:size-2.5"
                      >
                        <ChevronLeft strokeWidth={2} />
                      </button>
                      <span className="tabular-nums" aria-live="polite">
                        {fmt(threshold)}
                      </span>
                      <button
                        type="button"
                        aria-label={text.raiseThreshold(c.field)}
                        disabled={threshold >= 1}
                        onClick={() => setThreshold(threshold + thresholdStep)}
                        className="grid h-[0.9375rem] w-3 place-items-center rounded-[0.1875rem] opacity-70 hover:bg-white/10 hover:opacity-100 disabled:opacity-30 [&_svg]:size-2.5"
                      >
                        <ChevronRight strokeWidth={2} />
                      </button>
                    </span>
                  ) : (
                    <span className={code}>{c.value}</span>
                  )}
                  <span className="ml-auto mr-1 grid size-3 place-items-center">
                    {done ? (
                      <motion.span
                        key={`k${run}`}
                        initial={reduce ? false : { scale: 0.3, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.3, ease: [0.34, 1.36, 0.64, 1] }}
                      >
                        {ok ? (
                          <Check className="size-3 text-[#7fcf9b]" strokeWidth={2.25} aria-label={text.passed} />
                        ) : (
                          <span className="block text-[0.6875rem] leading-none text-danger" aria-label={text.failed}>
                            ✕
                          </span>
                        )}
                      </motion.span>
                    ) : (
                      <Spinner />
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="flex h-[2.125rem] items-center gap-[0.375rem] whitespace-nowrap text-[0.6875rem]">
            <span className={cn(chip, "font-sans text-[0.6875rem]", kwTone.THEN)}>{text.then}</span>
            <span className="mr-[0.4375rem] text-fg-soft">{rules.thenLabel}</span>
            <span className={cn(chip, "font-sans text-[0.6875rem]", kwTone.ELSE)}>{text.else}</span>
            <span className="text-muted">{rules.elseLabel}</span>
          </div>
        </div>
      </section>

      {/* destinations */}
      {destinations.map((d, i) => {
        const hit = i === targetIndex && routed;
        return (
          <section
            key={d.id}
            aria-label={d.title}
            className={nodeBase}
            style={{ left: DST_X, top: DST_Y[i] ?? 0, width: DST_W, height: DST_H }}
          >
            <Glow on={glow.dst && i === targetIndex} />
            <div className="relative flex h-full items-center gap-[0.625rem] px-3">
              <Tile className="[&>*]:size-4">{d.icon}</Tile>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.8125rem] leading-4 text-fg">{d.title}</span>
                <span className="block truncate text-[0.734375rem] leading-4 text-muted">{d.subtitle}</span>
              </span>
              <span
                className={cn(
                  "rounded-[0.3125rem] px-[0.3125rem] text-[0.71875rem] leading-[1.1875rem] tabular-nums transition-colors duration-300",
                  hit ? "bg-[#1f3346] text-[#5aaef0]" : "bg-[#2a2a2c] text-[#acacae]",
                )}
              >
                {d.count + (hit && counted ? 1 : 0)}
              </span>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** A bright segment travelling along a path. `seg` is its length as a fraction of the path. */
function Comet({
  d,
  seg,
  duration,
  delay = 0,
  hold,
  ease = "easeInOut",
}: {
  d: string;
  seg: number;
  duration: number;
  delay?: number;
  /** Leave the whole wire lit after the pulse instead of running off the end. */
  hold?: boolean;
  ease?: "easeInOut" | "linear";
}) {
  return (
    <motion.path
      d={d}
      pathLength={1}
      stroke={WIRE_LIT}
      strokeWidth={2}
      strokeLinecap="round"
      strokeDasharray={hold ? "1 1" : `${seg} 2`}
      initial={{ strokeDashoffset: hold ? 1 : seg }}
      animate={{ strokeDashoffset: hold ? 0 : -1 }}
      transition={{ duration, delay, ease }}
      style={{ filter: "drop-shadow(0 0 3px rgb(82 175 254 / 0.6))" }}
    />
  );
}
