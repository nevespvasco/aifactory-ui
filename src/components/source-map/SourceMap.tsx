import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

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

/** One input with its output schema: a page of the document pager. */
export interface SourceMapInput {
  /** Input source card header. */
  source: SourceMapProps["source"];
  /** The input document. */
  document: SourceMapDocument;
  /** Output schema, in extraction order. */
  fields: SourceMapField[];
}

export interface SourceMapLabels {
  pause: string;
  resume: string;
  /** Pager button that shows the previous input. */
  previousDocument: string;
  /** Pager button that shows the next input. */
  nextDocument: string;
  /** Pager position: "1 / 3". */
  documentPosition: (index: number, total: number) => string;
  /** Accessible name of the output list. */
  fields: string;
  /** Accessible name of a field row: "vendor: Northwind Studio, from the input". */
  field: (field: SourceMapField, resolved: boolean, source: string) => string;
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
  /** More inputs to page through while paused; the first page is `source`, `document` and `fields`. */
  documents?: SourceMapInput[];
  /** Controlled page of the document pager (0 = the input given by `source`, `document` and `fields`). */
  documentIndex?: number;
  /** Initial page when uncontrolled. */
  defaultDocumentIndex?: number;
  /** The pager moved to another input. */
  onDocumentIndexChange?: (index: number) => void;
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
  /** Initial paused state when uncontrolled. */
  defaultPaused?: boolean;
  /** Translatable strings (accessible names). */
  labels?: Partial<SourceMapLabels>;
  /** Pause toggle in the source header; also halts auto-play. */
  onPausedChange?: (paused: boolean) => void;
  /** A field row was activated. */
  onFieldClick?: (field: SourceMapField) => void;
  className?: string;
}

const tones: Record<SourceMapTone, { chip: string; mark: string; stroke: string }> = {
  blue: { chip: "bg-[#173146] text-[#4db1fe] light:bg-[#e1f2ff] light:text-[#016cbf]", mark: "bg-[#0190fe]/13", stroke: "#0190fe" },
  purple: { chip: "bg-[#352644] text-[#c185f5] light:bg-[#f4eafd] light:text-[#7c3db4]", mark: "bg-[#a651f0]/13", stroke: "#a651f0" },
  teal: { chip: "bg-[#1a3735] text-[#5acabd] light:bg-[#e3f6f4] light:text-[#0e8678]", mark: "bg-[#13b3a0]/13", stroke: "#13b3a0" },
  orange: { chip: "bg-[#3d2c1a] text-[#f5b36b] light:bg-[#fdf0e1] light:text-[#a35a0c]", mark: "bg-[#f59f45]/13", stroke: "#f59f45" },
  pink: { chip: "bg-[#41233a] text-[#f08cc0] light:bg-[#fde8f2] light:text-[#b8346f]", mark: "bg-[#ee5fa7]/13", stroke: "#ee5fa7" },
};
const toneOrder: SourceMapTone[] = ["blue", "purple", "teal", "orange", "pink"];

const defaultLabels: SourceMapLabels = {
  pause: "Pause",
  resume: "Play",
  previousDocument: "Previous document",
  nextDocument: "Next document",
  documentPosition: (i, n) => `${i} / ${n}`,
  fields: "Fields",
  field: (f, resolved, source) =>
    !resolved
      ? `${f.name}: reading`
      : f.origin === "input"
        ? `${f.name}: ${f.value}, from the ${source.toLowerCase()}`
        : f.origin === "external"
          ? `${f.name}: ${f.value}, from ${f.originLabel}`
          : `${f.name}: ${f.originLabel ?? "not found"}`,
};

type Link = { id: string; x1: number; y1: number; x2: number; y2: number };

const keyframes = "@keyframes ui-smpc-sheen{from{background-position:100% 0}to{background-position:-100% 0}}";
const blurIn = "@keyframes ui-source-map-blur-in{from{opacity:0;transform:translateY(6px);filter:blur(6px)}to{opacity:1;transform:translateY(0);filter:blur(0)}}";

