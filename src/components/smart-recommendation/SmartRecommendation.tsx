import { useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { ArrowUpDown, Check, ChevronDown, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** Colour of the lit signal bars. Without a tone the bars stay neutral grey. */
export type SignalTone = "success" | "warning" | "muted";

export interface RecommendationAlternative {
  /** Stable id passed to `onSelectAlternative`. */
  id: string;
  /** Option name. */
  label: string;
  /** One-line trade-off shown under the name. */
  description?: string;
  /** Shows the "Recommended" badge. */
  recommended?: boolean;
  /** How many of the three signal bars of this option are lit (0-3). */
  signalStrength?: 0 | 1 | 2 | 3;
  /** Colour of the lit bars. */
  signalTone?: SignalTone;
}

/** Every UI text of the card that is not passed as a prop, so it can be translated. */
export interface SmartRecommendationLabels {
  /** Label of the Alternatives button. */
  alternatives: string;
  /** Badge on the recommended alternative. */
  recommended: string;
  /** Word after the option name once the recommendation is accepted ("Incremental sync accepted"). */
  accepted: string;
  /** Label of the button that reverts an accepted recommendation. */
  undo: string;
}

const defaultLabels: SmartRecommendationLabels = {
  alternatives: "Alternatives",
  recommended: "Recommended",
  accepted: "accepted",
  undo: "Undo",
};

export interface SmartRecommendationProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Card heading. */
  title: ReactNode;
  /** Leading glyph; defaults to a blue sparkle. */
  icon?: ReactNode;
  /** The recommendation copy. Wrap the recommended option in `<strong>` to highlight it. */
  children: ReactNode;
  /** Confidence caption next to the signal bars ("Strong signal"). */
  signalLabel?: ReactNode;
  /** How many of the three signal bars are lit (0-3). */
  signalStrength?: 0 | 1 | 2 | 3;
  /** Colour of the lit bars. Leave unset for neutral grey bars. */
  signalTone?: SignalTone;
  /** Label of the primary button. */
  acceptLabel: ReactNode;
  /** Called when the primary button is pressed. */
  onAccept?: () => void;
  /** Controlled accepted state: the footer shows "<option> accepted" with an undo button. */
  accepted?: boolean;
  /** Initial accepted state when uncontrolled. */
  defaultAccepted?: boolean;
  /** Called when the recommendation is accepted or undone. */
  onAcceptedChange?: (accepted: boolean) => void;
  /** Called when the undo button is pressed. */
  onUndo?: () => void;
  /** Label of the secondary button. Same as `labels.alternatives`; wins when both are set. */
  alternativesLabel?: ReactNode;
  /** Options offered in the Alternatives menu. Omit to hide the button. */
  alternatives?: RecommendationAlternative[];
  /** Id of the currently chosen alternative. */
  selectedAlternative?: string;
  /** Initial chosen alternative when uncontrolled; defaults to the recommended one. */
  defaultSelectedAlternative?: string;
  /** Called with the alternative's id when one is picked. */
  onSelectAlternative?: (id: string) => void;
  /** Controlled expanded state of the body. */
  open?: boolean;
  /** Initial expanded state when uncontrolled. */
  defaultOpen?: boolean;
  /** Called when the header chevron toggles the body. */
  onOpenChange?: (open: boolean) => void;
  /** Disables every action. */
  disabled?: boolean;
  /** Override any UI text. */
  labels?: Partial<SmartRecommendationLabels>;
}

function Sparkle() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-[#4fb0fe]" fill="currentColor" aria-hidden>
      <path d="M6.6 1.6c.2 2.9 1.7 4.5 4.8 4.8-3.1.3-4.600 1.900-4.800 4.800-.2-2.900-1.700-4.500-4.800-4.800 3.100-.3 4.600-1.900 4.800-4.800Z" />
      <path d="M12.200 9.800c.1 1.400.8 2.100 2.200 2.200-1.400.1-2.100.8-2.200 2.200-.1-1.400-.8-2.100-2.200-2.200 1.400-.1 2.100-.8 2.200-2.200Z" />
    </svg>
  );
}

const TONE: Record<SignalTone, string> = {
  success: "bg-[#5fc88a]",
  warning: "bg-[#e6c24d]",
  muted: "bg-white/30",
};

