import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BadgeCheck, Check, ChevronRight, RotateCcw, SquarePen, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------ types */

export type ReviewRisk = "high" | "unsure";
/** Risk level shown as the badge next to the agent: high and medium get one, low none. */
export type ReviewRiskLevel = "high" | "medium" | "low";
export type ReviewFilter = "all" | ReviewRisk;
export type CodeTone = "plain" | "keyword" | "fn" | "comment" | "string";

/** A note the agent attached to a highlighted span. */
export interface ReviewNote {
  /** Unique within the item. */
  id: string;
  /** Explanation shown in the popover. */
  text: string;
  /** Small evidence chip under the text (e.g. a table or file). */
  chip?: string;
}

/** A run of text inside a code line or quote. */
export interface ReviewToken {
  text: string;
  /** Syntax colour (code only). */
  tone?: CodeTone;
  /** Marks the run as something the agent is unsure about; links to a note when `noteId` is set. */
  highlight?: boolean;
  /** Id of the `ReviewNote` revealed when this token is hovered or focused. */
  noteId?: string;
}

export interface ReviewDiffLine {
  /** Context, added or removed line, or a hunk header (`@@ -0,0 +1,5 @@`). */
  kind: "context" | "add" | "del" | "hunk";
  /** Line number in the gutter (hunk headers have none). */
  number?: number;
  /** Leading spaces are preserved. */
  tokens: ReviewToken[];
}

export interface ReviewDiffFile {
  /** Directory part, shown dimmed (with trailing slash). */
  dir: string;
  /** File name, shown bright. */
  name: string;
  added: number;
  removed: number;
  /** Lines shown when the file is expanded; omitted files render collapsed. */
  lines?: ReviewDiffLine[];
}

/** One step of a plan. */
export interface ReviewStep {
  text: string;
  /** Marks the step as one the agent is unsure about. */
  highlight?: boolean;
  /** Id of the `ReviewNote` revealed when the highlighted step is hovered or focused. */
  noteId?: string;
  /** Tool or system the step runs in. */
  tool?: { icon?: ReactNode; label: string };
}

/** A labelled value (amount, order, card). */
export interface ReviewFact {
  label: string;
  value: string;
  /** Marks the value as one the agent is unsure about. */
  highlight?: boolean;
  noteId?: string;
}

export type ReviewContent =
  | { type: "diff"; files: ReviewDiffFile[] }
  | { type: "quote"; tokens: ReviewToken[] }
  | { type: "steps"; steps: ReviewStep[] }
  | { type: "facts"; facts: ReviewFact[]; quote?: ReviewToken[] };

export interface ReviewLink {
  icon?: ReactNode;
  label: string;
  href?: string;
}

export interface ReviewItem {
  id: string;
  /** Row title and detail heading. */
  title: string;
  /** Row subtitle (e.g. "Code change"). */
  kind: string;
  /** Minutes the item has waited. The oldest one is tinted. */
  ageMinutes: number;
  /** Icon tile for the row and the agent avatar. */
  icon: ReactNode;
  agent: { name: string; model: string };
  /** Filter flags. Without `risk`, the first one is shown as the badge. */
  risks?: ReviewRisk[];
  /** Risk level badge (high, medium; low shows none). */
  risk?: ReviewRiskLevel;
  /** Agent's confidence in percent, read out with the row. */
  confidence?: number;
  /** Agent's reason for the change. */
  why?: string;
  content: ReviewContent;
  notes?: ReviewNote[];
  links?: ReviewLink[];
  /** Whether the Edit action is available. */
  editable?: boolean;
}

/** Every UI text, so the review center can be translated. */
export interface ReviewCenterLabels {
  /** @deprecated Unused: the progress bar takes its name from the visible count ("24 of 32 reviewed"). */
  reviewed: string;
  /** "of 12 reviewed" after the count. */
  reviewedOf: (total: number) => string;
  /** Word before the age of the oldest item. */
  oldest: string;
  /** Age of an item, e.g. "5m". */
  minutes: (minutes: number) => string;
  undo: string;
  /** Accessible name of the filter tabs. */
  filter: string;
  all: string;
  highRisk: string;
  mediumRisk: string;
  unsure: string;
  /** Accessible name of the queue list. */
  queue: string;
  /** Accessible name of a queue row; starts with what the row shows (title, waiting time, kind) so the name contains the visible text. */
  row: (item: ReviewItem, age: string) => string;
  /** Accessible name of a highlighted run. */
  unsureMark: (text: string) => string;
  /** Word before the agent's reason. */
  why: string;
  agentsNote: string;
  /** Accessible name of the reject-reason group. */
  rejectPrompt: string;
  /** Question before the reject reasons. */
  rejectQuestion: string;
  /** Text of the button that closes the reason prompt. */
  escape: string;
  approve: string;
  edit: string;
  reject: string;
  skip: string;
  /** Status after an approval. */
  approved: string;
  /** Status after a rejection. */
  rejectedWith: (reason: string) => string;
  /** Screen-reader prefix of an added diff line. */
  added: string;
  /** Screen-reader prefix of a removed diff line. */
  removed: string;
}

