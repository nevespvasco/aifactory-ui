import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ToggleGroup } from "radix-ui";
import { ArrowRight, Check, Flag } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export type ExtractionTone = "blue" | "purple" | "teal" | "orange" | "pink" | "green";

/** Plain text, or a passage of the input that a field was read from. */
export type ExtractionSegment = string | { text: string; /** Id of the field this passage feeds. */ field: string };

export interface ExtractionDocument {
  /** Subject line ("My order arrived broken"). */
  subject: string;
  /** Meta line under the subject ("Sam Ortega · Order help · 2 min ago"). */
  meta?: string;
  /** Paragraphs of segments; `\n` inside text breaks the line. */
  paragraphs: ExtractionSegment[][];
}

/** One step of a field's provenance trail ("Where it came from"). */
export interface ExtractionProvenanceStep {
  /** Icon in the step's tile. */
  icon: ReactNode;
  /** Bold lead-in ("Intercom", "CRM"). */
  lead?: string;
  /** Rest of the line ("returned Sam Ortega · Gold since 2021"). */
  text: string;
  /** Joins `lead` and `text` with " · " instead of a space. */
  dotted?: boolean;
  /** Render the line in the monospace face (calls, quotes of ids). */
  mono?: boolean;
}

export interface ExtractionField {
  /** Stable id, referenced by document segments. */
  id: string;
  /** Field name shown in the chip ("order_id"). */
  name: string;
  /** Declared type ("string", "enum"). */
  type: string;
  /** Extracted value. */
  value: string;
  /** Render the row value in the monospace face. */
  mono?: boolean;
  /** Read from the input document, or looked up in another system. */
  origin: "input" | "lookup";
  /** Colour of the field's chip (input fields) and links. */
  tone: ExtractionTone;
  /** Origin pill in the row ("Input", "Orders"). */
  sourceLabel: string;
  /** Origin pill icon. */
  sourceIcon?: ReactNode;
  /** Provenance trail shown in the detail card. */
  provenance: ExtractionProvenanceStep[];
}

export interface ExtractionExample {
  /** Stable id. */
  id: string;
  /** Tab label ("Broken lamp"). */
  label: string;
  /** Brand mark in the tab. */
  icon?: ReactNode;
}

export interface ExtractionFailureCase {
  /** Stable id. */
  id: string;
  /** Icon of the system the correction came from. */
  icon?: ReactNode;
  /** Field name ("vendor_id"). */
  field: string;
  /** Wrong value that was corrected ("V-1128"). */
  from: string;
  /** Corrected value ("V-1182"). */
  to: string;
  /** Render values in the monospace face. */
  mono?: boolean;
  /** Times this correction prevented the mistake since. */
  avoided: number;
}

/** Every UI text. Entries left out fall back to the matching `...Label` / `...Badge` / `failureTitle` / `avoidedLabel` prop, then English. */
export interface ExtractionReviewLabels {
  /** Accessible name of the example tabs. */
  examples: string;
  /** Accessible name of the field detail card. */
  fieldDetail: string;
  /** Screen-reader text between a failure case's field name and the wrong value. */
  changedFrom: string;
  /** Screen-reader text between the wrong value and the corrected one. */
  changedTo: string;
  /** Failure cases card title. */
  failureTitle: string;
  /** Counter on a failure case. */
  avoided: (n: number) => string;
  /** Badge while extracting. */
  reading: string;
  /** Badge once done. */
  done: (found: number, total: number) => string;
  /** Detail badge for input fields. */
  inputBadge: string;
  /** Detail badge for looked-up fields. */
  lookupBadge: string;
  /** Detail card section label. */
  provenance: string;
  /** Confirm button. */
  confirm: string;
  /** Reject button. */
  reject: string;
}

