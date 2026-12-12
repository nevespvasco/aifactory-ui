import { useCallback, useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
import { Button } from "@/components/button";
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
}

export interface InlineDiffProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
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
  suggestionActions: "Suggestion actions",
  accept: "Accept",
  reject: "Reject",
  noun: ["suggestion", "suggestions"],
  previous: "Previous suggestion",
  next: "Next suggestion",
  rejectAll: "Reject all",
  acceptAll: "Accept all",
};

const EASE = [0.22, 1, 0.36, 1] as const;
const isSuggestion = (s: DiffSegment): s is DiffSuggestion => typeof s !== "string";

/** Text that fades, then collapses its width (single-line runs only), then unmounts. CSS transitions only. */
function Vanish({ children, className, onDone }: { children: string; className?: string; onDone: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  const [phase, setPhase] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && el.getClientRects().length === 1) setWidth(el.getBoundingClientRect().width);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setPhase(1), reduce ? 0 : 20);
    const t2 = setTimeout(() => setPhase(2), reduce ? 0 : 170);
    const t3 = setTimeout(onDone, reduce ? 0 : 480);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const collapsing = phase === 2 && width !== null;
  return (
    <span
      ref={ref}
      aria-hidden
      className={cn(
        className,
        "transition-[opacity,width,padding,margin] ease-out-quint",
        width !== null && "inline-block overflow-hidden align-bottom whitespace-pre",
      )}
      style={{
        opacity: phase >= 1 ? 0 : 1,
        width: width === null ? undefined : collapsing ? 0 : width,
        paddingLeft: collapsing ? 0 : undefined,
        paddingRight: collapsing ? 0 : undefined,
        marginLeft: collapsing ? 0 : undefined,
        transitionDuration: phase === 2 ? "300ms" : "150ms",
      }}
    >
      {children}
    </span>
  );
}

