import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import type { DecisionData, DecisionAnswer, DecisionChoice } from "@/components/decision-card";

/* ------------------------------------------------------------------ types */

/** A decision waiting in the inbox: a question, one line of facts and its answers as buttons. */
export interface DecisionInboxItem extends Omit<DecisionData, "layout"> {
  /** One line of supporting facts under the question, e.g. "12 seats · $1,800 per year". */
  detail?: string;
}

export interface DecisionInboxProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /**
   * Pending decisions, top to bottom. Answered ones leave the inbox. The inbox starts from this list and takes a new
   * list whenever the prop changes. Pass `onDecisionsChange` to make it fully controlled: it then never edits the list itself.
   */
  decisions: DecisionInboxItem[];
  /** Called with the remaining decisions once an answered one has left the inbox (not when `persistent`). Makes `decisions` controlled. */
  onDecisionsChange?: (decisions: DecisionInboxItem[]) => void;
  /** Header text; receives the number of pending decisions. */
  formatHeading?: (count: number) => ReactNode;
  /** Header text once every decision is answered. */
  emptyLabel?: ReactNode;
  /** Fired when a decision is answered with one of its options. */
  onDecide?: (decision: DecisionInboxItem, answer: DecisionAnswer) => void;
  /** Keeps answered decisions in place instead of removing them. */
  persistent?: boolean;
  /** Blocks all interaction. */
  disabled?: boolean;
  /** Milliseconds an answered decision stays, showing its answer, before it collapses away. */
  answeredDelay?: number;
}

/* -------------------------------------------------------------- the icon */

/** Filled warning triangle used in the inbox header. */
export function DecisionInboxIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn("size-4 shrink-0", className)}>
      <path
        d="M6.6 2.35a1.6 1.6 0 0 1 2.8 0l5.33 9.5A1.6 1.6 0 0 1 13.33 14.2H2.67a1.6 1.6 0 0 1-1.4-2.35z"
        fill="#e6c24d"
      />
      <path d="M8 5.6v3.7" stroke="#1c1c1e" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="11.6" r="0.95" fill="#1c1c1e" />
    </svg>
  );
}

/* ------------------------------------------------------------- the inbox */

const defaultHeading = (n: number) => (n === 1 ? "1 needs your input" : `${n} need your input`);

const primary = "bg-white/90 text-[#161618] light:text-[#fcfcfc] hover:bg-white/82";
const secondary =
  "bg-surface text-white ring-card hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)]";

/**
 * A card listing decisions that need a person's input. Each row shows the
 * question, a line of facts and its answers; the recommended answer is the
 * solid button. Answering a row shows the answer, then collapses it and updates the count.
 */
export function DecisionInbox({
  decisions,
  onDecisionsChange,
  formatHeading = defaultHeading,
  emptyLabel = "All caught up",
  onDecide,
  persistent,
  disabled,
  answeredDelay = 1100,
  className,
  ...rest
}: DecisionInboxProps) {
  const reduce = useReducedMotion();
  // Controlled only when the app listens for changes; otherwise `decisions` seeds the inbox and re-syncs it when it changes.
  const controlled = onDecisionsChange !== undefined;
  const [items, setItems] = useControllableState<DecisionInboxItem[]>({
    value: controlled ? decisions : undefined,
    defaultValue: decisions,
    onChange: onDecisionsChange,
  });
  useEffect(() => {
    if (!controlled) setItems(decisions);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decisions]);

  const [answered, setAnswered] = useState<Record<string, DecisionChoice>>({});
  const [closing, setClosing] = useState<string[]>([]);
  const timers = useRef(new Set<number>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((t) => window.clearTimeout(t));
  }, []);
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, ms);
    timers.current.add(t);
  };
  const firstId = useRef(items[0]?.id);

  const answer = (d: DecisionInboxItem, option: DecisionChoice) => {
    if (disabled || answered[d.id]) return;
    onDecide?.(d, { kind: "option", option });
    if (persistent) return;
    const leave = () => {
      setItems((list) => list.filter((x) => x.id !== d.id));
      setAnswered(({ [d.id]: _gone, ...rest }) => rest);
      setClosing((c) => c.filter((id) => id !== d.id));
    };
    if (reduce) return leave();
    setAnswered((a) => ({ ...a, [d.id]: option }));
    later(() => {
      setClosing((c) => [...c, d.id]);
      later(leave, 460);
    }, answeredDelay);
  };

  const lead = items.find((d) => !closing.includes(d.id))?.id;
  const pending = items.filter((d) => !answered[d.id]).length;
  const heading = pending ? formatHeading(pending) : emptyLabel;

  return (
    <section
      {...rest}
      className={cn(
        "w-full max-w-[27.5rem] overflow-hidden rounded-[10px] bg-surface text-left ring-card",
        disabled && "opacity-60",
        className,
      )}
    >
      <style href="ui-decision-inbox-in" precedence="default">
        {"@keyframes ui-dic-in{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}"}
      </style>
      <header className="flex h-11 items-center gap-2 px-4">
        <span className="flex animate-[ui-pop_0.36s_var(--ease-out-quint)_both] [--pop-from:0.6]">
          <DecisionInboxIcon />
        </span>
        <h2 className="min-w-0 truncate text-[13px] font-medium leading-5 text-fg">
          <span role="status" aria-live="polite" className="block animate-[ui-dic-in_0.32s_var(--ease-out-quint)_both]">
            {heading}
          </span>
        </h2>
      </header>

      <ul>
        {items.map((d) => {
          const done = answered[d.id];
          const shut = closing.includes(d.id);
          return (
            <li
              key={d.id}
              className={cn(
                "grid transition-[grid-template-rows,opacity] [transition-duration:460ms,300ms] [transition-timing-function:var(--ease-out-quint),ease] motion-reduce:transition-none",
                shut ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]",
              )}
            >
              <div className={cn("min-h-0 overflow-hidden", d.id !== firstId.current && ["border-t", d.id === lead ? "border-transparent" : "border-white/8"])}>
                <div className="px-4 pb-4 pt-3.5">
                  <h3 className="text-[13px] font-medium leading-5 text-white">{d.question}</h3>
                  {d.detail && <p className="mt-0.5 truncate text-[13px] leading-5 text-fg-soft">{d.detail}</p>}
                  {done ? (
                    <div className="mt-3 flex h-7 items-center">
                      <span className="inline-flex h-7 animate-[ui-dic-in_0.36s_var(--ease-out-quint)_both] items-center gap-1 px-2.5 text-[13px] font-medium text-fg-soft">
                        <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3.5 8.5l3 3 6-6.5" />
                        </svg>
                        {done.label}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {d.options.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => answer(d, o)}
                          className={cn(
                            "h-7 rounded-[6px] px-2.5 text-[13px] font-medium transition-[background-color,box-shadow] disabled:pointer-events-none",
                            o.recommended ? primary : secondary,
                          )}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