export interface ExtractionReviewProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Example inputs shown as tabs above the flow. */
  examples?: ExtractionExample[];
  /** Selected example id (controlled). Without it the selection is kept inside. */
  activeExample?: string;
  /** Example selected at mount when uncontrolled (defaults to the first). */
  defaultActiveExample?: string;
  /** An example tab was picked. */
  onExampleChange?: (id: string) => void;
  /** Input source card header. */
  source: { /** "Intercom". */ name: string; /** "Input". */ description: string; /** Brand mark. */ icon?: ReactNode };
  /** The input document. */
  document: ExtractionDocument;
  /** Extractor card header. */
  extractor: { /** "Field extractor". */ title: string; /** "Typed output". */ description: string };
  /** Output schema, in extraction order. */
  fields: ExtractionField[];
  /** Corrections the extractor has learned from. */
  failureCases?: ExtractionFailureCase[];
  /** Failure cases card header. */
  failureTitle?: string;
  /** Failure cases card subtitle. */
  failureDescription?: string;
  /** Label of a failure case's counter. */
  avoidedLabel?: (n: number) => string;
  /** Plays the extraction field by field on mount. */
  autoPlay?: boolean;
  /** Fields resolved when not auto-playing. Defaults to all. */
  revealed?: number;
  /** Delay before the first field resolves, in ms. */
  startDelayMs?: number;
  /** Time between fields, in ms. */
  stepMs?: number;
  /** Badge while extracting. */
  readingLabel?: string;
  /** Badge once done, from the count of fields found in the input. */
  doneLabel?: (found: number, total: number) => string;
  /** Detail badge for input fields. */
  inputBadge?: string;
  /** Detail badge for looked-up fields. */
  lookupBadge?: string;
  /** Detail card section label. */
  provenanceLabel?: string;
  /** Confirm button label. */
  confirmLabel?: string;
  /** Reject button label. */
  rejectLabel?: string;
  /** Id of the field row under review (controlled); `null` follows the field being extracted. */
  activeField?: string | null;
  /** Field row under review at mount when uncontrolled. */
  defaultActiveField?: string | null;
  /** A resolved field row was picked for review (also fires when the same row is pressed again). */
  onFieldSelect?: (field: ExtractionField) => void;
  /** "Looks right" was pressed for the reviewed field. */
  onConfirm?: (field: ExtractionField) => void;
  /** "Mark as wrong" was pressed for the reviewed field. */
  onReject?: (field: ExtractionField) => void;
  /** Override any UI text; wins over the individual label props. */
  labels?: Partial<ExtractionReviewLabels>;
}

const tones: Record<ExtractionTone, { chip: string; mark: string; stroke: string }> = {
  blue: { chip: "bg-[#183147] text-[#68abe0]", mark: "bg-[#68abe0]/[0.14] text-[#e3eef2]", stroke: "#3f86c4" },
  purple: { chip: "bg-[#352846] text-[#b88ce1]", mark: "bg-[#b88ce1]/[0.14] text-[#f0e2f9]", stroke: "#9670c0" },
  teal: { chip: "bg-[#1d363a] text-[#6fc0b7]", mark: "bg-[#6fc0b7]/[0.13] text-[#e0f0f0]", stroke: "#3f9a90" },
  orange: { chip: "bg-[#423026] text-[#e8af84]", mark: "bg-[#e8af84]/[0.14] text-[#f6e6d8]", stroke: "#c88a58" },
  pink: { chip: "bg-[#43233a] text-[#d88ab1]", mark: "bg-[#d88ab1]/[0.14] text-[#f1e4ed]", stroke: "#c0628f" },
  green: { chip: "bg-[#1f3329] text-[#7fcf9b]", mark: "bg-[#7fcf9b]/[0.13] text-[#e2f2e8]", stroke: "#4f8a62" },
};
const neutralChip = "bg-[#2e2e30] text-[#909092]";
const ease = [0.22, 1, 0.36, 1] as const;

