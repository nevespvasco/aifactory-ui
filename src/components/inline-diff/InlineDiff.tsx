import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check, ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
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
  /** Accessible name of the toolbar's accept button. */
  acceptSuggestion: string;
  /** Accessible name of the toolbar's reject button. */
  rejectSuggestion: string;
  /** Announcement after a suggestion is resolved. */
  resolved: (
    decision: DiffDecision,
    del: string | undefined,
    ins: string | undefined,
    remaining: number,
    noun: string,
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
  /** Delay before the toolbar opens on the next suggestion during `autoPlay`, ms. */
  autoPlayDelay?: number;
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
    `Suggestion ${index} of ${total}: ${del && ins ? `replace “${del}” with “${ins}”` : del ? `remove “${del}”` : `insert “${ins}”`}. Press Y to accept, N to reject.`,
  allReviewed: "All changes reviewed",
  undo: "Undo",
  acceptSuggestion: "Accept suggestion",
  rejectSuggestion: "Reject suggestion",
  resolved: (decision, del, ins, remaining, noun) =>
    `${decision === "accept" ? "Accepted" : "Rejected"}: ${del && ins ? `Replace “${del.trim()}” with “${ins.trim()}”` : del ? `Remove “${del.trim()}”` : `Insert “${ins?.trim()}”`}. ${remaining} ${noun}`,
};

const EASE = [0.22, 1, 0.36, 1] as const;
const navButton =
  "grid size-8 place-items-center rounded-lg text-white/50 transition-colors duration-160 hover:bg-white/4 hover:text-white/90 disabled:pointer-events-none disabled:opacity-45";
const isSuggestion = (s: DiffSegment): s is DiffSuggestion =>
  typeof s !== "string";

/** Text that fades and collapses (font size and padding) before it unmounts. CSS transitions only. */
function Vanish({
  children,
  className,
  onDone,
}: {
  children: string;
  className?: string;
  onDone: () => void;
}) {
  const [out, setOut] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const t1 = setTimeout(() => setOut(true), reduce ? 0 : 20);
    const t2 = setTimeout(onDone, reduce ? 0 : 700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span
      aria-hidden
      className={cn(
        className,
        "inline-block overflow-hidden whitespace-nowrap leading-[1.6667]",
      )}
      style={{
        opacity: out ? 0 : 1,
        fontSize: out ? 0 : undefined,
        paddingLeft: out ? 0 : undefined,
        paddingRight: out ? 0 : undefined,
        marginLeft: out ? 0 : undefined,
        transition:
          "opacity 0.3s ease, font-size 0.46s cubic-bezier(0.22, 1, 0.36, 1), padding 0.46s cubic-bezier(0.22, 1, 0.36, 1), margin 0.46s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.36s ease",
      }}
    >
      {children}
    </span>
  );
}

const delClass =
  "rounded-[4.5px] bg-[#ff6b5f]/14 px-[2px] text-white/46 line-through";
