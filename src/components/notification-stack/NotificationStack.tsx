import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface StackNotification {
  /** Stable id. */
  id: string;
  /** Small uppercase tag, e.g. "NEW". */
  badge?: string;
  /** Headline. */
  title: string;
  /** Supporting copy. */
  body: string;
  /** Label of the call to action. Omit to hide the button. */
  actionLabel?: string;
}

export interface NotificationStackProps {
  /** Notifications, front card first. */
  notifications: StackNotification[];
  /** How many cards peek out behind the front one. */
  peek?: number;
  /** Artwork in the top-right corner of each card. Pass `null` to remove it. */
  decoration?: ReactNode;
  /** Called when the call to action of a card is pressed. */
  onAction?: (id: string) => void;
  /** Called when a card is dismissed. */
  onDismiss?: (id: string) => void;
  className?: string;
}

/** Default corner artwork: faint construction lines with one highlighted point. */
function Constellation() {
  return (
    <svg aria-hidden viewBox="0 0 140 110" width={140} height={110} className="pointer-events-none absolute right-0 top-0" fill="none">
      <g stroke="rgb(255 255 255 / 0.045)" strokeWidth="1">
        <circle cx="110" cy="18" r="46" />
        <circle cx="96" cy="52" r="80" />
        <path d="M70 0v96M8 58h132M76 52 140 -4" />
      </g>
      <circle cx="70" cy="58" r="3" fill="#3f7fc4" className="animate-pulse-soft" />
    </svg>
  );
}

/** Announcement cards stacked like a deck: dismissing the front one brings the next forward. */
export function NotificationStack({
  notifications,
  peek = 2,
  decoration,
  onAction,
  onDismiss,
  className,
}: NotificationStackProps) {
  const reduce = useReducedMotion();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const queue = notifications.filter((n) => !dismissed.includes(n.id));
  const visible = queue.slice(0, peek + 1);

  const dismiss = (id: string) => {
    setDismissed((d) => [...d, id]);
    onDismiss?.(id);
  };

  return (
    <div
      role="region"
      aria-label="Notifications"
      className={cn("relative w-[23.75rem] max-w-full", className)}
      style={{ paddingBottom: peek * 12 }}
    >
      <div className="grid">
        <AnimatePresence initial={false}>
          {visible.map((n, depth) => {
            const front = depth === 0;
            return (
              <motion.article
                key={n.id}
                aria-hidden={!front}
                inert={!front}
                style={{ zIndex: visible.length - depth, transformOrigin: "50% 100%" }}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: depth * 12 + 10, scale: 1 - depth * 0.0485 - 0.04 }}
                animate={{ opacity: 1, y: depth * 12, scale: 1 - depth * 0.0485 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -18, scale: 0.97, transition: { duration: 0.22, ease: "easeIn" } }}
                transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                className="relative col-start-1 row-start-1 min-h-[10.625rem] overflow-hidden rounded-[0.875rem] border border-line bg-surface p-4 shadow-card"
              >
                <div className={cn("transition-opacity duration-300", !front && "opacity-0")}>
                  {decoration === undefined ? <Constellation /> : decoration}
                  <div className="relative flex h-5 items-center justify-between">
                    {n.badge ? (
                      <span className="flex h-5 items-center rounded-[0.3125rem] border border-line bg-raised px-[0.375rem] text-[0.65625rem] font-semibold tracking-[0.04em] text-muted">
                        {n.badge}
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      aria-label={`Dismiss: ${n.title}`}
                      onClick={() => dismiss(n.id)}
                      className="-mr-1 flex size-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-fg"
                    >
                      <X className="size-4" strokeWidth={1.5} />
                    </button>
                  </div>
                  <h3 className="relative mt-[0.875rem] text-[0.9375rem] font-medium leading-5 text-fg">{n.title}</h3>
                  <p className="relative mt-1 max-w-[18.25rem] text-[0.8125rem] leading-5 text-muted">{n.body}</p>
                  {n.actionLabel && (
                    <button
                      type="button"
                      onClick={() => onAction?.(n.id)}
                      className="relative mt-3 h-7 rounded-lg bg-raised px-[0.625rem] text-[0.8125rem] font-medium text-fg shadow-button transition-[background-color,transform] duration-150 hover:bg-hover active:scale-[0.97]"
                    >
                      {n.actionLabel}
                    </button>
                  )}
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>
      {queue.length === 0 && <p className="py-6 text-center text-[0.8125rem] text-subtle">You're all caught up</p>}
    </div>
  );
}
