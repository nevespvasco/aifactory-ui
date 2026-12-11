import { useId, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";

export interface Tip {
  /** Stable id, reported by the callbacks. */
  id: string;
  /** Card title. */
  title: string;
  /** Body copy; may contain `<TipKbd>` for shortcuts. */
  body: ReactNode;
  /** Label of the card's button. */
  action: string;
  /** Renders the button in the solid primary style (one upsell per panel). */
  emphasis?: boolean;
  /** Initial done state (uncontrolled) or current state (with `done` on the panel). */
  done?: boolean;
}

export interface TipsPanelProps {
  /** Panel heading. */
  title?: ReactNode;
  /** Tips, three per row. */
  tips: Tip[];
  /** Controlled set of completed tip ids. Omit to let the panel track them. */
  done?: string[];
  /** Called when a tip's button is pressed. */
  onAction?: (id: string) => void;
  /** Called with the new list of completed ids. */
  onDoneChange?: (done: string[]) => void;
  /** Label of the footer button. */
  closeLabel?: string;
  /** Called when the footer button is pressed. Omit to hide the footer. */
  onClose?: () => void;
  /** Height of the scrolling grid in px. */
  bodyHeight?: number;
  className?: string;
}

/** Inline keyboard-shortcut chip for tip copy. */
export function TipKbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="mx-0.5 inline-flex h-[1.125rem] items-center rounded-[0.3125rem] border border-line bg-sunken px-1 align-[1px] font-sans text-[0.6875rem] font-medium text-fg-soft">
      {children}
    </kbd>
  );
}

/** Scrollable grid of onboarding tips with a progress count and a close footer. */
export function TipsPanel({
  title = "Tips",
  tips,
  done,
  onAction,
  onDoneChange,
  closeLabel = "Close",
  onClose,
  bodyHeight = 330,
  className,
}: TipsPanelProps) {
  const uid = useId();
  const [inner, setInner] = useState<string[]>(() => tips.filter((t) => t.done).map((t) => t.id));
  const completed = done ?? inner;
  const mark = (id: string) => {
    onAction?.(id);
    if (completed.includes(id)) return;
    const next = [...completed, id];
    if (!done) setInner(next);
    onDoneChange?.(next);
  };

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className={cn("flex w-[45rem] max-w-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card", className)}
    >
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-line px-4">
        <h2 id={`${uid}-title`} className="text-[0.9375rem] font-medium text-fg">
          {title}
        </h2>
        <span className="text-xs tabular-nums text-subtle" aria-live="polite">
          {completed.length}/{tips.length} done
        </span>
      </header>
      <ul
        tabIndex={0}
        aria-label="Tips"
        className="grid grid-cols-3 gap-2 overflow-y-auto p-3 [&>li]:px-[0.6875rem] [scrollbar-color:var(--color-hover)_transparent] [scrollbar-width:thin]"
        style={{ maxHeight: bodyHeight }}
      >
        {tips.map((tip) => {
          const isDone = completed.includes(tip.id);
          return (
            <li
              key={tip.id}
              className={cn(
                "flex min-h-[7.625rem] flex-col rounded-lg border border-line bg-[#1c1c1e] px-2.5 py-[0.6875rem] transition-[border-color,opacity] duration-200 ease-out-quint",
                !isDone && "hover:border-line-strong",
              )}
            >
              <h3 className={cn("text-[0.8125rem] font-medium leading-5", isDone ? "text-muted" : "text-fg")}>{tip.title}</h3>
              <p className={cn("mt-0.5 text-[0.8125rem] leading-5", isDone ? "text-subtle" : "text-muted")}>{tip.body}</p>
              <div className="mt-auto pt-3">
                {isDone ? (
                  <span className="inline-flex h-7 animate-fade-in items-center gap-1.5 text-[0.8125rem] text-success">
                    <Check className="size-3.5 stroke-2" />
                    Done
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant={tip.emphasis ? "primary" : "secondary"}
                    className="text-[0.8125rem]"
                    onClick={() => mark(tip.id)}
                  >
                    {tip.action}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {onClose ? (
        <footer className="flex h-11 shrink-0 items-center justify-end border-t border-line px-2">
          <Button size="sm" className="text-[0.8125rem]" onClick={onClose}>
            {closeLabel}
          </Button>
        </footer>
      ) : null}
    </section>
  );
}
