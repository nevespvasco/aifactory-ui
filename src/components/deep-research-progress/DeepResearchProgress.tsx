import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, FileText, Globe, Quote, Square, Text } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export interface ResearchSource {
  id: string;
  title: string;
  domain: string;
  /** Site glyph (brand marks are passed in). */
  icon?: ReactNode;
  /** Section ids this source is cited in; the first one receives its words. */
  feeds: string[];
  /** Words the source contributes to its first section. */
  words?: number;
  /** Citations it adds. */
  citations?: number;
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
  /** Stop button once the run was stopped. */
  stopped: string;
  /** Heading of the source list and label of the sources total. */
  sources: string;
  /** Badge on the source being read. */
  reading: string;
  /** Accessible name of the check on a source that was read. */
  read: string;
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
  /** Accessible name of the sections progress bar. */
  sectionsWritten: string;
  /** Word after the "done/total" sections count. */
  sections: string;
}

export interface DeepResearchProgressProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Agent name. */
  title: string;
  /** Glyph before the name. */
  icon?: ReactNode;
  /** Model chip. */
  model?: { label: string; icon?: ReactNode };
  /** Sources in reading order (grouped by the section they feed first). */
  sources: ResearchSource[];
  /** Report sections in writing order. */
  sections: ResearchSection[];
  /** Total sources found, if more than listed. */
  totalSources?: number;
  /** Number of sources already read. Controlled while `autoPlay` is off; with `autoPlay` it is the starting value. */
  readCount?: number;
  /** Sources already read at mount when uncontrolled (overrides `readCount` as the starting value). */
  defaultReadCount?: number;
  /** Called with the number of sources read whenever it changes (also during the demo). */
  onReadCountChange?: (readCount: number) => void;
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
  /** Run the read → write simulation. Only runs while the item is not stopped; it never calls `onStop`. */
  autoPlay?: boolean;
  /** Time spent reading one source, ms. */
  readMs?: number;
  /** Pause between sources / before a section is closed, ms. */
  pauseMs?: number;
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
  report: "Report",
  writing: "Writing…",
  waitingForSources: "Waiting for sources",
  wordCount: (n) => `${n} words`,
  citations: "Citations",
  words: "Words",
  sectionsWritten: "Sections written",
  sections: "sections",
};

const ROW = 36;
const CARD = 61;
const CARD_GAP = 6;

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

const Spinner = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn("size-3 animate-spin rounded-full border-[1.5px] border-accent/30 border-l-accent", className)} />
);

const SiteIcon = ({ children, size = 24, className }: { children: ReactNode; size?: number; className?: string }) => (
  <span
    className={cn("grid shrink-0 place-items-center overflow-hidden bg-white text-black transition-opacity duration-300 [&_svg]:size-full", className)}
    style={{ width: size, height: size, borderRadius: size / 4 }}
  >
    {children}
  </span>
);

function Stat({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-subtle [&_svg]:size-3.5">{icon}</span>
      <span className="text-muted">{label}</span>
      <span className="ml-0.5 font-medium text-fg tabular-nums">{children}</span>
    </span>
  );
}

