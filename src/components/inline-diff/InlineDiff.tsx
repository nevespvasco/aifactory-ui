import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, Sparkles, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface DiffSuggestion {
  /** Unique id. */
  id: string;
  /** Text proposed for removal. */
  del?: string;
  /** Text proposed for insertion. */
  ins?: string;
}

/** Plain text or a suggestion, in reading order. */
export type DiffSegment = string | DiffSuggestion;
export type DiffDecision = "accept" | "reject";

/** Every UI text, so the diff can be translated. */
export interface InlineDiffLabels {
  /** Accessible description of a pending suggestion. */
  suggestionHint: string;
  /** Accessible name of the toolbar over the active suggestion. */
  suggestionActions: string;
  /** Accept button in the toolbar. */
  accept: string;
  /** Reject button in the toolbar. */
  reject: string;
  /** Singular / plural noun in the footer. */
  noun: [string, string];
  /** Accessible name of the previous-suggestion button. */
  previous: string;
  /** Accessible name of the next-suggestion button. */
  next: string;
  /** Footer "Reject all" button. */
  rejectAll: string;
  /** Footer "Accept all" button. */
  acceptAll: string;
  /** Accessible name of a pending suggestion. */
  suggestionLabel: (
    index: number,
    total: number,
    del?: string,
    ins?: string,
  ) => string;
  /** Footer text once every suggestion is decided. */
  allReviewed: string;
  /** Footer button that restores every suggestion once all are decided. */
  undo: string;
  /** Description of the toolbar accept button (its name is its visible text, "Accept Y"). */
  acceptSuggestion: string;
  /** Description of the toolbar reject button (its name is its visible text, "Reject N"). */
  rejectSuggestion: string;
  /** Announcement after a suggestion is resolved. */
  resolved: (
    decision: DiffDecision,
    del: string | undefined,
    ins: string | undefined,
    remaining: number,
    noun: string,
  ) => string;
  /** Announcement after "Accept all" / "Reject all". */
  resolvedAll: (
    decision: DiffDecision,
    count: number,
    noun: string,
    reviewed: string,
  ) => string;
}

export interface InlineDiffProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "title" | "children"
> {
  /** The document: plain strings interleaved with suggestions. */
  segments: DiffSegment[];
  /** Header line, e.g. who suggested the edit. */
  title?: ReactNode;
  /** Header icon. */
  icon?: ReactNode;
  /** Decision per suggestion id (controlled). `autoPlay` does not run while this is set. */
  decisions?: Record<string, DiffDecision>;
  /** Decisions at mount when uncontrolled. */
  defaultDecisions?: Record<string, DiffDecision>;
  /** Called with all decisions whenever one is made (also by `autoPlay`). */
  onDecisionsChange?: (decisions: Record<string, DiffDecision>) => void;
  /** Called when one suggestion is resolved by the user (never by `autoPlay`). */
  onResolve?: (id: string, decision: DiffDecision) => void;
  /** Called by "Accept all". */
  onAcceptAll?: () => void;
  /** Called by "Reject all". */
  onRejectAll?: () => void;
  /** Scripted walkthrough: activates each pending suggestion in turn and applies these decisions. Only runs when uncontrolled; it reports through `onDecisionsChange`, never `onResolve`. */
  autoPlay?: DiffDecision[];
  /** Delay before the toolbar opens on the next suggestion during `autoPlay`, ms. A list gives one delay per step (the last one repeats). */
  autoPlayDelay?: number | number[];
  /** Time the toolbar stays open before the decision is applied during `autoPlay`, ms. */
  autoPlayHold?: number;
  /** Singular / plural noun in the footer. */
  noun?: [string, string];
  /** Override any UI text; `labels.noun` wins over `noun`. */
  labels?: Partial<InlineDiffLabels>;
}

const defaultLabels: InlineDiffLabels = {
  suggestionHint: "Suggestion. Press Y to accept, N to reject.",
  suggestionActions: "Review suggestion",
  accept: "Accept",
  reject: "Reject",
  noun: ["suggestion", "suggestions"],
  previous: "Previous suggestion",
  next: "Next suggestion",
  rejectAll: "Reject all",
  acceptAll: "Accept all",
  suggestionLabel: (index, total, del, ins) =>
    `${del && ins ? `${del} ${ins}, replacement` : del ? `${del}, removal` : `${ins}, insertion`} suggestion ${index} of ${total}. Press Y to accept, N to reject.`,
  allReviewed: "All changes reviewed",
  undo: "Undo",
  acceptSuggestion: "Accept suggestion",
  rejectSuggestion: "Reject suggestion",
  resolved: (decision, del, ins, remaining, noun) =>
    `${decision === "accept" ? "Accepted" : "Rejected"}: ${del && ins ? `Replace “${del.trim()}” with “${ins.trim()}”` : del ? `Remove “${del.trim()}”` : `Insert “${ins?.trim()}”`}. ${remaining} ${noun} left.`,
  resolvedAll: (decision, count, noun, reviewed) =>
    `${decision === "accept" ? "Accepted" : "Rejected"}: ${count} ${noun}. ${reviewed}.`,
};

