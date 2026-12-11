import { useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";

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
        "grid size-[1.3125rem] shrink-0 place-items-center rounded-[0.375rem] border border-line-strong bg-[#19191b]",
        className,
      )}
    >
      <span className="grid grid-cols-3 gap-[1.5px]">
        {Array.from({ length: 9 }, (_, i) => (
          <span
            key={i}
            className={cn("size-1 rounded-[1px]", GLYPH_ON.includes(i) ? "bg-[#a855f5]" : "bg-[#3e2a52]")}
          />
        ))}
      </span>
    </span>
  );
}

/** Agent status line shown above the card ("Three tasks wait on you…"). */
export function DecisionStatus({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn("flex w-full items-center gap-2 px-3 text-[0.8125rem] text-muted", className)}>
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
}

const defaultLabels: DecisionCardLabels = {
  previousDecision: "Previous decision",
  nextDecision: "Next decision",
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
  "grid size-[1.375rem] shrink-0 place-items-center rounded-sm bg-hover text-[0.71875rem] tabular-nums text-muted transition-colors duration-150";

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
    <span className="rounded-sm bg-white/[0.08] px-1.5 py-px text-[0.71875rem] leading-4 text-muted">
      {recommendedLabel}
    </span>
  );

  return (
    <section
      {...rest}
      aria-labelledby={qid}
      onKeyDown={onKeyDown}
      className={cn(
        "w-full max-w-[37.5rem] rounded-2xl border border-line-strong bg-surface px-3 pb-[0.4375rem] pt-2 text-left",
        disabled && "opacity-60",
        className,
      )}
    >
      {/* header */}
      <div className="flex h-6 items-center gap-2">
        {badgeLabel && (
          <span className="rounded-[0.3125rem] bg-[#3a2619] px-[0.3125rem] text-[0.75rem] leading-[1.125rem] text-[#eda55f]">
            {badgeLabel}
          </span>
        )}
        {decision.context && <span className="min-w-0 truncate text-[0.75rem] text-muted">{decision.context}</span>}
        <span className="flex-1" />
        {total > 1 && (
          <div className="flex items-center gap-1 text-[0.78125rem] text-muted">
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={text.previousDecision}
              disabled={disabled || !onPrev}
              onClick={onPrev}
              className="size-6 [&_svg]:size-3.5"
            >
              <ChevronLeft />
            </Button>
            <span className="px-0.5 tabular-nums" aria-live="polite">
              {formatPosition(position, total)}
            </span>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={text.nextDecision}
              disabled={disabled || !onNext}
              onClick={onNext}
              className="size-6 [&_svg]:size-3.5"
            >
              <ChevronRight />
            </Button>
          </div>
        )}
        {laterLabel && (
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={onLater}
            className="-mr-[0.21875rem] -ml-1 h-6 px-1.5 text-[0.78125rem] font-normal text-fg-soft"
          >
            {laterLabel}
          </Button>
        )}
      </div>

      {/* question */}
      <h3 id={qid} className="mt-1.5 text-[0.875rem] font-medium leading-[1.375rem] text-fg">
        {decision.question}
      </h3>

      {/* options */}
      {layout === "tiles" ? (
        <div role="group" aria-labelledby={qid} className="-mx-[1.5px] mt-[0.5625rem] grid grid-cols-[repeat(auto-fit,minmax(0,1fr))] gap-3">
          {options.map((o, i) => (
            <button
              key={o.id}
              ref={(el) => {
                optionRefs.current[i] = el;
              }}
              type="button"
              disabled={disabled}
              aria-keyshortcuts={String(i + 1)}
              onClick={() => pick(o)}
              className="group flex min-w-0 flex-col items-stretch rounded-lg text-left outline-offset-2 disabled:pointer-events-none"
            >
              <span className="relative block h-[7.6875rem] rounded-lg border border-line-strong bg-[#242426] p-[0.5625rem] transition-[border-color,background-color,transform] duration-150 ease-out-quint group-hover:border-white/20 group-hover:bg-[#28282a] group-active:scale-[0.985]">
                <span className="block size-full overflow-hidden rounded-md bg-[#1c1c1e]">{o.preview}</span>
                {o.recommended && (
                  <span className="absolute right-1.5 top-1.5 rounded-sm border border-line-strong bg-[#1c1c1e] px-1.5 text-[0.71875rem] leading-[1.125rem] text-muted">
                    {recommendedLabel}
                  </span>
                )}
              </span>
              <span className="mt-[0.3125rem] flex items-center gap-[0.4375rem]">
                <span className={cn(numBox, "group-hover:text-fg")}>{i + 1}</span>
                <span className="truncate text-[0.84375rem] text-fg">{o.label}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div role="group" aria-labelledby={qid} className="mt-1.5 flex flex-col">
          {options.map((o, i) => (
            <button
              key={o.id}
              ref={(el) => {
                optionRefs.current[i] = el;
              }}
              type="button"
              disabled={disabled}
              aria-keyshortcuts={String(i + 1)}
              onClick={() => pick(o)}
              className="group -mx-1.5 flex h-11 items-center gap-2.5 rounded-lg px-1.5 text-left transition-[background-color,transform] duration-150 ease-out-quint hover:bg-white/[0.04] active:scale-[0.995] disabled:pointer-events-none"
            >
              <span className={cn(numBox, "group-hover:text-fg")}>{i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[0.84375rem] leading-[1.125rem] text-fg">{o.label}</span>
                {o.description && (
                  <span className="truncate text-[0.75rem] leading-[1.125rem] text-muted">{o.description}</span>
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
            "group -mx-1.5 flex h-8 items-center gap-2.5 rounded-lg px-1.5",
            layout === "tiles" ? "mt-3" : "mt-1.5",
          )}
          onSubmit={(e) => {
            e.preventDefault();
            const text = otherText.trim();
            if (!text || disabled) return;
            onAnswer?.({ kind: "other", text });
            setOtherText("");
          }}
        >
          <span className={cn(numBox, "group-focus-within:text-fg")} aria-hidden>
            {options.length + 1}
          </span>
          <input
            ref={otherRef}
            value={otherText}
            disabled={disabled}
            onChange={(e) => setOtherText(e.target.value)}
            placeholder={otherLabel}
            aria-label={otherLabel.replace(/\.+$|…$/, "")}
            aria-keyshortcuts={String(options.length + 1)}
            className="h-full min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle focus-visible:outline-none"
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
  const [ack, setAck] = useState<{ line: ReactNode } | null>(null);
  const line = ack ? ack.line : status;

  useEffect(() => {
    if (controlled) return;
    setQueue(decisions);
    setIndex(0);
    setAck(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decisions, status]);
  useEffect(() => {
    if (controlled) setAck(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const current = queue[Math.min(index, queue.length - 1)];

  const answer = (d: DecisionData, a: DecisionAnswer, silent?: boolean) => {
    const rest = queue.filter((q) => q.id !== d.id);
    setAck({ line: rest.length === 0 && doneLabel !== undefined ? doneLabel : ackLabel(a, d) });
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
    const t = window.setTimeout(() => answerRef.current(first, { kind: "option", option: pickOpt }, true), autoPlayDelay);
    return () => window.clearTimeout(t);
  }, [autoPlay, controlled, autoPlayDelay, first]);

  const step = (dir: number) => setIndex((i) => (i + dir + queue.length) % queue.length);

  return (
    <div {...rest} className={cn("flex w-full max-w-[37.5rem] flex-col items-stretch gap-[0.9375rem]", className)}>
      {line != null && <DecisionStatus>{line}</DecisionStatus>}
      {current && (
        <div key={current.id} className="animate-[fade-in_250ms_var(--ease-out-quint)_80ms_both]">
          <DecisionCardView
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
              setQueue((q) => [...q.filter((x) => x.id !== current.id), current]);
              setIndex((i) => (i >= queue.length - 1 ? 0 : i));
              onDefer?.(current);
            }}
          />
        </div>
      )}
    </div>
  );
}
