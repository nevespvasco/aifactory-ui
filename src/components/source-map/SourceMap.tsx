import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export type SourceMapTone = "blue" | "purple" | "teal" | "orange" | "pink";

/** Plain text, or a passage of the input that a field was extracted from. */
export type SourceMapSegment = string | { text: string; /** Id of the field this passage feeds. */ field: string };

export interface SourceMapDocument {
  /** Subject line ("Invoice INV-20418 – November retainer"). */
  subject: string;
  /** Meta line under the subject ("billing@northwind.example · Nov 30"). */
  meta?: string;
  /** Paragraphs; `\n` inside text breaks the line. */
  paragraphs: SourceMapSegment[][];
}

export interface SourceMapField {
  /** Stable id, referenced by document segments. */
  id: string;
  /** Field name shown in the chip ("invoice_no"). */
  name: string;
  /** Declared type ("string", "number", "date"). */
  type: string;
  /** Extracted value. Omit when the field could not be filled. */
  value?: string;
  /** Render the value in the monospace face (ids, numbers, dates). */
  mono?: boolean;
  /** Where the value came from: the input document, another source, or nowhere. */
  origin: "input" | "external" | "missing";
  /** Origin pill label for `external` / `missing` ("Books", "Not in input"). Input fields use the source name. */
  originLabel?: string;
  /** Origin pill icon for `external` fields. */
  originIcon?: ReactNode;
  /** Link colour for fields found in the input. */
  tone?: SourceMapTone;
}

export interface SourceMapProps {
  /** Input source card header. */
  source: {
    /** "Gmail". */ name: string;
    /** Subtitle ("Input"). Also labels origin pills of input fields. */ description: string;
    /** Brand mark, shown in the header and in origin pills. */ icon?: ReactNode;
  };
  /** The input document. */
  document: SourceMapDocument;
  /** Extractor card header. */
  extractor: { /** "Field extractor". */ title: string; /** "Typed output". */ description: string };
  /** Output schema, in extraction order. */
  fields: SourceMapField[];
  /** Plays the extraction field by field on mount. */
  autoPlay?: boolean;
  /** Fields resolved when not auto-playing. Defaults to all. */
  revealed?: number;
  /** Delay before the first field, in ms. */
  startDelayMs?: number;
  /** Time between fields, in ms. */
  stepMs?: number;
  /** Badge while extracting. */
  readingLabel?: string;
  /** Badge once done, from the count of fields found in the input. */
  doneLabel?: (found: number, total: number) => string;
  /** Controlled paused state of the input. */
  paused?: boolean;
  /** Pause toggle in the source header; also halts auto-play. */
  onPausedChange?: (paused: boolean) => void;
  /** A field row was activated. */
  onFieldClick?: (field: SourceMapField) => void;
  className?: string;
}

const tones: Record<SourceMapTone, { chip: string; mark: string; stroke: string }> = {
  blue: { chip: "bg-[#183147] text-[#68abe0]", mark: "bg-[#68abe0]/[0.14] text-[#e3eef2]", stroke: "#3f86c4" },
  purple: { chip: "bg-[#352846] text-[#b88ce1]", mark: "bg-[#b88ce1]/[0.14] text-[#f0e2f9]", stroke: "#9670c0" },
  teal: { chip: "bg-[#1d363a] text-[#6fc0b7]", mark: "bg-[#6fc0b7]/[0.13] text-[#e0f0f0]", stroke: "#3f9a90" },
  orange: { chip: "bg-[#423026] text-[#e8af84]", mark: "bg-[#e8af84]/[0.14] text-[#f6e6d8]", stroke: "#c88a58" },
  pink: { chip: "bg-[#43233a] text-[#d88ab1]", mark: "bg-[#d88ab1]/[0.14] text-[#f1e4ed]", stroke: "#c0628f" },
};
const toneOrder: SourceMapTone[] = ["blue", "purple", "teal", "orange", "pink"];

type Link = { id: string; x1: number; y1: number; x2: number; y2: number };

