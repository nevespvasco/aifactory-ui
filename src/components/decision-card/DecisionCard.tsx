import { useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------ types */

/** One answer an agent offers for a decision. */
export interface DecisionChoice {
  /** Stable id, passed back on selection. */
  id: string;
  /** Short answer label, e.g. "Kafka". */
  label: string;
  /** One-line trade-off shown under the label (list layout). */
  description?: string;
  /** Marks the agent's suggested answer with the `recommendedLabel` pill. */
  recommended?: boolean;
  /** Visual preview rendered inside the tile (tiles layout). */
  preview?: ReactNode;
}

/** How the options of a decision are laid out. */
export type DecisionLayout = "list" | "tiles";

/** A question an agent is blocked on until a person answers. */
export interface DecisionData {
  /** Stable id. */
  id: string;
  /** Where the question comes from (project, task, thread), shown next to the badge. */
  context?: string;
  /** The question itself. */
  question: string;
  /** Possible answers, numbered 1..n (number keys pick them). */
  options: DecisionChoice[];
  /** `list` rows with descriptions, or `tiles` with visual previews. Default `list`. */
  layout?: DecisionLayout;
  /** Facts the answer is about (an email's recipient, subject, body), listed between the question and the options. */
  details?: DecisionDetail[];
}

/** One labelled line of a decision's `details`. */
export interface DecisionDetail {
  /** Short label, e.g. "To". */
  label: string;
  /** Its value. */
  value: ReactNode;
}

/** What the person answered: a listed option or their own text. */
export type DecisionAnswer =
  | { kind: "option"; option: DecisionChoice }
  | { kind: "other"; text: string };

/* ------------------------------------------------------------- the glyph */

const GLYPH_ON = [0, 2, 4, 6, 8];

/** 3x3 dot glyph marking an agent's status line. */
export function DecisionGlyph({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-[6px] bg-card ring-card light:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.08),0_1px_2px_0_rgba(0,0,0,0.05)]",
        className,
      )}
    >
      <span className="grid grid-cols-3 gap-[1.5px]">
        {Array.from({ length: 9 }, (_, i) => (
          <span
            key={i}
            className={cn("size-1 rounded-[1px]", GLYPH_ON.includes(i) ? "bg-[#a651f0]" : "bg-[#3f2953] light:bg-[#e9d4fb]")}
          />
        ))}
      </span>
    </span>
  );
}

/** Agent status line shown above the card ("Three tasks wait on you…"). `live` makes it a polite live region. */
export function DecisionStatus({
  children,
  className,
  live = true,
}: {
  children: ReactNode;
  className?: string;
  live?: boolean;
}) {
  return (
    <div
      role={live ? "status" : undefined}
      className={cn("flex w-full items-center gap-2 px-3 text-[13px] text-subtle", className)}
    >
      <DecisionGlyph />
      <span className="min-w-0 truncate">{children}</span>
    </div>
  );
}

/* --------------------------------------------------------- the card piece */

/** Fixed UI texts of the card. The badge, pill, placeholder and defer button keep their own props. */
export interface DecisionCardLabels {
  /** Accessible name of the pager's previous button. */
  previousDecision: string;
  /** Accessible name of the pager's next button. */
  nextDecision: string;
  /** Title of the collapsed bar left by "Later", before the count. */
  deferred: string;
  /** Button that brings the deferred decisions back. */
  show: string;
}

const defaultLabels: DecisionCardLabels = {
  previousDecision: "Previous decision",
  nextDecision: "Next decision",
  deferred: "Later",
  show: "Show",
};

export interface DecisionCardViewProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** The decision to show. */
  decision: DecisionData;
  /** 0-based position in the queue (for the "1 of 3" pager). */
  index?: number;
  /** Queue length. The pager hides when 1 or less. */
  total?: number;
  /** Badge text, e.g. "Needs you". Hidden when empty. */
  badgeLabel?: string;
  /** Pill text on the recommended option. */
  recommendedLabel?: string;
  /** Placeholder of the free-text answer row. Hidden when empty. */
  otherLabel?: string;
  /** Label of the defer button. Hidden when empty. */
  laterLabel?: string;
  /** Pager text; receives 1-based position and total. */
  formatPosition?: (position: number, total: number) => string;
  /** Fired with the chosen option or free text. */
  onAnswer?: (answer: DecisionAnswer) => void;
  /** Pager: previous decision. */
  onPrev?: () => void;
  /** Pager: next decision. */
  onNext?: () => void;
  /** Defers the decision. */
  onLater?: () => void;
  /** Blocks all interaction. */
  disabled?: boolean;
  /** Override the pager's accessible names. */
  labels?: Partial<DecisionCardLabels>;
}

