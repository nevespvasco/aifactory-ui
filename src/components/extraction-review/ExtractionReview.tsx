import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import { ArrowRight, Check, Flag } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export type ExtractionTone =
  "blue" | "purple" | "teal" | "orange" | "pink" | "green";

/** Plain text, or a passage of the input that a field was read from. */
export type ExtractionSegment =
  | string
  | { text: string; /** Id of the field this passage feeds. */ field: string };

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
  icon?: ReactNode;
  /** Bold lead-in ("Intercom", "CRM"). */
  lead?: string;
  /** Rest of the line ("returned Sam Ortega · Gold since 2021"). */
  text: string;
  /** Joins `lead` and `text` with " · " instead of a space. */
  dotted?: boolean;
  /** Render the line in the monospace face (calls, quotes of ids). */
  mono?: boolean;
  /** A passage quoted from the input: the tile shows a quotation mark and the text is set as a quote. */
  quote?: boolean;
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
  /** Input source of this example; falls back to the `source` prop. */
  source?: ExtractionReviewProps["source"];
  /** Input document of this example; falls back to the `document` prop. */
  document?: ExtractionDocument;
  /** Output schema of this example; falls back to the `fields` prop. */
  fields?: ExtractionField[];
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

/** What "Save as failure case" reports. */
export interface ExtractionCorrection {
  /** The value the field should have had. */
  value: string;
  /** Picked reason id (`"wrong-record"`, `"out-of-date"`, `"misread"`), or null. */
  reason: string | null;
  /** Rule the extractor reads before every lookup. */
  rule: string;
}

/** Every UI text. Entries left out fall back to the matching `...Label` / `...Badge` / `failureTitle` / `avoidedLabel` prop, then English. */
export interface ExtractionReviewLabels {
  /** Accessible name of the example tabs. */
  examples: string;
  /** Accessible name of the field detail card. */
  fieldDetail: string;
  /** Accessible name of the output list. */
  fields: string;
  /** Accessible name of a field row ("order_id: 48213, from the input"). */
  field: (field: ExtractionField, resolved: boolean) => string;
  /** Detail card text when no field is picked. */
  pickField: string;
  /** Screen-reader text between a failure case's field name and the wrong value. */
  changedFrom: string;
  /** Screen-reader text between the wrong value and the corrected one. */
  changedTo: string;
  /** Failure cases card title. */
  failureTitle: string;
  /** Counter on a failure case; its last word is set apart ("Avoided" "6×"). */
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
  /** Correction form: label of the corrected value. */
  rightValue: string;
  /** Correction form: label of the reasons. */
  whatWentWrong: string;
  /** Correction form reasons. */
  reasonWrongRecord: string;
  reasonOutOfDate: string;
  reasonMisread: string;
  /** Correction form: rule suggested for the field. */
  rule: (field: ExtractionField) => string;
  /** Correction form: close without saving. */
  cancel: string;
  /** Correction form: save the correction. */
  saveFailure: string;
}

export interface ExtractionReviewProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "children"
> {
  /** Example inputs shown as tabs above the flow. An example may carry its own source, document and fields. */
  examples?: ExtractionExample[];
  /** Selected example id (controlled). Without it the selection is kept inside. */
  activeExample?: string;
  /** Example selected at mount when uncontrolled (defaults to the first). */
  defaultActiveExample?: string;
  /** An example tab was picked. */
  onExampleChange?: (id: string) => void;
  /** Input source card header. */
  source: {
    /** "Intercom". */ name: string;
    /** "Input". */ description: string;
    /** Brand mark. */ icon?: ReactNode;
  };
  /** The input document. */
  document: ExtractionDocument;
  /** Extractor card header. */
  extractor: {
    /** "Field extractor". */ title: string;
    /** "Typed output". */ description: string;
  };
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
  /** Plays the extraction field by field on mount (and again when the example changes). */
  autoPlay?: boolean;
  /** Fields resolved when not auto-playing. Defaults to all. */
  revealed?: number;
  /** Delay before the first field resolves, in ms. */
  startDelayMs?: number;
  /** Time between fields, in ms. */
  stepMs?: number;
  /** Zoom the whole flow is drawn at (the reference draws it at 0.63). */
  scale?: number;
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
  /** The field under review changed (a row was picked, or the reviewed row was pressed again to clear it). */
  onActiveFieldChange?: (id: string | null) => void;
  /** A resolved field row was pressed. */
  onFieldSelect?: (field: ExtractionField) => void;
  /** "Looks right" was pressed for the reviewed field. */
  onConfirm?: (field: ExtractionField) => void;
  /** "Mark as wrong" was pressed for the reviewed field (it opens the correction form). */
  onReject?: (field: ExtractionField) => void;
  /** "Save as failure case" was pressed in the correction form. */
  onSaveFailure?: (
    field: ExtractionField,
    correction: ExtractionCorrection,
  ) => void;
  /** Override any UI text; wins over the individual label props. */
  labels?: Partial<ExtractionReviewLabels>;
}

