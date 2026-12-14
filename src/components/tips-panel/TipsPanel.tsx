import { useId, type HTMLAttributes, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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
  /** Text that replaces the button once the tip is done. Defaults to `labels.done`. */
  doneLabel?: string;
  /** Initial done state (uncontrolled) or current state (with `done` on the panel). */
  done?: boolean;
}

/** Every piece of UI text built in, so the panel can be translated. Heading and footer button also have their own props. */
export interface TipsPanelLabels {
  /** Default panel heading and accessible name of the tip list. */
  tips: string;
  /** Progress count in the header. */
  progress: (done: number, total: number) => string;
  /** Replaces the button of a completed tip. */
  done: string;
  /** Default text of the footer button. */
  close: string;
}

const defaultLabels: TipsPanelLabels = {
  tips: "Tips",
  progress: (done, total) => `${done}/${total} done`,
  done: "Done",
  close: "Close",
};

export interface TipsPanelProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Panel heading. */
  title?: ReactNode;
  /** Tips, three per row. */
  tips: Tip[];
  /** Controlled set of completed tip ids. Omit to let the panel track them. */
  done?: string[];
  /** Initial completed ids when uncontrolled. Defaults to the tips flagged `done`. */
  defaultDone?: string[];
  /** Called with the tip's id and data when its button is pressed. */
  onAction?: (id: string, tip: Tip) => void;
  /** Called with the new list of completed ids. */
  onDoneChange?: (done: string[]) => void;
  /** Label of the footer button. Defaults to `labels.close`. */
  closeLabel?: string;
  /** Called when the footer button is pressed. Omit to hide the footer. */
  onClose?: () => void;
  /** Controlled visibility. The footer button closes the panel with a fade and shrink. */
  open?: boolean;
  /** Initial visibility when uncontrolled. */
  defaultOpen?: boolean;
  /** Called when the panel opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Play the staggered entrance of the cards when the panel mounts. */
  animateOnMount?: boolean;
  /** Height of the scrolling grid in px. */
  bodyHeight?: number;
  /** Override any built-in UI text. */
  labels?: Partial<TipsPanelLabels>;
}

/** Inline keyboard-shortcut chip for tip copy. */
export function TipKbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="mx-0.5 inline-flex h-3.5 items-center rounded-[5px] bg-[#1c1c1e] light:bg-[#fff] px-[3px] align-[1px] font-sans text-[0.6875rem] font-medium text-white/90 ring-card">
      {children}
    </kbd>
  );
}

/** Scrollable grid of onboarding tips with a progress count and a close footer. */
export function TipsPanel({
  title,
  tips,
  done,
  defaultDone,
  onAction,
  onDoneChange,
  closeLabel,
  onClose,
  open,
  defaultOpen = true,
  onOpenChange,
  animateOnMount,
  bodyHeight = 330,
  labels,
  className,
  ...rest
}: TipsPanelProps) {
  const uid = useId();
  const t = { ...defaultLabels, ...labels };
  const [completed, setCompleted] = useControllableState<string[]>({
    value: done,
    defaultValue: defaultDone ?? tips.filter((x) => x.done).map((x) => x.id),
    onChange: onDoneChange,
  });
  const [isOpen, setOpen] = useControllableState<boolean>({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });
  const mark = (tip: Tip) => {
    onAction?.(tip.id, tip);
    setCompleted((c) => (c.includes(tip.id) ? c : [...c, tip.id]));
  };

  return (
    <section
      {...rest}
      aria-label={title == null || typeof title === "string" ? (title ?? t.tips) : undefined}
      aria-labelledby={title == null || typeof title === "string" ? undefined : `${uid}-title`}
      aria-hidden={isOpen ? undefined : true}
      className={cn(
        "flex w-[45rem] max-w-full flex-col overflow-hidden rounded-[10px] bg-surface ring-card",
        "[transition-property:opacity,transform,visibility] [transition-duration:260ms,320ms,0s] [transition-timing-function:ease,var(--ease-out-quint),linear]",
        !isOpen && "invisible opacity-0 [transform:scale(0.98)] [transition-delay:0s,0s,320ms]",
        className,
      )}
    >
      <header className="flex h-[49px] shrink-0 items-center justify-between border-b border-white/8 px-4">
        <h2 id={`${uid}-title`} className="text-[0.9375rem] font-medium leading-[19px] text-white">
          {title ?? t.tips}
        </h2>
        <span className="text-xs tabular-nums text-white/50 light:text-black/60" aria-live="polite">
          {t.progress(completed.length, tips.length)}
        </span>
      </header>
      <ul
        aria-label={t.tips}
        className="grid grid-cols-3 gap-2 overflow-y-auto p-3 [scrollbar-color:var(--color-hover)_transparent] [scrollbar-width:thin]"
        style={{ maxHeight: bodyHeight }}
      >
        {tips.map((tip, i) => {
          const isDone = completed.includes(tip.id);
          return (
            <li
              key={tip.id}
              style={animateOnMount ? { animationDelay: `${80 + i * 50}ms` } : undefined}
              className={cn(
                "flex flex-col rounded-[8px] px-3 pb-3 pt-3.5 ring-inset-soft [transition:background-color_0.26s_ease]",
                isDone && "bg-white/3",
                animateOnMount && "animate-[ui-in_0.48s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:4px]",
              )}
            >
              <h3 className="text-[0.8125rem] font-medium leading-4 text-white">{tip.title}</h3>
              <p className="mt-1 text-[0.8125rem] leading-5 text-white/62">{tip.body}</p>
              <div className="mt-auto pt-3">
                {isDone ? (
                  <span className="inline-flex h-7 animate-[ui-pop_0.36s_var(--ease-out-quint)_backwards] items-center gap-1.5 text-[0.8125rem] font-medium text-[#5fc88a] [--pop-from:0.94]">
                    <Check className="size-3.5 stroke-2" />
                    {tip.doneLabel ?? t.done}
                  </span>
                ) : (
                  <button
                    type="button"
                    className={cn(
                      "h-7 rounded-[6px] px-2.5 text-[0.8125rem] font-medium transition-[background-color,box-shadow]",
                      tip.emphasis
                        ? "bg-white/90 text-[#1c1c1e] hover:bg-white/80 light:bg-solid light:text-solid-fg light:hover:bg-solid-hover"
                        : "bg-[#232326] text-white ring-card hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)] light:bg-surface",
                    )}
                    onClick={() => mark(tip)}
                  >
                    {tip.action}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {onClose ? (
        <footer className="flex h-[45px] shrink-0 items-center justify-end border-t border-white/8 px-2">
          <button
            type="button"
            className="h-7 rounded-[6px] bg-[#232326] px-2.5 text-[0.8125rem] font-medium text-white transition-[background-color,box-shadow] ring-card hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)] light:bg-surface"
            onClick={() => {
              onClose?.();
              setOpen(false);
            }}
          >
            {closeLabel ?? t.close}
          </button>
        </footer>
      ) : null}
    </section>
  );
}