const delClass = "rounded-[0.25rem] bg-[#3a2523] px-[0.1875rem] text-[#cd7d77] line-through decoration-[#c8706a]/80 decoration-1";
const insClass = "rounded-[0.25rem] bg-[#1f3329] px-[0.1875rem] text-[#dbe9e0]";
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
  const t: InlineDiffLabels = { ...defaultLabels, ...(noun && { noun }), ...labels };
  const [resolved, setResolved] = useControllableState<Record<string, DiffDecision>>({
    value: decisionsProp,
    defaultValue: defaultDecisions ?? {},
    onChange: onDecisionsChange,
  });
  const [gone, setGone] = useState<Record<string, true>>({});
  const [active, setActive] = useState<string | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const spans = useRef(new Map<string, HTMLSpanElement>());
  const step = useRef(0);

  const pending = segments.filter(isSuggestion).filter((s) => !resolved[s.id]);
  const pendingIds = pending.map((s) => s.id).join("|");

  const apply = useCallback(
    (id: string, d: DiffDecision) => {
      setResolved((p) => (p[id] ? p : { ...p, [id]: d }));
      setActive((a) => (a === id ? null : a));
    },
    [setResolved],
  );
  const resolve = (id: string, d: DiffDecision) => {
    apply(id, d);
    onResolve?.(id, d);
  };
  const resolveAll = (d: DiffDecision) => {
    setResolved((p) => ({ ...p, ...Object.fromEntries(pending.map((s) => [s.id, d])) }));
    setActive(null);
    pending.forEach((s) => onResolve?.(s.id, d));
    (d === "accept" ? onAcceptAll : onRejectAll)?.();
  };
  const move = (dir: 1 | -1) => {
    if (!pending.length) return;
    const i = pending.findIndex((s) => s.id === active);
    const next = pending[(i + dir + pending.length) % pending.length] ?? pending[0]!;
    setActive(next.id);
    spans.current.get(next.id)?.focus({ preventScroll: true });
  };

  // Toolbar placement: centred above the suggestion, below when it sits on the first line.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const el = active ? spans.current.get(active) : null;
    if (!body || !el) return setPos(null);
    const place = () => {
      const b = body.getBoundingClientRect();
      const r = el.getClientRects()[0];
      if (!r) return;
      const para = body.querySelector("p")?.getBoundingClientRect().top ?? b.top;
      const below = r.top - para < 12;
      const half = 120;
      const x = Math.max(half + 22, Math.min(b.width - half - 22, r.left + r.width / 2 - b.left));
      setPos({ x, y: below ? r.bottom - b.top + 8 : r.top - b.top - 48, below });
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
  }, [autoPlay, autoPlayDelay, autoPlayHold, pendingIds, apply, decisionsProp === undefined]);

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
    <section {...rest} className={cn("@container w-full max-w-[32.625rem] rounded-xl border border-line bg-surface shadow-card", className)}>
      <div ref={bodyRef} className="relative px-[1.125rem] pt-[1.0625rem] pb-[1.3125rem]">
        {title && (
          <header className="mb-[0.4375rem] flex items-center gap-[0.5rem] text-[0.84375rem] leading-[1.375rem] text-muted">
            <span className="grid size-[1.125rem] place-items-center text-[#4aa3f5] [&_svg]:size-[0.8125rem] [&_svg]:fill-current [&_svg]:stroke-[1.5]">
              {icon}
            </span>
            {title}
          </header>
        )}
        <p className="text-[0.9375rem] leading-[1.5625rem] text-fg">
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
                    <Vanish className={d === "accept" ? delClass : cn(insClass, "ml-[0.3125rem]")} onDone={() => setGone((p) => ({ ...p, [s.id]: true }))}>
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
                aria-description={t.suggestionHint}
                onClick={() => setActive(isActive ? null : s.id)}
                onFocus={() => setActive(s.id)}
                onKeyDown={(e) => onKey(e, s.id)}
                className={cn(
                  "cursor-pointer rounded-[0.25rem] transition-[filter] duration-150 hover:brightness-125",
                  isActive && "brightness-125",
                )}
              >
                {s.del && <del className={cn(delClass, "box-decoration-clone")}>{s.del}</del>}
                {s.ins && <ins className={cn(insClass, "box-decoration-clone no-underline", s.del && "ml-[0.3125rem]")}>{s.ins}</ins>}
              </span>
            );
          })}
        </p>

        {active && pos && (
            <div
              key={active}
              role="toolbar"
              aria-label={t.suggestionActions}
              style={{ left: pos.x, top: pos.y }}
              className="absolute z-10 -ml-[7.5rem] flex animate-pop-in gap-1 rounded-[0.6875rem] border border-line-strong bg-canvas p-1 shadow-overlay"
            >
              <button
                type="button"
                tabIndex={-1}
                onClick={() => resolve(active, "accept")}
                className="flex h-8 items-center gap-[0.5rem] rounded-md bg-solid pr-[0.5rem] pl-[0.625rem] text-[0.9375rem] font-medium text-solid-fg transition-colors duration-150 hover:bg-solid-hover active:scale-[0.97]"
              >
                <Check className="size-[0.9375rem] stroke-[1.75]" />
                {t.accept}
                <Cap>Y</Cap>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => resolve(active, "reject")}
                className="flex h-8 items-center gap-[0.5rem] rounded-md border border-line bg-surface pr-[0.4375rem] pl-[0.625rem] text-[0.9375rem] font-medium text-fg transition-colors duration-150 hover:bg-raised active:scale-[0.97]"
              >
                <X className="size-[0.9375rem] stroke-[1.5] text-muted" />
                {t.reject}
                <Cap dark>N</Cap>
              </button>
            </div>
          )}
      </div>

      <footer className="flex h-[3.1875rem] items-center gap-[0.625rem] border-t border-line pr-[0.5625rem] pl-[1.0625rem] @max-[32rem]:h-auto @max-[32rem]:flex-wrap @max-[32rem]:gap-y-2 @max-[32rem]:py-2">
        <span className="grid h-[1.4375rem] min-w-[1.4375rem] place-items-center rounded-[0.375rem] bg-raised px-1 text-[0.90625rem] font-medium text-fg-soft tabular-nums" aria-hidden>
          {pending.length}
        </span>
        <span className="text-[0.9375rem] text-muted" aria-live="polite">
          <span className="sr-only">{pending.length} </span>
          {pending.length === 1 ? t.noun[0] : t.noun[1]}
        </span>
        <span className="ml-auto flex items-center gap-[0.1875rem]">
          <Button variant="ghost" size="sm" iconOnly aria-label={t.previous} disabled={!pending.length} onClick={() => move(-1)}>
            <ChevronLeft />
          </Button>
          <Button variant="ghost" size="sm" iconOnly aria-label={t.next} disabled={!pending.length} onClick={() => move(1)}>
            <ChevronRight />
          </Button>
        </span>
        <Button className="ml-[0.1875rem] h-[2.0625rem] px-[0.75rem] text-[0.9375rem]" disabled={!pending.length} onClick={() => resolveAll("reject")}>
          {t.rejectAll}
        </Button>
        <Button variant="primary" className="h-[2.0625rem] px-[0.75rem] text-[0.9375rem]" disabled={!pending.length} onClick={() => resolveAll("accept")}>
          {t.acceptAll}
        </Button>
      </footer>
    </section>
  );
}