/** 3x3 dot matrix: flickers while reading, settles once done. */
export function ExtractorMark({ done, className }: { done: boolean; className?: string }) {
  const reduced = !!useReducedMotion();
  const settled = [3, 5, 6, 7, 8];
  return (
    <span className={cn("grid grid-cols-3 gap-[1.5px]", className)} aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <motion.span
          key={i}
          className="size-[0.125rem] rounded-[0.5px] bg-accent"
          animate={
            done
              ? { opacity: settled.includes(i) ? 1 : 0 }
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

const tile = "flex shrink-0 items-center justify-center overflow-hidden [&_svg]:size-full";
const chip = "inline-flex h-3 items-center rounded-[0.1875rem] px-[0.25rem] font-mono text-[0.46875rem] leading-none";
const skeleton =
  "animate-shimmer rounded-full bg-[linear-gradient(90deg,#2c2c2f_0%,#2c2c2f_35%,#3a3a3d_50%,#2c2c2f_65%,#2c2c2f_100%)] bg-[length:200%_100%]";

type Link = { id: string; x1: number; y1: number; x2: number; y2: number };

function Curve({ link, stroke, on, reduced, delay = 0 }: { link: Link; stroke: string; on: boolean; reduced: boolean; delay?: number }) {
  const { x1, y1, x2, y2 } = link;
  const dx = (x2 - x1) / 2;
  const d = `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  const t = (s: number) => (reduced ? 0 : s);
  return (
    <g>
      <motion.path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={0.9}
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
        exit={{ opacity: 0, transition: { duration: t(0.12) } }}
        transition={{
          pathLength: { duration: t(0.35), ease: [0.65, 0, 0.35, 1], delay: t(delay) },
          opacity: { duration: t(0.1), delay: t(delay) },
        }}
      />
      {[
        [x1, y1, 0],
        [x2, y2, 0.3],
      ].map(([cx, cy, dl], k) => (
        <motion.circle
          key={k}
          cx={cx}
          cy={cy}
          r={2.25}
          fill="#1f1f21"
          stroke={stroke}
          strokeWidth={0.9}
          initial={{ opacity: 0 }}
          animate={{ opacity: on ? 1 : 0 }}
          exit={{ opacity: 0, transition: { duration: t(0.12) } }}
          transition={{ duration: t(0.15), delay: on ? t(delay + dl) : 0 }}
        />
      ))}
    </g>
  );
}

/** Typed extraction flow: an input document, an extractor that fills the output schema field by field, a detail card showing where each value came from, and the failure cases it learned from. */
export function ExtractionReview({
  examples = [],
  activeExample,
  defaultActiveExample,
  onExampleChange,
  source,
  document: doc,
  extractor,
  fields,
  failureCases = [],
  failureTitle = "Failure cases",
  failureDescription,
  avoidedLabel = (n) => `Avoided ${n}×`,
  autoPlay = false,
  revealed: revealedProp,
  startDelayMs = 550,
  stepMs = 650,
  readingLabel = "Reading…",
  doneLabel = (found, total) => `${found}/${total} from input`,
  inputBadge = "From input",
  lookupBadge = "Looked up",
  provenanceLabel = "Where it came from",
  confirmLabel = "Looks right",
  rejectLabel = "Mark as wrong",
  activeField,
  defaultActiveField = null,
  onFieldSelect,
  onConfirm,
  onReject,
  labels,
  className,
  ...rest
}: ExtractionReviewProps) {
  const t: ExtractionReviewLabels = {
    examples: "Examples",
    fieldDetail: "Field detail",
    changedFrom: "changed from",
    changedTo: "to",
    failureTitle,
    avoided: avoidedLabel,
    reading: readingLabel,
    done: doneLabel,
    inputBadge,
    lookupBadge,
    provenance: provenanceLabel,
    confirm: confirmLabel,
    reject: rejectLabel,
    ...labels,
  };
  const reduced = !!useReducedMotion();
  const [exampleState, setExample] = useControllableState<string | undefined>({
    value: activeExample,
    defaultValue: defaultActiveExample,
    onChange: (id) => id !== undefined && onExampleChange?.(id),
  });
  const selectedExample = exampleState ?? examples[0]?.id;
  const n = fields.length;

  // tick 0: first field reading; tick k: fields < k resolved, field k-1 active.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!autoPlay || tick >= n) return;
    const t = setTimeout(() => setTick((s) => s + 1), reduced ? 0 : tick === 0 ? startDelayMs : stepMs);
    return () => clearTimeout(t);
  }, [autoPlay, tick, n, startDelayMs, stepMs, reduced]);

  const resolved = autoPlay ? tick : Math.min(revealedProp ?? n, n);
  const running = Math.max(0, Math.min(resolved - 1, n - 1));
  const [pickedId, setPicked] = useControllableState<string | null>({ value: activeField, defaultValue: defaultActiveField });
  const prevResolved = useRef(resolved);
  useEffect(() => {
    if (prevResolved.current === resolved) return;
    prevResolved.current = resolved;
    setPicked(null);
  }, [resolved, setPicked]);
  const picked = pickedId === null ? -1 : fields.findIndex((f) => f.id === pickedId);
  const active = picked >= 0 ? picked : running;
  const done = resolved >= n;
  const found = fields.filter((f) => f.origin === "input").length;
  const field = fields[active];
  const fieldReady = active < resolved;

  const indexOf = new Map(fields.map((f, i) => [f.id, i]));
  const lit = (i: number) => i < resolved || i === running;

  // Link geometry, measured from the DOM.
  const fit = useFitScale<HTMLDivElement>(750);
  const rootRef = fit.ref;
  const sourceRef = useRef<HTMLElement>(null);
  const extractorRef = useRef<HTMLElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const marks = useRef(new Map<string, HTMLElement>());
  const rows = useRef(new Map<string, HTMLElement>());
  const [geo, setGeo] = useState<{ left: Link[]; right: Map<string, Link> }>({ left: [], right: new Map() });

  const measure = useCallback(() => {
    const root = rootRef.current, src = sourceRef.current, ex = extractorRef.current, det = detailRef.current;
    if (!root || !src || !ex || !det) return;
    const r = root.getBoundingClientRect();
    const sr = src.getBoundingClientRect(), er = ex.getBoundingClientRect(), dr = det.getBoundingClientRect();
    const k = fit.scale; // rects are in zoomed px while the links are drawn inside the zoomed root
    const left: Link[] = [];
    const right = new Map<string, Link>();
    for (const f of fields) {
      const row = rows.current.get(f.id);
      if (!row) continue;
      const rr = row.getBoundingClientRect();
      const ry = ((rr.top + rr.bottom) / 2 - r.top) / k;
      right.set(f.id, { id: f.id, x1: (er.right - r.left) / k, y1: ry, x2: (dr.left - r.left) / k, y2: (dr.top - r.top) / k + 13 });
      const m = marks.current.get(f.id);
      if (f.origin !== "input" || !m) continue;
      const mr = m.getClientRects();
      const last = mr[mr.length - 1] ?? m.getBoundingClientRect();
      left.push({ id: f.id, x1: (sr.right - r.left) / k, y1: ((last.top + last.bottom) / 2 - r.top) / k, x2: (er.left - r.left) / k, y2: ry });
    }
    setGeo({ left, right });
  }, [fields, fit.scale]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (rootRef.current) ro.observe(rootRef.current);
    void globalThis.document?.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  const select = (i: number) => {
    setPicked(fields[i].id);
    onFieldSelect?.(fields[i]);
  };
  const rightLink = field ? geo.right.get(field.id) : undefined;

  return (
    <div {...rest} ref={rootRef} style={{ ...rest.style, ...fit.style }} className={cn("relative h-[21.75rem] w-[46.875rem] shrink-0 text-fg", className)}>
      {/* Example tabs */}
      {examples.length > 0 && (
        <ToggleGroup.Root
          type="single"
          value={selectedExample}
          onValueChange={(v) => v && setExample(v)}
          aria-label={t.examples}
          className="absolute top-0 left-[14.6875rem] flex gap-[0.125rem]"
        >
          {examples.map((ex) => (
            <ToggleGroup.Item
              key={ex.id}
              value={ex.id}
              className={cn(
                "flex h-[1.5625rem] items-center gap-[0.375rem] rounded-lg border border-transparent bg-[#2f2f31] pr-[0.5rem] pl-[0.3125rem] text-[0.5rem] font-medium whitespace-nowrap text-muted",
                "transition-colors duration-150 ease-out-quint hover:bg-hover hover:text-fg-soft disabled:opacity-45",
                "data-[state=on]:border-line data-[state=on]:bg-surface data-[state=on]:text-fg",
              )}
            >
              <span className={cn(tile, "size-[0.875rem] rounded-[0.25rem] bg-[#141416] p-[0.1875rem]")}>{ex.icon}</span>
              {ex.label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      )}

      {/* Source */}
      <section
        ref={sourceRef}
        aria-label={`${source.name} ${source.description}`}
        className="absolute top-[4rem] left-0 w-[16.25rem] rounded-xl border border-line bg-surface p-[0.125rem] shadow-card"
      >
        <header className="flex h-[1.9375rem] items-center gap-[0.375rem] px-[0.3125rem]">
          <span className={cn(tile, "size-4 rounded-[0.3125rem] bg-[#141416] p-[0.1875rem]")}>{source.icon}</span>
          <div className="leading-[0.625rem]">
            <p className="text-[0.53125rem] font-medium">{source.name}</p>
            <p className="text-[0.46875rem] text-muted">{source.description}</p>
          </div>
        </header>
        <article className="rounded-[0.5625rem] border border-line bg-overlay px-[0.5rem] pt-[0.375rem] pb-[0.4375rem]">
          <h3 className="text-[0.5rem] leading-[0.75rem] font-medium">{doc.subject}</h3>
          {doc.meta && <p className="text-[0.40625rem] leading-[0.5625rem] text-muted">{doc.meta}</p>}
          <div className="mt-[0.375rem] space-y-[0.796875rem] text-[0.4625rem] leading-[0.796875rem] text-[#adadaf]">
            {doc.paragraphs.map((para, p) => (
              <p key={p} className="whitespace-pre-line">
                {para.map((seg, s) => {
                  if (typeof seg === "string") return <Fragment key={s}>{seg}</Fragment>;
                  const i = indexOf.get(seg.field) ?? -1;
                  const on = i >= 0 && lit(i);
                  return (
                    <mark
                      key={s}
                      ref={(el) => {
                        if (el) marks.current.set(seg.field, el);
                        else marks.current.delete(seg.field);
                      }}
                      className={cn(
                        "-mx-[1px] box-decoration-clone rounded-[0.125rem] bg-transparent px-[1px] text-inherit transition-colors duration-300 ease-out-quint",
                        on && tones[fields[i].tone].mark,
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
        ref={extractorRef}
        aria-label={extractor.title}
        aria-busy={!done}
        className="absolute top-[2.3125rem] left-[18.3125rem] w-[14rem] rounded-xl border border-line bg-surface p-[0.125rem] shadow-card"
      >
        <header className="flex h-[2rem] items-center gap-[0.375rem] pr-[0.3125rem] pl-[0.3125rem]">
          <span className={cn(tile, "size-[1.125rem] rounded-[0.3125rem] bg-[#141416]")}>
            <ExtractorMark done={done} />
          </span>
          <div className="min-w-0 flex-1 leading-[0.625rem]">
            <p className="text-[0.53125rem] font-medium">{extractor.title}</p>
            <p className="text-[0.46875rem] text-muted">{extractor.description}</p>
          </div>
          <span role="status" className="flex">
            <motion.span
              key={done ? "done" : "reading"}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className={cn(
                "inline-flex h-3 items-center rounded-[0.25rem] px-[0.25rem] text-[0.4375rem] whitespace-nowrap",
                done ? "bg-info-bg text-[#5faee9]" : "bg-raised text-muted",
              )}
            >
              {done ? t.done(found, n) : t.reading}
            </motion.span>
          </span>
        </header>
        <ul className="overflow-hidden rounded-[0.5625rem] border border-line bg-[#212123]">
          {fields.map((f, i) => {
            const on = i < resolved;
            const isActive = i === active;
            return (
              <li
                key={f.id}
                ref={(el) => {
                  if (el) rows.current.set(f.id, el);
                  else rows.current.delete(f.id);
                }}
              >
                <button
                  type="button"
                  disabled={!on}
                  aria-pressed={isActive}
                  onClick={() => select(i)}
                  className={cn(
                    "flex h-[1.40625rem] w-full items-center px-[0.375rem] text-left transition-colors duration-200 ease-out-quint",
                    "enabled:hover:bg-hover/60 disabled:cursor-default",
                    isActive && "bg-raised enabled:hover:bg-raised",
                  )}
                >
                  <span
                    className={cn(chip, "transition-colors duration-200", on && f.origin === "input" ? tones[f.tone].chip : neutralChip)}
                  >
                    {f.name}
                  </span>
                  <span className="ml-[0.25rem] font-mono text-[0.40625rem] text-[#666668]">{f.type}</span>
                  <span className="ml-auto flex items-center">
                    {!on ? (
                      <span aria-hidden className={cn(skeleton, "mr-[0.25rem] h-[0.3125rem] w-[2.625rem]")} />
                    ) : (
                      <motion.span
                        className="flex items-center gap-[0.25rem]"
                        initial={reduced ? false : { opacity: 0, filter: "blur(3px)" }}
                        animate={{ opacity: 1, filter: "blur(0px)" }}
                        transition={{ duration: 0.3, delay: reduced ? 0 : 0.12, ease }}
                      >
                        <span className={cn("text-[0.453125rem] font-medium", f.mono && "font-mono text-[0.4375rem]")}>{f.value}</span>
                        <span
                          className={cn(
                            "inline-flex h-3 w-[2.8125rem] items-center gap-[0.1875rem] rounded-[0.1875rem] border px-[0.1875rem] text-[0.4375rem] text-[#878789]",
                            f.origin === "lookup" ? "border-dashed border-[#4a4a4e]" : "border-line-strong",
                          )}
                        >
                          <span className={cn(tile, "size-[0.4375rem] rounded-[0.125rem]")}>{f.sourceIcon}</span>
                          {f.sourceLabel}
                        </span>
                      </motion.span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Detail */}
      <section
        ref={detailRef}
        aria-label={t.fieldDetail}
        aria-live="polite"
        className="absolute top-[3.5625rem] left-[34.25rem] h-[9.8125rem] w-[12.625rem] rounded-xl border border-line bg-surface shadow-card"
      >
        <AnimatePresence mode="wait" initial={false}>
          {field && (
            <motion.div
              key={`${field.id}-${fieldReady}`}
              className="flex h-full flex-col p-[0.4375rem]"
              initial={reduced ? false : { opacity: 0, filter: "blur(4px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={reduced ? undefined : { opacity: 0, filter: "blur(2px)" }}
              transition={{ duration: 0.2, ease }}
            >
              <div className="flex h-3 items-center">
                <span className={cn(chip, "bg-[#2e2e30] text-fg-soft")}>{field.name}</span>
                <span className="ml-[0.25rem] font-mono text-[0.40625rem] text-[#666668]">{field.type}</span>
                <span
                  className={cn(
                    "ml-auto inline-flex h-3 items-center rounded-[0.25rem] px-[0.25rem] text-[0.4375rem] whitespace-nowrap",
                    !fieldReady ? "bg-raised text-muted" : field.origin === "lookup" ? "bg-info-bg text-[#5faee9]" : "bg-raised text-fg-soft",
                  )}
                >
                  {!fieldReady ? t.reading : field.origin === "lookup" ? t.lookupBadge : t.inputBadge}
                </span>
              </div>
              {fieldReady ? (
                <p className={cn("mt-[0.375rem] h-4 text-[0.75rem] leading-4 font-medium", field.mono && "font-mono")}>{field.value}</p>
              ) : (
                <span aria-hidden className={cn(skeleton, "mt-[0.6875rem] mb-[1px] h-[0.375rem] w-[3.75rem]")} />
              )}
              <p className="mt-[0.375rem] text-[0.46875rem] leading-[0.6875rem] text-muted">{t.provenance}</p>
              <div className="relative mt-[0.3125rem] flex h-[3.8125rem] flex-col justify-center rounded-[0.5rem] border border-line bg-overlay px-[0.375rem]">
                {fieldReady ? (
                  <>
                    <span aria-hidden className="absolute top-[1.125rem] bottom-[1.125rem] left-[0.75rem] w-px bg-line-strong" />
                    {field.provenance.map((p, k) => (
                      <div key={k} className="relative flex h-[1.09375rem] min-w-0 items-center gap-[0.375rem]">
                        <span className={cn(tile, "size-3 rounded-[0.25rem] bg-[#2a2a2c] p-[0.15625rem] text-muted")}>{p.icon}</span>
                        <p className={cn("truncate text-[0.46875rem] text-muted", p.mono && "font-mono text-[0.4375rem] text-fg-soft")}>
                          {p.lead && <span className="font-medium text-fg">{p.lead}</span>}
                          {p.lead && (p.dotted ? " · " : " ")}
                          {p.text}
                        </p>
                      </div>
                    ))}
                  </>
                ) : (
                  <div aria-hidden className="space-y-[0.4375rem]">
                    {[110, 85].map((w) => (
                      <div key={w} className="flex items-center gap-[0.375rem]">
                        <span className="size-3 rounded-[0.25rem] bg-[#2c2c2f]" />
                        <span className={cn(skeleton, "h-[0.3125rem]")} style={{ width: w }} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-auto grid grid-cols-2 gap-[0.25rem]">
                {fieldReady ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onConfirm?.(field)}
                      className="flex h-[1.3125rem] items-center justify-center gap-[0.3125rem] rounded-lg bg-[#212123] text-[0.5rem] font-medium text-fg-soft transition-colors duration-150 ease-out-quint hover:bg-hover hover:text-fg active:scale-[0.97] [&_svg]:size-[0.5rem] [&_svg]:text-muted"
                    >
                      <Check strokeWidth={1.75} />
                      {t.confirm}
                    </button>
                    <button
                      type="button"
                      onClick={() => onReject?.(field)}
                      className="flex h-[1.3125rem] items-center justify-center gap-[0.3125rem] rounded-lg bg-[#212123] text-[0.5rem] font-medium text-fg-soft transition-colors duration-150 ease-out-quint hover:bg-hover hover:text-fg active:scale-[0.97] [&_svg]:size-[0.5rem] [&_svg]:text-muted"
                    >
                      <Flag strokeWidth={1.75} />
                      {t.reject}
                    </button>
                  </>
                ) : (
                  <>
                    <span className="h-[1.3125rem] rounded-lg bg-[#232325]" />
                    <span className="h-[1.3125rem] rounded-lg bg-[#232325]" />
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Failure cases */}
      {failureCases.length > 0 && (
        <section
          aria-label={t.failureTitle}
          className="absolute top-[15.625rem] left-[9.1875rem] w-[28.3125rem] rounded-xl border border-line bg-surface p-[0.125rem] shadow-card"
        >
          <header className="flex h-[2.0625rem] items-center px-[0.375rem]">
            <div className="flex-1 leading-[0.625rem]">
              <p className="text-[0.53125rem] font-medium">{t.failureTitle}</p>
              {failureDescription && <p className="text-[0.46875rem] text-muted">{failureDescription}</p>}
            </div>
            <span className="inline-flex h-[0.6875rem] min-w-[0.6875rem] items-center justify-center rounded-[0.1875rem] bg-raised px-[0.1875rem] text-[0.4375rem] text-fg-soft">
              {failureCases.length}
            </span>
          </header>
          <ul className="rounded-[0.5rem] border border-line bg-overlay py-[1px]">
            {failureCases.map((c) => (
              <li key={c.id} className="flex h-[1.09375rem] items-center gap-[0.375rem] px-[0.4375rem]">
                <span className={cn(tile, "size-[0.5625rem] rounded-[0.15625rem]")}>{c.icon}</span>
                <span className="font-mono text-[0.4375rem] text-fg-soft">{c.field}</span>
                <span className="sr-only">{t.changedFrom}</span>
                <s className={cn("-ml-[0.125rem] text-[0.4375rem] text-[#8a5752] decoration-[#8a5752]", c.mono && "font-mono")}>{c.from}</s>
                <ArrowRight aria-hidden className="size-[0.375rem] text-subtle" strokeWidth={2} />
                <span className="sr-only">{t.changedTo}</span>
                <span className={cn("text-[0.5rem] font-medium", c.mono && "font-mono")}>{c.to}</span>
                <span className="ml-auto text-[0.46875rem] text-muted">{t.avoided(c.avoided)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Links */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
        {geo.left.map((l) => {
          const i = indexOf.get(l.id) ?? 0;
          return <Curve key={l.id} link={l} stroke={tones[fields[i].tone].stroke} on={lit(i)} reduced={reduced} delay={0.05} />;
        })}
        <AnimatePresence>
          {field && rightLink && (
            <Curve key={field.id} link={rightLink} stroke={tones[field.tone].stroke} on reduced={reduced} />
          )}
        </AnimatePresence>
      </svg>
    </div>
  );
}
