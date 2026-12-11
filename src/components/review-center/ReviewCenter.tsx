import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { ToggleGroup } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BadgeCheck, Check, ChevronRight, RotateCcw, SquarePen, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------ types */

export type ReviewRisk = "high" | "unsure";
export type ReviewFilter = "all" | ReviewRisk;
export type CodeTone = "plain" | "keyword" | "fn" | "comment";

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
  /** Draws the warning highlight; links to a note when `noteId` is set. */
  highlight?: boolean;
  /** Id of the `ReviewNote` revealed when this token is hovered or focused. */
  noteId?: string;
}

export interface ReviewDiffLine {
  /** Context, added or removed line. */
  kind: "context" | "add" | "del";
  /** Line number in the gutter. */
  number: number;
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

export type ReviewContent =
  | { type: "diff"; files: ReviewDiffFile[] }
  | { type: "quote"; tokens: ReviewToken[] };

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
  /** Filter flags; the first one is shown as a badge. */
  risks?: ReviewRisk[];
  /** Agent's reason for the change. */
  why: string;
  content: ReviewContent;
  notes?: ReviewNote[];
  links?: ReviewLink[];
  /** Whether the Edit action is available. */
  editable?: boolean;
}

/** Every UI text, so the review center can be translated. */
export interface ReviewCenterLabels {
  /** Accessible name of the progress bar. */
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
  unsure: string;
  /** Accessible name of the queue list. */
  queue: string;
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
  /** Plays the recording's demo: inspect both notes, then reject with the second reason. Only when uncontrolled; never calls `onReject`. */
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

const defaultLabels: ReviewCenterLabels = {
  reviewed: "Reviewed",
  reviewedOf: (total) => `of ${total} reviewed`,
  oldest: "oldest",
  minutes: (m) => `${m}m`,
  undo: "Undo",
  filter: "Filter",
  all: "All",
  highRisk: "High risk",
  unsure: "Unsure",
  queue: "Queue",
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
const riskClass: Record<ReviewRisk, string> = {
  high: "bg-[#382426] text-[#ed8f87]",
  unsure: "bg-warning-bg text-warning",
};
const toneClass: Record<CodeTone, string> = {
  plain: "text-[#d7d7d9]",
  keyword: "text-[#e3849f]",
  fn: "text-[#be8dcf]",
  comment: "text-[#7b8080]",
};

const Kbd = ({ children, className }: { children: ReactNode; className?: string }) => (
  <kbd
    className={cn(
      "inline-flex h-[1.0625rem] min-w-[1.0625rem] items-center justify-center rounded-[0.25rem] bg-white/[0.08] px-1 font-sans text-[0.6875rem] font-medium text-muted",
      className,
    )}
  >
    {children}
  </kbd>
);

/** Odometer-style number that slides when it changes. */
function RollingNumber({ value }: { value: number }) {
  const reduce = useReducedMotion();
  return (
    <span className="relative inline-flex overflow-hidden tabular-nums">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          initial={reduce ? false : { y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { y: "-100%", opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/* --------------------------------------------------------- highlighted token */

interface TokenProps {
  token: ReviewToken;
  code?: boolean;
  active: boolean;
  /** Prefix that keeps note ids unique when several panels are on a page. */
  idPrefix: string;
  onActivate: (id: string | null, el: HTMLElement | null) => void;
}

function Token({ token, code, active, idPrefix, onActivate }: TokenProps) {
  const tone = code ? toneClass[token.tone ?? "plain"] : undefined;
  if (!token.highlight) return <span className={tone}>{token.text}</span>;
  const interactive = !!token.noteId;
  return (
    <span
      data-note={token.noteId}
      tabIndex={interactive ? 0 : undefined}
      aria-describedby={interactive && active ? `${idPrefix}note-${token.noteId}` : undefined}
      onMouseEnter={interactive ? (e) => onActivate(token.noteId!, e.currentTarget) : undefined}
      onMouseLeave={interactive ? () => onActivate(null, null) : undefined}
      onFocus={interactive ? (e) => onActivate(token.noteId!, e.currentTarget) : undefined}
      onBlur={interactive ? () => onActivate(null, null) : undefined}
      className={cn(
        "rounded-[0.1875rem] outline-offset-1 transition-colors duration-150",
        code
          ? "bg-[#5a3e30] text-[#e5c2a1] shadow-[inset_0_0_0_1px_#8a5d3e]"
          : "bg-[#4a3626] px-[1px] text-[#efc59a] shadow-[inset_0_-1px_0_#b07a4a]",
        interactive && "cursor-help",
        active && "bg-[#6a4834]",
      )}
    >
      {token.text}
    </span>
  );
}

/* ----------------------------------------------------------- detail pane */

function DiffView({
  files,
  activeNote,
  idPrefix,
  labels,
  onActivate,
}: {
  files: ReviewDiffFile[];
  activeNote: string | null;
  idPrefix: string;
  labels: ReviewCenterLabels;
  onActivate: TokenProps["onActivate"];
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-[#1b1b1d] @max-[46rem]:overflow-visible">
      {files.map((f, i) => (
        <div key={f.dir + f.name} className={cn(i > 0 && "border-t border-line")}>
          <div className="flex h-9 items-center justify-between px-4 text-[0.8125rem]">
            <span className="truncate">
              <span className="text-[#818183]">{f.dir}</span>
              <span className="text-fg">{f.name}</span>
            </span>
            <span className="flex gap-2 font-mono text-[0.78125rem] tabular-nums">
              <span className="text-[#77b08d]">+{f.added}</span>
              <span className="text-[#d0817b]">-{f.removed}</span>
            </span>
          </div>
          {f.lines && (
            <div className="overflow-hidden border-t border-line pb-0.5 pt-2 font-mono text-[0.8rem] leading-5">
              {f.lines.map((l, j) => (
                <div
                  key={j}
                  className={cn(
                    "flex whitespace-pre @max-[46rem]:whitespace-break-spaces @max-[46rem]:[overflow-wrap:anywhere]",
                    l.kind === "del" && "bg-[#2a2021]",
                    l.kind === "add" && "bg-[#202626]",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "w-3.5 shrink-0 pl-[0.1875rem]",
                      l.kind === "del" ? "text-[#d08c81]" : "text-[#73a991]",
                    )}
                  >
                    {l.kind === "del" ? "-" : l.kind === "add" ? "+" : " "}
                  </span>
                  <span className="w-[1.0625rem] shrink-0 text-right text-[#78787a]">{l.number}</span>
                  <span className="sr-only">{l.kind === "del" ? labels.removed : l.kind === "add" ? labels.added : ""}</span>
                  <span className="pl-[1.875rem]">
                    {l.tokens.map((t, k) => (
                      <Token key={k} token={t} code active={!!t.noteId && t.noteId === activeNote} idPrefix={idPrefix} onActivate={onActivate} />
                    ))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function NotePopover({ note, anchor, idPrefix, title }: { note: ReviewNote; anchor: { x: number; y: number }; idPrefix: string; title: string }) {
  return (
    <motion.div
      id={`${idPrefix}note-${note.id}`}
      role="tooltip"
      initial={{ opacity: 0, y: -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -2, scale: 0.98 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      style={{ left: anchor.x - 150, top: anchor.y + 12 }}
      className="pointer-events-none absolute z-20 w-[18.75rem] @max-[46rem]:left-4! @max-[46rem]:right-4! @max-[46rem]:w-auto rounded-xl border border-line-strong bg-[#212123] p-3 pt-2.5 shadow-overlay"
    >
      <div className="flex items-center gap-1.5 text-[0.71875rem] font-medium tracking-[0.04em] text-[#e9b06a] uppercase">
        <TriangleAlert className="size-3.5" strokeWidth={1.75} />
        {title}
      </div>
      <p className="mt-1 text-[0.8125rem] leading-5 text-fg">{note.text}</p>
      {note.chip && (
        <span className="mt-2 inline-flex h-6 items-center rounded-md bg-white/[0.07] px-1.5 text-[0.78125rem] text-fg-soft">
          {note.chip}
        </span>
      )}
    </motion.div>
  );
}

function Detail({
  item,
  activeNote,
  setActiveNote,
  idPrefix,
  labels,
}: {
  item: ReviewItem;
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

  const onActivate = (id: string | null) => setActiveNote(id);
  const note = item.notes?.find((n) => n.id === activeNote);
  const stagger = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 6 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.3, delay: 0.04 * i, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <div ref={wrapRef} className="relative pr-4 pl-[1.1875rem] pt-4 pb-4 @max-[46rem]:pb-44">
      <motion.div {...stagger(0)} className="flex items-center gap-3">
        <span className="flex size-[2.0625rem] items-center justify-center rounded-lg border border-line bg-[#1f1f21] [&_svg]:size-[1.125rem]">
          {item.icon}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[0.875rem] font-medium text-fg">{item.agent.name}</span>
            {item.risks?.[0] && (
              <span className={cn("rounded-[0.3125rem] px-1.5 py-px text-[0.78125rem] leading-5", riskClass[item.risks[0]])}>
                {item.risks[0] === "high" ? labels.highRisk : labels.unsure}
              </span>
            )}
          </div>
          <div className="text-[0.78125rem] leading-4 text-[#818183]">{item.agent.model}</div>
        </div>
      </motion.div>
      <motion.h3 {...stagger(1)} className="mt-[1.1875rem] text-[0.90625rem] font-medium text-fg">
        {item.title}
      </motion.h3>
      <motion.p {...stagger(2)} className="mt-[0.6875rem] max-w-[26.25rem] text-[0.8125rem] leading-5 text-[#818183]">
        <span className="font-medium text-[#a2a2a4]">{labels.why}</span> {item.why}
      </motion.p>
      <motion.div {...stagger(3)} className="mt-4">
        {item.content.type === "diff" ? (
          <DiffView
            files={item.content.files}
            activeNote={activeNote}
            idPrefix={idPrefix}
            labels={labels}
            onActivate={(id, el) => {
              onActivate(id);
              place(el);
            }}
          />
        ) : (
          <blockquote className="ml-[0.8125rem] border-l-2 border-line-strong pl-[0.875rem] text-[0.8125rem] leading-[1.375rem] text-fg">
            {item.content.tokens.map((t, k) => (
              <Token
                key={k}
                token={t}
                active={!!t.noteId && t.noteId === activeNote}
                idPrefix={idPrefix}
                onActivate={(id, el) => {
                  onActivate(id);
                  place(el);
                }}
              />
            ))}
          </blockquote>
        )}
      </motion.div>
      {item.links && item.links.length > 0 && (
        <motion.div {...stagger(4)} className="mt-3 flex items-center gap-4 text-[0.78125rem] text-[#818183]">
          {item.links.map((l) => {
            const inner = (
              <>
                <span className="text-fg-soft [&_svg]:size-3.5">{l.icon}</span>
                {l.label}
              </>
            );
            return l.href ? (
              <a key={l.label} href={l.href} className="flex items-center gap-1.5 rounded-sm hover:text-fg">
                {inner}
              </a>
            ) : (
              <span key={l.label} className="flex items-center gap-1.5">
                {inner}
              </span>
            );
          })}
        </motion.div>
      )}
      <AnimatePresence>{note && anchor && <NotePopover key={note.id} note={note} anchor={anchor} idPrefix={idPrefix} title={labels.agentsNote} />}</AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------ component */

const actionBtn =
  "inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 text-[0.8125rem] font-medium transition-colors duration-150 " +
  "disabled:pointer-events-none [&_svg]:size-[0.9375rem] [&_svg]:stroke-[1.75]";

/** Review queue for agent output: a list of pending items with the selected one open (code or quoted text with the agent's notes), Approve / Edit / Reject / Skip with reject reasons, undo and keyboard shortcuts. */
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
  const items = useMemo(() => {
    if (!leaving || !leavingSnap || storedItems.some((i) => i.id === leavingSnap.item.id)) return storedItems;
    const copy = storedItems.slice();
    copy.splice(Math.min(leavingSnap.index, copy.length), 0, leavingSnap.item);
    return copy;
  }, [storedItems, leaving, leavingSnap]);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const live = items.filter((i) => i.id !== leaving);
  const counts = {
    all: live.length,
    high: live.filter((i) => i.risks?.includes("high")).length,
    unsure: live.filter((i) => i.risks?.includes("unsure")).length,
  };
  const visible = filter === "all" ? items : items.filter((i) => i.risks?.includes(filter) || i.id === leaving);
  const oldest = live.reduce<ReviewItem | undefined>((o, i) => (!o || i.ageMinutes > o.ageMinutes ? i : o), undefined);
  const selected = items.find((i) => i.id === selectedId);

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

  // Demo script, timed to the recording (60fps frame numbers in comments).
  const playRef = useRef({ items, reject });
  playRef.current = { items, reject };
  useEffect(() => {
    if (!autoPlay || onItemsChange) return;
    const first = itemsProp.find((i) => i.id === (defaultSelectedId ?? itemsProp[0]?.id));
    const notes = first?.notes ?? [];
    const steps: [number, () => void][] = [
      [600, () => setActiveNote(notes[0]?.id ?? null)], // f36
      [2900, () => setActiveNote(notes[1]?.id ?? null)], // f174
      [4150, () => setActiveNote(null)], // f249
      [4400, () => setReasonOpen(true)], // f264
      [4900, () => playRef.current.reject(rejectReasons[1] ?? rejectReasons[0], false)], // f294
    ];
    const ids = steps.map(([ms, fn]) => window.setTimeout(fn, ms));
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay]);

  const tabs: { value: ReviewFilter; label: string; count: number }[] = [
    { value: "all", label: t.all, count: counts.all },
    { value: "high", label: t.highRisk, count: counts.high },
    { value: "unsure", label: t.unsure, count: counts.unsure },
  ];
  const showActions = !!selected && !leaving;

  return (
    <section
      {...rest}
      aria-label={title}
      className={cn(
        "@container flex h-[37.4375rem] w-[47.25rem] max-w-full flex-col overflow-hidden rounded-[0.875rem] border border-line bg-[#1c1c1e] text-fg shadow-card",
        className,
      )}
    >
      {/* Header */}
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-4 text-[0.8125rem] @max-[46rem]:h-auto @max-[46rem]:min-h-12 @max-[46rem]:flex-wrap @max-[46rem]:gap-y-1 @max-[46rem]:py-2">
        <BadgeCheck className="size-[0.9375rem] text-[#74b0e4]" strokeWidth={1.75} />
        <h2 className="text-[0.84375rem] font-medium text-fg">{title}</h2>
        <div
          role="progressbar"
          aria-label={t.reviewed}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={reviewed}
          className="ml-1 h-[0.3125rem] w-20 overflow-hidden rounded-full bg-[#2a2a2c]"
        >
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#2b3a49] to-[#6a8bab]"
            animate={{ width: `${total > 0 ? (reviewed / total) * 100 : 0}%` }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
        <span className="flex items-center gap-1 text-[#88888a]">
          <span className="font-medium text-fg">
            <RollingNumber value={reviewed} />
          </span>
          {t.reviewedOf(total)}
          <span className="px-1.5 text-faint">·</span>
          {t.oldest}
          {oldest && <span className="font-medium text-[#efba88]">{t.minutes(oldest.ageMinutes)}</span>}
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
              <span role="status" className="flex items-center gap-1.5 text-[#88888a]">
                {last.rejected ? (
                  <X className="size-3.5 text-danger" strokeWidth={2} />
                ) : (
                  <Check className="size-3.5 text-success" strokeWidth={2} />
                )}
                {last.label}
              </span>
              <button
                type="button"
                onClick={undo}
                className="-mr-1 inline-flex h-7 items-center gap-1.5 rounded-md px-1 font-medium text-fg hover:bg-raised"
              >
                <RotateCcw className="size-3.5 text-fg-soft" strokeWidth={1.75} />
                {t.undo}
                <Kbd>Z</Kbd>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <div className="flex min-h-0 flex-1 @max-[46rem]:flex-col">
        {/* Queue */}
        <aside className="flex w-[16.6875rem] shrink-0 flex-col border-r border-line bg-canvas @max-[46rem]:max-h-[12.5rem] @max-[46rem]:w-full @max-[46rem]:border-r-0 @max-[46rem]:border-b">
          <ToggleGroup.Root
            type="single"
            value={filter}
            onValueChange={(v) => v && setFilter(v as ReviewFilter)}
            aria-label={t.filter}
            className="flex h-[2.5625rem] shrink-0 items-center gap-1 border-b border-line px-2"
          >
            {tabs.map((tab) => (
              <ToggleGroup.Item
                key={tab.value}
                value={tab.value}
                className={cn(
                  "inline-flex h-6 items-center gap-1.5 rounded-md border border-transparent px-[0.5625rem] text-[0.8125rem] text-[#878689] transition-colors hover:text-fg",
                  "data-[state=on]:border-line data-[state=on]:bg-[#1c1c1e] data-[state=on]:text-fg",
                )}
              >
                {tab.label}
                <span className="text-[#7f838c] tabular-nums">{tab.count}</span>
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
          <ul className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 py-2" aria-label={t.queue}>
            <AnimatePresence initial={!reduce}>
              {visible.map((it, i) => {
                const isSel = it.id === selectedId && !leaving;
                const isLeaving = it.id === leaving;
                return (
                  <motion.li
                    key={it.id}
                    layout={!reduce}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: isLeaving ? 0.45 : 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, marginTop: -2 }}
                    transition={{ duration: 0.3, delay: isLeaving ? 0 : Math.min(i, 8) * 0.03, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <button
                      type="button"
                      aria-current={isSel || undefined}
                      disabled={isLeaving}
                      onClick={() => {
                        setSelectedId(it.id);
                        setReasonOpen(false);
                        setActiveNote(null);
                      }}
                      className={cn(
                        "flex h-14 w-full items-center gap-[0.5625rem] rounded-[0.625rem] pr-2.5 pl-2 text-left transition-colors duration-150",
                        isSel ? "bg-[#2a2a2c]" : "hover:bg-[#252527]",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-[1.625rem] shrink-0 items-center justify-center rounded-md border border-line [&_svg]:size-4",
                          isSel ? "bg-[#202022]" : "bg-[#19191b]",
                        )}
                      >
                        {it.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="min-w-0 flex-1 truncate text-[0.8125rem] leading-5 text-[#e6e6e8]">
                            {it.title}
                          </span>
                          {isLeaving ? (
                            <X className="size-3.5 self-center text-danger" strokeWidth={2} />
                          ) : (
                            <span
                              className={cn(
                                "text-[0.78125rem] tabular-nums",
                                it.id === oldest?.id ? "text-[#efba88]" : "text-[#5f5f62]",
                              )}
                            >
                              {t.minutes(it.ageMinutes)}
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-[0.78125rem] leading-[1.125rem] text-[#88888a]">{it.kind}</span>
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </aside>

        {/* Detail */}
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-hidden @max-[46rem]:overflow-auto">
            <AnimatePresence mode="wait" initial={false}>
              {selected && (
                <motion.div
                  key={selected.id}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.12 }}
                >
                  <Detail item={selected} activeNote={activeNote} setActiveNote={setActiveNote} idPrefix={idPrefix} labels={t} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <AnimatePresence>
            {showActions && (
              <motion.div
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1, height: reasonOpen ? 83 : 51 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-x-0 bottom-0 z-10 overflow-hidden border-t border-line bg-[#1c1c1e] px-4 @max-[46rem]:h-auto!"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {reasonOpen ? (
                    <motion.div
                      key="why"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      role="group"
                      aria-label={t.rejectPrompt}
                    >
                      <div className="flex h-[3.125rem] items-center gap-2 @max-[46rem]:h-auto @max-[46rem]:min-h-[3.125rem] @max-[46rem]:flex-wrap @max-[46rem]:py-2">
                        <span className="mr-1 text-[0.84375rem] text-[#a0a0a2]">{t.rejectQuestion}</span>
                        {rejectReasons.map((r, i) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => reject(r)}
                            className={cn(actionBtn, "border border-line bg-[#232325] pl-1.5 text-fg hover:bg-raised")}
                          >
                            <Kbd className="text-subtle">{i + 1}</Kbd>
                            {r}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setReasonOpen(false)}
                        className="-mt-1 rounded-sm text-[0.8125rem] text-[#5f5f62] hover:text-muted"
                      >
                        {t.escape}
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="actions"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="flex h-[3.125rem] items-center gap-[0.4375rem] @max-[46rem]:h-auto @max-[46rem]:min-h-[3.125rem] @max-[46rem]:flex-wrap @max-[46rem]:py-2"
                    >
                      <button
                        type="button"
                        onClick={approve}
                        className={cn(actionBtn, "bg-solid pr-1.5 text-solid-fg shadow-button hover:bg-solid-hover")}
                      >
                        <Check />
                        {t.approve}
                        <Kbd className="ml-1 h-4 min-w-4 bg-black/[0.12] text-[#555]">A</Kbd>
                      </button>
                      <button
                        type="button"
                        disabled={!selected?.editable}
                        onClick={() => selected && onEdit?.(selected.id, selected)}
                        className={cn(
                          actionBtn,
                          "border border-line pr-1.5 text-fg hover:bg-raised disabled:border-white/[0.04] disabled:text-[#5c5c5f]",
                          selected?.editable && "bg-[#232325]",
                        )}
                      >
                        <SquarePen />
                        {t.edit}
                        <Kbd className={cn("ml-1 h-4 min-w-4", !selected?.editable && "text-faint")}>E</Kbd>
                      </button>
                      <button
                        type="button"
                        onClick={() => setReasonOpen(true)}
                        aria-expanded={reasonOpen}
                        className={cn(actionBtn, "border border-line bg-[#232325] pr-1.5 text-fg hover:bg-raised [&_svg]:text-fg-soft")}
                      >
                        <X />
                        {t.reject}
                        <Kbd className="ml-1">R</Kbd>
                      </button>
                      <button
                        type="button"
                        onClick={skip}
                        className={cn(actionBtn, "border border-line bg-[#232325] pr-1.5 text-fg hover:bg-raised [&_svg]:text-fg-soft")}
                      >
                        <ChevronRight />
                        {t.skip}
                        <Kbd className="ml-1">S</Kbd>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
