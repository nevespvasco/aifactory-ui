import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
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

/** One line of the classifier's details panel. */
export interface LoopDetail {
  /** Stable id. */
  id: string;
  /** Caption, e.g. "Latency". */
  label: string;
  /** Value, e.g. "380 ms". */
  value: string;
  /** Glyph before the caption. */
  icon?: ReactNode;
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
  /** Shown while the model runs, e.g. "Deciding…". */
  pendingLabel?: string;
  /** Possible answers with their scores. Listed in this order while the model runs, then by score. */
  options: LoopOption[];
  /** Lines of the panel that opens when the step is clicked. No panel when empty. */
  details?: LoopDetail[];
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
  /** Content of the panel that opens when the card is clicked. Falls back to `labels.nothingYet`. */
  lastDecision?: ReactNode;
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
  /** Accessible name of the group around the threshold stepper. */
  threshold: string;
  /** Accessible name of the threshold stepper's lower button. */
  lowerThreshold: (field: string) => string;
  /** Accessible name of the threshold stepper's raise button. */
  raiseThreshold: (field: string) => string;
  /** Accessible name of the button that steps back one event while paused. */
  previousEvent: string;
  /** Accessible name of the button that steps forward one event while paused. */
  nextEvent: string;
  /** Position among the events while paused, e.g. "2 / 6". */
  eventCount: (index: number, total: number) => string;
  /** Accessible name of the button that opens a step's details. */
  details: (title: string) => string;
  /** Accessible name of the details panel of a step. */
  detailsPanel: (title: string) => string;
  /** Accessible name of the button that opens a destination's last decision. */
  lastDecision: (title: string) => string;
  /** Accessible name of the last-decision panel. */
  lastDecisionPanel: (title: string) => string;
  /** Shown in a destination's panel when it has no `lastDecision`. */
  nothingYet: string;
  /** Shown instead of the graph when the classifier has no options or there are no destinations. */
  empty: string;
}

const defaultLabels: DecisionLoopLabels = {
  if: "If",
  and: "And",
  then: "Then",
  else: "Else",
  passed: "passed",
  failed: "failed",
  choice: "Choice",
  deciding: "Deciding…",
  threshold: "Acts alone above",
  lowerThreshold: () => "Lower the threshold",
  raiseThreshold: () => "Raise the threshold",
  previousEvent: "Previous event",
  nextEvent: "Next event",
  eventCount: (i, n) => `${i} / ${n}`,
  details: (title) => `${title} – details`,
  detailsPanel: (title) => `${title} details`,
  lastDecision: (title) => `${title} – last decision`,
  lastDecisionPanel: (title) => `${title}, last decision`,
  nothingYet: "Nothing went here yet",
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
  /** Id of the step or destination whose panel is open: `"classifier"` or a destination id (controlled). `null` closes it. */
  openId?: string | null;
  /** Initial open panel (uncontrolled). */
  defaultOpenId?: string | null;
  /** Called when a panel opens or closes. */
  onOpenIdChange?: (id: string | null) => void;
  /** Override any fixed UI text. */
  labels?: Partial<DecisionLoopLabels>;
}

/* --------------------------------------------------------------- geometry */

const W = 772;
const H = 440;
const NODE_W = 253;
const SRC = { x: 0, y: 102, h: 192 };
const SRC_STEP_H = 230;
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
  decide: 900,
  clsGlowOff: 1550,
  wireCls: 2000,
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
/** The six moments a paused run steps through. */
const STAGES = [0, 650, T.decide, T.wireCls, T.route, T.learn];
const PIXEL_ON = 1350;

const WIRE_BASE = "rgb(79 176 254 / 0.32)";
const WIRE_ON = "rgb(79 176 254 / 0.55)";
const WIRE_LIT = "#52affe";
const WIRE_ROUTE = "#4682bb";