const QUINT = "cubic-bezier(0.22,1,0.36,1)";
const isSuggestion = (s: DiffSegment): s is DiffSuggestion =>
  typeof s !== "string";

/** Every piece of a suggestion animates between pending, kept and dropped with the same transitions. */
const morph =
  "[transition:background-color_.36s_ease,color_.36s_ease,text-decoration-color_.3s_ease,padding_.46s_cubic-bezier(0.22,1,0.36,1),font-size_.46s_cubic-bezier(0.22,1,0.36,1),margin-left_.46s_cubic-bezier(0.22,1,0.36,1),opacity_.3s_ease]";
const gone = "bg-clip-padding p-0 text-[0px] opacity-0";
const navButton =
  "grid size-8 place-items-center rounded-lg text-white/50 [transition:color_.16s_ease,background-color_.16s_ease,opacity_.16s_ease] hover:bg-white/4 hover:text-white/90 disabled:pointer-events-none disabled:opacity-40";

const delClass = (state: "pending" | "keep" | "drop") =>
  cn(
    "box-decoration-clone rounded-[4.5px] line-through",
    morph,
    state === "pending" &&
      "bg-[#ff6b5f]/14 px-[2.3px] py-[1.1px] text-muted decoration-white/46 group-hover:bg-[#ff6b5f]/22 group-hover:text-fg-soft group-data-active:bg-[#ff6b5f]/22 group-data-active:text-fg-soft",
    state === "keep" && "bg-transparent p-0 text-fg decoration-transparent",
    state === "drop" &&
      cn("bg-[#ff6b5f]/14 text-muted decoration-white/46", gone),
  );
const insClass = (state: "pending" | "keep" | "drop", spaced: boolean) =>
  cn(
    "box-decoration-clone rounded-[4.5px] text-fg no-underline",
    morph,
    state === "pending" &&
      cn(
        "bg-[#7dcf9f]/14 px-[2.3px] py-[1.1px] group-hover:bg-[#7dcf9f]/22 group-data-active:bg-[#7dcf9f]/22",
        spaced && "ml-[3.4px]",
      ),
    state === "keep" && "ml-0 bg-transparent p-0",
    state === "drop" && cn("ml-0 bg-[#7dcf9f]/14", gone),
  );

const CheckIcon = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-[18.5px] shrink-0"
  >
    <path d="M5.5 12.5l4.5 4.5 8.5-9.5" />
  </svg>
);
const CrossIcon = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-[18.5px] shrink-0"
  >
    <path d="M7 7l10 10M17 7 7 17" />
  </svg>
);
const Cap = ({ children, dark }: { children: string; dark?: boolean }) => (
  <kbd
    className={cn(
      "flex size-[18.5px] items-center justify-center rounded-[4.5px] font-sans text-[11.5px] leading-none font-medium",
      dark ? "bg-white/8 text-muted" : "bg-black/8 text-surface/60",
    )}
  >
    {children}
  </kbd>
);

/** A footer layer: the open one fades in a beat after the other has left. */
const layerStyle = (open: boolean) =>
  open
    ? {
        opacity: 1,
        transform: "none",
        filter: "none",
        visibility: "visible" as const,
        transition: `opacity .32s ease .08s, transform .46s ${QUINT} .08s, filter .32s ease .08s, visibility 0s`,
      }
    : {
        opacity: 0,
        transform: "translateY(4px)",
        filter: "blur(2px)",
        visibility: "hidden" as const,
        transition: `opacity .26s ease, transform .42s ${QUINT}, filter .26s ease, visibility 0s ease .42s`,
      };