const insClass = "rounded-[4.5px] bg-[#7dcf9f]/14 px-[2px] text-fg";
const Cap = ({ children, dark }: { children: string; dark?: boolean }) => (
  <kbd
    className={cn(
      "grid size-[1.125rem] place-items-center rounded-[0.25rem] font-sans text-[0.65625rem] font-medium",
      dark ? "bg-raised text-muted" : "bg-black/10 text-black/50",
    )}
  >
    {children}
  </kbd>
);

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
  const [gone, setGone] = useState<Record<string, true>>({});
  const [active, setActive] = useState<string | null>(null);
  const [pos, setPos] = useState<{
    x: number;
    y: number;
    below: boolean;
  } | null>(null);
  const suggestionIds = segments.filter(isSuggestion).map((x) => x.id);
  const total = suggestionIds.length;
  const bodyRef = useRef<HTMLDivElement>(null);
  const spans = useRef(new Map<string, HTMLSpanElement>());
  const step = useRef(0);
  const pendingCount = useRef(0);

  const pending = segments.filter(isSuggestion).filter((s) => !resolved[s.id]);
  const pendingIds = pending.map((s) => s.id).join("|");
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
      const half = 120;
      const x = Math.max(
        half + 22,
        Math.min(b.width - half - 22, r.left + r.width / 2 - b.left),
      );
      setPos({
        x,
        y: below ? r.bottom - b.top + 8 : r.top - b.top - 48,
        below,
      });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(body);
    return () => ro.disconnect();
  }, [active, pendingIds]);

  // Scripted walkthrough.
  useEffect(() => {
    if (!autoPlay || decisionsProp !== undefined) return;
    const first = pendingIds.split("|")[0];
    if (!first) return;
    const decision = autoPlay[step.current];
    const t1 = setTimeout(() => setActive(first), autoPlayDelay);
    const t2 = decision
      ? setTimeout(() => {
          step.current += 1;
          apply(first, decision);
        }, autoPlayDelay + autoPlayHold)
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

  return (
    <section
      {...rest}
      className={cn(
        "@container relative w-full overflow-x-clip max-w-[520px] rounded-[11.5px] bg-surface ring-card",
        className,
      )}
    >
      <span role="status" className="sr-only">
        {announce}
      </span>
      <div ref={bodyRef} className="relative px-[18.5px] pt-[18.5px] pb-[22px]">
        {title && (
          <header className="mb-[8.5px] flex items-center gap-[7px] text-[14px] leading-[16px] text-fg-soft">
            <span className="grid size-[18.5px] place-items-center [&_svg]:size-[18.5px] [&_svg]:stroke-[1.5]">
              {icon}
            </span>
            {title}
          </header>
        )}
        <p className="text-[15px] leading-[25px] text-fg">
          {segments.map((s, i) => {
            if (!isSuggestion(s)) return <span key={i}>{s}</span>;
            const d = resolved[s.id];
            if (d) {
              const keep = d === "accept" ? s.ins : s.del;
              const drop = d === "accept" ? s.del : s.ins;
              return (
                <span key={s.id}>
                  {d === "reject" && keep}
                  {drop && !gone[s.id] && (
                    <Vanish
                      className={
                        d === "accept" ? delClass : cn(insClass, "ml-2")
                      }
                      onDone={() => setGone((p) => ({ ...p, [s.id]: true }))}
                    >
                      {drop}
                    </Vanish>
                  )}
                  {d === "accept" && keep}
                </span>
              );
            }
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
                onClick={() => setActive(isActive ? null : s.id)}
                onFocus={() => setActive(s.id)}
                onKeyDown={(e) => onKey(e, s.id)}
                data-active={isActive || undefined}
                className="group cursor-pointer rounded-[4.5px] px-[2px]"
              >
                {s.del && (
                  <del
                    className={cn(
                      delClass,
                      "box-decoration-clone px-0 transition-colors duration-360 ease-[ease] group-hover:bg-[#ff6b5f]/22 group-data-active:bg-[#ff6b5f]/22",
                    )}
                  >
                    {s.del}
                  </del>
                )}
                {s.ins && (
                  <ins
                    className={cn(
                      insClass,
                      "box-decoration-clone px-0 no-underline transition-colors duration-360 ease-[ease] group-hover:bg-[#7dcf9f]/22 group-data-active:bg-[#7dcf9f]/22",
                      s.del && "ml-2",
                    )}
                  >
                    {s.ins}
                  </ins>
                )}
              </span>
            );
          })}
        </p>

        {pos && (
          <div
            role="toolbar"
            aria-label={t.suggestionActions}
            aria-hidden={!active}
            style={{
              left: pos.x,
              top: pos.y,
              ...(active
                ? {
                    opacity: 1,
                    transform: "none",
                    visibility: "visible",
                    transition: "opacity 0.16s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s",
                  }
                : {
                    opacity: 0,
                    transform: "translateY(4px) scale(0.96)",
                    visibility: "hidden",
                    transition: "opacity 0.16s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s ease 0.24s",
                  }),
            }}
            className="absolute z-10 -ml-[7.5rem] flex gap-1 rounded-[0.6875rem] border border-line-strong bg-canvas p-1 shadow-overlay"
          >
            <button
              type="button"
              tabIndex={-1}
              aria-label={t.acceptSuggestion}
              onClick={() => active && resolve(active, "accept")}
              className="flex h-8 items-center gap-[0.5rem] rounded-md bg-solid pr-[0.5rem] pl-[0.625rem] text-[0.9375rem] font-medium text-solid-fg transition-opacity hover:opacity-90 active:scale-[0.97]"
            >
              <Check className="size-[0.9375rem] stroke-[1.75]" />
              {t.accept}
              <Cap>Y</Cap>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={t.rejectSuggestion}
              onClick={() => active && resolve(active, "reject")}
              className="flex h-8 items-center gap-[0.5rem] rounded-md border border-line bg-surface pr-[0.4375rem] pl-[0.625rem] text-[0.9375rem] font-medium text-fg transition-colors hover:bg-raised active:scale-[0.97]"
            >
              <X className="size-[0.9375rem] stroke-[1.5] text-muted" />
              {t.reject}
              <Cap dark>N</Cap>
            </button>
          </div>
        )}
      </div>

      <footer className="flex h-[51.5px] items-center gap-[9px] border-t border-white/8 pr-[9px] pl-[18px] @max-[32rem]:h-auto @max-[32rem]:flex-wrap @max-[32rem]:gap-y-2 @max-[32rem]:py-2">
        {total > 0 && pending.length === 0 ? (
          <div className="flex w-full animate-[ui-in_0.42s_var(--ease-out-quint)_both] items-center gap-2 [--in-y:6px]">
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-[18.5px] text-fg-soft"
            >
              <path
                d="M4.5 12.5l5 5L19.5 7"
                pathLength={1}
                className="animate-[ui-draw_0.42s_var(--ease-out-quint)_0.22s_both] [stroke-dasharray:1]"
              />
            </svg>
            <span className="text-[15px] text-fg-soft">{t.allReviewed}</span>
            <button
              type="button"
              onClick={() => {
                setResolved({});
                setGone({});
                setAnnounce("");
                step.current = 0;
              }}
              className="ml-auto h-8 rounded-[7px] px-[11.5px] text-[15px] font-medium text-white/90 transition-colors duration-160 hover:bg-white/4"
            >
              {t.undo}
            </button>
          </div>
        ) : (
          <>
            <span className="grid h-6 min-w-6 place-items-center rounded-[6px] bg-white/8 px-1 text-[14px] font-medium text-fg tabular-nums">
              {pending.length}
            </span>
            <span className="text-[15px] text-fg-soft">
              {pending.length === 1 ? t.noun[0] : t.noun[1]}
            </span>
            <span className="ml-auto flex items-center gap-[2px]">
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
              className="h-8 rounded-[7px] bg-surface px-[11.5px] text-[15px] font-medium text-white ring-card transition-colors duration-160 hover:bg-[#232326] disabled:pointer-events-none disabled:opacity-45"
            >
              {t.rejectAll}
            </button>
            <button
              type="button"
              disabled={!pending.length}
              onClick={() => resolveAll("accept")}
              className="h-8 rounded-[7px] bg-white/90 px-[11.5px] text-[15px] font-medium text-surface transition-opacity duration-160 hover:opacity-90 disabled:pointer-events-none disabled:opacity-45"
            >
              {t.acceptAll}
            </button>
          </>
        )}
      </footer>
    </section>
  );
}