export interface ReviewCenterProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /**
   * Pending items, oldest first. The panel starts from this list and edits its own copy. Pass `onItemsChange` to make
   * it controlled: the panel then never edits the list itself and asks you to.
   */
  items: ReviewItem[];
  /** Called with the next list when an item leaves (after its exit animation) or an undo puts it back. Makes `items` controlled. */
  onItemsChange?: (items: ReviewItem[]) => void;
  /** Reviewed count before this session. Controlled when `onReviewedChange` is passed. */
  reviewed: number;
  /** Called with the next reviewed count. Makes `reviewed` controlled. */
  onReviewedChange?: (reviewed: number) => void;
  /** Total items in the batch. */
  total: number;
  /** Id of the selected item (controlled). */
  selectedId?: string;
  /** Called when the selection moves. */
  onSelectedIdChange?: (id: string | undefined) => void;
  /** Active filter tab (controlled). */
  filter?: ReviewFilter;
  /** Initial filter tab when uncontrolled. */
  defaultFilter?: ReviewFilter;
  /** Called when a filter tab is chosen. */
  onFilterChange?: (filter: ReviewFilter) => void;
  /** Whether the reject reason prompt is open (controlled). */
  reasonOpen?: boolean;
  /** Called when the reason prompt opens or closes. */
  onReasonOpenChange?: (open: boolean) => void;
  /** Override any UI text. */
  labels?: Partial<ReviewCenterLabels>;
  /** Header title. */
  title?: string;
  /** Reasons offered after Reject (keys 1..n). */
  rejectReasons?: string[];
  /** Initially selected item id (defaults to the first). */
  defaultSelectedId?: string;
  /** Opens the reject reason prompt on mount (for static states). */
  defaultReasonOpen?: boolean;
  /** Plays the demo: open the first agent note, then the second, then reject with the second reason. Only when uncontrolled; never calls `onReject`; stops when the user picks a row or a filter. */
  autoPlay?: boolean;
  /** Enables A/E/R/S/Z, 1-9 and Esc shortcuts. */
  shortcuts?: boolean;
  onApprove?: (id: string, item: ReviewItem) => void;
  onEdit?: (id: string, item: ReviewItem) => void;
  onReject?: (id: string, reason: string, item: ReviewItem) => void;
  onSkip?: (id: string, item: ReviewItem) => void;
  onUndo?: (id: string, item: ReviewItem) => void;
}

/* --------------------------------------------------------------- helpers */

const riskWord: Record<ReviewRiskLevel, string> = { high: "high", medium: "medium", low: "low" };
const defaultLabels: ReviewCenterLabels = {
  reviewed: "Reviewed",
  reviewedOf: (total) => `of ${total} reviewed`,
  oldest: "oldest",
  minutes: (m) => `${m}m`,
  undo: "Undo",
  filter: "Filter the queue",
  all: "All",
  highRisk: "High risk",
  mediumRisk: "Medium risk",
  unsure: "Unsure",
  queue: "Queue",
  row: (item, age) =>
    [
      `${item.title} ${age} ${item.kind}`,
      item.risk && `${riskWord[item.risk]} risk`,
      item.confidence != null && `${item.confidence}% confidence`,
    ]
      .filter(Boolean)
      .join(", "),
  unsureMark: (text) => `${text} – the agent is unsure`,
  why: "Why",
  agentsNote: "Agent's note",
  rejectPrompt: "Why reject?",
  rejectQuestion: "Why?",
  escape: "Esc",
  approve: "Approve",
  edit: "Edit",
  reject: "Reject",
  skip: "Skip",
  approved: "Approved",
  rejectedWith: (reason) => `Rejected · ${reason}`,
  added: "added",
  removed: "removed",
};
const badgeClass = {
  high: "bg-[#ff3523]/17 text-[#ff8a7a] light:bg-[#ff3523]/10 light:text-[#c43a1e]",
  medium: "bg-[#fb6a00]/14 text-[#ffb35c] light:bg-[#fb6a00]/10 light:text-[#9a5200]",
} as const;
const toneClass: Record<CodeTone, string> = {
  plain: "",
  keyword: "text-[color(srgb_1.051_0.4863_0.6824)] light:text-[#e93d82]",
  fn: "text-[#d18ce6] light:text-[#a144af]",
  comment: "text-white/50 light:text-white/50",
  string: "text-[#79d382] light:text-[#197a45]",
};
const ringSoft = "[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_16%,transparent)]";
const markRest =
  "bg-[#f2a15c]/16 [box-shadow:inset_0_-1px_0_0_color-mix(in_srgb,#f2a15c_55%,transparent)] light:bg-[#e8b81c]/20 light:[box-shadow:inset_0_-1px_0_0_color-mix(in_srgb,#f28a2e_55%,transparent)]";
const markActive =
  "bg-[#f2a15c]/28 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#f2a15c_55%,transparent)] light:bg-[#e8b81c]/30 light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#f28a2e_55%,transparent)]";
const enter = "animate-[ui-review-center-in_0.42s_var(--ease-grow)_0.12s_backwards] [--in-y:8px]";
const keyframes =
  "@keyframes ui-review-center-in{from{opacity:0;transform:translateY(var(--in-y,6px)) scale(var(--in-scale,1))}}" +
  "@keyframes ui-review-center-close{to{opacity:0;height:0;padding-top:0;padding-bottom:0}}";
/** How long a row takes to fold away when it leaves the list. */
const CLOSE_MS = 360;

const Kbd = ({ children, className }: { children: ReactNode; className?: string }) => (
  <kbd
    className={cn(
      "ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-[4px] bg-white/8 px-1 font-sans text-[10px] font-medium text-white/50 light:text-black/60",
      className,
    )}
  >
    {children}
  </kbd>
);

const XIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" aria-hidden>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

/* ------------------------------------------------------------- marked run */