const KEYFRAMES = `
@keyframes ui-decision-loop-drift{from,to{transform:translate(-8%,-6%) rotate(0deg)}50%{transform:translate(8%,6%) rotate(180deg)}}
@keyframes ui-decision-loop-morph{from,to{border-radius:36%}50%{border-radius:50% 40% 55% 45%}}
@keyframes ui-decision-loop-breathe{from,to{opacity:.7}50%{opacity:1}}
@keyframes ui-decision-loop-pass-y{from{transform:translateY(110%);opacity:0}20%,80%{opacity:1}to{transform:translateY(-110%);opacity:0}}
@keyframes ui-decision-loop-pass-x{from{transform:translateX(-110%);opacity:0}20%,80%{opacity:1}to{transform:translateX(110%);opacity:0}}
@keyframes ui-decision-loop-pixel{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.25;transform:scale(.7)}}
@keyframes ui-decision-loop-bump{0%{transform:scale(1)}40%{transform:scale(1.18)}to{transform:scale(1)}}
@keyframes ui-decision-loop-spin{to{transform:rotate(360deg)}}
`
  .replace(/\n/g, "");

/* ----------------------------------------------------------------- pieces */

const BLOBS = [
  { box: "left-1/2 top-1/2 -ml-[120px] -mt-[120px] size-[240px]", drift: "1.5s -0.3s", morph: "1.05s", breathe: "0.9s -0.3s" },
  { box: "left-1/2 top-1/2 -ml-[124px] -mt-[89px] h-[178px] w-[248px]", drift: "1.1s -0.6s", morph: "0.77s", breathe: "0.66s -0.6s" },
  { box: "left-1/2 top-1/2 -ml-[100px] -mt-[115px] h-[230px] w-[200px]", drift: "1.8s -0.9s", morph: "1.26s", breathe: "1.08s -0.9s" },
] as const;

function Glow({ on, sweep, delay = 0 }: { on: boolean; sweep?: "x" | "y"; delay?: number }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] transition-opacity",
        on ? "opacity-100 duration-[250ms]" : "opacity-0 duration-500",
      )}
    >
      {BLOBS.map((b, i) => (
        <i
          key={i}
          className={cn("absolute", b.box)}
          style={{
            background: "radial-gradient(closest-side, rgb(79 176 254 / 0.2), transparent)",
            animation: `ui-decision-loop-drift ${b.drift} ease-in-out infinite, ui-decision-loop-morph ${b.morph} ease-in-out infinite, ui-decision-loop-breathe ${b.breathe} ease-in-out infinite`,
          }}
        />
      ))}
      {sweep && (
        <span
          className={cn("absolute opacity-0", sweep === "y" ? "inset-x-0 top-[calc(50%-57.5px)] h-[115px]" : "inset-y-0 left-[calc(50%-177px)] w-[354px]")}
          style={{
            background: `linear-gradient(${sweep === "y" ? "to bottom" : "to right"}, transparent, rgb(79 176 254 / 0.14), transparent)`,
            animation: on ? `ui-decision-loop-pass-${sweep} 1.15s cubic-bezier(0.35,0.05,0.45,0.95) ${delay}s both` : undefined,
          }}
        />
      )}
    </span>
  );
}

function Tile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("grid size-7 shrink-0 place-items-center rounded-[8px] bg-surface ring-card-soft", className)}>{children}</span>
  );
}

function Header({ icon, title, subtitle, aside }: { icon: ReactNode; title: string; subtitle: string; aside?: ReactNode }) {
  return (
    <div className="relative flex items-center gap-2.5 px-3 pt-3">
      <Tile>{icon}</Tile>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[13px] font-medium leading-4 text-white">{title}</b>
        <span className="block truncate text-[12px] leading-4 text-muted">{subtitle}</span>
      </span>
      {aside}
    </div>
  );
}

const nodeBase = "absolute rounded-xl bg-surface ring-card-soft";
const innerBox = "relative mx-1.5 mt-2.5 rounded-[8px] bg-white/4 ring-inset";
const chipBase = "rounded-[5px] px-[5px] text-[11px] leading-[14px]";

const tagTone: Record<LoopTagTone, string> = {
  info: "bg-[#182f42] text-[#4db1fe] light:bg-[#e3f3ff] light:text-[#016cbf]",
  violet: "bg-[#322440] text-[#c185f5] light:bg-[#f5ecfd] light:text-[#7c3db4]",
  teal: "bg-[#1b3433] text-[#5acabd] light:bg-[#e5f7f5] light:text-[#0e8678]",
};