function SignalBars({ strength, tone }: { strength: number; tone?: SignalTone }) {
  return (
    <span className="flex h-[11px] items-end gap-[2px]" aria-hidden>
      {[5, 8, 11].map((h, i) => (
        <span key={h} className={cn("w-[3px] rounded-[1px]", tone && i < strength ? TONE[tone] : "bg-white/14")} style={{ height: h }} />
      ))}
    </span>
  );
}

const pill =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] bg-surface pr-2.5 pl-2 text-[13px] leading-5 font-medium whitespace-nowrap text-white ring-card outline-none transition-[background-color,box-shadow] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_0_rgb(0_0_0/0.4)] focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-white/30 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-white/50";

/** An AI suggestion card: what to do and why, how confident the signal is, and accept / alternative actions. */
export function SmartRecommendation({
  title,
  icon,
  children,
  signalLabel,
  signalStrength = 3,
  signalTone,
  acceptLabel,
  onAccept,
  accepted: acceptedProp,
  defaultAccepted = false,
  onAcceptedChange,
  onUndo,
  alternativesLabel,
  alternatives,
  selectedAlternative: selectedProp,
  defaultSelectedAlternative,
  onSelectAlternative,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  disabled,
  labels: labelOverrides,
  className,
  "aria-label": ariaLabel,
  ...props
}: SmartRecommendationProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const [accepted, setAccepted] = useControllableState({ value: acceptedProp, defaultValue: defaultAccepted, onChange: onAcceptedChange });
  const [selected, select] = useControllableState<string | undefined>({
    value: selectedProp,
    defaultValue: defaultSelectedAlternative ?? alternatives?.find((a) => a.recommended)?.id ?? alternatives?.[0]?.id,
    onChange: (id) => id !== undefined && onSelectAlternative?.(id),
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const bodyId = useId();
  const menuId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const chosen = alternatives?.find((a) => a.id === selected);

  useEffect(() => {
    if (!menuOpen) return;
    const i = Math.max(0, alternatives?.findIndex((a) => a.id === selected) ?? 0);
    itemRefs.current[i]?.focus();
    const away = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [menuOpen, alternatives, selected]);

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current.filter(Boolean) as HTMLButtonElement[];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") items[(i + 1) % items.length]?.focus();
    else if (e.key === "ArrowUp") items[(i - 1 + items.length) % items.length]?.focus();
    else if (e.key === "Home") items[0]?.focus();
    else if (e.key === "End") items[items.length - 1]?.focus();
    else if (e.key === "Escape") {
      setMenuOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === "Tab") setMenuOpen(false);
    else return;
    e.preventDefault();
  };

  return (
    <section
      {...props}
      ref={rootRef}
      aria-label={ariaLabel ?? (typeof title === "string" ? title : undefined)}
      className={cn("@container relative w-full max-w-[27.5rem] rounded-[10px] bg-surface text-[13px] ring-card", className)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen(!open)}
        className="group flex h-11 w-full items-center gap-2 rounded-t-[10px] px-4 text-left transition-colors outline-none hover:bg-white/4 focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-white/30"
      >
        {icon ?? <Sparkle />}
        <span className="flex-1 leading-5 font-medium text-white">{title}</span>
        <span
          className={cn(
            "-mr-1 inline-flex size-5 items-center justify-center text-white/50 transition-[color,transform] [transition-duration:140ms,280ms] [transition-timing-function:ease,cubic-bezier(0.22,1,0.36,1)] group-hover:text-fg",
            !open && "[transform:rotate(-90deg)]",
          )}
        >
          <ChevronDown className="size-4" strokeWidth={1.5} />
        </span>
      </button>
      <div
        id={bodyId}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-[340ms] ease-out-quint",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <p className="m-0 animate-[ui-pop_0.36s_cubic-bezier(0.22,1,0.36,1)] px-4 pt-0 pb-3.5 leading-5 text-fg-soft [--pop-from:1] [--pop-y:2px] [&_b]:font-medium [&_b]:text-fg [&_strong]:font-medium [&_strong]:text-fg">
            {children}
          </p>
        </div>
      </div>
      <footer className="flex h-12 items-center gap-2 border-t border-white/8 pr-2.5 pl-4 box-content @max-[26rem]:h-auto @max-[26rem]:flex-wrap @max-[26rem]:justify-end @max-[26rem]:py-2">
        <span className="flex flex-1 items-center gap-2 text-[12px] leading-4 whitespace-nowrap text-fg-soft">
          {signalLabel != null && (
            <>
              <SignalBars strength={signalStrength} tone={signalTone} />
              {signalLabel}
            </>
          )}
        </span>
        {accepted ? (
          <>
            <span
              key="status"
              role="status"
              className="inline-flex h-7 animate-[ui-pop_0.3s_cubic-bezier(0.22,1,0.36,1)] items-center gap-1.5 rounded-[6px] bg-[#7dcf9f]/14 pr-2.5 pl-2 text-[13px] leading-5 font-medium whitespace-nowrap text-[#5fc88a] [--pop-from:1] [--pop-y:2px]"
            >
              <Check className="size-4 shrink-0" strokeWidth={1.5} aria-hidden />
              <span>
                {chosen && <bdi>{chosen.label}</bdi>}{` ${text.accepted}`}
              </span>
            </span>
            <button
              key="undo"
              type="button"
              disabled={disabled}
              className={pill}
              onClick={() => {
                setAccepted(false);
                onUndo?.();
              }}
            >
              <Undo2 strokeWidth={1.5} aria-hidden />
              {text.undo}
            </button>
          </>
        ) : (
          <>
            {alternatives && alternatives.length > 0 && (
              <>
                <button
                  ref={triggerRef}
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-controls={menuOpen ? menuId : undefined}
                  disabled={disabled}
                  onClick={() => setMenuOpen((v) => !v)}
                  className={cn(pill, menuOpen && "bg-white/4")}
                >
                  <ArrowUpDown strokeWidth={1.5} aria-hidden />
                  {alternativesLabel ?? text.alternatives}
                </button>
                {menuOpen && (
                  <div
                    id={menuId}
                    role="menu"
                    onKeyDown={onMenuKey}
                    className="absolute bottom-[44px] left-0 z-50 w-[15.5rem] max-w-full animate-[ui-pop_0.18s_cubic-bezier(0.22,1,0.36,1)] flex flex-col gap-0.5 rounded-[10px] bg-overlay p-1 [--pop-from:0.98] [--pop-y:4px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_12px_28px_-10px_rgb(0_0_0/0.6),0_1px_2px_0_rgb(0_0_0/0.4)]"
                  >
                    {alternatives.map((a, i) => (
                      <button
                        key={a.id}
                        ref={(el) => {
                          itemRefs.current[i] = el;
                        }}
                        type="button"
                        role="menuitemradio"
                        aria-checked={a.id === selected}
                        tabIndex={-1}
                        onClick={() => {
                          select(a.id);
                          setMenuOpen(false);
                          triggerRef.current?.focus();
                        }}
                        className={cn(
                          "flex min-h-8 w-full items-center gap-1.5 rounded-[6px] px-2 text-left text-[13px] leading-5 text-fg outline-none transition-colors",
                          a.id === selected
                            ? "bg-[#4d8dff]/14 [box-shadow:inset_0_0_0_0.5px_rgb(77_141_255/0.4)]"
                            : "hover:bg-white/5 focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-white/30",
                        )}
                      >
                        <span className="min-w-0 truncate py-1">
                          {a.label}
                          {a.description && <span className="block truncate text-[12px] leading-4 text-muted">{a.description}</span>}
                        </span>
                        {a.recommended && (
                          <span className="shrink-0 rounded-[5px] bg-[#4fb0fe]/15 px-[5px] text-[11px] leading-[18px] font-medium text-[#4fb0fe]">
                            {text.recommended}
                          </span>
                        )}
                        <span className="mr-0.5 ml-auto shrink-0 pl-1">
                          <SignalBars strength={a.signalStrength ?? 0} tone={a.signalTone} />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            <button
              key="accept"
              type="button"
              disabled={disabled}
              onClick={() => {
                setAccepted(true);
                onAccept?.();
              }}
              className="inline-flex h-7 shrink-0 items-center rounded-[6px] bg-white/90 px-2.5 text-[13px] leading-5 font-medium whitespace-nowrap text-[#161618] outline-none transition-colors hover:bg-white/82 focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-white/30 disabled:pointer-events-none disabled:opacity-45"
            >
              <span>{acceptLabel}</span>
            </button>
          </>
        )}
      </footer>
    </section>
  );
}