/** 3x3 dot matrix: flickers while reading, settles into a smile when done. */
function ExtractorMark({ done, reduced }: { done: boolean; reduced: boolean }) {
  const smile = [3, 5, 6, 7, 8];
  return (
    <span className="grid grid-cols-3 gap-[0.125rem]" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <motion.span
          key={i}
          className="size-[0.1875rem] rounded-[1px] bg-accent"
          animate={
            done
              ? { opacity: smile.includes(i) ? 1 : 0 }
              : reduced
                ? { opacity: 0.8 }
                : { opacity: [1, 0.3, 0.9, 0.35, 1] }
          }
          transition={
            done || reduced
              ? { duration: 0.2 }
              : { duration: 1.6, repeat: Infinity, ease: "easeInOut", delay: ((i * 7) % 9) * 0.11 }
          }
        />
      ))}
    </span>
  );
}

const headerIcon = "flex size-[1.8125rem] shrink-0 items-center justify-center rounded-lg border border-line bg-[#1c1c1e]";

/** Extraction map: an input document whose passages are linked to the typed output fields an extractor fills one by one, so each value shows where it was read from. */
export function SourceMap({
  source,
  document: doc,
  extractor,
  fields,
  autoPlay = false,
  revealed: revealedProp,
  startDelayMs = 900,
  stepMs = 600,
  readingLabel = "Reading…",
  doneLabel = (found, total) => `${found}/${total} from input`,
  paused: pausedProp,
  onPausedChange,
  onFieldClick,
  className,
}: SourceMapProps) {
  const reduced = !!useReducedMotion();
  const [pausedState, setPausedState] = useState(false);
  const paused = pausedProp ?? pausedState;
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!autoPlay || paused || step >= fields.length) return;
    const t = setTimeout(() => setStep((s) => s + 1), reduced ? 0 : step === 0 ? startDelayMs : stepMs);
    return () => clearTimeout(t);
  }, [autoPlay, paused, step, fields.length, startDelayMs, stepMs, reduced]);

  const revealed = autoPlay ? step : Math.min(revealedProp ?? fields.length, fields.length);
  const done = revealed >= fields.length;
  const found = fields.filter((f) => f.origin === "input").length;
  const lag = reduced ? 0 : 0.3;

  const toneOf = (f: SourceMapField, i: number) =>
    f.tone ?? toneOrder[fields.filter((g, j) => j < i && g.origin === "input").length % toneOrder.length];
  const indexOf = new Map(fields.map((f, i) => [f.id, i]));

  // Geometry of the links, measured from the DOM.
  // Design width: 23.375 + 4.5 + 20.5 rem. Narrower parents shrink the whole map with CSS zoom.
  const fit = useFitScale<HTMLDivElement>(774);
  const rootRef = fit.ref;
  const k = fit.scale;
  const leftCardRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const marks = useRef(new Map<string, HTMLElement>());
  const rows = useRef(new Map<string, HTMLElement>());
  const [links, setLinks] = useState<Link[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const measure = useCallback(() => {
    const root = rootRef.current, left = leftCardRef.current, panel = panelRef.current;
    if (!root || !left || !panel) return;
    const r = root.getBoundingClientRect();
    const x1 = (left.getBoundingClientRect().right - r.left) / k - 0.5;
    const x2 = (panel.getBoundingClientRect().left - r.left) / k + 0.5;
    const next: Link[] = [];
    for (const f of fields) {
      if (f.origin !== "input") continue;
      const m = marks.current.get(f.id), row = rows.current.get(f.id);
      if (!m || !row) continue;
      const mr = m.getBoundingClientRect(), rr = row.getBoundingClientRect();
      next.push({ id: f.id, x1, y1: ((mr.top + mr.bottom) / 2 - r.top) / k, x2, y2: ((rr.top + rr.bottom) / 2 - r.top) / k });
    }
    setSize({ w: r.width / k, h: r.height / k });
    setLinks(next);
  }, [fields, k]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (rootRef.current) ro.observe(rootRef.current);
    void globalThis.document?.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  const togglePause = () => {
    const next = !paused;
    if (pausedProp === undefined) setPausedState(next);
    onPausedChange?.(next);
  };

  return (
    <motion.div
      ref={rootRef}
      className={cn("relative flex items-center gap-[4.5rem]", className)}
      style={fit.style}
      initial={reduced ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Source */}
      <section
        ref={leftCardRef}
        aria-label={`${source.name} ${source.description}`}
        className="w-[23.375rem] shrink-0 rounded-xl border border-line bg-canvas p-1.5 shadow-card"
      >
        <header className="flex items-center gap-2.5 px-1.5 pt-1.5 pb-[0.6875rem]">
          <span className={headerIcon}>{source.icon}</span>
          <div className="min-w-0 flex-1 leading-[0.9375rem]">
            <p className="text-[0.8125rem] font-medium text-fg">{source.name}</p>
            <p className="text-[0.75rem] text-muted">{source.description}</p>
          </div>
          <button
            type="button"
            onClick={togglePause}
            aria-label={paused ? `Resume ${source.name}` : `Pause ${source.name}`}
            aria-pressed={paused}
            className="flex size-6 items-center justify-center rounded-md text-muted transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg disabled:opacity-45"
          >
            {paused ? (
              <Play className="size-3 fill-current" strokeWidth={0} />
            ) : (
              <Pause className="size-3 fill-current" strokeWidth={0} />
            )}
          </button>
        </header>
        <article className="rounded-[0.625rem] border border-line bg-[#212123] px-[0.8125rem] pt-2.5 pb-3 text-[0.75rem] leading-5">
          <h3 className="text-[0.78125rem] font-medium text-fg">{doc.subject}</h3>
          {doc.meta && <p className="text-[0.6875rem] leading-[0.9375rem] text-muted">{doc.meta}</p>}
          <div className="mt-2.5 space-y-5 text-[#adadaf]">
            {doc.paragraphs.map((para, p) => (
              <p key={p} className="whitespace-pre-line">
                {para.map((seg, s) => {
                  if (typeof seg === "string") return <Fragment key={s}>{seg}</Fragment>;
                  const i = indexOf.get(seg.field) ?? -1;
                  const f = fields[i];
                  const on = i >= 0 && i < revealed && f.origin === "input";
                  return (
                    <mark
                      key={s}
                      ref={(el) => {
                        if (el) marks.current.set(seg.field, el);
                        else marks.current.delete(seg.field);
                      }}
                      className={cn(
                        "box-decoration-clone rounded-[0.25rem] bg-transparent px-[0.125rem] -mx-[0.125rem] text-inherit transition-colors duration-300 ease-out-quint",
                        on && tones[toneOf(f, i)].mark,
                      )}
                    >
                      {seg.text}
                    </mark>
                  );
                })}
              </p>
            ))}
          </div>
        </article>
      </section>

      {/* Extractor */}
      <section
        aria-label={extractor.title}
        aria-busy={!done}
        className="w-[20.5rem] shrink-0 rounded-xl border border-line bg-[#1c1c1e] p-1.5 shadow-card"
      >
        <header className="flex items-center gap-2.5 px-1.5 pt-1.5 pb-3">
          <span className={headerIcon}>
            <ExtractorMark done={done} reduced={reduced} />
          </span>
          <div className="min-w-0 flex-1 leading-[0.9375rem]">
            <p className="text-[0.8125rem] font-medium text-fg">{extractor.title}</p>
            <p className="text-[0.75rem] text-muted">{extractor.description}</p>
          </div>
          <span role="status" className="flex">
            <motion.span
              key={done ? "done" : "reading"}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2, delay: done ? lag : 0 }}
              className={cn(
                "inline-flex h-[1.125rem] items-center rounded-md px-1.5 text-[0.71875rem] whitespace-nowrap",
                done ? "bg-info-bg text-[#5faee9]" : "bg-raised text-muted",
              )}
            >
              {done ? doneLabel(found, fields.length) : readingLabel}
            </motion.span>
          </span>
        </header>
        <div ref={panelRef} className="rounded-[0.625rem] border border-line bg-overlay py-px">
          <ul>
            {fields.map((f, i) => {
              const on = i < revealed;
              const tone = f.origin === "input" ? tones[toneOf(f, i)] : null;
              const delay = f.origin === "input" ? lag : lag / 2;
              const row = (
                <>
                  <span
                    className={cn(
                      "inline-flex h-5 items-center rounded-sm px-1.5 font-mono text-[0.6875rem] transition-colors duration-200",
                      on && tone ? tone.chip : "bg-[#333335] text-[#909092]",
                    )}
                    style={{ transitionDelay: on ? `${delay * 1000}ms` : "0ms" }}
                  >
                    {f.name}
                  </span>
                  <span className="ml-1.5 font-mono text-[0.65625rem] text-[#666668]">{f.type}</span>
                  <span className="ml-auto flex items-center justify-end">
                    {!on ? (
                        <span
                          aria-hidden
                          className="mr-1.5 h-[0.4375rem] w-16 animate-shimmer rounded-full bg-[linear-gradient(90deg,#2c2c2f_0%,#2c2c2f_35%,#3a3a3d_50%,#2c2c2f_65%,#2c2c2f_100%)] bg-[length:200%_100%]"
                        />
                      ) : (
                        <motion.span
                          className="flex items-center gap-1.5"
                          initial={reduced ? false : { opacity: 0, filter: "blur(4px)" }}
                          animate={{ opacity: 1, filter: "blur(0px)" }}
                          transition={{ duration: 0.25, delay, ease: [0.22, 1, 0.36, 1] }}
                        >
                          {f.value && (
                            <span className={cn("text-[0.75rem] font-medium text-fg", f.mono && "font-mono text-[0.78125rem]")}>
                              {f.value}
                            </span>
                          )}
                          {f.origin === "missing" ? (
                            <span className="mr-1.5 inline-flex h-5 items-center rounded-sm border border-line-strong px-1.5 text-[0.6875rem] text-[#878789]">
                              {f.originLabel ?? "Not found"}
                            </span>
                          ) : (
                            <span
                              className={cn(
                                "inline-flex h-5 w-[4.5rem] items-center gap-1 rounded-sm border px-[0.3125rem] text-[0.6875rem] text-[#878789]",
                                f.origin === "external" ? "border-dashed border-[#4a4a4e]" : "border-line-strong",
                              )}
                            >
                              <span className="flex size-3 shrink-0 items-center justify-center [&_svg]:size-3">
                                {f.origin === "external" ? f.originIcon : source.icon}
                              </span>
                              {f.origin === "external" ? f.originLabel : source.description}
                            </span>
                          )}
                        </motion.span>
                      )}
                  </span>
                </>
              );
              const rowClass = "flex h-9 w-full items-center pr-[0.6875rem] pl-[0.6875rem] text-left";
              return (
                <li
                  key={f.id}
                  ref={(el) => {
                    if (el) rows.current.set(f.id, el);
                    else rows.current.delete(f.id);
                  }}
                >
                  {onFieldClick ? (
                    <button
                      type="button"
                      onClick={() => onFieldClick(f)}
                      className={cn(rowClass, "rounded-[0.5625rem] transition-colors duration-150 ease-out-quint hover:bg-hover/60")}
                    >
                      {row}
                    </button>
                  ) : (
                    <div className={rowClass}>{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Links */}
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-visible"
        width={size.w}
        height={size.h}
      >
        {links.map((l) => {
          const i = indexOf.get(l.id) ?? 0;
          const on = i < revealed;
          const stroke = tones[toneOf(fields[i], i)].stroke;
          const dx = (l.x2 - l.x1) / 2;
          const d = `M${l.x1} ${l.y1} C${l.x1 + dx} ${l.y1}, ${l.x2 - dx} ${l.y2}, ${l.x2} ${l.y2}`;
          return (
            <g key={l.id}>
              <motion.path
                d={d}
                fill="none"
                stroke={stroke}
                strokeWidth={1.25}
                strokeLinecap="round"
                initial={false}
                animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
                transition={{
                  pathLength: { duration: reduced ? 0 : 0.35, ease: [0.65, 0, 0.35, 1] },
                  opacity: { duration: reduced ? 0 : 0.1 },
                }}
              />
              <motion.circle
                cx={l.x1}
                cy={l.y1}
                r={3}
                fill="#212123"
                stroke={stroke}
                strokeWidth={1.25}
                initial={false}
                animate={{ opacity: on ? 1 : 0 }}
                transition={{ duration: reduced ? 0 : 0.15 }}
              />
              <motion.circle
                cx={l.x2}
                cy={l.y2}
                r={3}
                fill="#232325"
                stroke={stroke}
                strokeWidth={1.25}
                initial={false}
                animate={{ opacity: on ? 1 : 0 }}
                transition={{ duration: reduced ? 0 : 0.15, delay: on ? lag : 0 }}
              />
            </g>
          );
        })}
      </svg>
    </motion.div>
  );
}