const kwTone = {
  IF: "bg-[#ee3e9e]/12 text-[#be327e]",
  AND: "bg-[#f2a15c]/14 text-[#ffb35c] light:text-[#b25e00]",
  THEN: "bg-[#7dcf9f]/14 text-[#7dcf9f] light:text-[#1e8a4f]",
  ELSE: "bg-white/7 text-fg-soft",
} as const;

const kwChip = "rounded-[5px] px-[5px] py-[3px] text-[10px] font-medium uppercase leading-[12px] tracking-[0.4px]";
const code = "rounded-[5px] bg-white/4 px-[5px] py-0.5 font-[ui-monospace,monospace] text-[11px] leading-[13px] text-fg ring-inset";
const stepBtn =
  "grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-white/8 hover:text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#4fb0fe]/60";

function TriageGlyph({ pixels }: { pixels: boolean }) {
  return (
    <span aria-hidden className="grid grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => {
        const r = Math.floor(i / 3);
        const c = i % 3;
        const mid = c === 1;
        return (
          <i
            key={i}
            className={cn("block size-[3px] rounded-[1px] bg-[#4d8dff]/85 light:bg-[#3883e8]", mid && !pixels && "invisible")}
            style={pixels ? { animation: `ui-decision-loop-pixel 1.2s ease-in-out ${(r + c) * 0.12}s infinite both` } : undefined}
          />
        );
      })}
    </span>
  );
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="block size-[11px] rounded-full border border-[#4fb0fe] light:border-[#0070d6] [border-right-color:transparent]"
      style={{ animation: "ui-decision-loop-spin 0.8s linear infinite" }}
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