const tones: Record<
  ExtractionTone,
  { hex: string; chip: string; mark: string; strong: string; dim: string }
> = {
  blue: {
    hex: "#0190fe",
    chip: "bg-[#173146] text-[#4db1fe] light:bg-[#e1f2ff] light:text-[#016cbf]",
    mark: "bg-[#0190fe]/13",
    strong:
      "bg-[#0190fe]/24 [box-shadow:0_0_0_1.5px_color-mix(in_srgb,#0190fe_45%,transparent)]",
    dim: "bg-[#0190fe]/6",
  },
  purple: {
    hex: "#a651f0",
    chip: "bg-[#352644] text-[#c185f5] light:bg-[#f4eafd] light:text-[#7c3db4]",
    mark: "bg-[#a651f0]/13",
    strong:
      "bg-[#a651f0]/24 [box-shadow:0_0_0_1.5px_color-mix(in_srgb,#a651f0_45%,transparent)]",
    dim: "bg-[#a651f0]/6",
  },
  teal: {
    hex: "#13b3a0",
    chip: "bg-[#1a3735] text-[#5acabd] light:bg-[#e3f6f4] light:text-[#0e8678]",
    mark: "bg-[#13b3a0]/13",
    strong:
      "bg-[#13b3a0]/24 [box-shadow:0_0_0_1.5px_color-mix(in_srgb,#13b3a0_45%,transparent)]",
    dim: "bg-[#13b3a0]/6",
  },
  orange: {
    hex: "#f28a2e",
    chip: "bg-[#433021] text-[#f6ad6d] light:bg-[#fdf1e6] light:text-[#b66722]",
    mark: "bg-[#f28a2e]/13",
    strong:
      "bg-[#f28a2e]/24 [box-shadow:0_0_0_1.5px_color-mix(in_srgb,#f28a2e_45%,transparent)]",
    dim: "bg-[#f28a2e]/6",
  },
  pink: {
    hex: "#ee5fa7",
    chip: "bg-[#41233a] text-[#f08cc0]",
    mark: "bg-[#ee5fa7]/13",
    strong:
      "bg-[#ee5fa7]/24 [box-shadow:0_0_0_1.5px_color-mix(in_srgb,#ee5fa7_45%,transparent)]",
    dim: "bg-[#ee5fa7]/6",
  },
  green: {
    hex: "#30a46c",
    chip: "bg-[#1b3326] text-[#5bc58e]",
    mark: "bg-[#30a46c]/13",
    strong:
      "bg-[#30a46c]/24 [box-shadow:0_0_0_1.5px_color-mix(in_srgb,#30a46c_45%,transparent)]",
    dim: "bg-[#30a46c]/6",
  },
};

const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${a})`;
};

const mono = "[font-family:ui-monospace,SFMono-Regular,Menlo,monospace]";
const tile =
  "flex shrink-0 items-center justify-center bg-surface ring-card-soft";
const chip = cn(
  "inline-flex h-5 shrink-0 items-center rounded-[5px] px-1.5 text-[11px] leading-[13px]",
  mono,
);
const badge =
  "inline-flex shrink-0 items-center rounded-[5px] px-1.5 pt-[3px] text-[11px] leading-[14px] font-medium whitespace-nowrap";
const blurIn =
  "animate-[ui-extraction-review-blur-in_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both]";
const sheen =
  "block animate-[ui-extraction-review-sheen_1.4s_linear_infinite] rounded-[4px] bg-[linear-gradient(90deg,rgba(255,255,255,0.04)_0%,rgba(255,255,255,0.12)_50%,rgba(255,255,255,0.04)_100%)] bg-[length:200%_100%]";
const keyframes =
  "@keyframes ui-extraction-review-sheen{from{background-position:100% 0}to{background-position:-100% 0}}@keyframes ui-extraction-review-blur-in{from{opacity:0;transform:translateY(6px);filter:blur(6px)}to{opacity:1;transform:translateY(0);filter:blur(0)}}";

const reasons = ["wrong-record", "out-of-date", "misread"] as const;

/** 3x3 dot matrix: flickers while reading, settles once done. */
export function ExtractorMark({
  done,
  className,
}: {
  done: boolean;
  className?: string;
}) {
  const settled = [3, 5, 6, 7, 8];
  return (
    <span className={cn("grid grid-cols-3 gap-[1.5px]", className)} aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn(
            "block size-[3px] rounded-[1px] bg-[#4d8dff]/85 light:bg-[#3883e8] transition-opacity duration-200",
            done
              ? settled.includes(i)
                ? "opacity-100"
                : "opacity-0"
              : "animate-[ui-pixel_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
          )}
          style={
            done
              ? undefined
              : { animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.12}s` }
          }
        />
      ))}
    </span>
  );
}

