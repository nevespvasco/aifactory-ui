import { useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export interface ResearchSource {
  id: string;
  title: string;
  domain: string;
  /** Site glyph (brand marks are passed in), drawn centred on a white tile. */
  icon?: ReactNode;
  /** The glyph is a full-bleed mark that fills its tile (it brings its own background). */
  iconFill?: boolean;
  /** Section ids this source is cited in; the first one receives its words. */
  feeds: string[];
  /** Words the source contributes to its first section. */
  words?: number;
  /** Citations it adds. */
  citations?: number;
  /** Passage shown in the source's detail card. */
  quote?: string;
  /** Part of `quote` that is highlighted. */
  highlight?: string;
}

export interface ResearchSection {
  id: string;
  title: string;
  /** One-line summary shown once the section is written. */
  summary?: string;
}

/** Every UI text, so the card can be translated. Entries with values are functions. */
export interface DeepResearchProgressLabels {
  /** Stop button. */
  stop: string;
  /** Shown in place of the Stop button once the run was stopped. */
  stopped: string;
  /** Heading of the source list and label of the sources total. */
  sources: string;
  /** Badge on the source being read. */
  reading: string;
  /** State of a source that was read, in its accessible name. */
  read: string;
  /** State of the source being read, in its accessible name. */
  readingNow: string;
  /** State of a source still waiting, in its accessible name. */
  queued: string;
  /** Heading of the section list. */
  report: string;
  /** Status line of the section being written. */
  writing: string;
  /** Status line of a section that has not started. */
  waitingForSources: string;
  /** Word count on a section card, e.g. "420 words". */
  wordCount: (words: number) => string;
  /** Footer label of the citations total. */
  citations: string;
  /** Footer label of the words total. */
  words: string;
  /** Kept for compatibility: the sections count is announced by its visible text. */
  sectionsWritten: string;
  /** Word after the "done/total" sections count. */
  sections: string;
  /** Accessible name of the card, from the research question. */
  region: (question: string) => string;
  /** Status announced while a source is read. */
  readingStatus: (title: string) => string;
  /** Status announced once the run was stopped. */
  researchStopped: string;
  /** Detail card: before the sections a read source is cited in. */
  citedIn: string;
  /** Detail card: the source is being read. */
  nowReading: string;
  /** Detail card: the source is not cited yet. */
  notCitedYet: string;
  /** Button on a section card that asks for a deeper pass on it, e.g. "Dig deeper into Paying per outcome". */
  digDeeper: (section: string) => string;
}

export interface DeepResearchProgressProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Agent name. */
  title: string;
  /** Research question; names the card for assistive tech (falls back to `title`). */
  question?: string;
  /** Glyph before the name. Defaults to an animated pixel grid. */
  icon?: ReactNode;
  /** Model chip. */
  model?: { label: string; icon?: ReactNode };
  /** Sources in reading order (grouped by the section they feed first). */
  sources: ResearchSource[];
  /** Report sections in writing order. */
  sections: ResearchSection[];
  /** Total sources found, if more than listed (defaults to the number listed so far). */
  totalSources?: number;
  /** Number of sources already read. Controlled while `autoPlay` is off; with `autoPlay` it is the starting value. */
  readCount?: number;
  /** Sources already read at mount when uncontrolled (overrides `readCount` as the starting value). */
  defaultReadCount?: number;
  /** Called with the number of sources read whenever it changes (also during the demo). */
  onReadCountChange?: (readCount: number) => void;
  /** Number of sources listed so far. Controlled while `autoPlay` is off (all of them when omitted); with `autoPlay` it is the starting value. */
  foundCount?: number;
  /** Sources listed at mount when uncontrolled; the demo lists the rest after `closeMs`. */
  defaultFoundCount?: number;
  /** Called with the number of listed sources whenever it changes. */
  onFoundCountChange?: (foundCount: number) => void;
  /** Seconds on the clock. Controlled while `autoPlay` is off; with `autoPlay` it is the starting value. */
  elapsed?: number;
  /** Seconds on the clock at mount when uncontrolled (overrides `elapsed` as the starting value). */
  defaultElapsed?: number;
  /** Called with the clock value whenever it changes (once a second during the demo). */
  onElapsedChange?: (seconds: number) => void;
  /** Whether the run was stopped (controlled). */
  stopped?: boolean;
  /** Whether the run is stopped at mount. */
  defaultStopped?: boolean;
  /** Called when the run is stopped. */
  onStoppedChange?: (stopped: boolean) => void;
  /** Source whose detail card is open (controlled; `null` for none). */
  activeSource?: string | null;
  /** Source whose detail card is open at mount. */
  defaultActiveSource?: string | null;
  /** Called when a source's detail card opens (hover, focus, click) or closes. */
  onActiveSourceChange?: (id: string | null) => void;
  /** Sections the user asked to dig deeper into (controlled). */
  deepSections?: string[];
  /** Sections asked to dig deeper into at mount. */
  defaultDeepSections?: string[];
  /** Called with the new list when "Dig deeper" is pressed on a section. */
  onDeepSectionsChange?: (ids: string[]) => void;
  /**
   * Called when "Dig deeper" is pressed on a section. The button shows, on hover or keyboard focus, on sections not
   * written yet that still have queued sources feeding them and were not asked already. With `autoPlay` the run then
   * searches again: the step it was waiting for starts over.
   */
  onDigDeeper?: (sectionId: string, section: ResearchSection) => void;
  /** Run the read → write simulation. Only runs while the item is not stopped; it never calls `onStop`. */
  autoPlay?: boolean;
  /** Time spent reading one source, ms. */
  readMs?: number;
  /** Pause before the next source is read, ms. */
  pauseMs?: number;
  /** Pause before a written section is closed, and before the rest of the sources are listed, ms. */
  closeMs?: number;
  /** Called when the Stop button is pressed. */
  onStop?: () => void;
  /** Called once when every section is written. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<DeepResearchProgressLabels>;
}

const defaultLabels: DeepResearchProgressLabels = {
  stop: "Stop",
  stopped: "Stopped",
  sources: "Sources",
  reading: "Reading",
  read: "read",
  readingNow: "reading now",
  queued: "queued",
  report: "Report",
  writing: "Writing…",
  waitingForSources: "Waiting for sources",
  wordCount: (n) => `${n} words`,
  citations: "Citations",
  words: "Words",
  sectionsWritten: "Sections written",
  sections: "sections",
  region: (q) => `Deep research: ${q}`,
  readingStatus: (title) => `Reading ${title}`,
  researchStopped: "Research stopped",
  citedIn: "Cited in",
  nowReading: "Reading now",
  notCitedYet: "Not cited yet",
  digDeeper: (section) => `Dig deeper into ${section}`,
};

const ROW = 36;
const CARD = 61;
const CARD_GAP = 6;
/** Body-relative geometry of the connector: list and cards start 40px down; it runs from 8px right of the list to the card edge. */
const LIST_TOP = 40;
const LINK_X1 = 323;
const LINK_X2 = 351;
const LINK_R = 6;
const COMET = 8;

const ACCENT_RING = "border border-[#4d8dff]/25 border-t-[#4d8dff]/85 light:border-[#0060e2]/25 light:border-t-[#0060e2]/78";
const SHINE =
  "[background-image:linear-gradient(90deg,rgba(255,255,255,0.62)_0px,rgba(255,255,255,0.62)_calc(50%-24px),#fff_50%,rgba(255,255,255,0.62)_calc(50%+24px),rgba(255,255,255,0.62)_100%)] light:[background-image:linear-gradient(90deg,rgba(0,0,0,0.61)_0px,rgba(0,0,0,0.61)_calc(50%-24px),#000_50%,rgba(0,0,0,0.61)_calc(50%+24px),rgba(0,0,0,0.61)_100%)] [background-size:200%_100%] bg-clip-text [-webkit-text-fill-color:transparent] animate-[ui-shine_2s_linear_infinite] motion-reduce:animate-none";
/** Pixels of the header glyph that stay lit once the run is stopped. */
const STOPPED_PIXELS = [1, 1, 1, 0, 1, 0, 1, 0, 1];

function useTween(target: number, ms = 900) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reduce || from.current === target) {
      from.current = target;
      return setV(target);
    }
    const a = from.current;
    let t0 = -1;
    let raf = 0;
    const tick = (t: number) => {
      if (t0 < 0) t0 = t;
      const p = Math.min(1, Math.max(0, (t - t0) / ms));
      const cur = Math.round(a + (target - a) * p);
      from.current = cur;
      setV(cur);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduce]);
  return v;
}

