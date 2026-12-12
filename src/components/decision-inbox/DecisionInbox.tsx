import { useEffect, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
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
  /** Called with the remaining decisions after one is answered (not when `persistent`). Makes `decisions` controlled. */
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
}

/* -------------------------------------------------------------- the icon */

/** Filled warning triangle used in the inbox header. */
export function DecisionInboxIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn("size-[0.9375rem] shrink-0", className)}>
      <path
        d="M6.6 2.35a1.6 1.6 0 0 1 2.8 0l5.33 9.5A1.6 1.6 0 0 1 13.33 14.2H2.67a1.6 1.6 0 0 1-1.4-2.35z"
        fill="#e3c45f"
      />
      <path d="M8 5.6v3.7" stroke="#1c1c1e" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="11.6" r="0.95" fill="#1c1c1e" />
    </svg>
  );
}

/* ------------------------------------------------------------- the inbox */

/**
 * A card listing decisions that need a person's input. Each row shows the
 * question, a line of facts and its answers; the recommended answer is the
 * solid button. Answering a row collapses it and updates the count.
 */
export function DecisionInbox({
  decisions,
  onDecisionsChange,
  formatHeading = (n) => `${n} need your input`,
  emptyLabel = "All caught up",
  onDecide,
  persistent,
  disabled,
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

  const answer = (d: DecisionInboxItem, option: DecisionChoice) => {
    if (disabled) return;
    onDecide?.(d, { kind: "option", option });
    if (!persistent) setItems((list) => list.filter((x) => x.id !== d.id));
  };

  return (
    <section
      {...rest}
      aria-label={typeof formatHeading(items.length) === "string" ? (formatHeading(items.length) as string) : undefined}
      className={cn(
        "w-full max-w-[27.5rem] overflow-hidden rounded-xl border border-white/[0.09] bg-[#1c1c1e] text-left",
        disabled && "opacity-60",
        className,
      )}
    >
      <header className="flex h-11 items-center gap-2 px-4">
        <span className="flex animate-[fade-in_400ms_var(--ease-out-quint)_both]">
          <DecisionInboxIcon />
        </span>
        <h2 className="min-w-0 truncate text-[0.83125rem] font-normal text-fg">
          <span role="status" aria-live="polite">
            {items.length ? formatHeading(items.length) : emptyLabel}
          </span>
        </h2>
      </header>

      <ul>
        <AnimatePresence initial={false}>
          {items.map((d) => (
            <motion.li
              key={d.id}
              layout={!reduce}
              exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-line"
            >
              <div className="px-4 pb-4 pt-3.5">
                <h3 className="text-[0.81875rem] font-medium leading-5 text-fg">{d.question}</h3>
                {d.detail && <p className="mt-[0.1875rem] truncate text-[0.8125rem] leading-[1.125rem] text-muted">{d.detail}</p>}
                <div role="group" aria-label={d.question} className="mt-[0.8125rem] flex flex-wrap items-center gap-2">
                  {d.options.map((o) => (
                    <Button
                      key={o.id}
                      size="sm"
                      variant={o.recommended ? "primary" : "ghost"}
                      disabled={disabled}
                      onClick={() => answer(d, o)}
                      className={cn(
                        "h-7 px-2.5 text-[0.84375rem] shadow-none",
                        !o.recommended &&
                          "border border-line text-[0.8125rem] font-normal text-fg hover:bg-white/[0.05] hover:text-fg",
                      )}
                    >
                      {o.label}
                    </Button>
                  ))}
                </div>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