type Link = { id: string; x1: number; y1: number; x2: number; y2: number };
type Geo = {
  left: Link[];
  rows: Map<string, number>;
  exRight: number;
  detail: { x: number; y: number } | null;
};

const curve = ({ x1, y1, x2, y2 }: Omit<Link, "id">) => {
  const dx = (x2 - x1) / 2;
  return `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
};

/** Typed extraction flow: an input document, an extractor that fills the output schema field by field, a detail card showing where each value came from, and the failure cases it learned from. */
export function ExtractionReview({
  examples = [],
  activeExample,
  defaultActiveExample,
  onExampleChange,
  source: sourceProp,
  document: docProp,
  extractor,
  fields: fieldsProp,
  failureCases = [],
  failureTitle = "Failure cases",
  failureDescription,
  avoidedLabel = (n) => `Avoided ${n}×`,
  autoPlay = false,
  revealed: revealedProp,
  startDelayMs = 550,
  stepMs = 650,
  scale = 0.63,
  readingLabel = "Reading…",
  doneLabel = (found, total) => `${found}/${total} from input`,
  inputBadge = "From input",
  lookupBadge = "Looked up",
  provenanceLabel = "Where it came from",
  confirmLabel = "Looks right",
  rejectLabel = "Mark as wrong",
  activeField,
  defaultActiveField = null,
  onActiveFieldChange,
  onFieldSelect,
  onConfirm,
  onReject,
  onSaveFailure,
  labels,
  className,
  style,
  ...rest
}: ExtractionReviewProps) {
  const t: ExtractionReviewLabels = {
    examples: "Examples",
    fieldDetail: "Field detail",
    fields: "Fields",
    field: (f, resolved) =>
      !resolved
        ? `${f.name}: reading`
        : f.origin === "input"
          ? `${f.name}: ${f.value}, from the input`
          : `${f.name}: ${f.value}, from ${f.sourceLabel}`,
    pickField: "Pick a field to see where it came from",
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
    rightValue: "Right value",
    whatWentWrong: "What went wrong",
    reasonWrongRecord: "Wrong record",
    reasonOutOfDate: "Out of date",
    reasonMisread: "Misread",
    rule: (f) =>
      `Copy ${f.name} exactly as it stands – don't round or reformat it`,
    cancel: "Cancel",
    saveFailure: "Save as failure case",
    ...labels,
  };
  const reasonLabel: Record<(typeof reasons)[number], string> = {
    "wrong-record": t.reasonWrongRecord,
    "out-of-date": t.reasonOutOfDate,
    misread: t.reasonMisread,
  };
  const reduced = !!useReducedMotion();
  const [exampleState, setExample] = useControllableState<string | undefined>({
    value: activeExample,
    defaultValue: defaultActiveExample,
    onChange: (id) => id !== undefined && onExampleChange?.(id),
  });
  const selectedExample = exampleState ?? examples[0]?.id;
  const example = examples.find((e) => e.id === selectedExample);
  const source = example?.source ?? sourceProp;
  const doc = example?.document ?? docProp;
  const fields = example?.fields ?? fieldsProp;
  const n = fields.length;

  const [pickedId, setPicked] = useControllableState<string | null>({
    value: activeField,
    defaultValue: defaultActiveField,
    onChange: onActiveFieldChange,
  });
  // tick k: fields < k resolved. `manual`: a row was pressed, so the detail no longer follows the demo.
  const [tick, setTick] = useState(0);
  const [manual, setManual] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [form, setForm] = useState<{
    value: string;
    reason: string | null;
    rule: string;
  } | null>(null);
  const [runFor, setRunFor] = useState(selectedExample);
  if (runFor !== selectedExample) {
    setRunFor(selectedExample);
    setTick(0);
    setManual(false);
    setHovered(null);
    setForm(null);
  }

  useEffect(() => {
    if (!autoPlay || tick >= n) return;
    const id = setTimeout(
      () => setTick((s) => s + 1),
      reduced ? 0 : tick === 0 ? startDelayMs : stepMs,
    );
    return () => clearTimeout(id);
  }, [autoPlay, tick, n, startDelayMs, stepMs, reduced]);

  const resolved = autoPlay
    ? Math.min(tick, n)
    : Math.min(revealedProp ?? n, n);
  const running = Math.max(0, Math.min(resolved - 1, n - 1));
  const done = resolved >= n;
  const found = fields.filter((f) => f.origin === "input").length;
  const indexOf = new Map(fields.map((f, i) => [f.id, i]));
  const pickedIdx = pickedId === null ? -1 : (indexOf.get(pickedId) ?? -1);
  const shown = pickedIdx >= 0 ? pickedIdx : manual ? -1 : running;
  const field = shown >= 0 ? fields[shown] : undefined;
  const fieldReady = shown >= 0 && shown < resolved;
  const hoveredIdx = hovered === null ? -1 : (indexOf.get(hovered) ?? -1);
  const focus = hoveredIdx >= 0 ? hoveredIdx : shown;
  const dimmed = hoveredIdx >= 0 || manual;

  // Link geometry, measured from the DOM (in the flow's own px: rects are divided by the zoom).
  const fit = useFitScale<HTMLDivElement>(Math.round(1196 * scale));
  const k = scale * fit.scale;
  const bodyRef = useRef<HTMLDivElement>(null);
  const pairRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLDivElement>(null);
  const extractorRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const marks = useRef(new Map<string, HTMLElement>());
  const rows = useRef(new Map<string, HTMLElement>());
  const [geo, setGeo] = useState<Geo>({
    left: [],
    rows: new Map(),
    exRight: 0,
    detail: null,
  });
  const [measured, setMeasured] = useState(false);

  const measure = useCallback(() => {
    const body = bodyRef.current,
      pair = pairRef.current,
      src = sourceRef.current,
      ex = extractorRef.current,
      list = listRef.current;
    if (!body || !pair || !src || !ex || !list) return;
    const B = body.getBoundingClientRect(),
      P = pair.getBoundingClientRect();
    const x1 = (src.getBoundingClientRect().right - P.left) / k;
    const x2 = (list.getBoundingClientRect().left - P.left) / k + 2;
    const left: Link[] = [];
    const rowY = new Map<string, number>();
    for (const f of fields) {
      const row = rows.current.get(f.id);
      if (!row) continue;
      const rr = row.getBoundingClientRect();
      rowY.set(f.id, ((rr.top + rr.bottom) / 2 - B.top) / k);
      const m = marks.current.get(f.id);
      if (f.origin !== "input" || !m) continue;
      const mr = m.getBoundingClientRect();
      let y1 = ((mr.top + mr.bottom) / 2 - P.top) / k;
      for (const o of left) if (Math.abs(o.y1 - y1) < 8) y1 = o.y1 + 8;
      left.push({
        id: f.id,
        x1,
        y1,
        x2,
        y2: ((rr.top + rr.bottom) / 2 - P.top) / k,
      });
    }
    const det = detailRef.current?.getBoundingClientRect();
    setGeo({
      left,
      rows: rowY,
      exRight: (ex.getBoundingClientRect().right - B.left) / k,
      detail: det
        ? { x: (det.left - B.left) / k, y: (det.top - B.top) / k + 24 }
        : null,
    });
  }, [fields, k]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    for (const el of [bodyRef.current, sourceRef.current, detailRef.current])
      if (el) ro.observe(el);
    let live = true;
    void globalThis.document?.fonts?.ready.then(() => live && measure());
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [measure]);

  useEffect(() => {
    const id = setTimeout(() => setMeasured(true), reduced ? 0 : 480);
    return () => clearTimeout(id);
  }, [reduced]);

  const pressRow = (i: number) => {
    const f = fields[i];
    setManual(true);
    setForm(null);
    setPicked(i === shown ? null : f.id);
    onFieldSelect?.(f);
  };
  const openForm = (f: ExtractionField) => {
    setManual(true);
    setPicked(f.id);
    setForm({ value: f.value, reason: null, rule: t.rule(f) });
    onReject?.(f);
  };

  const svgClass =
    "pointer-events-none absolute inset-0 size-full overflow-visible transition-opacity duration-200";
  const svgStyle = { opacity: measured ? 1 : 0 };
  const rightY = field ? geo.rows.get(field.id) : undefined;
  const avoidedParts = (c: ExtractionFailureCase) => {
    const s = t.avoided(c.avoided);
    const cut = s.lastIndexOf(" ");
    return cut < 0 ? ["", s] : [s.slice(0, cut + 1), s.slice(cut + 1)];
  };

  return (
    <div
      {...rest}
      ref={fit.ref}
      style={{ ...style, zoom: k }}
      className={cn(
        "flex w-[1196px] shrink-0 flex-col items-center tabular-nums text-fg",
        className,
      )}
    >
      <style href="ui-extraction-review-sheen" precedence="default">
        {keyframes}
      </style>

      {/* Example tabs */}
      {examples.length > 0 && (
        <div aria-label={t.examples} className="flex gap-1.5">
          {examples.map((ex) => {
            const on = ex.id === selectedExample;
            return (
              <button
                key={ex.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  if (!on) setPicked(null);
                  setExample(ex.id);
                }}
                className={cn(
                  "flex h-10 items-center gap-2 rounded-[10px] pr-3 pl-2 transition-[background-color,box-shadow] duration-[160ms]",
                  on
                    ? "bg-surface ring-card-soft"
                    : "bg-white/7 hover:bg-white/[0.072]",
                )}
              >
                <span
                  className={cn(
                    tile,
                    "size-6 rounded-[7px] text-muted [&_svg]:size-3.5",
                  )}
                >
                  {ex.icon}
                </span>
                <span
                  className={cn(
                    "text-[12.5px] leading-4 font-medium whitespace-nowrap",
                    on ? "text-white" : "text-fg-soft",
                  )}
                >
                  {ex.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div
        ref={bodyRef}
        className="relative mt-3.5 flex w-full flex-col items-center gap-[25px] pt-1"
      >
        {/* Link from the reviewed row to the detail card */}
        {field && rightY !== undefined && geo.detail && (
          <svg
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
          >
            {(() => {
              const hex = tones[field.tone].hex;
              const l = {
                x1: geo.exRight,
                y1: rightY,
                x2: geo.detail.x,
                y2: geo.detail.y,
              };
              return (
                <>
                  <path
                    key={`${selectedExample}-${field.id}`}
                    d={curve(l)}
                    pathLength={1}
                    fill="none"
                    stroke={hex}
                    strokeWidth={1.25}
                    strokeLinecap="round"
                    strokeDasharray={1}
                    className={
                      reduced
                        ? undefined
                        : "animate-[ui-draw_0.52s_cubic-bezier(0.32,0.72,0.24,1)_both]"
                    }
                  />
                  <circle
                    cx={l.x1}
                    cy={l.y1}
                    r={3}
                    fill="#1c1c1e"
                    stroke={alpha(hex, 0.7)}
                    strokeWidth={1.25}
                  />
                  <circle
                    cx={l.x2}
                    cy={l.y2}
                    r={3}
                    fill="#1c1c1e"
                    stroke={alpha(hex, 0.7)}
                    strokeWidth={1.25}
                  />
                </>
              );
            })()}
          </svg>
        )}
        <div className="flex items-center gap-12">
          <div ref={pairRef} className="relative flex items-center gap-12">
            <svg aria-hidden className={svgClass} style={svgStyle}>
              {geo.left.map((l) => {
                const i = indexOf.get(l.id) ?? 0;
                if (i >= resolved) return null;
                const hex = tones[fields[i].tone].hex;
                const on = i === focus;
                return (
                  <path
                    key={`${selectedExample}-${l.id}`}
                    d={curve(l)}
                    pathLength={1}
                    fill="none"
                    stroke={on ? hex : alpha(hex, 0.45)}
                    strokeWidth={on ? 1.75 : 1.25}
                    strokeLinecap="round"
                    strokeDasharray={1}
                    opacity={dimmed && !on ? 0.2 : 1}
                    className={cn(
                      "transition-[stroke,stroke-width,opacity] duration-200",
                      !reduced &&
                        "animate-[ui-draw_0.62s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                    )}
                  />
                );
              })}
            </svg>

            {/* Source */}
            <div
              ref={sourceRef}
              className="w-[417.5px] shrink-0 rounded-xl bg-surface p-1.5 ring-card-soft"
            >
              <header className="box-content flex h-7 items-center gap-2.5 px-1.5 pt-2 pb-3">
                <span
                  className={cn(
                    tile,
                    "size-7 rounded-[8px] text-fg-soft [&_svg]:size-4",
                  )}
                >
                  {source.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-[13px] leading-4 font-medium text-white">
                    {source.name}
                  </b>
                  <span className="block text-[12px] leading-[15px] text-muted">
                    {source.description}
                  </span>
                </div>
              </header>
              <div className="rounded-[8px] bg-white/4 px-3.5 pt-[13px] pb-3.5 ring-inset">
                <p className="text-[12px] leading-[15px] font-medium text-fg">
                  {doc.subject}
                </p>
                {doc.meta && (
                  <p className="mt-[5.5px] text-[11px] leading-3.5 text-muted">
                    {doc.meta}
                  </p>
                )}
                <p className="mt-[8.5px] text-[12px] leading-5 whitespace-pre-line text-fg-soft">
                  {doc.paragraphs.map((para, p) => (
                    <Fragment key={p}>
                      {p > 0 && "\n\n"}
                      {para.map((seg, s) => {
                        if (typeof seg === "string")
                          return <Fragment key={s}>{seg}</Fragment>;
                        const i = indexOf.get(seg.field) ?? -1;
                        const f = fields[i];
                        const on = i >= 0 && i < resolved;
                        return (
                          <mark
                            key={s}
                            ref={(el) => {
                              if (el) marks.current.set(seg.field, el);
                              else marks.current.delete(seg.field);
                            }}
                            className={cn(
                              "box-decoration-clone rounded-[3px] bg-transparent text-fg-soft transition-[color,background-color,box-shadow] duration-[360ms]",
                              i === focus
                                ? cn(tones[f.tone].strong, on && "text-fg")
                                : on &&
                                    (dimmed
                                      ? tones[f.tone].dim
                                      : cn(tones[f.tone].mark, "text-fg")),
                            )}
                          >
                            {seg.text}
                          </mark>
                        );
                      })}
                    </Fragment>
                  ))}
                </p>
              </div>
            </div>

            {/* Extractor */}
            <div
              ref={extractorRef}
              aria-busy={!done}
              className="w-[363px] shrink-0 rounded-xl bg-surface p-1.5 ring-card-soft"
            >
              <header className="box-content flex h-7 items-center gap-2.5 px-1.5 pt-2 pb-3">
                <span className={cn(tile, "size-7 rounded-[8px]")}>
                  <ExtractorMark done={done} />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-[13px] leading-4 font-medium text-white">
                    {extractor.title}
                  </b>
                  <span className="block text-[12px] leading-[15px] text-muted">
                    {extractor.description}
                  </span>
                </div>
                <span
                  role="status"
                  key={done ? "done" : "reading"}
                  className={cn(
                    badge,
                    !reduced && done && "animate-[ui-fade_0.2s_ease_both]",
                    done
                      ? "bg-info-bg text-[#5faee9]"
                      : "bg-white/7 text-fg-soft",
                  )}
                >
                  {done ? t.done(found, n) : t.reading}
                </span>
              </header>
              <ul
                ref={listRef}
                aria-label={t.fields}
                className="flex flex-col gap-0.5 rounded-[8px] bg-white/4 p-0.5 ring-inset"
              >
                {fields.map((f, i) => {
                  const on = i < resolved;
                  const tone = f.origin === "input" ? tones[f.tone] : null;
                  const fade = reduced
                    ? ""
                    : "animate-[ui-fade_0.3s_ease_0.12s_both]";
                  return (
                    <li key={`${selectedExample}-${f.id}`} className="contents">
                      <button
                        type="button"
                        disabled={!on}
                        aria-pressed={i === shown}
                        aria-label={t.field(f, on)}
                        onClick={() => pressRow(i)}
                        ref={(el) => {
                          if (el) rows.current.set(f.id, el);
                          else rows.current.delete(f.id);
                        }}
                        onMouseEnter={() => on && setHovered(f.id)}
                        onMouseLeave={() => setHovered(null)}
                        onFocus={() => on && setHovered(f.id)}
                        onBlur={() => setHovered(null)}
                        className={cn(
                          "flex h-[34px] w-full items-center rounded-[6px] px-2.5 text-left transition-[background-color,opacity] duration-200 disabled:cursor-default",
                          i === focus && "bg-surface ring-card-soft",
                          on && dimmed && i !== focus && "opacity-45",
                        )}
                      >
                        <code
                          className={cn(
                            chip,
                            "transition-[color,background-color] duration-300",
                            on && tone ? tone.chip : "bg-white/7 text-muted",
                          )}
                        >
                          {f.name}
                        </code>
                        <span
                          className={cn(
                            "ml-1.5 text-[10.5px] leading-5 text-faint",
                            mono,
                          )}
                        >
                          {f.type}
                        </span>
                        <span className="ml-auto flex items-center gap-1.5">
                          {!on ? (
                            <span
                              aria-hidden
                              className="flex w-[4.5rem] px-0.5 pt-[2.5px]"
                            >
                              <i className={cn(sheen, "h-2 w-16")} />
                            </span>
                          ) : (
                            <>
                              <span
                                className={cn(
                                  "text-[12px] leading-[15px] font-medium text-fg",
                                  f.mono && mono,
                                  !reduced &&
                                    "animate-[ui-extraction-review-blur-in_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                                )}
                              >
                                {f.value}
                              </span>
                              <span
                                className={cn(
                                  "inline-flex h-5 w-[4.5rem] items-center gap-1 rounded-[5px] px-1 text-[11px] leading-[14px] text-muted",
                                  f.origin === "lookup"
                                    ? "border border-dashed border-white/20"
                                    : "shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)]",
                                  fade,
                                )}
                              >
                                <span className="flex size-3 shrink-0 items-center justify-center [&_svg]:size-3">
                                  {f.sourceIcon}
                                </span>
                                <span className="pt-[3px]">
                                  {f.sourceLabel}
                                </span>
                              </span>
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <svg aria-hidden className={svgClass} style={svgStyle}>
              {geo.left.map((l) => {
                const i = indexOf.get(l.id) ?? 0;
                if (i >= resolved) return null;
                const hex = tones[fields[i].tone].hex;
                const on = i === focus;
                const dot = (cx: number, cy: number) => (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={3}
                    fill="#1c1c1e"
                    stroke={on ? hex : alpha(hex, 0.6)}
                    strokeWidth={1.25}
                    opacity={dimmed && !on ? 0.2 : 1}
                    className={
                      reduced
                        ? undefined
                        : "animate-[ui-fade_0.3s_ease_0.2s_both]"
                    }
                  />
                );
                return (
                  <g key={`${selectedExample}-${l.id}`}>
                    {dot(l.x1 - 0.25, l.y1)}
                    {dot(l.x2 - 0.25, l.y2)}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Detail */}
          <div
            ref={detailRef}
            className="w-[320px] shrink-0 rounded-xl bg-surface ring-card-soft"
          >
            <section aria-label={t.fieldDetail} aria-live="polite">
              {!field ? (
                <p className="px-3 py-7 text-center text-[12px] leading-4 text-muted">
                  {t.pickField}
                </p>
              ) : form ? (
                <form
                  key={`form-${field.id}`}
                  className={cn("flex flex-col p-3", !reduced && blurIn)}
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSaveFailure?.(field, form);
                    setForm(null);
                  }}
                >
                  <DetailHeader
                    field={field}
                    badgeText={
                      field.origin === "lookup" ? t.lookupBadge : t.inputBadge
                    }
                  />
                  <label className="mt-2.5 text-[11.5px] leading-[14px] text-muted">
                    {t.rightValue}
                    <input
                      value={form.value}
                      onChange={(e) =>
                        setForm({ ...form, value: e.target.value })
                      }
                      className="mt-1.5 block h-7 w-full rounded-[7px] bg-white/4 px-2.5 text-[12px] text-fg ring-inset outline-none focus-visible:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.3)]"
                    />
                  </label>
                  <p className="mt-2.5 text-[11.5px] leading-[14px] text-muted">
                    {t.whatWentWrong}
                  </p>
                  <div className="mt-1.5 flex gap-1.5">
                    {reasons.map((r) => (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={form.reason === r}
                        onClick={() =>
                          setForm({
                            ...form,
                            reason: form.reason === r ? null : r,
                          })
                        }
                        className={cn(
                          "h-6 rounded-[6px] px-2 text-[11px] font-medium transition-colors",
                          form.reason === r
                            ? "bg-surface text-fg ring-card-strong"
                            : "bg-white/4 text-fg-soft hover:bg-white/7",
                        )}
                      >
                        {reasonLabel[r]}
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={form.rule}
                    rows={2}
                    onChange={(e) => setForm({ ...form, rule: e.target.value })}
                    className="mt-2.5 resize-none rounded-[8px] bg-white/4 px-2.5 py-2 text-[12px] leading-[15px] text-fg-soft ring-inset outline-none focus-visible:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.3)]"
                  />
                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setForm(null)}
                      className="flex h-7 items-center justify-center rounded-[7px] bg-surface text-[12px] font-medium text-fg ring-card-soft transition-colors hover:bg-white/4"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="submit"
                      className="flex h-7 items-center justify-center rounded-[7px] bg-white text-[12px] font-medium text-black transition-colors hover:bg-white/90"
                    >
                      {t.saveFailure}
                    </button>
                  </div>
                </form>
              ) : (
                <div
                  key={`${selectedExample}-${field.id}-${fieldReady}`}
                  className={cn("flex flex-col p-3", !reduced && blurIn)}
                >
                  <DetailHeader
                    field={field}
                    badgeText={
                      !fieldReady
                        ? t.reading
                        : field.origin === "lookup"
                          ? t.lookupBadge
                          : t.inputBadge
                    }
                    info={fieldReady && field.origin === "lookup"}
                  />
                  {fieldReady ? (
                    <p
                      className={cn(
                        "mt-2.5 text-[18px] leading-6 font-medium tracking-[-0.18px] text-white",
                        field.mono && mono,
                      )}
                    >
                      {field.value}
                    </p>
                  ) : (
                    <span aria-hidden className="mt-2.5 flex h-6 items-center">
                      <i className={cn(sheen, "h-3 w-24")} />
                    </span>
                  )}
                  <div
                    className={cn(
                      "mt-[17.5px] flex flex-col",
                      !reduced &&
                        "animate-[ui-extraction-review-blur-in_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                    )}
                  >
                    <p className="text-[11.5px] leading-[14px] text-muted">
                      {t.provenance}
                    </p>
                    <ol className="mt-[4.5px] flex flex-col gap-2 rounded-[8px] bg-white/4 p-2.5 ring-inset">
                      {(fieldReady
                        ? field.provenance
                        : [{ text: "" }, { text: "" }]
                      ).map((p: ExtractionProvenanceStep, j) => (
                        <li
                          key={j}
                          className={cn(
                            "relative flex h-5 min-w-0 items-center gap-2",
                            j > 0 &&
                              "before:absolute before:-top-2 before:left-[9.5px] before:h-2 before:w-px before:bg-white/8",
                          )}
                        >
                          {!fieldReady ? (
                            <>
                              <i
                                className={cn(sheen, "size-5 rounded-[6px]")}
                              />
                              <i
                                className={cn(
                                  sheen,
                                  "h-2",
                                  j ? "w-24" : "w-36",
                                )}
                              />
                            </>
                          ) : p.quote ? (
                            <>
                              <span
                                className={cn(
                                  tile,
                                  "block size-5 rounded-[6px] text-center [font-family:Georgia,serif] text-[15px] leading-[25px] text-muted",
                                )}
                              >
                                “
                              </span>
                              <q
                                className={cn(
                                  "truncate text-[12px] leading-[15px] text-fg [quotes:none]",
                                  p.mono && mono,
                                )}
                              >
                                {p.text}
                              </q>
                            </>
                          ) : (
                            <>
                              <span
                                className={cn(
                                  tile,
                                  "size-5 rounded-[6px] text-muted [&_svg]:size-3",
                                )}
                              >
                                {p.icon}
                              </span>
                              <span
                                className={cn(
                                  "truncate text-[12px] leading-[15px] text-fg-soft",
                                  p.mono && mono,
                                )}
                              >
                                {p.lead && (
                                  <b className="font-medium text-white">
                                    {p.lead}
                                  </b>
                                )}
                                {p.lead && (p.dotted ? " · " : " ")}
                                {p.text}
                              </span>
                            </>
                          )}
                        </li>
                      ))}
                    </ol>
                    <div className="mt-3 grid grid-cols-2 gap-1.5">
                      {[
                        {
                          label: t.confirm,
                          icon: <Check strokeWidth={1.75} />,
                          act: () => onConfirm?.(field),
                        },
                        {
                          label: t.reject,
                          icon: <Flag strokeWidth={1.75} />,
                          act: () => openForm(field),
                        },
                      ].map((b) =>
                        !fieldReady ? (
                          <i
                            key={b.label}
                            aria-hidden
                            className={cn(sheen, "h-7 rounded-[7px]")}
                          />
                        ) : (
                          <button
                            key={b.label}
                            type="button"
                            onClick={b.act}
                            className="flex h-7 items-center justify-center gap-1.5 rounded-[7px] bg-surface text-[12px] font-medium text-fg ring-card-soft transition-colors hover:bg-white/4 [&_svg]:size-3.5 [&_svg]:text-muted"
                          >
                            {b.icon}
                            {b.label}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Failure cases */}
        {failureCases.length > 0 && (
          <div className="w-[720px] shrink-0 rounded-xl bg-surface p-3 ring-card-soft">
            <header className="flex items-center px-0.5">
              <div className="min-w-0 flex-1">
                <b className="block text-[13px] leading-4 font-medium text-white">
                  {t.failureTitle}
                </b>
                {failureDescription && (
                  <span className="mt-0.5 block text-[12px] leading-[15px] text-muted">
                    {failureDescription}
                  </span>
                )}
              </div>
              <span className={cn(badge, "bg-white/7 text-fg-soft")}>
                {failureCases.length}
              </span>
            </header>
            <ul
              tabIndex={0}
              aria-label={t.failureTitle}
              className="mt-[11px] flex flex-col gap-2 rounded-[8px] bg-white/4 px-2.5 py-1.5 ring-inset"
            >
              {failureCases.map((c) => {
                const [lead, tail] = avoidedParts(c);
                return (
                  <li key={c.id} className="flex h-5 items-center">
                    <span
                      className={cn(
                        tile,
                        "size-5 rounded-[6px] text-muted [&_svg]:size-3",
                      )}
                    >
                      {c.icon}
                    </span>
                    <code
                      className={cn(
                        "mb-px ml-2 text-[11px] leading-[13px] text-fg",
                        mono,
                      )}
                    >
                      {c.field}
                    </code>
                    <s
                      data-sr={`${t.changedFrom} `}
                      className={cn(
                        "ml-1.5 before:absolute before:size-px before:overflow-hidden before:whitespace-nowrap before:[clip-path:inset(50%)] before:content-[attr(data-sr)]",
                        "text-[12px] leading-[15px] text-faint decoration-[#e5484d]/70",
                        c.mono && mono,
                      )}
                    >
                      {c.from}
                    </s>
                    <ArrowRight
                      aria-hidden
                      className="ml-[5px] size-2.5 text-faint"
                      strokeWidth={2}
                    />
                    <b
                      data-sr={`${t.changedTo} `}
                      className={cn(
                        "ml-[5px] before:absolute before:size-px before:overflow-hidden before:whitespace-nowrap before:[clip-path:inset(50%)] before:content-[attr(data-sr)]",
                        "text-[12px] leading-[15px] font-medium text-white",
                        c.mono && mono,
                      )}
                    >
                      {c.to}
                    </b>
                    <span className="ml-auto pt-[1.5px] text-[11px] leading-[14px] text-muted">
                      {lead && <span>{lead}</span>}
                      {tail}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailHeader({
  field,
  badgeText,
  info,
}: {
  field: ExtractionField;
  badgeText: string;
  info?: boolean;
}) {
  return (
    <div className="flex h-5 items-center">
      <code className={cn(chip, "bg-white/7 text-fg")}>{field.name}</code>
      <span className={cn("ml-1.5 text-[10.5px] leading-3 text-faint", mono)}>
        {field.type}
      </span>
      <span
        className={cn(
          badge,
          "ml-auto",
          info ? "bg-info-bg text-[#5faee9]" : "bg-white/7 text-fg-soft",
        )}
      >
        {badgeText}
      </span>
    </div>
  );
}