const Spinner = () => <span aria-hidden className={cn("block size-3 animate-[spin_0.8s_linear_infinite] rounded-full", ACCENT_RING)} />;

function PixelGrid({ running }: { running: boolean }) {
  return (
    <span aria-hidden className="grid size-3 shrink-0 grid-cols-3 gap-[1.5px]">
      {STOPPED_PIXELS.map((on, i) => (
        <i
          key={i}
          className={cn(
            "size-[3px] rounded-[1px] bg-[#4d8dff]/85 light:bg-[#0060e2]/78",
            running ? "animate-[ui-pixel_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none" : !on && "opacity-0",
          )}
          style={running ? { animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.12}s` } : undefined}
        />
      ))}
    </span>
  );
}

/** Site glyph on a white tile: 24px in the source list and detail card, 18px in the section stacks. */
function SiteTile({ source, small }: { source: ResearchSource; small?: boolean }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden bg-[#fff]",
        small ? "size-[18px] rounded-[5px]" : "size-6 rounded-[7px]",
        source.iconFill
          ? "[box-shadow:inset_0_0_0_0.5px_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.06)] [&>svg]:size-full"
          : cn("[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.06)]", small ? "[&>svg]:size-[11px]" : "[&>svg]:size-3.5"),
      )}
    >
      {source.icon}
    </span>
  );
}

function Quote({ text, highlight }: { text: string; highlight?: string }) {
  const at = highlight ? text.indexOf(highlight) : -1;
  return (
    <blockquote className="mt-2.5 rounded-[8px] bg-white/4 px-2.5 py-2 text-[12.5px] leading-[19px] text-white/90 ring-inset-soft">
      {at < 0 || !highlight ? (
        text
      ) : (
        <>
          {text.slice(0, at)}
          <mark className="rounded-[3px] bg-[#e8b000]/32 px-0.5 text-inherit [box-decoration-break:clone] light:bg-[#e8b000]/32">{highlight}</mark>
          {text.slice(at + highlight.length)}
        </>
      )}
    </blockquote>
  );
}

function SourceCard({
  id,
  source,
  state,
  cited,
  top,
  t,
}: {
  id: string;
  source: ResearchSource;
  state: "read" | "reading" | "queued";
  cited: string[];
  top: number;
  t: DeepResearchProgressLabels;
}) {
  return (
    <div
      id={id}
      role="tooltip"
      className="pointer-events-none absolute -left-1.5 z-10 w-[313px] origin-top animate-[ui-pop_0.18s_var(--ease-grow)_both] rounded-[12px] bg-surface p-3 [box-shadow:0_0_0_0.5px_rgba(255,255,255,0.1),0_16px_40px_-8px_rgba(0,0,0,0.7)] [--pop-from:0.97] [--pop-y:-4px] motion-reduce:animate-none"
      style={{ top }}
    >
      <div className="flex h-8 items-center gap-2.5">
        <SiteTile source={source} />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[13px] leading-4 font-medium text-white">{source.title}</b>
          <span className="block truncate text-xs leading-4 text-white/50 light:text-black/60">{source.domain}</span>
        </span>
      </div>
      {source.quote && <Quote text={source.quote} highlight={source.highlight} />}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs leading-5 text-white/50 light:text-black/60">
        {state === "read" && cited.length > 0 ? (
          <>
            <span>{t.citedIn}</span>
            {cited.map((c) => (
              <span key={c} className="h-[18px] rounded-[5px] bg-white/7 px-1.5 text-[11.5px] leading-[18px] text-white/62">
                {c}
              </span>
            ))}
          </>
        ) : (
          <span>{state === "reading" ? t.nowReading : t.notCitedYet}</span>
        )}
      </div>
    </div>
  );
}

function SectionCard({
  n,
  section,
  status,
  words,
  icons,
  extra,
  dig,
  t,
}: {
  n: number;
  section: ResearchSection;
  status: "waiting" | "writing" | "done";
  words: number;
  icons: ResearchSource[];
  extra: number;
  /** "Dig deeper" button, when the section offers one. */
  dig?: (e: MouseEvent<HTMLButtonElement>) => void;
  t: DeepResearchProgressLabels;
}) {
  const shown = useTween(words);
  return (
    <li
      aria-current={status === "writing" ? "step" : undefined}
      tabIndex={-1}
      className={cn(
        "group/card relative flex gap-2.5 rounded-[10px] pt-2.5 pr-2.5 pl-3 transition-[background-color,box-shadow] duration-300",
        status === "done" && "bg-surface ring-card-soft",
        status === "writing" &&
          "bg-[#1e2026]/99 [box-shadow:0_0_0_0.5px_color-mix(in_srgb,rgba(77,141,255,0.85)_30%,transparent),0_2px_8px_-2px_color-mix(in_srgb,rgba(77,141,255,0.85)_18%,transparent)] light:bg-[#f5f8ff]/99 light:[box-shadow:0_0_0_0.5px_color-mix(in_srgb,rgba(0,96,226,0.78)_30%,transparent),0_2px_8px_-2px_color-mix(in_srgb,rgba(0,96,226,0.78)_18%,transparent)]",
        status === "waiting" && "[box-shadow:inset_0_0_0_1px_rgba(255,255,255,0.08)] light:[box-shadow:inset_0_0_0_1px_rgba(0,0,0,0.08)]",
      )}
      style={{ height: CARD }}
    >
      <span className="mt-0.5 grid size-4 shrink-0 place-items-center">
        {status === "done" ? (
          <Check
            aria-hidden
            strokeWidth={3}
            className="size-4 animate-[ui-pop_0.36s_var(--ease-grow)_both] rounded-[50%] bg-[#5fc88a]/18 p-[3.5px] text-[#77d09c] [--pop-from:0.5] motion-reduce:animate-none light:bg-[#1e8a4f]/12 light:text-[#197a45]"
          />
        ) : (
          <span
            aria-hidden
            className={cn(
              "block size-3 rounded-full",
              status === "writing" ? cn("animate-[spin_0.8s_linear_infinite]", ACCENT_RING) : "border border-dashed border-white/30",
            )}
          />
        )}
      </span>
      <span className={cn("min-w-0 flex-1", status === "waiting" && "opacity-60")}>
        <span className="flex h-5 items-center text-[13px] leading-5">
          <span className="text-white/50 light:text-black/60 tabular-nums">{n}</span>
          <span className={cn("ml-1.5 truncate font-medium text-white/90", status === "writing" && SHINE)}>{section.title}</span>
          <span
            className={cn(
              "ml-auto pl-1.5 text-xs whitespace-nowrap text-white/50 light:text-black/60 tabular-nums",
              dig && "transition-opacity duration-160 group-hover/card:opacity-0 group-has-[:focus-visible]/card:opacity-0",
            )}
          >
            {words > 0 && t.wordCount(shown)}
          </span>
        </span>
        <span className="mt-0.5 flex h-[18px] items-center gap-2.5">
          <span className="min-w-0 flex-1 truncate text-xs leading-[18px] text-white/50 light:text-black/60">
            {status === "done" ? section.summary : status === "writing" ? t.writing : t.waitingForSources}
          </span>
          {icons.length > 0 && (
            <span className="flex shrink-0 items-center">
              <span className="flex -space-x-[5px]">
                {icons.map((s) => (
                  <span
                    key={s.id}
                    className="animate-[ui-deep-research-progress-drop_0.52s_var(--ease-grow)_both] rounded-[6px] [box-shadow:0_0_0_1.5px_var(--color-surface)] motion-reduce:animate-none"
                  >
                    <SiteTile source={s} small />
                  </span>
                ))}
              </span>
              {extra > 0 && <span className="ml-1 text-[11.5px] leading-5 text-white/50 light:text-black/60">+{extra}</span>}
            </span>
          )}
        </span>
      </span>
      {dig && (
        <button
          type="button"
          aria-label={t.digDeeper(section.title)}
          onClick={dig}
          className="absolute top-[9px] right-2 grid size-[22px] place-items-center rounded-[6px] text-white/50 opacity-0 transition-[opacity,color,background-color] duration-160 group-hover/card:opacity-100 hover:bg-white/5 hover:text-white/90 focus-visible:opacity-100"
        >
          <DigIcon />
        </button>
      )}
    </li>
  );
}

function Stat({ icon, label, children, className }: { icon: ReactNode; label: string; children: ReactNode; className?: string }) {
  return (
    <span className={cn("flex items-center", className)}>
      <span className="text-white/50 [&_svg]:size-3.5">{icon}</span>
      <span className="ml-1.5 text-xs leading-5 text-white/62">{label}</span>
      <b className="ml-1.5 text-[13px] leading-5 font-medium text-white tabular-nums">{children}</b>
    </span>
  );
}

const GlobeIcon = () => (
  <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden>
    <circle cx="7" cy="7" r="5.6" />
    <path d="M1.4 7h11.2" />
    <path d="M7 1.4c1.5 1.6 2.2 3.5 2.2 5.6S8.5 11 7 12.6" />
    <path d="M7 1.4C5.5 3 4.8 4.9 4.8 7s.7 4 2.2 5.6" />
  </svg>
);
const QuoteIcon = () => (
  <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden>
    <path d="M2.5 10.5c0-3 .6-5 2.6-6.5" />
    <path d="M2.5 8h2.4v2.5H2.5" />
    <path d="M7.9 10.5c0-3 .6-5 2.6-6.5" />
    <path d="M7.9 8h2.4v2.5H7.9" />
  </svg>
);
const LinesIcon = () => (
  <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden>
    <path d="M2 3.5h10" />
    <path d="M2 6h10" />
    <path d="M2 8.5h10" />
    <path d="M2 11h6" />
  </svg>
);
const ReportIcon = () => (
  <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden>
    <rect x="2.5" y="1.5" width="9" height="11" rx="2" />
    <path d="M5 5h4M5 7.5h4M5 10h2.5" />
  </svg>
);
const DigIcon = () => (
  <svg viewBox="0 0 13 13" className="size-[13px]" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden>
    <path d="m10.1 10.1 2.6 2.6" />
    <circle cx="6" cy="6" r="5" />
    <path d="M6 4v4M4 6h4" />
  </svg>
);
const StopIcon = () => (
  <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
    <rect x="2.25" y="2.25" width="7.5" height="7.5" rx="1.5" fill="currentColor" />
  </svg>
);

/** One stroke of the comet: a dash of `dash` px that runs past the end of the path and starts over. */
function CometPath({ d, dash, len }: { d: string; dash: number; len: number }) {
  const ref = useRef<SVGPathElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce || typeof el.animate !== "function") return;
    const a = el.animate([{ strokeDashoffset: `${dash}px` }, { strokeDashoffset: `${dash - len * 1.6}px` }], {
      duration: 900,
      easing: "cubic-bezier(0.45, 0, 0.25, 1)",
      iterations: Infinity,
    });
    return () => a.cancel();
  }, [d, dash, len, reduce]);
  return (
    <path
      ref={ref}
      d={d}
      stroke="#4d8dff"
      strokeOpacity={0.22}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeDasharray={`${dash} ${len * 2}`}
      strokeDashoffset={dash}
      className="light:stroke-[#0060e2]"
    />
  );
}

/** Connector from the source being read to the section it feeds: a faint path with a comet running along it. */
function Connector({ y1, y2 }: { y1: number; y2: number }) {
  const dy = y2 - y1;
  const s = dy < 0 ? -1 : 1;
  const r = Math.min(LINK_R, Math.abs(dy) / 2);
  const mx = (LINK_X1 + LINK_X2) / 2;
  const d =
    r < 0.5
      ? `M${LINK_X1} ${y1}H${LINK_X2}`
      : `M${LINK_X1} ${y1}H${mx - r}A${r} ${r} 0 0 ${s > 0 ? 1 : 0} ${mx} ${y1 + s * r}V${y2 - s * r}A${r} ${r} 0 0 ${s > 0 ? 0 : 1} ${mx + r} ${y2}H${LINK_X2}`;
  const len = LINK_X2 - LINK_X1 + Math.abs(dy) - (r < 0.5 ? 0 : (4 - Math.PI) * r);
  const seg = len * 0.075;
  return (
    <g fill="none">
      <path d={d} stroke="#4d8dff" strokeOpacity={0.4} strokeWidth={1.5} className="light:stroke-[#0060e2]" />
      {Array.from({ length: COMET }, (_, i) => (
        <CometPath key={i} d={d} dash={(i + 1) * seg} len={len} />
      ))}
      {[
        [LINK_X1, y1],
        [LINK_X2, y2],
      ].map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r={3} fill="var(--color-surface)" stroke="#4d8dff" strokeWidth={1.5} className="light:stroke-[#0060e2]" />
      ))}
    </g>
  );
}

/**
 * Live progress of a deep-research run: sources being read on the left feed the report
 * sections being written on the right, with running totals underneath.
 */
export function DeepResearchProgress({
  title,
  question,
  icon,
  model,
  sources,
  sections,
  totalSources,
  readCount: readCountProp,
  defaultReadCount,
  onReadCountChange,
  foundCount: foundCountProp,
  defaultFoundCount,
  onFoundCountChange,
  elapsed: elapsedProp,
  defaultElapsed,
  onElapsedChange,
  stopped: stoppedProp,
  defaultStopped = false,
  onStoppedChange,
  activeSource: activeSourceProp,
  defaultActiveSource = null,
  onActiveSourceChange,
  deepSections: deepSectionsProp,
  defaultDeepSections,
  onDeepSectionsChange,
  onDigDeeper,
  autoPlay = true,
  readMs = 1700,
  pauseMs = 384,
  closeMs = 650,
  onStop,
  onComplete,
  labels: labelOverrides,
  className,
  ...rest
}: DeepResearchProgressProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const fit = useFitScale<HTMLElement>(756);
  const uid = useId();
  // `readCount` / `foundCount` / `elapsed` are the starting values while the demo runs and the controlled values when it is off.
  const [read, setRead] = useControllableState<number>({
    value: autoPlay ? undefined : (readCountProp ?? 0),
    defaultValue: defaultReadCount ?? readCountProp ?? 0,
    onChange: onReadCountChange,
  });
  const [foundState, setFound] = useControllableState<number>({
    value: autoPlay ? undefined : foundCountProp,
    defaultValue: defaultFoundCount ?? foundCountProp ?? sources.length,
    onChange: onFoundCountChange,
  });
  const [reading, setReading] = useState(false);
  const [closed, setClosed] = useState(0);
  const [stopped, setStopped] = useControllableState({ value: stoppedProp, defaultValue: defaultStopped, onChange: onStoppedChange });
  const [secs, setSecs] = useControllableState<number>({
    value: autoPlay ? undefined : elapsedProp,
    defaultValue: defaultElapsed ?? elapsedProp ?? 0,
    onChange: onElapsedChange,
  });
  const [active, setActive] = useControllableState<string | null>({
    value: activeSourceProp,
    defaultValue: defaultActiveSource,
    onChange: onActiveSourceChange,
  });
  const [deep, setDeep] = useControllableState<string[]>({
    value: deepSectionsProp,
    defaultValue: defaultDeepSections ?? [],
    onChange: onDeepSectionsChange,
  });
  const [scroll, setScroll] = useState(0);
  const [focusIdx, setFocusIdx] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const [paused, setPaused] = useState(false);
  const stepAt = useRef<number | null>(null);
  const [restart, setRestart] = useState(0);
  const running = autoPlay && !stopped;
  // the demo holds still while keyboard focus is inside, so what is being read does not move under the reader
  const ticking = running && !paused;
  const found = Math.min(sources.length, Math.max(foundState, Math.min(sources.length, read + 1)));

  const primaryCount = (sid: string) => sources.filter((s) => s.feeds[0] === sid).length;
  const primaryRead = (sid: string, upto: number) => sources.slice(0, upto).filter((s) => s.feeds[0] === sid).length;
  // sections that have every primary source read; without autoplay they are closed immediately
  let ready = 0;
  while (ready < sections.length && primaryRead(sections[ready].id, read) >= primaryCount(sections[ready].id)) ready++;
  const done = autoPlay ? Math.min(closed, ready) : ready;
  const finished = done >= sections.length;

  useEffect(() => {
    if (!ticking || finished) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [ticking, finished]);

  useEffect(() => {
    if (!ticking) {
      stepAt.current = null;
      return;
    }
    if (finished) return onComplete?.();
    // each step is timed from when the previous one was due, so render time does not add up along the run
    const from = (stepAt.current ??= performance.now());
    const after = (ms: number, step: () => void) =>
      setTimeout(
        () => {
          stepAt.current = from + ms;
          step();
        },
        Math.max(0, from + ms - performance.now()),
      );
    let t: ReturnType<typeof setTimeout>;
    if (done < ready) t = after(closeMs, () => setClosed(done + 1));
    else if (found < sources.length) t = after(closeMs, () => setFound(sources.length));
    else if (reading)
      t = after(readMs, () => {
        setReading(false);
        setRead((r) => r + 1);
      });
    else if (read < sources.length) t = after(pauseMs, () => setReading(true));
    else return;
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticking, finished, done, ready, reading, read, found, sources.length, readMs, pauseMs, closeMs, restart]);

  const readSources = sources.slice(0, read);
  const words = readSources.reduce((n, s) => n + (s.words ?? 0), 0);
  const citations = readSources.reduce((n, s) => n + (s.citations ?? 0), 0);
  const shownWords = useTween(words);
  const shownCites = useTween(citations, 500);
  const readingIdx = running && reading && read < sources.length ? read : -1;
  const readingPrimary = readingIdx >= 0 ? sections.findIndex((s) => s.id === sources[readingIdx].feeds[0]) : -1;
  const writingIdx = finished || stopped ? -1 : !autoPlay ? done : done < ready ? done : readingPrimary;
  const total = totalSources ?? found;
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const sectionTitle = (id: string) => sections.find((s) => s.id === id)?.title ?? id;
  const listed = sources.slice(0, found);
  const activeIdx = active == null ? -1 : listed.findIndex((s) => s.id === active);
  const stateOf = (i: number) => (i < read ? "read" : i === readingIdx ? "reading" : "queued");
  const status = stopped ? t.researchStopped : readingIdx >= 0 ? t.readingStatus(sources[readingIdx].title) : "";

  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key === "Escape") return setActive(null);
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? listed.length - 1 : step ? Math.min(listed.length - 1, Math.max(0, focusIdx + step)) : -1;
    if (to < 0) return;
    e.preventDefault();
    setFocusIdx(to);
    (listRef.current?.children[to] as HTMLElement | undefined)?.focus();
  };

  return (
    <section
      {...rest}
      ref={fit.ref}
      style={{ ...rest.style, ...fit.style }}
      aria-label={question ? t.region(question) : title}
      onFocus={(e) => {
        rest.onFocus?.(e);
        if ((e.target as HTMLElement).matches?.(":focus-visible")) setPaused(true);
      }}
      onBlur={(e) => {
        rest.onBlur?.(e);
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      className={cn(
        "relative w-[756px] shrink-0 rounded-2xl bg-surface tabular-nums [box-shadow:0_0_0_0.5px_rgba(255,255,255,0.08),0_8px_24px_-8px_rgba(0,0,0,0.6)] light:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.06),0_1px_2px_-1px_rgba(0,0,0,0.06),0_6px_20px_-6px_rgba(0,0,0,0.08)]",
        className,
      )}
    >
      <style href="ui-deep-research-progress-keyframes" precedence="default">
        {
          "@keyframes ui-deep-research-progress-drop{from{opacity:0;transform:translate(-14px,-10px) scale(.6)}}"
        }
      </style>
      <header className="flex items-center pt-3.5 pr-3.5 pl-5">
        {icon ? <span className="grid size-3 place-items-center text-[#4d8dff] light:text-[#0060e2] [&_svg]:size-3">{icon}</span> : <PixelGrid running={running && !finished} />}
        <h3 className="ml-2.5 text-[13px] leading-5 font-medium text-white">{title}</h3>
        {model && (
          <span className="ml-2 flex h-[22px] items-center gap-[5px] rounded-[6px] bg-white/7 pr-[7px] pl-1.5 text-xs leading-5 text-white/62 [&_svg]:size-3">
            {model.icon}
            <span>{model.label}</span>
          </span>
        )}
        {stopped ? (
          <span className="ml-auto text-xs leading-5 text-white/50 light:text-black/60">{t.stopped}</span>
        ) : (
          <>
            <span role="timer" className="ml-auto text-xs leading-5 text-white/50 light:text-black/60">
              {clock}
            </span>
            <button
              type="button"
              disabled={finished}
              onClick={() => {
                setStopped(true);
                onStop?.();
              }}
              className="ml-[8.5px] flex h-7 items-center gap-1.5 rounded-[8px] bg-surface px-2.5 text-[13px] leading-5 text-white/90 ring-card-soft transition-[box-shadow] duration-200 hover:[box-shadow:0_0_0_0.5px_rgba(255,255,255,0.2),0_1px_2px_rgba(0,0,0,0.4)] disabled:opacity-45 light:hover:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.16),0_1px_2px_rgba(0,0,0,0.05)]"
            >
              <StopIcon />
              {t.stop}
            </button>
          </>
        )}
      </header>

      <div className="relative flex gap-9 p-3.5">
        <div className="flex w-[301px] shrink-0 flex-col">
          <div className="flex h-5 items-center justify-between px-1.5 text-xs leading-5 text-white/50 light:text-black/60">
            <span id={`${uid}-sources`}>{t.sources}</span>
            {readingIdx >= 0 && (
              <span className="h-[18px] rounded-[5px] bg-[#4d8dff]/12 px-1.5 text-[11px] leading-[18px] font-medium text-[#8ab4ff] light:bg-[#0060e2]/6 light:text-[#0060e2]">
                {t.reading}
              </span>
            )}
          </div>
          <div className="relative mt-1.5 flex-1">
            <ul
              ref={listRef}
              role="listbox"
              aria-label={t.sources}
              onKeyDown={onListKey}
              onScroll={(e) => setScroll(e.currentTarget.scrollTop)}
              className="absolute inset-0 list-none overflow-y-auto p-0 [scrollbar-width:none]"
            >
              {listed.map((s, i) => {
                const st = stateOf(i);
                return (
                  <li
                    key={s.id}
                    role="option"
                    aria-selected={activeIdx === i}
                    aria-label={`${s.title}, ${s.domain}, ${st === "read" ? t.read : st === "reading" ? t.readingNow : t.queued}`}
                    aria-describedby={activeIdx === i ? `${uid}-card` : undefined}
                    tabIndex={i === Math.min(focusIdx, listed.length - 1) ? 0 : -1}
                    onMouseEnter={() => setActive(s.id)}
                    onMouseLeave={() => setActive((a) => (a === s.id ? null : a))}
                    onFocus={() => {
                      setFocusIdx(i);
                      setActive(s.id);
                    }}
                    onBlur={() => setActive((a) => (a === s.id ? null : a))}
                    onClick={() => setActive(s.id)}
                    className={cn(
                      "flex h-9 cursor-default animate-[ui-in_0.38s_var(--ease-grow)_both] items-center gap-2.5 rounded-[8px] pr-2 pl-1.5 transition-[background-color] duration-200 outline-offset-[-2px] [--in-y:-6px] motion-reduce:animate-none",
                      st === "queued" && "opacity-50",
                      st === "reading" ? "bg-[#4d8dff]/12 light:bg-[#0060e2]/8" : activeIdx === i && "bg-white/5",
                    )}
                  >
                    <SiteTile source={s} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-[13px] leading-[15px] text-white/90", st === "reading" && SHINE)}>{s.title}</span>{" "}
                      <span className="block truncate text-[11.5px] leading-[15px] text-white/50 light:text-black/60">{s.domain}</span>
                    </span>
                    <span className="grid size-3.5 shrink-0 place-items-center">
                      {st === "read" && <Check aria-hidden strokeWidth={3} className="size-2.5 text-[#77d09c] light:text-[#197a45]" />}
                      {st === "reading" && <Spinner />}
                    </span>
                  </li>
                );
              })}
            </ul>
            {activeIdx >= 0 && (
              <SourceCard
                key={listed[activeIdx].id}
                id={`${uid}-card`}
                source={listed[activeIdx]}
                state={stateOf(activeIdx)}
                cited={listed[activeIdx].feeds.map(sectionTitle)}
                top={(activeIdx + 1) * ROW + 6 - scroll}
                t={t}
              />
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex h-5 items-center gap-1.5 pl-1.5 text-xs leading-5 text-white/50 light:text-black/60">
            <span className="[&_svg]:size-3.5">
              <ReportIcon />
            </span>
            <span>{t.report}</span>
          </div>
          <ol className="mt-1.5 flex list-none flex-col p-0" style={{ gap: CARD_GAP }}>
            {sections.map((sec, j) => {
              const feeding = readSources.filter((s) => s.feeds.includes(sec.id));
              const status = j < done ? "done" : j === writingIdx ? "writing" : "waiting";
              const asked = deep.includes(sec.id);
              const queuedFeeder = listed.some((s, i) => i >= read && i !== readingIdx && s.feeds.includes(sec.id));
              return (
                <SectionCard
                  key={sec.id}
                  n={j + 1}
                  section={sec}
                  status={status}
                  words={readSources.filter((s) => s.feeds[0] === sec.id).reduce((n, s) => n + (s.words ?? 0), 0)}
                  icons={feeding.slice(-3)}
                  extra={Math.max(0, feeding.length - 3)}
                  dig={
                    !stopped && !finished && status !== "done" && !asked && queuedFeeder
                      ? (e) => {
                          // the button goes away: keyboard focus moves to its card
                          if (e.currentTarget.matches(":focus-visible")) e.currentTarget.closest("li")?.focus();
                          setDeep((d) => (d.includes(sec.id) ? d : [...d, sec.id]));
                          onDigDeeper?.(sec.id, sec);
                          stepAt.current = null;
                          setRestart((n) => n + 1);
                        }
                      : undefined
                  }
                  t={t}
                />
              );
            })}
          </ol>
        </div>

        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
          {readingIdx >= 0 && readingPrimary >= 0 && (
            <Connector y1={LIST_TOP + readingIdx * ROW + ROW / 2 - scroll} y2={LIST_TOP + readingPrimary * (CARD + CARD_GAP) + 22} />
          )}
        </svg>
      </div>

      <footer className="flex h-[52px] items-center border-t border-white/8 pr-3.5 pl-[18px]">
        <Stat icon={<GlobeIcon />} label={t.sources}>
          {read}
          <i className="font-normal text-white/50 light:text-black/60 not-italic"> / {total}</i>
        </Stat>
        <Stat icon={<QuoteIcon />} label={t.citations} className="ml-[18px]">
          {shownCites}
        </Stat>
        <Stat icon={<LinesIcon />} label={t.words} className="ml-[18px]">
          {shownWords}
        </Stat>
        <span className="ml-auto flex items-center">
          <svg viewBox="0 0 16 16" className="size-4 text-white/62" fill="none" aria-hidden>
            <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity={0.25} strokeWidth="2" />
            <circle
              cx="8"
              cy="8"
              r="6"
              stroke="#4d8dff"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={`${(done / Math.max(1, sections.length)) * 37.7} 37.7`}
              transform="rotate(-90 8 8)"
              className="transition-[stroke-dasharray] duration-600 ease-grow light:stroke-[#0060e2]"
            />
          </svg>
          <b className="ml-1.5 text-[13px] leading-5 font-medium text-white tabular-nums">
            {done}/{sections.length}
          </b>
          <span className="ml-1.5 text-xs leading-5 text-white/62">{t.sections}</span>
        </span>
      </footer>
      <span role="status" className="sr-only top-0 left-0 m-0 text-[13px] leading-5 text-white/62">
        {status}
      </span>
    </section>
  );
}