interface MarkProps {
  text: string;
  noteId?: string;
  active: boolean;
  /** Prefix that keeps note ids unique when several panels are on a page. */
  idPrefix: string;
  labels: ReviewCenterLabels;
  className?: string;
  /** Starts lit and settles to the resting highlight, so the unsure spots catch the eye when an item opens. */
  flash?: boolean;
  onActivate: (id: string | null, el: HTMLElement | null) => void;
}

function Mark({ text, noteId, active, idPrefix, labels, className, flash, onActivate }: MarkProps) {
  const interactive = !!noteId;
  const [lit, setLit] = useState(!!flash);
  useEffect(() => {
    if (!lit) return;
    const id = requestAnimationFrame(() => setLit(false));
    return () => cancelAnimationFrame(id);
  }, [lit]);
  return (
    <mark
      data-note={noteId}
      tabIndex={interactive ? 0 : undefined}
      aria-label={labels.unsureMark(text)}
      aria-describedby={interactive && active ? `${idPrefix}note-${noteId}` : undefined}
      onMouseEnter={interactive ? (e) => onActivate(noteId, e.currentTarget) : undefined}
      onMouseLeave={interactive ? () => onActivate(null, null) : undefined}
      onFocus={interactive ? (e) => onActivate(noteId, e.currentTarget) : undefined}
      onBlur={interactive ? () => onActivate(null, null) : undefined}
      className={cn(
        "rounded-[3px] px-px py-px text-[#ffc88a] outline-offset-1 light:text-[#9a5200] transition-[background-color,box-shadow] duration-[160ms] ease-[ease]",
        active || lit ? markActive : markRest,
        interactive && "cursor-help",
        className,
      )}
    >
      {text}
    </mark>
  );
}

interface TokensProps {
  tokens: ReviewToken[];
  code?: boolean;
  activeNote: string | null;
  idPrefix: string;
  labels: ReviewCenterLabels;
  /** The highlighted run, step or fact that flashes when the item opens. */
  flash?: object | null;
  onActivate: MarkProps["onActivate"];
}

function Tokens({ tokens, code, activeNote, idPrefix, labels, flash, onActivate }: TokensProps) {
  const runs: (ReviewToken | ReviewToken[])[] = [];
  for (const t of tokens) {
    const prev = runs[runs.length - 1];
    if (t.highlight) runs.push(t);
    else if (Array.isArray(prev)) prev.push(t);
    else runs.push([t]);
  }
  return (
    <>
      {runs.map((r, k) =>
        Array.isArray(r) ? (
          <span key={k}>
            {r.map((t, j) =>
              code && t.tone && t.tone !== "plain" ? (
                <span key={j} className={toneClass[t.tone]}>
                  {t.text}
                </span>
              ) : (
                <Fragment key={j}>{t.text}</Fragment>
              ),
            )}
          </span>
        ) : (
          <Mark key={k} text={r.text} noteId={r.noteId} active={!!r.noteId && r.noteId === activeNote} idPrefix={idPrefix} labels={labels} flash={flash === r} onActivate={onActivate} />
        ),
      )}
    </>
  );
}

/* ----------------------------------------------------------- detail pane */