/** Paragraph with inline AI suggestions that can be accepted or rejected one by one or all at once. */
export function InlineDiff({
  segments,
  title,
  icon = <Sparkles />,
  decisions: decisionsProp,
  defaultDecisions,
  onDecisionsChange,
  onResolve,
  onAcceptAll,
  onRejectAll,
  autoPlay,
  autoPlayDelay = 550,
  autoPlayHold = 1150,
  noun,
  labels,
  className,
  ...rest
}: InlineDiffProps) {
  const t: InlineDiffLabels = {
    ...defaultLabels,
    ...(noun && { noun }),
    ...labels,
  };
  const [resolved, setResolved] = useControllableState<
    Record<string, DiffDecision>
  >({
    value: decisionsProp,
    defaultValue: defaultDecisions ?? {},
    onChange: onDecisionsChange,
  });
  const [active, setActive] = useState<string | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, below: false });
  const suggestionIds = segments.filter(isSuggestion).map((x) => x.id);
  const total = suggestionIds.length;
  const bodyRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const spans = useRef(new Map<string, HTMLSpanElement>());
  const step = useRef(0);
  const touched = useRef(false);
  const started = useRef(false);
  const pendingCount = useRef(0);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const pending = segments.filter(isSuggestion).filter((s) => !resolved[s.id]);
  const pendingIds = pending.map((s) => s.id).join("|");
  const reviewed = total > 0 && pending.length === 0;
  const decided = total - pending.length;
  const [announce, setAnnounce] = useState("");
  pendingCount.current = pending.length;

  const apply = useCallback(
    (id: string, d: DiffDecision) => {
      setResolved((p) => (p[id] ? p : { ...p, [id]: d }));
      setActive((a) => (a === id ? null : a));
      const sug = segments.filter(isSuggestion).find((x) => x.id === id);
      if (sug) {
        const remaining = Math.max(0, pendingCount.current - 1);
        const nounWord = remaining === 1 ? t.noun[0] : t.noun[1];
        setAnnounce(t.resolved(d, sug.del, sug.ins, remaining, nounWord));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setResolved, segments, t.resolved, t.noun[0], t.noun[1]],
  );
  const resolve = (id: string, d: DiffDecision) => {
    apply(id, d);
    onResolve?.(id, d);
  };
  const resolveAll = (d: DiffDecision) => {
    setResolved((p) => ({
      ...p,
      ...Object.fromEntries(pending.map((s) => [s.id, d])),
    }));
    setActive(null);
    setAnnounce(
      t.resolvedAll(
        d,
        pending.length,
        pending.length === 1 ? t.noun[0] : t.noun[1],
        t.allReviewed,
      ),
    );
    pending.forEach((s) => onResolve?.(s.id, d));
    (d === "accept" ? onAcceptAll : onRejectAll)?.();
  };
  const move = (dir: 1 | -1) => {
    if (!pending.length) return;
    const i = pending.findIndex((s) => s.id === active);
    const next =
      pending[(i + dir + pending.length) % pending.length] ?? pending[0]!;
    setActive(next.id);
    spans.current.get(next.id)?.focus({ preventScroll: true });
  };
  const open = (id: string) => {
    clearTimeout(closeTimer.current);
    setActive(id);
  };
  const close = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setActive(null), 100);
  };
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // Toolbar placement: centred above the suggestion, below when it sits on the first line.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const el = active ? spans.current.get(active) : null;
    if (!body || !el) return;
    const place = () => {
      const b = body.getBoundingClientRect();
      const r = el.getClientRects()[0];
      if (!r) return;
      const para =
        body.querySelector("p")?.getBoundingClientRect().top ?? b.top;
      const below = r.top - para < 12;
      const half = 121.25;
      const x = Math.max(
        half + 22,
        Math.min(b.width - half - 22, r.left + r.width / 2 - b.left),
      );
      setPos({
        x,
        y: below ? r.bottom - b.top + 7 : r.top - b.top - 48.5,
        below,
      });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(body);
    return () => ro.disconnect();
  }, [active]);

  // Scripted walkthrough.
  useEffect(() => {
    if (!autoPlay || decisionsProp !== undefined) return;
    const first = pendingIds.split("|")[0];
    if (!first) return;
    const decision = autoPlay[step.current];
    const delay = Array.isArray(autoPlayDelay)
      ? (autoPlayDelay[Math.min(step.current, autoPlayDelay.length - 1)] ?? 550)
      : autoPlayDelay;
    const t1 = setTimeout(() => {
      if (touched.current) return;
      started.current = true;
      setActive(first);
    }, delay);
    const t2 = decision
      ? setTimeout(() => {
          if (!started.current) return;
          step.current += 1;
          apply(first, decision);
        }, delay + autoPlayHold)
      : undefined;
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [
    autoPlay,
    autoPlayDelay,
    autoPlayHold,
    pendingIds,
    apply,
    decisionsProp === undefined,
  ]);

  const onKey = (e: KeyboardEvent, id: string) => {
    const k = e.key.toLowerCase();
    if (k === "y") resolve(id, "accept");
    else if (k === "n") resolve(id, "reject");
    else if (k === "enter" || k === " ") setActive(id);
    else if (k === "escape") setActive(null);
    else if (k === "arrowright") move(1);
    else if (k === "arrowleft") move(-1);
    else return;
    e.preventDefault();
  };
  const onBlur = (e: FocusEvent, id: string) => {
    const to = e.relatedTarget as Node | null;
    if (to && toolbarRef.current?.contains(to)) return;
    if (to && [...spans.current.values()].includes(to as HTMLSpanElement))
      return;
    setActive((a) => (a === id ? null : a));
  };

  return (
    <section
      {...rest}
      onPointerEnter={(e) => {
        touched.current = true;
        rest.onPointerEnter?.(e);
      }}
      onFocus={(e) => {
        touched.current = true;
        rest.onFocus?.(e);
      }}
      className={cn(
        "@container relative w-full max-w-[520px] rounded-[11.5px] bg-surface ring-card",
        className,
      )}
    >
      <span
        role="status"
        className="absolute -top-px -left-px size-px overflow-hidden text-[14.95px] leading-[1.5] whitespace-nowrap text-fg [clip:rect(0,0,0,0)]"
      >
        {announce}
      </span>
      <div className="overflow-x-clip rounded-[inherit]">
        <div
          ref={bodyRef}
          className="relative px-[18.5px] pt-[18.5px] pb-[20.7px]"
        >
          {title && (
            <div className="mb-[9px] flex items-center gap-[6.5px] text-[13.8px] leading-[16px] text-fg-soft">
              <span className="grid size-[18.5px] shrink-0 place-items-center [&_svg]:size-[18.5px] [&_svg]:stroke-[1.5]">
                {icon}
              </span>
              <span className="relative -top-[0.5px]">{title}</span>
            </div>
          )}
          <p className="text-[14.95px] leading-[25.3px] text-fg">
            {segments.map((s, i) => {
              if (!isSuggestion(s)) return <span key={i}>{s}</span>;
              const d = resolved[s.id];
              const delState = d === "accept" ? "drop" : d ? "keep" : "pending";
              const insState = d === "reject" ? "drop" : d ? "keep" : "pending";
              const parts = (
                <>
                  {s.del && <del className={delClass(delState)}>{s.del}</del>}
                  {s.del && s.ins && <span className="text-[0px]"> </span>}
                  {s.ins && (
                    <ins className={insClass(insState, !!s.del)}>{s.ins}</ins>
                  )}
                </>
              );
              if (d) return <span key={s.id}>{parts}</span>;
              const isActive = active === s.id;
              return (
                <span
                  key={s.id}
                  ref={(el) => {
                    if (el) spans.current.set(s.id, el);
                    else spans.current.delete(s.id);
                  }}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isActive}
                  aria-label={t.suggestionLabel(
                    suggestionIds.indexOf(s.id) + 1,
                    total,
                    s.del,
                    s.ins,
                  )}
                  onClick={() => open(s.id)}
                  onFocus={() => open(s.id)}
                  onBlur={(e) => onBlur(e, s.id)}
                  onMouseEnter={() => open(s.id)}
                  onMouseLeave={close}
                  onKeyDown={(e) => onKey(e, s.id)}
                  data-active={isActive || undefined}
                  className="group cursor-pointer"
                >
                  {parts}
                </span>
              );
            })}
          </p>

          <div
            ref={toolbarRef}
            role="group"
            aria-label={t.suggestionActions}
            aria-hidden={!active}
            onMouseEnter={() => clearTimeout(closeTimer.current)}
            onMouseLeave={close}
            style={{
              left: pos.x,
              top: pos.y,
              ...(active
                ? {
                    opacity: 1,
                    transform: "none",
                    visibility: "visible",
                    transition: `opacity .16s ease, transform .28s ${QUINT}, visibility 0s, left .09s ease-out, top .09s ease-out`,
                  }
                : {
                    opacity: 0,
                    transform: `translateY(${pos.below ? -4 : 4}px) scale(0.96)`,
                    visibility: "hidden",
                    transition: `opacity .16s ease, transform .24s ${QUINT}, visibility 0s ease .24s, left .09s ease-out, top .09s ease-out`,
                  }),
            }}
            className="absolute z-10 -ml-[121.25px] flex gap-1 rounded-[11.5px] bg-[#232326] p-[4.75px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]"
          >
            <button
              type="button"
              tabIndex={-1}
              aria-keyshortcuts="Y"
              aria-description={t.acceptSuggestion}
              onClick={() => active && resolve(active, "accept")}
              className="flex h-8 items-center gap-[7px] rounded-[7px] bg-white/90 pr-[7px] pl-[9px] text-[14.95px] font-medium text-surface transition-opacity hover:opacity-90"
            >
              <CheckIcon />
              {t.accept}
              <Cap>Y</Cap>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-keyshortcuts="N"
              aria-description={t.rejectSuggestion}
              onClick={() => active && resolve(active, "reject")}
              className="flex h-8 items-center gap-[7px] rounded-[7px] bg-[#232326] pr-[7px] pl-[9px] text-[14.95px] font-medium text-white ring-card transition-colors hover:bg-[#2c2c2f]"
            >
              <span className="text-white/50 light:text-black/60">
                <CrossIcon />
              </span>
              {t.reject}
              <Cap dark>N</Cap>
            </button>
          </div>
        </div>

        <footer className="grid border-t border-white/8 pt-[9px] pr-[9px] pb-[9.5px] pl-[18.5px] text-[14.95px]">
          <div
            style={layerStyle(reviewed)}
            aria-hidden={!reviewed}
            className="col-start-1 row-start-1 flex min-w-0 items-center gap-[9px]"
          >
            <span className="flex items-center gap-[6.5px] font-medium text-fg">
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className={cn(
                  "size-[18.5px] [stroke-dashoffset:1]",
                  reviewed &&
                    "animate-[ui-draw_0.42s_cubic-bezier(0.22,1,0.36,1)_0.22s_forwards]",
                )}
              >
                <path
                  d="M4.5 12.5l5 5L19.5 7"
                  pathLength={1}
                  className="[stroke-dasharray:1]"
                />
              </svg>
              {t.allReviewed}
            </span>
            <button
              type="button"
              disabled={decided === 0}
              onClick={() => {
                setResolved({});
                setAnnounce("");
                step.current = 0;
              }}
              className="ml-auto flex h-8 items-center gap-[7px] rounded-[7px] bg-surface pr-[11.5px] pl-[9px] font-medium text-white ring-card [transition:background-color_.16s_ease,opacity_.16s_ease,transform_.16s_cubic-bezier(0.22,1,0.36,1)] hover:bg-[#232326] active:[transform:scale(0.97)] disabled:pointer-events-none disabled:opacity-40"
            >
              <Undo2 className="size-[18.5px] text-white/50" />
              {t.undo}
            </button>
          </div>
          <div
            style={layerStyle(!reviewed)}
            aria-hidden={reviewed}
            className="col-start-1 row-start-1 flex min-w-0 items-center gap-[9px] @max-[32rem]:flex-wrap @max-[32rem]:gap-y-2"
          >
            <span className="grid h-[23px] min-w-[23px] place-items-center rounded-[6px] bg-white/8 px-1 text-[13.8px] font-medium text-fg tabular-nums">
              {pending.length}
            </span>
            <span className="text-fg-soft">
              {pending.length === 1 ? t.noun[0] : t.noun[1]}
            </span>
            <span className="ml-auto flex items-center gap-[9px]">
              <span className="flex items-center gap-[2.5px]">
                <button
                  type="button"
                  aria-label={t.previous}
                  disabled={!pending.length}
                  onClick={() => move(-1)}
                  className={navButton}
                >
                  <ChevronLeft className="size-[18.5px]" />
                </button>
                <button
                  type="button"
                  aria-label={t.next}
                  disabled={!pending.length}
                  onClick={() => move(1)}
                  className={navButton}
                >
                  <ChevronRight className="size-[18.5px]" />
                </button>
              </span>
              <button
                type="button"
                disabled={!pending.length}
                onClick={() => resolveAll("reject")}
                className="h-8 rounded-[7px] bg-surface px-[11.5px] font-medium text-white ring-card [transition:background-color_.16s_ease,opacity_.16s_ease,transform_.16s_cubic-bezier(0.22,1,0.36,1)] hover:bg-[#232326] active:[transform:scale(0.97)] disabled:pointer-events-none disabled:opacity-40"
              >
                {t.rejectAll}
              </button>
              <button
                type="button"
                disabled={!pending.length}
                onClick={() => resolveAll("accept")}
                className="h-8 rounded-[7px] bg-white/90 px-[11.5px] font-medium text-surface [transition:opacity_.16s_ease] hover:opacity-90 disabled:pointer-events-none disabled:opacity-40"
              >
                {t.acceptAll}
              </button>
            </span>
          </div>
        </footer>
      </div>
    </section>
  );
}