/** 3x3 dot matrix: flickers while reading, settles into a smile when done. */
function ExtractorMark({ done }: { done: boolean }) {
  const smile = [3, 5, 6, 7, 8];
  return (
    <span className="grid grid-cols-3 gap-[1.5px]" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn(
            "block size-[3px] rounded-[1px] bg-[#4d8dff]/85 transition-opacity duration-200 light:bg-[#3883e8]",
            done ? (smile.includes(i) ? "opacity-100" : "opacity-0") : "animate-[ui-pixel_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
          )}
          style={done ? undefined : { animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.12}s` }}
        />
      ))}
    </span>
  );
}

const iconButton = "flex size-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-white/4 hover:text-fg";
const headerIcon = "flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-surface ring-card-soft";

/** Extraction map: an input document whose passages are linked to the typed output fields an extractor fills one by one, so each value shows where it was read from. */
export function SourceMap({
  source: sourceProp,
  document: docProp,
  extractor,
  fields: fieldsProp,
  documents,
  documentIndex: documentIndexProp,
  defaultDocumentIndex = 0,
  onDocumentIndexChange,
  autoPlay = false,
  revealed: revealedProp,
  startDelayMs = 700,
  stepMs = 650,
  readingLabel = "Reading…",
  doneLabel = (found, total) => `${found}/${total} from input`,
  paused: pausedProp,
  defaultPaused = false,
  labels: labelsProp,
  onPausedChange,
  onFieldClick,
  className,
}: SourceMapProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const reduced = !!useReducedMotion();
  const [paused, setPaused] = useControllableState({ value: pausedProp, defaultValue: defaultPaused, onChange: onPausedChange });
  const inputs: SourceMapInput[] = [{ source: sourceProp, document: docProp, fields: fieldsProp }, ...(documents ?? [])];
  const [pageRaw, setPage] = useControllableState({ value: documentIndexProp, defaultValue: defaultDocumentIndex, onChange: onDocumentIndexChange });
  const page = ((pageRaw % inputs.length) + inputs.length) % inputs.length;
  const { source, document: doc, fields } = inputs[page];
  const [step, setStep] = useState(0);
  const [shownPage, setShownPage] = useState(page);
  if (shownPage !== page) {
    setShownPage(page);
    setStep(0);
  }
  const turn = (by: number) => setPage((page + by + inputs.length) % inputs.length);

  useEffect(() => {
    if (!autoPlay || paused || step >= fields.length) return;
    const t = setTimeout(() => setStep((s) => s + 1), reduced ? 0 : step === 0 ? startDelayMs : stepMs);
    return () => clearTimeout(t);
  }, [autoPlay, paused, step, fields.length, startDelayMs, stepMs, reduced]);

  const revealed = autoPlay ? step : Math.min(revealedProp ?? fields.length, fields.length);
  const done = revealed >= fields.length;
  const [initialDone] = useState(done);
  const found = fields.filter((f) => f.origin === "input").length;

  const toneOf = (f: SourceMapField, i: number) =>
    f.tone ?? toneOrder[fields.filter((g, j) => j < i && g.origin === "input").length % toneOrder.length];
  const indexOf = new Map(fields.map((f, i) => [f.id, i]));

  // Geometry of the links, measured from the DOM.
  // Design width: 374.5 + 72 + 325.5 px. Narrower parents shrink the whole map with CSS zoom.
  const fit = useFitScale<HTMLDivElement>(772);
  const rootRef = fit.ref;
  const k = fit.scale;
  const leftCardRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLUListElement>(null);
  const marks = useRef(new Map<string, HTMLElement>());
  const rows = useRef(new Map<string, HTMLElement>());
  const [links, setLinks] = useState<Link[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [measured, setMeasured] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  const measure = useCallback(() => {
    const root = rootRef.current, left = leftCardRef.current, panel = panelRef.current;
    if (!root || !left || !panel) return;
    const r = root.getBoundingClientRect();
    const x1 = (left.getBoundingClientRect().right - r.left) / k;
    const x2 = (panel.getBoundingClientRect().left - r.left) / k + 2;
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
    setMeasured(true);
  }, [fields, k]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (rootRef.current) ro.observe(rootRef.current);
    void globalThis.document?.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  const shown = links.filter((l) => (indexOf.get(l.id) ?? Infinity) < revealed);
  const svgClass = "pointer-events-none absolute inset-0 overflow-visible";
  const svgStyle = { opacity: measured ? 1 : 0 };

  return (
    <div
      ref={rootRef}
      className={cn("relative flex items-center gap-[4.5rem] tabular-nums", className)}
      style={fit.style}
    >
      <style href="ui-source-map-sheen" precedence="default">{keyframes}</style>
      <style href="ui-source-map-blur-in" precedence="default">{blurIn}</style>
      {shown.length > 0 && (
        <svg aria-hidden className={svgClass} style={svgStyle} width={size.w} height={size.h}>
          {shown.map((l) => {
            const i = indexOf.get(l.id) ?? 0;
            const dx = (l.x2 - l.x1) / 2;
            const d = `M${l.x1} ${l.y1} C${l.x1 + dx} ${l.y1}, ${l.x2 - dx} ${l.y2}, ${l.x2} ${l.y2}`;
            return (
              <path
                key={l.id}
                d={d}
                pathLength={1}
                fill="none"
                stroke={tones[toneOf(fields[i], i)].stroke}
                strokeWidth={active === l.id ? 1.75 : 1.25}
                strokeOpacity={active === l.id ? 1 : 0.45}
                strokeLinecap="round"
                strokeDasharray={1}
                className={reduced ? undefined : "animate-[ui-draw_0.62s_cubic-bezier(0.32,0.72,0.24,1)_both]"}
              />
            );
          })}
        </svg>
      )}

      {/* Source */}
      <div ref={leftCardRef} className="w-[23.40625rem] shrink-0 rounded-xl bg-surface p-1.5 ring-card-soft">
        <header role="none" className="flex h-7 items-center gap-2.5 box-content px-1.5 pt-2 pb-3">
          <span className={cn(headerIcon, "[&_svg]:size-4")}>{source.icon}</span>
          <div className="min-w-0 flex-1">
            <b className="block text-[13px] leading-4 font-medium text-white">{source.name}</b>
            <span className="block text-[12px] leading-[15px] text-muted">{source.description}</span>
          </div>
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? labels.resume : labels.pause}
            className={iconButton}
          >
            <svg viewBox="0 0 12 12" className="size-3 fill-current" aria-hidden>
              {paused ? (
                <path d="M4 2.5 10 6.25 4 10Z" />
              ) : (
                <>
                  <rect x="3" y="2.5" width="2" height="7" rx="0.5" />
                  <rect x="7" y="2.5" width="2" height="7" rx="0.5" />
                </>
              )}
            </svg>
          </button>
        </header>
        <div className="min-h-[230px] rounded-[8px] bg-white/4 px-3.5 pt-[13px] pb-3.5 ring-inset">
          <p className="text-[12px] leading-[15px] font-medium text-fg">{doc.subject}</p>
          {doc.meta && <p className="mt-[3px] text-[11px] leading-3.5 text-muted">{doc.meta}</p>}
          <div className="mt-[11px] space-y-5 text-[12px] leading-5 text-fg-soft">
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
                        "box-decoration-clone rounded-[3px] bg-transparent text-inherit transition-[background-color,color,box-shadow] duration-[360ms]",
                        on && cn(tones[toneOf(f, i)].mark, "text-fg", active === seg.field && "shadow-[0_0_0_1px_rgba(255,255,255,0.18)]"),
                      )}
                    >
                      {seg.text}
                    </mark>
                  );
                })}
              </p>
            ))}
          </div>
        </div>
        {inputs.length > 1 && (
          <div
            inert={!paused}
            className="grid transition-[grid-template-rows] duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]"
            style={{ gridTemplateRows: paused ? "1fr" : "0fr" }}
          >
            <div className="min-h-0 overflow-hidden">
              <div
                className={cn(
                  "mt-1 flex h-[34px] items-center justify-center gap-2.5 transition-opacity duration-[260ms]",
                  paused ? "opacity-100 delay-[80ms]" : "opacity-0",
                )}
              >
                <button
                  type="button"
                  onClick={() => turn(-1)}
                  aria-label={labels.previousDocument}
                  className={iconButton}
                >
                  <ChevronLeft className="size-3" strokeWidth={2} />
                </button>
                <span className="text-[11px] leading-[14px] text-muted">{labels.documentPosition(page + 1, inputs.length)}</span>
                <button type="button" onClick={() => turn(1)} aria-label={labels.nextDocument} className={iconButton}>
                  <ChevronRight className="size-3" strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Extractor */}
      <div aria-busy={!done} className="w-[20.34375rem] shrink-0 rounded-xl bg-surface p-1.5 ring-card-soft">
        <header role="none" className="flex h-7 items-center gap-2.5 box-content px-1.5 pt-2 pb-3">
          <span className={headerIcon}>
            <ExtractorMark done={done} />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[13px] leading-4 font-medium text-white">{extractor.title}</b>
            <span className="block text-[12px] leading-[15px] text-muted">{extractor.description}</span>
          </div>
          <span
            role="status"
            key={done ? "done" : "reading"}
            className={cn(
              "mr-1 rounded-[5px] px-[2px] text-[11px] leading-[14px] font-medium whitespace-nowrap",
              !reduced && done !== initialDone && "animate-[ui-fade_0.2s_ease_both]",
              done ? "bg-info-bg text-[#5faee9]" : "bg-white/7 text-fg-soft",
            )}
          >
            {done ? doneLabel(found, fields.length) : readingLabel}
          </span>
        </header>
        <ul ref={panelRef} aria-label={labels.fields} className="flex flex-col gap-0.5 rounded-[8px] bg-white/4 p-0.5 ring-inset">
          {fields.map((f, i) => {
            const on = i < revealed;
            const tone = f.origin === "input" ? tones[toneOf(f, i)] : null;
            const anim = reduced ? "" : "animate-[ui-fade_0.3s_ease_0.12s_both]";
            return (
              <li key={f.id} className="contents">
                <button
                  type="button"
                  aria-label={labels.field(f, on, source.description)}
                  onClick={() => onFieldClick?.(f)}
                  ref={(el) => {
                    if (el) rows.current.set(f.id, el);
                    else rows.current.delete(f.id);
                  }}
                  onMouseEnter={() => setActive(f.id)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(f.id)}
                  onBlur={() => setActive(null)}
                  className="flex h-[34px] w-full items-center rounded-md px-2.5 text-left transition-[background-color,box-shadow] duration-200 hover:bg-white/5 focus-visible:bg-white/5"
                >
                  <code
                    className={cn(
                      "inline-flex h-5 items-center rounded-[5px] px-1.5 [font-family:ui-monospace,SFMono-Regular,Menlo,monospace] text-[11px] leading-[13px] transition-[background-color,color] duration-300",
                      on && tone ? tone.chip : "bg-white/7 text-muted light:bg-black/5",
                    )}
                  >
                    {f.name}
                  </code>
                  <span className="ml-1.5 [font-family:ui-monospace,SFMono-Regular,Menlo,monospace] text-[10.5px] leading-3 text-subtle">{f.type}</span>
                  <span className="ml-auto flex items-center gap-1.5">
                    {!on ? (
                      <span key="reading" aria-hidden className="flex w-[4.5rem] px-0.5">
                        <i className="block h-2 w-16 animate-[ui-smpc-sheen_1.4s_linear_infinite] rounded-[4px] bg-[linear-gradient(90deg,rgba(255,255,255,0.04)_0%,rgba(255,255,255,0.12)_50%,rgba(255,255,255,0.04)_100%)] bg-[length:200%_100%]" />
                      </span>
                    ) : (
                      <>
                        {f.value && (
                          <span
                            key="value"
                            className={cn("text-[12px] leading-5 font-medium text-fg", !reduced && "animate-[ui-source-map-blur-in_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]")}
                          >
                            {f.value}
                          </span>
                        )}
                        {f.origin === "missing" ? (
                          <span className={cn("inline-flex h-5 items-center rounded-[5px] px-1.5 text-[11px] text-muted shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)]", anim)}>
                            {f.originLabel ?? "Not found"}
                          </span>
                        ) : (
                          <span
                            className={cn(
                              "inline-flex h-5 w-[4.5rem] items-center gap-1 rounded-[5px] px-1 text-[11px] leading-[14px] text-muted",
                              f.origin === "external"
                                ? "border border-dashed border-white/20"
                                : "shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)]",
                              anim,
                            )}
                          >
                            <span className="flex size-3 shrink-0 items-center justify-center [&_svg]:size-3">
                              {f.origin === "external" ? f.originIcon : source.icon}
                            </span>
                            <span>{f.origin === "external" ? f.originLabel : source.description}</span>
                          </span>
                        )}
                      </>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {shown.length > 0 && (
        <svg aria-hidden className={svgClass} style={svgStyle} width={size.w} height={size.h}>
          {shown.map((l) => {
            const i = indexOf.get(l.id) ?? 0;
            const stroke = tones[toneOf(fields[i], i)].stroke;
            const dot = (cx: number, cy: number) => (
              <circle
                cx={cx}
                cy={cy}
                r={3}
                fill="#1c1c1e"
                stroke={stroke}
                strokeWidth={1.25}
                strokeOpacity={active === l.id ? 1 : 0.45}
                className={reduced ? undefined : "animate-[ui-fade_0.3s_ease_0.2s_both]"}
              />
            );
            return (
              <g key={l.id}>
                {dot(l.x1 - 0.25, l.y1)}
                {dot(l.x2 - 0.25, l.y2)}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