const numBox =
  "grid size-[22px] shrink-0 place-items-center rounded-[6px] bg-white/7 text-[12px] font-medium tabular-nums text-subtle transition-[background-color,box-shadow] duration-120";
const numBoxHover = "group-hover:bg-card group-hover:ring-card group-focus-visible:bg-card group-focus-visible:ring-card";
const pagerButton =
  "grid size-[22px] shrink-0 place-items-center rounded-[6px] text-subtle transition-colors hover:bg-white/7 hover:text-fg disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-3";

/** A single decision: header, question, numbered options and a free-text row. */
export function DecisionCardView({
  decision,
  index = 0,
  total = 1,
  badgeLabel = "Needs you",
  recommendedLabel = "Recommended",
  otherLabel = "Something else...",
  laterLabel = "Later",
  formatPosition = (p, t) => `${p} of ${t}`,
  onAnswer,
  onPrev,
  onNext,
  onLater,
  disabled,
  labels,
  className,
  onKeyDown: onKeyDownProp,
  ...rest
}: DecisionCardViewProps) {
  const text = { ...defaultLabels, ...labels };
  const { options, layout = "list" } = decision;
  const qid = useId();
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const otherRef = useRef<HTMLInputElement>(null);
  const [otherText, setOtherText] = useState("");

  const pick = (option: DecisionChoice) => !disabled && onAnswer?.({ kind: "option", option });

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    onKeyDownProp?.(e);
    if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
    const inInput = e.target instanceof HTMLInputElement;
    if (inInput) {
      if (e.key === "Escape") {
        setOtherText("");
        (e.target as HTMLInputElement).blur();
      }
      return;
    }
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1) {
      if (n <= options.length) {
        e.preventDefault();
        pick(options[n - 1]);
      } else if (n === options.length + 1 && otherLabel) {
        e.preventDefault();
        otherRef.current?.focus();
      }
      return;
    }
    const keys = layout === "tiles" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    const dir = e.key === keys[0] ? -1 : e.key === keys[1] ? 1 : 0;
    if (!dir) return;
    const at = optionRefs.current.findIndex((el) => el === document.activeElement);
    if (at < 0) return;
    e.preventDefault();
    const next = (at + dir + options.length) % options.length;
    optionRefs.current[next]?.focus();
  };

  const position = Math.min(index + 1, total);
  const rec = (
    <span className="rounded-[5px] bg-white/7 px-1.5 py-0.5 text-[11px] font-medium leading-[14px] text-subtle transition-[background-color,box-shadow] duration-120 group-hover:bg-card group-hover:ring-card group-focus-visible:bg-card group-focus-visible:ring-card">
      {recommendedLabel}
    </span>
  );

  return (
    <section
      {...rest}
      aria-labelledby={qid}
      onKeyDown={onKeyDown}
      className={cn(
        "w-full max-w-[37.5rem] rounded-[14px] bg-card pb-1.5 pt-2 text-left [box-shadow:0_0_0_0.5px_rgba(255,255,255,0.12),0_12px_28px_-10px_rgba(0,0,0,0.6)] light:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.07),0_1px_2px_0_rgba(0,0,0,0.05),0_10px_28px_-12px_rgba(0,0,0,0.16)]",
        disabled && "opacity-60",
        className,
      )}
    >
      {/* header */}
      <div className="flex h-6 items-center gap-2 pl-3 pr-2">
        {badgeLabel && (
          <span className="rounded-[5px] bg-[#fb6a00]/14 px-1.5 py-0.5 text-[11px] font-medium leading-[14px] text-[#ffb35c] light:bg-[#ff9c00]/16 light:text-[#b25e00]">
            {badgeLabel}
          </span>
        )}
        {decision.context && <span className="min-w-0 truncate text-[12px] text-subtle">{decision.context}</span>}
        <span className="flex-1" />
        {total > 1 && (
          <div className="flex items-center gap-2 text-[12px] text-subtle">
            <button
              type="button"
              aria-label={text.previousDecision}
              disabled={disabled || !onPrev}
              onClick={onPrev}
              className={pagerButton}
            >
              <ChevronLeft />
            </button>
            <span className="tabular-nums" aria-live="polite">
              {formatPosition(position, total)}
            </span>
            <button
              type="button"
              aria-label={text.nextDecision}
              disabled={disabled || !onNext}
              onClick={onNext}
              className={pagerButton}
            >
              <ChevronRight />
            </button>
          </div>
        )}
        {laterLabel && (
          <button
            type="button"
            disabled={disabled}
            onClick={onLater}
            className="-ml-1 h-6 rounded-[6px] px-2 text-[12px] font-medium text-fg-soft transition-colors hover:bg-white/7 hover:text-fg disabled:pointer-events-none"
          >
            {laterLabel}
          </button>
        )}
      </div>

      {/* question */}
      <h3 id={qid} className="mt-[7px] px-3 text-[14px] font-medium leading-[21px] text-fg">
        {decision.question}
      </h3>

      {decision.details && decision.details.length > 0 && (
        <dl className="mb-px mt-[7px] px-3">
          {decision.details.map((d) => (
            <div key={d.label} className="flex h-[22px] items-center">
              <dt className="w-[68px] shrink-0 text-[13px] text-subtle">{d.label}</dt>
              <dd className="min-w-0 truncate text-[13px] text-fg">{d.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {/* options */}
      {layout === "tiles" ? (
        <div role="listbox" aria-labelledby={qid} className="mx-1.5 mt-1.5 grid grid-cols-[repeat(auto-fit,minmax(0,1fr))] gap-1">
          {options.map((o, i) => (
            <button
              key={o.id}
              ref={(el) => {
                optionRefs.current[i] = el;
              }}
              type="button"
              role="option"
              aria-selected={false}
              disabled={disabled}
              aria-keyshortcuts={String(i + 1)}
              onClick={() => pick(o)}
              className="group flex min-w-0 flex-col items-stretch rounded-lg p-1 pb-1.5 text-left outline-offset-2 transition-colors duration-120 hover:bg-white/7 focus-visible:bg-white/7 disabled:pointer-events-none"
            >
              <span className="relative block h-[123.5px] rounded-[7px] bg-white/4 p-1.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]">
                <span className="block size-full overflow-hidden rounded-[5px] [&>svg]:size-full">{o.preview}</span>
                {o.recommended && (
                  <span className="absolute right-1.5 top-1.5 rounded-[5px] bg-card px-1.5 py-0.5 text-[11px] font-medium leading-[14px] text-subtle ring-card">
                    {recommendedLabel}
                  </span>
                )}
              </span>
              <span className="mt-[6.5px] flex h-5 items-center gap-2 px-0.5">
                <span className={cn(numBox, "size-5 text-[11px]", numBoxHover)}>{i + 1}</span>
                <span className="truncate text-[13px] font-medium text-fg">{o.label}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div role="listbox" aria-labelledby={qid} className="mx-1.5 mt-1.5 flex flex-col">
          {options.map((o, i) => (
            <button
              key={o.id}
              ref={(el) => {
                optionRefs.current[i] = el;
              }}
              type="button"
              role="option"
              aria-selected={false}
              disabled={disabled}
              aria-keyshortcuts={String(i + 1)}
              onClick={() => pick(o)}
              className={cn(
                "group flex items-center gap-2.5 rounded-lg pl-1.5 pr-2 text-left transition-colors duration-120 hover:bg-white/7 focus-visible:bg-white/7 disabled:pointer-events-none",
                o.description ? "h-11" : "h-9",
              )}
            >
              <span className={cn(numBox, numBoxHover)}>{i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={cn("truncate text-[13px] font-medium text-fg", o.description ? "leading-4" : "leading-5")}>
                  {o.label}
                </span>
                {o.description && (
                  <span className="truncate text-[12px] leading-[15px] text-subtle">{o.description}</span>
                )}
              </span>
              {o.recommended && rec}
            </button>
          ))}
        </div>
      )}

      {/* free-text answer */}
      {otherLabel && (
        <form
          className={cn(
            "group mx-1.5 flex h-9 items-center gap-2.5 rounded-lg pl-1.5 pr-10 transition-[background-color,box-shadow] duration-120 hover:bg-white/4 focus-within:bg-white/4 focus-within:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]",
            "mt-1",
          )}
          onSubmit={(e) => {
            e.preventDefault();
            const text = otherText.trim();
            if (!text || disabled) return;
            onAnswer?.({ kind: "other", text });
            setOtherText("");
          }}
        >
          <span className={numBox} aria-hidden>
            {options.length + 1}
          </span>
          <input
            ref={otherRef}
            value={otherText}
            disabled={disabled}
            onChange={(e) => setOtherText(e.target.value)}
            placeholder={otherLabel}
            aria-label={`${otherLabel.replace(/\.+$|…$/, "")}: ${decision.question}`}
            aria-keyshortcuts={String(options.length + 1)}
            className="h-7 min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-subtle focus-visible:outline-none"
          />
        </form>
      )}
    </section>
  );
}

/* ------------------------------------------------------------- the queue */

export interface DecisionCardProps
  extends Omit<
      DecisionCardViewProps,
      "decision" | "index" | "total" | "onAnswer" | "onPrev" | "onNext" | "onLater" | keyof HTMLAttributes<HTMLElement>
    >,
    Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /**
   * Pending decisions, in order. Answered ones leave the queue. The card starts from this list and takes a new list
   * whenever the prop changes. Pass `onDecisionsChange` to make it fully controlled: the card then never edits the list itself.
   */
  decisions: DecisionData[];
  /** Called with the next queue after a decision is answered or deferred. Makes `decisions` controlled. */
  onDecisionsChange?: (decisions: DecisionData[]) => void;
  /** 0-based position shown in the pager (controlled). */
  index?: number;
  /** Initial pager position when uncontrolled. */
  defaultIndex?: number;
  /** Called when the pager moves or resets after an answer. */
  onIndexChange?: (index: number) => void;
  /** Status line shown before anything is answered. */
  status?: ReactNode;
  /** Status line after an answer, e.g. `(a) => \`${a.option.label} – on it.\``. */
  ackLabel?: (answer: DecisionAnswer, decision: DecisionData) => ReactNode;
  /** Status line once the queue is empty. Defaults to the last acknowledgement. */
  doneLabel?: ReactNode;
  /** Fired when a decision is answered. */
  onDecide?: (decision: DecisionData, answer: DecisionAnswer) => void;
  /** Fired when a decision is deferred (it moves to the end of the queue). */
  onDefer?: (decision: DecisionData) => void;
  /**
   * Self-playing demo: answers the first decision with its recommended option after `autoPlayDelay`. Runs only when the
   * queue is uncontrolled and never calls `onDecide` or `onDefer`.
   */
  autoPlay?: boolean;
  /** Milliseconds before the autoplay answer. */
  autoPlayDelay?: number;
  /** Text for a queue of `n` pending decisions, used by the status line and the bar "Later" leaves behind. */
  formatWaiting?: (n: number) => string;
  /** Screen-reader announcement after an answer; receives the answer and how many decisions are left. */
  formatAnswered?: (answer: DecisionAnswer, left: number) => string;
  /** Plays the entrance (fade, rise, clip) whenever a decision comes in. Default `false`. */
  animated?: boolean;
}

/**
 * Agent status line plus a queue of decisions the agent is blocked on.
 * Answering one acknowledges it in the status line and brings in the next.
 */
export function DecisionCard({
  decisions,
  onDecisionsChange,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
  status,
  ackLabel = (a) => (a.kind === "option" ? a.option.label : a.text),
  doneLabel,
  onDecide,
  onDefer,
  autoPlay,
  autoPlayDelay = 3300,
  formatWaiting = (n) => `${n} decision${n === 1 ? "" : "s"} waiting`,
  animated,
  formatAnswered = (a, n) =>
    `Answered: ${a.kind === "option" ? a.option.label : a.text}. ${n} decision${n === 1 ? "" : "s"} waiting`,
  badgeLabel,
  recommendedLabel,
  otherLabel,
  laterLabel,
  formatPosition,
  disabled,
  labels,
  className,
  ...rest
}: DecisionCardProps) {
  // The queue is controlled only when the app listens for its changes; otherwise `decisions` seeds the card and
  // re-syncs it when the prop changes (the original behaviour).
  const controlled = onDecisionsChange !== undefined;
  const [queue, setQueue] = useControllableState<DecisionData[]>({
    value: controlled ? decisions : undefined,
    defaultValue: decisions,
    onChange: onDecisionsChange,
  });
  const [index, setIndex] = useControllableState({ value: indexProp, defaultValue: defaultIndex, onChange: onIndexChange });
  /** Acknowledgement left by the last answer; wrapped so a `null` status line stays distinguishable. */
  const [ack, setAck] = useState<{ line: ReactNode; said: string } | null>(null);
  /** The card is folded into a one-line bar after "Later". */
  const [folded, setFolded] = useState(false);
  const text = { ...defaultLabels, ...labels };
  const line = ack ? ack.line : status;

  useEffect(() => {
    if (controlled) return;
    setQueue(decisions);
    setIndex(0);
    setAck(null);
    setFolded(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decisions, status]);
  useEffect(() => {
    if (controlled) setAck(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const current = queue[Math.min(index, queue.length - 1)];

  /** Set once the person acts, so the self-playing demo never answers over them. */
  const touched = useRef(false);
  const answer = (d: DecisionData, a: DecisionAnswer, silent?: boolean) => {
    if (!silent) touched.current = true;
    const rest = queue.filter((q) => q.id !== d.id);
    setFolded(false);
    setAck({ line: rest.length === 0 && doneLabel !== undefined ? doneLabel : ackLabel(a, d), said: formatAnswered(a, rest.length) });
    setQueue(rest);
    setIndex((i) => Math.min(i, Math.max(rest.length - 1, 0)));
    if (!silent) onDecide?.(d, a);
  };

  const answerRef = useRef(answer);
  answerRef.current = answer;
  const first = decisions[0];
  useEffect(() => {
    if (!autoPlay || controlled || !first) return;
    const pickOpt = first.options.find((o) => o.recommended) ?? first.options[0];
    if (!pickOpt) return;
    touched.current = false;
    const t = window.setTimeout(() => {
      if (!touched.current) answerRef.current(first, { kind: "option", option: pickOpt }, true);
    }, autoPlayDelay);
    return () => window.clearTimeout(t);
  }, [autoPlay, controlled, autoPlayDelay, first]);

  const step = (dir: number) => {
    touched.current = true;
    setIndex((i) => (i + dir + queue.length) % queue.length);
  };

  const live = (
    <span role="status" className={cn("absolute size-px overflow-hidden whitespace-nowrap text-[13px] text-fg-soft", folded && "top-0 left-0")}>
      {folded ? `${text.deferred} – ${formatWaiting(queue.length)}` : ack?.said}
    </span>
  );
  const enter = animated ? "animate-[ui-fade_0.26s_ease_both]" : undefined;
  const cardKey = current?.id;

  return (
    <div {...rest} className={cn("flex w-full max-w-[37.5rem] flex-col items-stretch gap-4", className)}>
      {line != null && <DecisionStatus live={false}>{line}</DecisionStatus>}
      {current && folded && (
        <div
          key="folded"
          className={cn(
            "relative flex h-10 items-center gap-2 rounded-[14px] bg-card pl-3 pr-2 [box-shadow:0_0_0_0.5px_rgba(255,255,255,0.12),0_12px_28px_-10px_rgba(0,0,0,0.6)] light:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.07),0_1px_2px_0_rgba(0,0,0,0.05),0_10px_28px_-12px_rgba(0,0,0,0.16)]",
            animated && "animate-[ui-fade_0.2s_ease_both]",
          )}
        >
          {live}
          {badgeLabel && (
            <span className="rounded-[5px] bg-[#fb6a00]/14 px-1.5 py-0.5 text-[11px] font-medium leading-[14px] text-[#ffb35c] light:bg-[#ff9c00]/16 light:text-[#b25e00]">
              {badgeLabel}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-[12px] tabular-nums text-subtle">{formatWaiting(queue.length)}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => setFolded(false)}
            className="h-6 rounded-[6px] px-2 text-[12px] font-medium text-fg-soft transition-colors hover:bg-white/7 hover:text-fg disabled:pointer-events-none"
          >
            {text.show}
          </button>
        </div>
      )}
      {current && !folded && (
        <div key={cardKey} className={cn("-m-2 p-2", animated && "animate-[ui-decision-card-clip_0.42s_ease_both]")}>
          {animated && (
            <style href="ui-decision-card-clip" precedence="default">
              {"@keyframes ui-decision-card-clip{from{clip-path:inset(-8px)}to{clip-path:inset(-8px)}}"}
            </style>
          )}
          {live}
          <DecisionCardView
            className={enter}
            badgeLabel={badgeLabel}
            recommendedLabel={recommendedLabel}
            otherLabel={otherLabel}
            laterLabel={laterLabel}
            formatPosition={formatPosition}
            disabled={disabled}
            labels={labels}
            decision={current}
            index={Math.min(index, queue.length - 1)}
            total={queue.length}
            onAnswer={(a) => answer(current, a)}
            onPrev={queue.length > 1 ? () => step(-1) : undefined}
            onNext={queue.length > 1 ? () => step(1) : undefined}
            onLater={() => {
              touched.current = true;
              setQueue((q) => [...q.filter((x) => x.id !== current.id), current]);
              setIndex((i) => (i >= queue.length - 1 ? 0 : i));
              setFolded(true);
              onDefer?.(current);
            }}
          />
        </div>
      )}
    </div>
  );
}