function SectionCard({
  n,
  section,
  status,
  words,
  icons,
  extra,
  t,
}: {
  n: number;
  section: ResearchSection;
  status: "waiting" | "writing" | "done";
  words: number;
  icons: ReactNode[];
  extra: number;
  t: DeepResearchProgressLabels;
}) {
  const shown = useTween(words);
  return (
    <li
      aria-current={status === "writing" ? "step" : undefined}
      className={cn(
        "flex gap-2.5 rounded-xl border px-[0.6875rem] pt-[0.5625rem] transition-[border-color,background-color,box-shadow] duration-300",
        status === "writing" ? "border-[#2c426b] bg-[#1c2230]/60" : "border-line",
      )}
      style={{ height: CARD }}
    >
      <span className="mt-0.5 grid size-4 shrink-0 place-items-center">
        {status === "done" ? (
          <motion.span
            initial={{ scale: 0.4 }}
            animate={{ scale: 1 }}
            className="grid size-4 place-items-center rounded-full bg-[#2a5240] text-success"
          >
            <Check className="size-2.5" strokeWidth={3} />
          </motion.span>
        ) : status === "writing" ? (
          <Spinner />
        ) : (
          <span aria-hidden className="size-3 rounded-full border-[1.5px] border-dashed border-subtle" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5 text-[0.8125rem] leading-5">
          <span className="text-subtle tabular-nums">{n}</span>
          <span className={cn("truncate font-medium", status === "waiting" ? "text-fg-soft" : "text-fg")}>{section.title}</span>
          {words > 0 && <span className="ml-auto text-[0.78125rem] whitespace-nowrap text-muted tabular-nums">{t.wordCount(shown)}</span>}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className={cn("truncate text-[0.78125rem] leading-[1.375rem]", status === "waiting" ? "text-subtle" : "text-muted")}>
            {status === "done" ? section.summary : status === "writing" ? t.writing : t.waitingForSources}
          </p>
          {icons.length > 0 && (
            <span className={cn("flex shrink-0 items-center", status === "waiting" && "opacity-60")}>
              <span className="flex -space-x-1.5">
                {icons.map((ic, i) => (
                  <motion.span
                    key={i}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="rounded-[0.3125rem] ring-2 ring-surface"
                  >
                    <SiteIcon size={18}>{ic}</SiteIcon>
                  </motion.span>
                ))}
              </span>
              {extra > 0 && <span className="ml-1.5 text-xs text-muted">+{extra}</span>}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * Live progress of a deep-research run: sources being read on the left feed the report
 * sections being written on the right, with running totals underneath.
 */
export function DeepResearchProgress({
  title,
  icon,
  model,
  sources,
  sections,
  totalSources,
  readCount: readCountProp,
  defaultReadCount,
  onReadCountChange,
  elapsed: elapsedProp,
  defaultElapsed,
  onElapsedChange,
  stopped: stoppedProp,
  defaultStopped = false,
  onStoppedChange,
  autoPlay = true,
  readMs = 1400,
  pauseMs = 700,
  onStop,
  onComplete,
  labels: labelOverrides,
  className,
  ...rest
}: DeepResearchProgressProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const fit = useFitScale<HTMLElement>(756);
  const uid = useId();
  const sourcesId = `${uid}-sources`;
  const reportId = `${uid}-report`;
  const reduce = useReducedMotion();
  // `readCount` / `elapsed` are the starting values while the demo runs and the controlled values when it is off.
  const [read, setRead] = useControllableState<number>({
    value: autoPlay ? undefined : (readCountProp ?? 0),
    defaultValue: defaultReadCount ?? readCountProp ?? 0,
    onChange: onReadCountChange,
  });
  const [reading, setReading] = useState(false);
  const [closed, setClosed] = useState(0);
  const [stopped, setStopped] = useControllableState({ value: stoppedProp, defaultValue: defaultStopped, onChange: onStoppedChange });
  const [secs, setSecs] = useControllableState<number>({
    value: autoPlay ? undefined : elapsedProp,
    defaultValue: defaultElapsed ?? elapsedProp ?? 0,
    onChange: onElapsedChange,
  });
  const running = autoPlay && !stopped;

  const primaryCount = (sid: string) => sources.filter((s) => s.feeds[0] === sid).length;
  const primaryRead = (sid: string, upto: number) => sources.slice(0, upto).filter((s) => s.feeds[0] === sid).length;
  // sections that have every primary source read; without autoplay they are closed immediately
  let ready = 0;
  while (ready < sections.length && primaryRead(sections[ready].id, read) >= primaryCount(sections[ready].id)) ready++;
  const done = autoPlay ? Math.min(closed, ready) : ready;
  const finished = done >= sections.length;

  useEffect(() => {
    if (!running || finished) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running, finished]);

  useEffect(() => {
    if (!running) return;
    if (finished) return onComplete?.();
    let t: ReturnType<typeof setTimeout>;
    if (done < ready) t = setTimeout(() => setClosed(done + 1), pauseMs * 1.4);
    else if (reading)
      t = setTimeout(() => {
        setReading(false);
        setRead((r) => r + 1);
      }, readMs);
    else if (read < sources.length) t = setTimeout(() => setReading(true), pauseMs);
    else return;
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, finished, done, ready, reading, read, sources.length, readMs, pauseMs]);

  const readSources = sources.slice(0, read);
  const words = readSources.reduce((n, s) => n + (s.words ?? 0), 0);
  const citations = readSources.reduce((n, s) => n + (s.citations ?? 0), 0);
  const shownWords = useTween(words);
  const shownCites = useTween(citations, 500);
  const readingIdx = reading && read < sources.length ? read : -1;
  const writingIdx = finished ? -1 : done;
  const total = totalSources ?? sources.length;
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  // connector between the source being read and the section being written
  let link: string | null = null;
  let linkEnds: [number, number, number, number] | null = null;
  if (readingIdx >= 0 && writingIdx >= 0) {
    const y1 = readingIdx * ROW + ROW / 2;
    const y2 = writingIdx * (CARD + CARD_GAP) + 19;
    const x1 = 308;
    const x2 = 337;
    const mx = 322;
    const s = y2 > y1 ? 1 : -1;
    const r = Math.min(6, Math.abs(y2 - y1) / 2);
    link = r < 1 ? `M${x1} ${y1}H${x2}` : `M${x1} ${y1}H${mx - r}Q${mx} ${y1} ${mx} ${y1 + s * r}V${y2 - s * r}Q${mx} ${y2} ${mx + r} ${y2}H${x2}`;
    linkEnds = [x1, y1, x2, y2];
  }

  return (
    <section {...rest} ref={fit.ref} style={{ ...rest.style, ...fit.style }} aria-label={title} className={cn("w-[47.25rem] shrink-0 rounded-2xl border border-line bg-surface shadow-card", className)}>
      <header className="flex h-14 items-center gap-2 pr-[0.8125rem] pl-5">
        {icon && <span className="grid size-3 place-items-center text-accent [&_svg]:size-3">{icon}</span>}
        <h3 className="ml-0.5 text-[0.84375rem] font-medium text-fg">{title}</h3>
        {model && (
          <span className="flex h-[1.375rem] items-center gap-1.5 rounded-sm bg-raised px-1.5 text-[0.78125rem] text-muted [&_svg]:size-3">
            {model.icon}
            {model.label}
          </span>
        )}
        <span role="timer" className="ml-auto text-[0.78125rem] text-subtle tabular-nums">
          {clock}
        </span>
        <button
          type="button"
          disabled={stopped || finished}
          onClick={() => {
            setStopped(true);
            onStop?.();
          }}
          className="ml-1.5 flex h-7 items-center gap-2 rounded-md bg-surface px-3 text-[0.84375rem] font-medium text-fg shadow-button transition-[background-color,transform,opacity] duration-150 hover:bg-raised active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
        >
          <Square className="size-2 fill-current" strokeWidth={0} aria-hidden />
          {stopped ? t.stopped : t.stop}
        </button>
      </header>

      <div className="relative flex gap-9 pr-[0.8125rem] pb-[0.875rem] pl-[0.8125rem]">
        <div className="w-[18.8125rem] shrink-0">
          <div className="flex h-[1.625rem] items-start justify-between pr-1.5 pl-[0.4375rem] text-[0.78125rem] text-muted">
            <span id={sourcesId}>{t.sources}</span>
            {readingIdx >= 0 && (
              <motion.span
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-0.5 rounded-xs bg-info-bg px-1.5 text-[0.6875rem] leading-4 font-medium text-info"
              >
                {t.reading}
              </motion.span>
            )}
          </div>
          <ul aria-labelledby={sourcesId} className="list-none p-0">
            {sources.map((s, i) => {
              const st = i < read ? "read" : i === readingIdx ? "reading" : "queued";
              return (
                <motion.li
                  key={s.id}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.4 }}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md pr-3.5 pl-1.5 transition-colors duration-300",
                    st === "reading" && "bg-[#1f2a42]",
                  )}
                  style={{ height: ROW }}
                >
                  <SiteIcon className={st === "queued" ? "opacity-50" : undefined}>{s.icon}</SiteIcon>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-[0.8125rem] leading-[0.9375rem] transition-colors duration-300", st === "queued" ? "text-muted" : "text-fg")}>{s.title}</span>
                    <span className={cn("block truncate text-xs leading-[0.9375rem] transition-colors duration-300", st === "queued" ? "text-subtle" : "text-muted")}>{s.domain}</span>
                  </span>
                  {st === "read" && (
                    <motion.span initial={reduce ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                      <Check className="size-3 text-success" strokeWidth={2.25} aria-label={t.read} />
                    </motion.span>
                  )}
                  {st === "reading" && <Spinner />}
                </motion.li>
              );
            })}
          </ul>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex h-[1.625rem] items-start gap-1.5 pl-1.5 text-[0.78125rem] text-muted">
            <FileText className="mt-[0.1875rem] size-3.5 text-subtle" strokeWidth={1.5} aria-hidden />
            <span id={reportId}>{t.report}</span>
          </div>
          <ol aria-labelledby={reportId} className="flex list-none flex-col p-0" style={{ gap: CARD_GAP }}>
            {sections.map((sec, j) => {
              const feeding = readSources.filter((s) => s.feeds.includes(sec.id));
              return (
                <SectionCard
                  key={sec.id}
                  n={j + 1}
                  section={sec}
                  status={j < done ? "done" : j === writingIdx ? "writing" : "waiting"}
                  words={readSources.filter((s) => s.feeds[0] === sec.id).reduce((n, s) => n + (s.words ?? 0), 0)}
                  icons={feeding.slice(-3).map((s) => s.icon)}
                  extra={Math.max(0, feeding.length - 3)}
                  t={t}
                />
              );
            })}
          </ol>
        </div>

        {link && linkEnds && (
          <svg aria-hidden className="pointer-events-none absolute top-[1.625rem] left-[0.8125rem] overflow-visible" width="1" height="1" fill="none">
            <motion.path
              d={link}
              stroke="#4a7fd4"
              strokeWidth={1.5}
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.4 }}
            />
            <circle cx={linkEnds[0]} cy={linkEnds[1]} r={2.75} fill="#1b1b1d" stroke="#4a7fd4" strokeWidth={1.5} />
            <circle cx={linkEnds[2]} cy={linkEnds[3]} r={2.75} fill="#1b1b1d" stroke="#4a7fd4" strokeWidth={1.5} />
          </svg>
        )}
      </div>

      <footer className="flex h-[3.25rem] items-center gap-[1.125rem] border-t border-line pr-[0.875rem] pl-[1.125rem] text-[0.78125rem]" aria-live="off">
        <Stat icon={<Globe strokeWidth={1.5} />} label={t.sources}>
          {read} <span className="font-normal text-subtle">/ {total}</span>
        </Stat>
        <Stat icon={<Quote strokeWidth={1.5} />} label={t.citations}>
          {shownCites}
        </Stat>
        <Stat icon={<Text strokeWidth={1.5} />} label={t.words}>
          {shownWords}
        </Stat>
        <span
          className="ml-auto flex items-center gap-2"
          role="progressbar"
          aria-label={t.sectionsWritten}
          aria-valuemin={0}
          aria-valuemax={sections.length}
          aria-valuenow={done}
        >
          <svg viewBox="0 0 16 16" className={cn("size-3.5", running && !finished && "animate-spin-slow")} fill="none" aria-hidden>
            <circle cx="8" cy="8" r="6" stroke="rgb(255 255 255 / 0.1)" strokeWidth="2" />
            <circle
              cx="8"
              cy="8"
              r="6"
              stroke="var(--color-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0.2, done / Math.max(1, sections.length)) * 37.7} 37.7`}
              transform="rotate(-90 8 8)"
            />
          </svg>
          <span className="font-medium text-fg tabular-nums">
            {done}/{sections.length}
          </span>
          <span className="text-muted">{t.sections}</span>
        </span>
      </footer>
    </section>
  );
}
