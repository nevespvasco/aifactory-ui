import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface StackNotification {
  /** Stable id. */
  id: string;
  /** Small tag shown in capitals, e.g. "New". */
  badge?: string;
  /** Headline. */
  title: string;
  /** Supporting copy. */
  body: string;
  /** Label of the call to action. Omit to hide it. */
  actionLabel?: string;
  /** Renders the call to action as a link to this address instead of a button. */
  actionHref?: string;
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
  dismiss: (title) => `Dismiss ${title}`,
  allCaughtUp: "You're all caught up",
};

export interface NotificationStackProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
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
function Constellation({ shown }: { shown: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 220 160" width={220} height={160} className={cn("pointer-events-none absolute right-0 top-0 transition-opacity duration-[260ms] ease", !shown && "opacity-0")} fill="none">
      <g stroke="rgb(255 255 255 / 0.045)" strokeWidth="1">
        <circle cx="150" cy="10" r="87" />
        <circle cx="176" cy="52" r="46" />
        <path d="M150 0v100M70 58h150M156 52 220 -4" />
      </g>
      <circle cx="150" cy="58" r="3" fill="#3f7fc4" />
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
  const behind = Math.max(0, visible.length - 1);
  const [prev, setPrev] = useState(visible);
  const [leaving, setLeaving] = useState<StackNotification[]>([]);
  if (prev.map((n) => n.id).join("|") !== visible.map((n) => n.id).join("|")) {
    setPrev(visible);
    const gone = prev.filter((n) => dismissed.includes(n.id));
    if (gone.length && !reduce) setLeaving((l) => [...l.filter((x) => !gone.some((g) => g.id === x.id)), ...gone]);
  }
  useEffect(() => {
    if (!leaving.length) return;
    const timer = window.setTimeout(() => setLeaving([]), 330);
    return () => window.clearTimeout(timer);
  }, [leaving]);
  const cards = notifications.flatMap((n) => {
    const depth = visible.findIndex((v) => v.id === n.id);
    if (depth >= 0) return [{ n, depth, out: false }];
    return leaving.some((l) => l.id === n.id) ? [{ n, depth: 0, out: true }] : [];
  });

  const dismiss = (n: StackNotification) => {
    setDismissed((d) => (d.includes(n.id) ? d : [...d, n.id]));
    onDismiss?.(n.id, n);
  };

  return (
    <section
      aria-label={t.region}
      {...rest}
      className={cn("relative w-[23.75rem] max-w-full transition-[padding-bottom] duration-[460ms] ease-out-quint motion-reduce:transition-none", className)}
      style={{ ...style, paddingBottom: behind * 12 }}
    >
      <div className="grid">
        {cards.map(({ n, depth, out }) => {
          const front = depth === 0 && !out;
          return (
            <article
              key={n.id}
              aria-hidden={!front}
              inert={!front}
              style={{
                zIndex: out ? visible.length + 1 : visible.length - depth,
                transformOrigin: "50% 100%",
                transform: out ? "translate(40px, 0) scale(0.98)" : `translate(0, ${depth * 12}px) scale(${1 - depth * 0.05})`,
                opacity: out ? 0 : 1,
              }}
              className={cn(
                "relative col-start-1 row-start-1 overflow-hidden rounded-[10px] bg-surface ring-card motion-reduce:transition-none",
                out
                  ? "transition-[transform,opacity] duration-[320ms,240ms] ease-[var(--ease-out-quint),ease]"
                  : "transition-[transform,opacity] duration-[460ms,260ms] ease-[var(--ease-out-quint),ease]",
              )}
            >
              <div className={cn("min-h-[10.625rem] p-4 transition-opacity duration-[260ms] ease", !front && "opacity-0")}>
                {decoration === undefined ? <Constellation shown={front} /> : decoration}
                <div className="relative flex h-5 items-center justify-between">
                  {n.badge ? (
                    <span className="flex h-5 items-center rounded-[5px] bg-fill px-1.5 text-[10px] font-medium uppercase tracking-[0.5px] text-fg-soft">
                      {n.badge}
                    </span>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    aria-label={t.dismiss(n.title)}
                    onClick={() => dismiss(n)}
                    className="absolute -right-1 -top-1 flex size-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-white/4 hover:text-fg"
                  >
                    <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
                      <path d="M4 4l8 8M12 4l-8 8" />
                    </svg>
                  </button>
                </div>
                <h3 className="relative mt-3.5 text-[15px] font-medium leading-[19px] text-white">{n.title}</h3>
                <p className="relative mt-[5px] max-w-[19.5rem] text-[13px] leading-5 text-fg-soft">{n.body}</p>
                {n.actionLabel &&
                  (n.actionHref ? (
                    <a
                      href={n.actionHref}
                      onClick={() => onAction?.(n.id, n)}
                      className="relative mt-3 inline-flex h-7 items-center rounded-md text-[13px] font-medium text-white transition-colors hover:text-fg-soft"
                    >
                      {n.actionLabel}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAction?.(n.id, n)}
                      className="relative mt-3 block h-7 rounded-[6px] bg-white/4 px-2.5 text-[13px] font-medium text-white ring-card transition-shadow hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)]"
                    >
                      {n.actionLabel}
                    </button>
                  ))}
              </div>
            </article>
          );
        })}
      </div>
      {queue.length === 0 && <p className="py-6 text-center text-[0.8125rem] text-subtle">{t.allCaughtUp}</p>}
    </section>
  );
}
