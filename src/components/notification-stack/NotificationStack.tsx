import type { HTMLAttributes, ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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

/** Every piece of UI text, so the stack can be translated. */
export interface NotificationStackLabels {
  /** Accessible name of the region. */
  region: string;
  /** Accessible name of a card's dismiss button. */
  dismiss: (title: string) => string;
  /** Empty state once every card is dismissed. */
  allCaughtUp: string;
}

const defaultLabels: NotificationStackLabels = {
  region: "Notifications",
  dismiss: (title) => `Dismiss: ${title}`,
  allCaughtUp: "You're all caught up",
};

export interface NotificationStackProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Notifications, front card first. */
  notifications: StackNotification[];
  /** How many cards peek out behind the front one. */
  peek?: number;
  /** Artwork in the top-right corner of each card. Pass `null` to remove it. */
  decoration?: ReactNode;
  /** Called with the card's id and data when its call to action is pressed. */
  onAction?: (id: string, notification: StackNotification) => void;
  /** Called with the card's id and data when it is dismissed. */
  onDismiss?: (id: string, notification: StackNotification) => void;
  /** Ids of the dismissed cards (controlled). The stack then hides exactly these. */
  dismissedIds?: string[];
  /** Initially dismissed ids when uncontrolled. */
  defaultDismissedIds?: string[];
  /** Called with the next list of dismissed ids. */
  onDismissedIdsChange?: (ids: string[]) => void;
  /** Override any UI text. */
  labels?: Partial<NotificationStackLabels>;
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
  dismissedIds,
  defaultDismissedIds = [],
  onDismissedIdsChange,
  labels,
  className,
  style,
  ...rest
}: NotificationStackProps) {
  const reduce = useReducedMotion();
  const t = { ...defaultLabels, ...labels };
  const [dismissed, setDismissed] = useControllableState<string[]>({ value: dismissedIds, defaultValue: defaultDismissedIds, onChange: onDismissedIdsChange });
  const queue = notifications.filter((n) => !dismissed.includes(n.id));
  const visible = queue.slice(0, peek + 1);

  const dismiss = (n: StackNotification) => {
    setDismissed((d) => (d.includes(n.id) ? d : [...d, n.id]));
    onDismiss?.(n.id, n);
  };

  return (
    <div
      role="region"
      aria-label={t.region}
      {...rest}
      className={cn("relative w-[23.75rem] max-w-full", className)}
      style={{ ...style, paddingBottom: peek * 12 }}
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
                      aria-label={t.dismiss(n.title)}
                      onClick={() => dismiss(n)}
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
                      onClick={() => onAction?.(n.id, n)}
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
      {queue.length === 0 && <p className="py-6 text-center text-[0.8125rem] text-subtle">{t.allCaughtUp}</p>}
    </div>
  );
}