const popShadow = "shadow-[0_0_0_0.5px_rgb(255_255_255/0.14),0_2px_10px_rgb(0_0_0/0.5)]";
const hoverShadow = "has-[button[data-dl-panel]:hover]:shadow-[0_0_0_0.5px_rgb(255_255_255/0.14),0_2px_10px_rgb(0_0_0/0.5)]";
const popClass =
  "absolute z-20 animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-xl bg-[#232326] p-1.5 shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_16px_40px_-8px_rgb(0_0_0/0.7)] [--pop-from:0.97] [--pop-y:-4px]";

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
  pauseLabel = "Pause",
  playLabel = "Play",
  openId: openIdProp,
  defaultOpenId = null,
  onOpenIdChange,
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
  const [stepping, setStepping] = useState(false);
  const tRef = useRef(t);
  tRef.current = t;
  const [openId, setOpenId] = useControllableState<string | null>({
    value: openIdProp,
    defaultValue: defaultOpenId,
    onChange: onOpenIdChange,
  });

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

  useEffect(() => {
    if (!openId) return;
    const onDown = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (!el?.closest("[data-dl-panel]")) setOpenId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openId, setOpenId]);

  const toggle = useCallback(() => {
    const next = !playing;
    if (next && (tRef.current >= T.end || tRef.current === SETTLED)) {
      setRun((r) => r + 1);
      setT(0);
    }
    setStepping(!next);
    setPlaying(next);
  }, [playing, setPlaying]);

  const stage = STAGES.reduce((acc, s, i) => (s <= t ? i : acc), 0);
  const goStage = (i: number) => {
    const n = (i + STAGES.length) % STAGES.length;
    setRun((r) => r + 1);
    setT(STAGES[n]);
  };

  if (!choice || !target) {
    return (
      <div
        {...rest}
        ref={fit.ref}
        className={cn("relative grid shrink-0 place-items-center text-left text-[13px] text-muted", className)}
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
    src: t < T.srcGlowOff && (playing || stepping),
    cls: t >= T.decide && t < T.clsGlowOff,
    rul: t >= T.rules && t < T.rulGlowOff,
    dst: t >= T.dest && t < T.dstGlowOff,
  };
  const pulse = {
    src: (playing || stepping) && t < T.decide,
    cls: t >= T.wireCls && t < T.rules,
    route: routed && t < T.learn,
    learn: t >= T.learn,
  };
  const pixels = t >= PIXEL_ON && t < T.wireCls;
  const fallbackIndex = destinations.indexOf(fallback);
  const learnFrom = { x: DST_X + DST_W / 2 - 0.5, y: DST_Y[fallbackIndex] + DST_H };
  const ordered = decided ? [...classifier.options].sort((a, b) => b.score - a.score) : classifier.options;
  const showStepper = stepping && !playing;
  const details = classifier.details ?? [];

  const port = (x: number, y: number, lit: boolean, key: string) => (
    <circle
      key={key}
      cx={x}
      cy={y}
      r={3.25}
      fill="#1f1f21"
      stroke={lit ? "#4fb0fe" : "rgb(79 176 254 / 0.4)"}
      strokeWidth={1.5}
      style={{ transition: "stroke 0.3s ease" }}
    />
  );

  return (
    <div
      {...rest}
      ref={fit.ref}
      className={cn("relative shrink-0 select-none text-left tabular-nums", className)}
      style={{ width: W, height: H, ...style, ...fit.style }}
      data-step={t}
    >
      <style href="ui-decision-loop-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
      {/* wires */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={W} height={H} fill="none">
        <path d={WIRE_SRC} stroke={pulse.src ? WIRE_ON : WIRE_BASE} strokeWidth={1.5} style={{ transition: "stroke 0.3s ease" }} />
        <path d={WIRE_CLS} stroke={pulse.cls ? WIRE_ON : WIRE_BASE} strokeWidth={1.5} style={{ transition: "stroke 0.3s ease" }} />
        {DST_Y.slice(0, destinations.length).map((_, i) =>
          i === 0 ? (
            <path key={i} d={busTo(portY(0))} stroke={WIRE_BASE} strokeWidth={1.5} />
          ) : i === fallbackIndex ? (
            <path key={i} d={`M${BUS_X} ${portY(i)} H${DST_X}`} stroke={WIRE_BASE} strokeWidth={1.5} strokeDasharray="4 4" />
          ) : (
            <path key={i} d={branch(portY(i))} stroke={WIRE_BASE} strokeWidth={1.5} />
          ),
        )}
        <path d={learnPath(learnFrom.x, learnFrom.y)} stroke={WIRE_BASE} strokeWidth={1.5} strokeDasharray="4 4" />

        {routed && (
          <path
            key={`r${run}`}
            d={busTo(portY(targetIndex))}
            stroke={WIRE_ROUTE}
            strokeWidth={1.5}
            strokeDasharray={targetIndex === fallbackIndex ? "4 4" : undefined}
            className="animate-[ui-fade_0.3s_ease_both]"
          />
        )}
        {pulse.src && <Comet key={`s${run}`} d={WIRE_SRC} seg={0.45} duration={0.6} delay={0.39} hold />}
        {pulse.cls && <Comet key={`c${run}`} d={WIRE_CLS} seg={1} duration={0.6} delay={0.39} hold />}
        {pulse.route && <Comet key={`b${run}`} d={busTo(portY(targetIndex))} seg={0.35} duration={0.4} delay={0.05} />}
        {pulse.learn && <Comet key={`l${run}`} d={learnPath(learnFrom.x, learnFrom.y)} seg={0.05} duration={1.3} ease="linear" />}
      </svg>
      <svg aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-visible" width={W} height={H} fill="none">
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
        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-[5px] bg-[#212b34] px-[5px] text-[11px] font-medium leading-[14px] text-[#4fb0fe] light:bg-[#e6f4ff] light:text-[#0070d6]"
        style={{ left: 400, top: LEARN_Y }}
      >
        {learnLabel}
      </span>

      {/* source */}
      <div
        className={cn(nodeBase, "transition-[height] duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]")}
        style={{ left: SRC.x, top: SRC.y, width: NODE_W, height: showStepper ? SRC_STEP_H : SRC.h }}
      >
        <Glow on={glow.src} sweep="y" delay={0.45} />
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
              className={cn(stepBtn, "[&_svg]:size-3")}
            >
              {playing ? <Pause className="fill-current" strokeWidth={0} /> : <Play className="fill-current" strokeWidth={0} />}
            </button>
          }
        />
        <div className={cn(innerBox, "px-3 pb-[18px] pt-[11px]")}>
          <p className="truncate text-[12px] font-medium leading-[15px] text-fg">{source.message.title}</p>
          <p className="mt-2.5 text-[12px] leading-[18px] text-fg-soft">{source.message.body}</p>
          {source.tags && source.tags.length > 0 && (
            <ul className="mt-2.5 flex gap-1">
              {source.tags.map((tag) => (
                <li
                  key={tag.label}
                  className={cn("flex items-center gap-[3px] whitespace-nowrap px-1.5 text-[11px] font-medium leading-[14px]", "rounded-[5px]", tagTone[tag.tone ?? "info"])}
                >
                  <span className="font-normal opacity-70">{tag.label}</span>
                  {tag.value}
                </li>
              ))}
            </ul>
          )}
        </div>
        {(
          <div
            className={cn(
              "absolute inset-x-1.5 bottom-1.5 flex h-[34px] items-center justify-center transition-opacity focus-within:opacity-100",
              showStepper ? "opacity-100 delay-[80ms] duration-[260ms]" : "opacity-0 duration-[140ms]",
            )}
          >
            <button type="button" aria-label={text.previousEvent} onClick={() => goStage(stage - 1)} className={stepBtn}>
              <ChevronLeft className="size-3.5" />
            </button>
            <span className="w-[43px] text-center text-[11px] text-muted" aria-live="polite">
              {text.eventCount(stage + 1, STAGES.length)}
            </span>
            <button type="button" aria-label={text.nextEvent} onClick={() => goStage(stage + 1)} className={stepBtn}>
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* classifier */}
      <div
        aria-busy={!decided}
        className={cn(nodeBase, hoverShadow, openId === "classifier" && popShadow)}
        style={{ left: CLS.x, top: CLS.y, width: NODE_W, height: CLS.h }}
      >
        <Glow on={glow.cls} sweep="x" delay={0.08} />
        {details.length > 0 && (
          <button
            type="button"
            aria-label={text.details(classifier.title)}
            aria-expanded={openId === "classifier"}
            data-dl-panel
            onClick={() => setOpenId(openId === "classifier" ? null : "classifier")}
            className="absolute inset-0 rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4fb0fe]/60"
          />
        )}
        <div className="pointer-events-none relative">
          <Header
            icon={<TriageGlyph pixels={pixels} />}
            title={classifier.title}
            subtitle={classifier.subtitle}
            aside={
              classifier.badge && (
                <span className="mr-px rounded-[5px] bg-white/7 px-[5px] text-[11px] font-medium leading-[14px] text-fg-soft">{classifier.badge}</span>
              )
            }
          />
          <div className={cn(innerBox, "flex h-9 items-center gap-2 px-3")}>
            <span className="text-[11px] leading-[14px] text-muted">{classifier.choiceLabel ?? text.choice}</span>
            <span aria-live="polite" className="min-w-0 flex-1 truncate">
              {decided ? (
                <b className="relative -top-px text-[12px] font-medium leading-[15px] text-white">{choice.label}</b>
              ) : (
                <b className="relative -top-px text-[12px] font-normal leading-[15px] text-muted">{classifier.pendingLabel ?? text.deciding}</b>
              )}
            </span>
            <span className={cn(chipBase, "bg-[#4fb0fe]/14 font-medium text-[#4fb0fe] light:text-[#0070d6]")}>{decided ? fmt(choice.score) : "–"}</span>
          </div>
          <ul className="mt-[9px] flex flex-col px-[12.5px]">
            {ordered.map((o, i) => {
              const dest = destinations.find((d) => d.id === o.id);
              const chosen = decided ? o.id === choice.id : i === 0;
              return (
                <li key={o.id} className="flex h-[22px] items-center text-[12px] leading-[15px]">
                  <span
                    aria-hidden
                    className={cn(
                      "mr-[6.5px] grid size-[13px] shrink-0 place-items-center [&>*]:!size-[13px]",
                      !chosen && "opacity-45 grayscale-[0.4]",
                    )}
                  >
                    {dest?.icon}
                  </span>
                  <span className={cn("relative -top-[0.5px] w-[84px] truncate", chosen ? "text-fg" : "text-muted")}>{o.label}</span>
                  <span className="relative h-1 w-[85px] shrink-0 rounded-[2px] bg-white/7">
                    {decided && (
                      <i
                        className={cn(
                          "absolute inset-y-0 left-0 rounded-[2px] transition-[width] duration-700 ease-[cubic-bezier(0.32,0.72,0.24,1)]",
                          o.id === choice.id ? "bg-[#4fb0fe] light:bg-[#0190fe]" : "bg-white/30",
                        )}
                        style={{ width: `${o.score * 100}%` }}
                      />
                    )}
                  </span>
                  {decided && <span className="relative -top-[0.5px] ml-auto text-muted">{fmt(o.score)}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {openId === "classifier" && details.length > 0 && (
        <div
          role="dialog"
          aria-label={text.detailsPanel(classifier.title)}
          data-dl-panel
          className={popClass}
          style={{ left: CLS.x, top: CLS.y + CLS.h + 8, width: NODE_W }}
        >
          <dl className="rounded-[8px] bg-white/4 px-2 py-[3px] ring-inset">
            {details.map((d) => (
              <div key={d.id} className="flex h-5 items-center gap-1.5 text-[11px] leading-[14px]">
                <span className="grid size-[13px] place-items-center text-muted [&>svg]:size-[13px]">{d.icon}</span>
                <dt className="text-muted">{d.label}</dt>
                <dd className="ml-auto text-fg">{d.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {/* rules */}
      <div
        className={nodeBase}
        style={{ left: RUL.x, top: RUL.y, width: NODE_W, height: RUL.h }}
      >
        <Glow on={glow.rul} />
        <Header
          icon={
            <svg viewBox="0 0 16 16" className="size-4 text-fg-soft" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
              <path d="M6 4.5 2.5 8 6 11.5M10 4.5 13.5 8 10 11.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          }
          title={rules.title}
          subtitle={rules.subtitle}
        />
        <ol className={cn(innerBox, "relative")}>
          {rules.conditions.map((c, i) => {
            const done = checks > i || (!animated && t >= SETTLED);
            const ok = passes[i];
            return (
              <li key={c.id} className="flex h-[34px] items-center gap-1.5 px-2 text-[11px]">
                <span className={cn(kwChip, kwTone[c.keyword])}>{text[c.keyword === "IF" ? "if" : "and"]}</span>
                <span className={code}>{c.field}</span>
                <span className="text-[11px] font-medium leading-[14px] text-[#7dcf9f] light:text-[#1e8a4f]">{c.operator}</span>
                {c.threshold ? (
                  <span role="group" aria-label={text.threshold} className="-ml-px flex h-5 items-center gap-px rounded-[5px] bg-[#4fb0fe]/14 text-[#4fb0fe] light:text-[#0070d6]">
                    <button
                      type="button"
                      aria-label={text.lowerThreshold(c.field)}
                      disabled={threshold <= 0}
                      onClick={() => setThreshold(threshold - thresholdStep)}
                      className="grid h-5 w-4 place-items-center rounded-[5px] opacity-70 transition-[background-color,opacity] hover:bg-[#4fb0fe]/14 hover:opacity-100 disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4fb0fe]/60 [&_svg]:size-[11px]"
                    >
                      <ChevronLeft strokeWidth={2} />
                    </button>
                    <code aria-live="polite" className="font-[ui-monospace,monospace] text-[11px] leading-[13px]">
                      {fmt(threshold)}
                    </code>
                    <button
                      type="button"
                      aria-label={text.raiseThreshold(c.field)}
                      disabled={threshold >= 1}
                      onClick={() => setThreshold(threshold + thresholdStep)}
                      className="grid h-5 w-4 place-items-center rounded-[5px] opacity-70 transition-[background-color,opacity] hover:bg-[#4fb0fe]/14 hover:opacity-100 disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4fb0fe]/60 [&_svg]:size-[11px]"
                    >
                      <ChevronRight strokeWidth={2} />
                    </button>
                  </span>
                ) : (
                  <span className={code}>{c.value}</span>
                )}
                <span className="ml-auto grid size-3 place-items-center">
                  {done ? (
                    ok ? (
                      <Check className="size-3 text-[#7dcf9f] light:text-[#1e8a4f]" strokeWidth={2.25} aria-label={text.passed} />
                    ) : (
                      <X className="size-3 text-danger" strokeWidth={2.25} aria-label={text.failed} />
                    )
                  ) : (
                    <Spinner />
                  )}
                </span>
              </li>
            );
          })}
          <li className="flex h-[34px] items-center gap-[5.5px] whitespace-nowrap px-2 text-[11px] leading-[14px]">
            <span className={cn(kwChip, kwTone.THEN)}>{text.then}</span>
            <span className="mr-[4.5px] text-fg-soft">{rules.thenLabel}</span>
            <span className={cn(kwChip, kwTone.ELSE)}>{text.else}</span>
            <span className="text-muted">{rules.elseLabel}</span>
          </li>
        </ol>
      </div>

      {/* destinations */}
      {destinations.map((d, i) => {
        const hit = i === targetIndex && routed;
        const open = openId === d.id;
        return (
          <div key={d.id}>
            <div
              className={cn(nodeBase, hoverShadow, open && popShadow)}
              style={{ left: DST_X, top: DST_Y[i] ?? 0, width: DST_W, height: DST_H }}
            >
              <Glow on={glow.dst && i === targetIndex} />
              <button
                type="button"
                aria-label={text.lastDecision(d.title)}
                aria-expanded={open}
                data-dl-panel
                onClick={() => setOpenId(open ? null : d.id)}
                className="absolute inset-0 rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4fb0fe]/60"
              />
              <div className="pointer-events-none relative flex h-full items-center gap-2.5 px-3">
                <Tile className="[&>*]:size-4">{d.icon}</Tile>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[13px] font-medium leading-4 text-white">{d.title}</b>
                  <span className="block truncate text-[12px] leading-4 text-muted">{d.subtitle}</span>
                </span>
                <span
                  key={hit && counted ? `n${run}` : "n"}
                  className={cn(
                    chipBase,
                    "py-px font-medium transition-colors",
                    hit ? "bg-[#4fb0fe]/14 text-[#4fb0fe] light:text-[#0070d6]" : "bg-white/7 text-fg-soft",
                    hit && counted && "animate-[ui-decision-loop-bump_0.36s_cubic-bezier(0.32,0.72,0.24,1)]",
                  )}
                >
                  {d.count + (hit && counted ? 1 : 0)}
                </span>
              </div>
            </div>
            {open && (
              <div
                role="dialog"
                aria-label={text.lastDecisionPanel(d.title)}
                data-dl-panel
                className={`${popClass.replace("p-1.5", "px-2 pb-[11px] pt-2.5")} w-[220px] text-[12px] leading-[15px] text-muted`}
                style={{ left: DST_X + DST_W - 220, top: (DST_Y[i] ?? 0) + DST_H + 8 }}
              >
                <p>{d.lastDecision ?? text.nothingYet}</p>
              </div>
            )}
          </div>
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
  ease = "cubic-bezier(0.45,0,0.25,1)",
}: {
  d: string;
  seg: number;
  duration: number;
  delay?: number;
  /** Leave the whole wire lit after the pulse instead of running off the end. */
  hold?: boolean;
  ease?: string;
}) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setGo(true), delay * 1000);
    return () => window.clearTimeout(id);
  }, [delay]);
  return (
    <path
      d={d}
      pathLength={1}
      stroke={WIRE_LIT}
      strokeWidth={2}
      strokeLinecap="round"
      strokeDasharray={hold ? "1 1" : `${seg} 2`}
      style={{
        strokeDashoffset: go ? (hold ? 0 : -1) : hold ? 1 : seg,
        transition: `stroke-dashoffset ${duration * 1000}ms ${ease}`,
        filter: "drop-shadow(0 0 3px rgb(82 175 254 / 0.6))",
      }}
    />
  );
}