function DiffView({ files, labels, ...rest }: Omit<TokensProps, "tokens" | "code"> & { files: ReviewDiffFile[] }) {
  return (
    <div className="overflow-hidden rounded-[10px] bg-card ring-card @max-[46rem]:overflow-visible">
      {files.map((f, i) => (
        <div key={f.dir + f.name} className={cn(i > 0 && "border-t border-white/8")}>
          <div className="flex h-9 items-center justify-between gap-3 pr-3 pl-4 text-[13px]">
            <span className="truncate">
              <span className="text-white/50 light:text-black/60">{f.dir}</span>
              <span className="text-white/90">{f.name}</span>
            </span>
            <span className="flex gap-2 text-[12px] tabular-nums">
              <span className="text-[#5fc88a] light:text-[#197a45]">+{f.added}</span>
              <span className="text-[#ff8a7a] light:text-[#c4320a]">−{f.removed}</span>
            </span>
          </div>
          {f.lines && (
            <div className="overflow-x-auto border-t border-white/8 pt-2 pb-0.5 font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[13px] leading-5 [scrollbar-width:none]">
              {f.lines.map((l, j) =>
                l.kind === "hunk" ? (
                  <div key={j} className="pl-[47px] whitespace-pre text-white/50 light:text-white/50">
                    {l.tokens.map((t) => t.text).join("")}
                  </div>
                ) : (
                  <div
                    key={j}
                    className={cn(
                      "flex w-max min-w-full whitespace-pre @max-[46rem]:w-auto @max-[46rem]:whitespace-break-spaces @max-[46rem]:[overflow-wrap:anywhere]",
                      l.kind === "del" && "bg-[#ff6b5f]/7",
                      l.kind === "add" && "bg-[#7dcf9f]/7",
                    )}
                  >
                    <span className="relative w-[31.5px] shrink-0 text-right tabular-nums text-white/50 light:text-white/50">
                      {l.kind !== "context" && (
                        <span aria-hidden className={cn("absolute top-0 left-1 text-[11px]", l.kind === "del" ? "text-[#ff8a7a] light:text-[#c4320a]" : "text-[#5fc88a] light:text-[#197a45]")}>
                          {l.kind === "del" ? "−" : "+"}
                        </span>
                      )}
                      {l.number}
                    </span>
                    {l.kind !== "context" && <span className="sr-only">{l.kind === "del" ? labels.removed : labels.added}</span>}
                    <span className="pr-2 pl-[15.5px] text-white/88">
                      <Tokens tokens={l.tokens} code labels={labels} {...rest} />
                    </span>
                  </div>
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Quote({ tokens, ...rest }: Omit<TokensProps, "code">) {
  return (
    <p className={cn("pl-3.5 text-[13px] leading-[22px] whitespace-pre-wrap text-white/90", "[box-shadow:inset_0.5px_0_0_0_color-mix(in_srgb,var(--color-white)_16%,transparent)]")}>
      <Tokens tokens={tokens} {...rest} />
    </p>
  );
}

function NotePopover({ note, anchor, idPrefix, title }: { note: ReviewNote; anchor: { x: number; y: number }; idPrefix: string; title: string }) {
  return (
    <div
      id={`${idPrefix}note-${note.id}`}
      role="tooltip"
      style={{ left: anchor.x - 150, top: anchor.y + 8 }}
      className={cn(
        "pointer-events-none absolute z-20 w-[300px] origin-top rounded-[10px] bg-card p-3 @max-[46rem]:right-4! @max-[46rem]:left-4! @max-[46rem]:w-auto",
        "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]",
        "light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_12px_28px_-10px_rgb(0_0_0/0.18),0_1px_2px_0_rgb(0_0_0/0.05)]",
        "animate-[ui-review-center-in_0.2s_var(--ease-grow)_both] [--in-scale:0.96] [--in-y:4px]",
      )}
    >
      <div className="flex h-3 items-center gap-1.5 text-[10px] font-medium tracking-[0.5px] text-[#ffb35c] uppercase light:text-[#9a5200]">
        <TriangleAlert className="size-3" strokeWidth={2} />
        {title}
      </div>
      <p className="mt-1 text-[13px] leading-5 text-pretty text-white/90">{note.text}</p>
      {note.chip && <span className="mt-1.5 flex w-fit rounded-[5px] bg-white/8 px-1.5 pt-[3px] pb-px text-[12px] leading-[14px] text-white/62">{note.chip}</span>}
    </div>
  );
}

function Detail({
  item,
  first,
  activeNote,
  setActiveNote,
  idPrefix,
  labels,
}: {
  item: ReviewItem;
  /** The first item shown: its blocks rise in one by one instead of the pane fading in as a whole. */
  first: boolean;
  activeNote: string | null;
  setActiveNote: (id: string | null) => void;
  idPrefix: string;
  labels: ReviewCenterLabels;
}) {
  const reduce = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);

  const place = useCallback((el: HTMLElement | null) => {
    const wrap = wrapRef.current;
    if (!el || !wrap) return setAnchor(null);
    const a = el.getBoundingClientRect();
    const w = wrap.getBoundingClientRect();
    setAnchor({ x: a.left + a.width / 2 - w.left, y: a.bottom - w.top });
  }, []);

  // Position for notes activated programmatically (autoplay).
  useLayoutEffect(() => {
    if (!activeNote) return setAnchor(null);
    place(wrapRef.current?.querySelector<HTMLElement>(`[data-note="${activeNote}"]`) ?? null);
  }, [activeNote, place]);

  const onActivate: MarkProps["onActivate"] = (id, el) => {
    setActiveNote(id);
    place(el);
  };
  const note = item.notes?.find((n) => n.id === activeNote);
  const block = first && !reduce ? enter : undefined;
  const badge = item.risk ? (item.risk === "low" ? null : item.risk) : item.risks?.[0] === "high" ? "high" : item.risks?.[0] ? "medium" : null;
  const badgeText = item.risk ? (item.risk === "high" ? labels.highRisk : labels.mediumRisk) : item.risks?.[0] === "high" ? labels.highRisk : labels.unsure;
    const c = item.content;
  const firstMark =
    first || reduce
      ? null
      : c.type === "diff"
        ? c.files.flatMap((f) => f.lines ?? []).flatMap((l) => l.tokens).find((tk) => tk.highlight)
        : c.type === "quote"
          ? c.tokens.find((tk) => tk.highlight)
          : c.type === "steps"
            ? c.steps.find((st) => st.highlight)
            : (c.facts.find((fa) => fa.highlight) ?? c.quote?.find((tk) => tk.highlight));
  const shared = { activeNote, idPrefix, labels, onActivate, flash: firstMark ?? null };

  return (
    <div
      ref={wrapRef}
      className={cn(
        "relative bg-card px-5 pt-[18px] pb-[22px] @max-[46rem]:pb-44",
        !first && !reduce && "animate-[ui-review-center-in_0.28s_var(--ease-grow)] [--in-y:8px]",
      )}
    >
      <div className={cn("flex h-9 items-center gap-2.5", block)}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-card ring-card [&_svg]:size-4">{item.icon}</span>
        <div className="min-w-0">
          <div className="flex h-5 items-center gap-2">
            <span className="text-[13px] leading-5 font-medium text-white">{item.agent.name}</span>
            {badge && <span className={cn("rounded-[5px] px-[7px] text-[12px] leading-[18px] font-medium", badgeClass[badge])}>{badgeText}</span>}
          </div>
          <div className="text-[12px] leading-4 text-white/50 light:text-black/60">{item.agent.model}</div>
        </div>
      </div>
      <h3 className={cn("mt-4 text-[15px] leading-6 font-medium text-white", block)}>{item.title}</h3>
      {item.why && (
        <p className={cn("mt-2.5 text-[13px] leading-5 text-pretty text-white/50 light:text-black/60", block)}>
          <b className="font-medium text-white/62">{`${labels.why} `}</b>
          {item.why}
        </p>
      )}
      <div className={cn("mt-[18px]", block)}>
        {c.type === "diff" ? (
          <DiffView files={c.files} {...shared} />
        ) : c.type === "quote" ? (
          <Quote tokens={c.tokens} {...shared} />
        ) : c.type === "steps" ? (
          <ol className="flex flex-col gap-3">
            {c.steps.map((s, i) => (
              <li key={i} className="flex min-h-[22px] items-center text-[13px] text-white/90 @max-[46rem]:flex-wrap">
                <span
                  className={cn(
                    "mr-3 flex size-[22px] shrink-0 items-center justify-center rounded-[50%] text-[11.5px] font-medium tabular-nums",
                    s.highlight
                      ? "bg-[#f2a15c]/16 text-[#ffc88a] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#f2a15c_55%,transparent)] light:bg-[#e8b81c]/20 light:text-[#9a5200] light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#f28a2e_55%,transparent)]"
                      : cn("text-white/50 light:text-black/60", ringSoft),
                  )}
                >
                  {i + 1}
                </span>
                {s.highlight ? <Mark text={s.text} noteId={s.noteId} active={!!s.noteId && s.noteId === activeNote} {...shared} flash={shared.flash === s} /> : <span>{s.text}</span>}
                {s.tool && (
                  <span className="ml-2.5 inline-flex items-center gap-1.5 text-[12px] text-white/50 [&_svg]:size-3">
                    {s.tool.icon}
                    {s.tool.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <>
            <dl className="flex flex-wrap gap-x-9 gap-y-2">
              {c.facts.map((f) => (
                <div key={f.label} className="flex flex-col">
                  <dt className="text-[12px] leading-4 text-white/50 light:text-black/60">{f.label}</dt>
                  <dd className="mt-1 text-[13px] leading-4 font-medium tabular-nums text-white/90">
                    {f.highlight ? <Mark text={f.value} noteId={f.noteId} active={!!f.noteId && f.noteId === activeNote} {...shared} flash={shared.flash === f} /> : f.value}
                  </dd>
                </div>
              ))}
            </dl>
            {c.quote && (
              <div className="mt-[18px]">
                <Quote tokens={c.quote} {...shared} />
              </div>
            )}
          </>
        )}
      </div>
      {item.links && item.links.length > 0 && (
        <div className={cn("mt-[17px] flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12px] leading-[18px] text-white/50 light:text-black/60", block)}>
          {item.links.map((l) => {
            const inner = (
              <>
                <span className="flex size-3.5 items-center justify-center [&_svg]:size-3">{l.icon}</span>
                {l.label}
              </>
            );
            return l.href ? (
              <a key={l.label} href={l.href} className="flex items-center gap-1.5 rounded-sm hover:text-white/90">
                {inner}
              </a>
            ) : (
              <span key={l.label} className="flex items-center gap-1.5">
                {inner}
              </span>
            );
          })}
        </div>
      )}
      {note && anchor && <NotePopover key={note.id} note={note} anchor={anchor} idPrefix={idPrefix} title={labels.agentsNote} />}
    </div>
  );
}

/* ------------------------------------------------------------ component */

const actionBtn =
  "inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm px-1.5 text-[13px] font-medium disabled:pointer-events-none [&_svg]:size-4";
const secondaryBtn =
  "bg-[#26262a] text-white ring-card hover:bg-[#2c2c30] light:bg-[#fff] light:hover:bg-[#f7f7f8] [&_svg]:text-white/50 [&_kbd]:light:bg-white/6";

/** Review queue for agent output: a list of pending items with the selected one open (code, quoted text, plan steps or key facts with the agent's notes), Approve / Edit / Reject / Skip with reject reasons, undo and keyboard shortcuts. */
export function ReviewCenter({
  items: itemsProp,
  onItemsChange,
  reviewed: reviewedProp,
  onReviewedChange,
  total,
  title = "Review center",
  rejectReasons = ["Incorrect", "Too risky", "Not allowed", "Other"],
  selectedId: selectedIdProp,
  defaultSelectedId,
  onSelectedIdChange,
  filter: filterProp,
  defaultFilter = "all",
  onFilterChange,
  reasonOpen: reasonOpenProp,
  defaultReasonOpen = false,
  onReasonOpenChange,
  labels: labelOverrides,
  autoPlay = false,
  shortcuts = true,
  onApprove,
  onEdit,
  onReject,
  onSkip,
  onUndo,
  className,
  ...rest
}: ReviewCenterProps) {
  const reduce = useReducedMotion();
  const t = { ...defaultLabels, ...labelOverrides };
  const idPrefix = `${useId()}-`;
  const [storedItems, setItems] = useControllableState<ReviewItem[]>({ value: onItemsChange ? itemsProp : undefined, defaultValue: itemsProp, onChange: onItemsChange });
  const [reviewed, setReviewed] = useControllableState({ value: onReviewedChange ? reviewedProp : undefined, defaultValue: reviewedProp, onChange: onReviewedChange });
  const [selectedId, setSelectedId] = useControllableState<string | undefined>({ value: selectedIdProp, defaultValue: defaultSelectedId ?? itemsProp[0]?.id, onChange: onSelectedIdChange });
  const [filter, setFilter] = useControllableState<ReviewFilter>({ value: filterProp, defaultValue: defaultFilter, onChange: onFilterChange });
  const [reasonOpen, setReasonOpen] = useControllableState({ value: reasonOpenProp, defaultValue: defaultReasonOpen, onChange: onReasonOpenChange });
  const [activeNote, setActiveNote] = useState<string | null>(null);
  /** Item being removed: stays dimmed in the list until it collapses. */
  const [leaving, setLeaving] = useState<string | null>(null);
  /** Snapshot of the leaving item, so it stays on screen even if the app already dropped it from `items`. */
  const [leavingSnap, setLeavingSnap] = useState<{ item: ReviewItem; index: number } | null>(null);
  const [last, setLast] = useState<{ item: ReviewItem; index: number; label: string; rejected: boolean } | null>(null);
  /** Id of the first item shown, whose blocks play the entrance. */
  const firstShown = useRef(selectedId).current;
  const items = useMemo(() => {
    if (!leaving || !leavingSnap || storedItems.some((i) => i.id === leavingSnap.item.id)) return storedItems;
    const copy = storedItems.slice();
    copy.splice(Math.min(leavingSnap.index, copy.length), 0, leavingSnap.item);
    return copy;
  }, [storedItems, leaving, leavingSnap]);
  const timers = useRef<number[]>([]);
  const demo = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const stopDemo = () => {
    demo.current.forEach(clearTimeout);
    demo.current = [];
  };

  const live = items.filter((i) => i.id !== leaving);
  const counts = {
    all: live.length,
    high: live.filter((i) => i.risks?.includes("high")).length,
    unsure: live.filter((i) => i.risks?.includes("unsure")).length,
  };
  const visible = filter === "all" ? items : items.filter((i) => i.risks?.includes(filter) || i.id === leaving);
  const oldest = live.reduce<ReviewItem | undefined>((o, i) => (!o || i.ageMinutes > o.ageMinutes ? i : o), undefined);
  const selected = items.find((i) => i.id === selectedId);

  // Rows that leave the list (filtered out or resolved) fold away before they are dropped.
  const prevVisible = useRef(visible);
  const [closing, setClosing] = useState<{ item: ReviewItem; index: number }[]>([]);
  const visibleKey = visible.map((i) => i.id).join("\u0000");
  useLayoutEffect(() => {
    const prev = prevVisible.current;
    prevVisible.current = visible;
    if (reduce) return;
    const ids = new Set(visible.map((i) => i.id));
    const gone = prev.map((item, index) => ({ item, index })).filter((r) => !ids.has(r.item.id));
    if (!gone.length) return;
    const goneIds = new Set(gone.map((g) => g.item.id));
    setClosing((c) => [...c.filter((x) => !goneIds.has(x.item.id)), ...gone]);
    later(() => setClosing((c) => c.filter((x) => !goneIds.has(x.item.id))), CLOSE_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleKey]);
  const rows = useMemo(() => {
    const list = visible.map((item) => ({ item, closing: false }));
    closing
      .filter((c) => !visible.some((v) => v.id === c.item.id))
      .sort((a, b) => a.index - b.index)
      .forEach((c) => list.splice(Math.min(c.index, list.length), 0, { item: c.item, closing: true }));
    return list;
  }, [visible, closing]);

  const resolve = useCallback(
    (id: string, label: string, rejected: boolean) => {
      const index = items.findIndex((i) => i.id === id);
      const item = items[index];
      if (!item) return;
      setLeavingSnap({ item, index });
      const next = items.filter((i) => i.id !== id && i.id !== leaving)[Math.min(index, items.length - 2)];
      setReasonOpen(false);
      setActiveNote(null);
      setLeaving(id);
      setReviewed((r) => r + 1);
      later(() => {
        setSelectedId(next?.id);
        setLast({ item, index, label, rejected });
      }, reduce ? 0 : 260);
      later(() => {
        setItems((all) => all.filter((i) => i.id !== id));
        setLeaving(null);
        setLeavingSnap(null);
      }, reduce ? 0 : 520);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, leaving, reduce],
  );

  const approve = () => {
    if (!selected) return;
    onApprove?.(selected.id, selected);
    resolve(selected.id, t.approved, false);
  };
  /** `notify` is off for the autoPlay demo, which must not report fake decisions to the app. */
  const reject = (reason: string, notify = true) => {
    if (!selected) return;
    if (notify) onReject?.(selected.id, reason, selected);
    resolve(selected.id, t.rejectedWith(reason), true);
  };
  const skip = () => {
    if (!selected || live.length === 0) return;
    onSkip?.(selected.id, selected);
    const idx = live.findIndex((i) => i.id === selected.id);
    setSelectedId(live[(idx + 1) % live.length]?.id);
  };
  const undo = () => {
    if (!last) return;
    onUndo?.(last.item.id, last.item);
    setItems((all) => {
      const copy = all.filter((i) => i.id !== last.item.id);
      copy.splice(last.index, 0, last.item);
      return copy;
    });
    setReviewed((r) => r - 1);
    setSelectedId(last.item.id);
    setLast(null);
  };

  // Keyboard shortcuts.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    const t = e.target as HTMLElement | null;
    if (e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, [contenteditable=true]")) return;
    const k = e.key.toLowerCase();
    if (reasonOpen) {
      const n = Number(k);
      if (n >= 1 && n <= rejectReasons.length) reject(rejectReasons[n - 1]);
      else if (k === "escape") setReasonOpen(false);
      else return;
    } else if (k === "a") approve();
    else if (k === "e" && selected?.editable) onEdit?.(selected.id, selected);
    else if (k === "r" && selected) setReasonOpen(true);
    else if (k === "s") skip();
    else if (k === "z" && last) undo();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    if (!shortcuts) return;
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [shortcuts]);

  // Demo script (ms after mount).
  const playRef = useRef({ items, reject });
  playRef.current = { items, reject };
  useEffect(() => {
    if (!autoPlay || onItemsChange) return;
    const first = itemsProp.find((i) => i.id === (defaultSelectedId ?? itemsProp[0]?.id));
    const notes = first?.notes ?? [];
    const steps: [number, () => void][] = [
      [900, () => setActiveNote(notes[0]?.id ?? null)],
      [2900, () => setActiveNote(notes[1]?.id ?? null)],
      [4150, () => setActiveNote(null)],
      [4400, () => setReasonOpen(true)],
      [4900, () => playRef.current.reject(rejectReasons[1] ?? rejectReasons[0], false)],
    ];
    demo.current = steps.map(([ms, fn]) => window.setTimeout(fn, ms));
    return stopDemo;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay]);

  const tabs: { value: ReviewFilter; label: string; count: number }[] = [
    { value: "all", label: t.all, count: counts.all },
    { value: "high", label: t.highRisk, count: counts.high },
    { value: "unsure", label: t.unsure, count: counts.unsure },
  ];
  const showActions = !!selected && !leaving;
  const progress = total > 0 ? Math.min(1, reviewed / total) : 0;

  return (
    <section
      aria-labelledby={`${idPrefix}title`}
      {...rest}
      className={cn(
        "@container flex h-[600px] w-[756px] max-w-full flex-col overflow-hidden rounded-xl bg-card text-white/90 ring-card",
        className,
      )}
    >
      <style href="ui-review-center" precedence="default">
        {keyframes}
      </style>
      {/* Header */}
      <header className="flex h-12 shrink-0 items-center border-b border-white/8 px-4 text-[12px] @max-[46rem]:h-auto @max-[46rem]:min-h-12 @max-[46rem]:flex-wrap @max-[46rem]:gap-y-1 @max-[46rem]:py-2">
        <BadgeCheck className="size-4 shrink-0 text-[#4fb0fe] light:text-[#0060e2]" strokeWidth={1.75} />
        <h2 id={`${idPrefix}title`} className="ml-2 text-[13px] font-medium text-white">
          {title}
        </h2>
        <span
          role="progressbar"
          aria-labelledby={`${idPrefix}count`}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={reviewed}
          className="ml-3 h-1.5 w-20 shrink-0 overflow-hidden rounded-[3px] bg-white/7"
        >
          <span
            className="block h-full rounded-[3px] bg-[#4fb0fe]/16 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#4fb0fe_42%,transparent)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_96_226/0.32)] transition-[width] duration-500 ease-grow"
            style={{ width: `${progress * 100}%` }}
          />
        </span>
        <span id={`${idPrefix}count`} className="ml-2 text-white/50 light:text-black/60 tabular-nums">
          <b key={reviewed} className={cn("inline-block font-medium text-white/90", !reduce && "animate-[ui-review-center-in_0.42s_var(--ease-grow)_both] [--in-y:-6px]")}>
            {reviewed}
          </b>
          {` ${t.reviewedOf(total)}`}
        </span>
        <span className="ml-2 text-white/50 light:text-black/60 before:mr-2 before:text-white/30 before:content-['·']">
          {`${t.oldest} `}
          {oldest && <b className="font-medium text-[#ffb35c] tabular-nums light:text-[#9a5200]">{t.minutes(oldest.ageMinutes)}</b>}
        </span>
        <AnimatePresence>
          {last && !leaving && (
            <motion.div
              initial={reduce ? false : { opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="ml-auto flex items-center gap-3"
            >
              <span role="status" className="flex items-center gap-1.5 text-white/50 light:text-black/60">
                {last.rejected ? <X className="size-3.5 text-danger" strokeWidth={2} /> : <Check className="size-3.5 text-success" strokeWidth={2} />}
                {last.label}
              </span>
              <button type="button" onClick={undo} className="-mr-1 inline-flex h-7 items-center gap-1.5 rounded-md px-1 text-[13px] font-medium text-white/90 hover:bg-white/6">
                <RotateCcw className="size-3.5 text-white/62" strokeWidth={1.75} />
                {t.undo}
                <Kbd>Z</Kbd>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <div className="flex min-h-0 flex-1 @max-[46rem]:flex-col">
        {/* Queue */}
        <aside className="flex w-[268px] shrink-0 flex-col border-r border-white/8 bg-white/2 @max-[46rem]:max-h-[12.5rem] @max-[46rem]:w-full @max-[46rem]:border-r-0 @max-[46rem]:border-b">
          <div className="shrink-0 border-b border-white/8 bg-card p-2">
            <div role="group" aria-label={t.filter} className="flex gap-1">
              {tabs.map((tab) => {
                const on = filter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      stopDemo();
                      setFilter(tab.value);
                    }}
                    className={cn(
                      "inline-flex h-6 items-center gap-[5px] rounded-sm px-2.5 text-[12px] font-medium transition-[color,background-color,box-shadow] duration-[160ms] ease-[ease]",
                      on ? "bg-card text-white/90 ring-card" : "text-white/50 light:text-black/60 hover:text-white/90",
                    )}
                  >
                    {tab.label}
                    <span className={cn("text-[11.5px] tabular-nums", on ? "text-white/50 light:text-black/60" : "text-white/50 light:text-black/60")}>{tab.count}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <ul className="flex min-h-0 flex-1 flex-col overflow-y-auto px-1 pt-2" aria-label={t.queue}>
            {rows.map(({ item: it, closing: isClosing }, i) => {
              const isSel = it.id === selectedId && !leaving;
              const isLeaving = it.id === leaving;
              const age = t.minutes(it.ageMinutes);
              return (
                <li
                  key={it.id}
                  inert={isClosing || undefined}
                  className={cn(
                    "h-[58px] px-1 py-px transition-opacity",
                    isLeaving && "opacity-45",
                    isClosing
                      ? "pointer-events-none overflow-hidden animate-[ui-review-center-close_0.36s_var(--ease-grow)_forwards]"
                      : !reduce && "animate-[ui-review-center-in_0.46s_var(--ease-grow)_backwards] [--in-y:6px]",
                  )}
                  style={isClosing ? undefined : ({ animationDelay: `${Math.min(80 + 50 * i, 420)}ms` } as CSSProperties)}
                >
                  <button
                    type="button"
                    aria-current={isSel || undefined}
                    aria-label={t.row(it, age)}
                    disabled={isLeaving}
                    onClick={() => {
                      stopDemo();
                      setSelectedId(it.id);
                      setReasonOpen(false);
                      setActiveNote(null);
                    }}
                    className={cn(
                      "flex h-14 w-full items-center gap-2.5 rounded-md px-2.5 text-left transition-[background-color,box-shadow] duration-[160ms,200ms] ease-[ease]",
                      isSel ? "bg-white/6 ring-card light:bg-card" : "hover:bg-white/3",
                    )}
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-card ring-card [&_svg]:size-[13px]">{it.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex gap-2">
                        <span className="min-w-0 flex-1 truncate text-[13px] leading-[18px] font-medium text-white/90">{it.title}</span>{" "}
                        {isLeaving ? (
                          <X className="size-3.5 shrink-0 self-center text-danger" strokeWidth={2} />
                        ) : (
                          <span className={cn("shrink-0 text-[12px] leading-[18px] tabular-nums", it.id === oldest?.id ? "text-[#ffb35c] light:text-[#9a5200]" : "text-white/50")}>{age}</span>
                        )}
                      </span>{" "}
                      <span className="mt-px block truncate text-[12px] leading-[18px] text-white/50 light:text-black/60">{it.kind}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Detail */}
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-hidden @max-[46rem]:overflow-auto">
            {selected && (
              <Detail
                key={selected.id}
                item={selected}
                first={selected.id === firstShown}
                activeNote={activeNote}
                setActiveNote={setActiveNote}
                idPrefix={idPrefix}
                labels={t}
              />
            )}
          </div>

          {showActions && (
            <div className="absolute inset-x-0 bottom-0 z-10 border-t border-white/8 bg-card px-4 py-3 @max-[46rem]:static">
              {reasonOpen ? (
                <div
                  key="why"
                  role="group"
                  aria-label={t.rejectPrompt}
                  className={cn("flex min-h-7 flex-wrap items-center gap-2", !reduce && "animate-[ui-review-center-in_0.22s_var(--ease-grow)_both] [--in-y:6px]")}
                >
                  <span className="mr-1 text-[13px] text-white/62">{t.rejectQuestion}</span>
                  {rejectReasons.map((r, i) => (
                    <button key={r} type="button" onClick={() => reject(r)} className={cn(actionBtn, secondaryBtn)}>
                      <Kbd className="ml-0">{i + 1}</Kbd>
                      <span>{r}</span>
                    </button>
                  ))}
                  <button type="button" onClick={() => setReasonOpen(false)} className="ml-1 rounded-sm text-[13px] text-white/50 light:text-black/60 hover:text-white/62">
                    {t.escape}
                  </button>
                </div>
              ) : (
                <div
                  key="actions"
                  className={cn("flex gap-2 @max-[46rem]:flex-wrap", !reduce && "animate-[ui-review-center-in_0.22s_var(--ease-grow)_both] [--in-y:6px]")}
                >
                  <button type="button" onClick={approve} className={cn(actionBtn, "bg-white/92 text-[#111113] [box-shadow:0_1px_2px_0_rgb(0_0_0/0.16)] hover:bg-white light:bg-white/88 light:text-[#fcfcfc] light:hover:bg-white/80")}>
                    <Check strokeWidth={1.75} />
                    <span>{t.approve}</span>
                    <Kbd className="bg-black/10 text-black/55 light:bg-[rgb(255_255_255/0.16)] light:text-[rgb(255_255_255/0.72)]">A</Kbd>
                  </button>
                  <button
                    type="button"
                    disabled={!selected?.editable}
                    onClick={() => selected && onEdit?.(selected.id, selected)}
                    className={cn(actionBtn, secondaryBtn, "transition-opacity duration-200 ease-[ease] disabled:opacity-45")}
                  >
                    <SquarePen strokeWidth={1.75} />
                    <span>{t.edit}</span>
                    <Kbd>E</Kbd>
                  </button>
                  <button type="button" onClick={() => setReasonOpen(true)} aria-expanded={reasonOpen} className={cn(actionBtn, secondaryBtn)}>
                    <XIcon />
                    <span>{t.reject}</span>
                    <Kbd>R</Kbd>
                  </button>
                  <button type="button" onClick={skip} className={cn(actionBtn, secondaryBtn)}>
                    <ChevronRight strokeWidth={1.75} />
                    <span>{t.skip}</span>
                    <Kbd>S</Kbd>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
