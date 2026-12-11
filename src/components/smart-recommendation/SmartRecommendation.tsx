import { useId, type HTMLAttributes, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpDown, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";

export interface RecommendationAlternative {
  /** Stable id passed to `onSelectAlternative`. */
  id: string;
  /** Option name. */
  label: string;
  /** One-line trade-off shown under the name. */
  description?: string;
}

/** Every UI text of the card that is not passed as a prop, so it can be translated. */
export interface SmartRecommendationLabels {
  /** Label of the Alternatives button. */
  alternatives: string;
}

const defaultLabels: SmartRecommendationLabels = {
  alternatives: "Alternatives",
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
  /** Label of the primary button. */
  acceptLabel: ReactNode;
  /** Called when the primary button is pressed. */
  onAccept?: () => void;
  /** Label of the secondary button. Same as `labels.alternatives`; wins when both are set. */
  alternativesLabel?: ReactNode;
  /** Other options offered in the Alternatives menu. Omit to hide the button. */
  alternatives?: RecommendationAlternative[];
  /** Id of the currently chosen alternative (shows a check in the menu). */
  selectedAlternative?: string;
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
    <svg viewBox="0 0 16 16" className="size-[1.125rem] text-[#5aa9f2]" fill="currentColor" aria-hidden>
      <path d="M6.6 1.6c.2 2.9 1.7 4.5 4.8 4.8-3.1.3-4.600 1.900-4.800 4.800-.2-2.900-1.700-4.500-4.800-4.800 3.100-.3 4.600-1.900 4.800-4.800Z" />
      <path d="M12.200 9.800c.1 1.400.8 2.100 2.200 2.200-1.400.1-2.100.8-2.200 2.200-.1-1.400-.8-2.100-2.200-2.200 1.400-.1 2.100-.8 2.200-2.200Z" />
    </svg>
  );
}

function SignalBars({ strength }: { strength: number }) {
  return (
    <svg viewBox="0 0 14 12" className="h-3 w-3.5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={i * 5}
          y={7 - i * 3.5}
          width="3"
          height={5 + i * 3.5}
          rx="0.75"
          className={i < strength ? "fill-[#38383b]" : "fill-[#2b2b2e]"}
        />
      ))}
    </svg>
  );
}

/** An AI suggestion card: what to do and why, how confident the signal is, and accept / alternative actions. */
export function SmartRecommendation({
  title,
  icon,
  children,
  signalLabel,
  signalStrength = 3,
  acceptLabel,
  onAccept,
  alternativesLabel,
  alternatives,
  selectedAlternative,
  onSelectAlternative,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  disabled,
  labels: labelOverrides,
  className,
  ...props
}: SmartRecommendationProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const reduced = useReducedMotion();
  const bodyId = useId();
  const toggle = () => setOpen(!open);

  return (
    <section {...props} className={cn("@container w-full max-w-[27.5rem] overflow-hidden rounded-xl border border-line bg-surface text-[0.8125rem] shadow-card", className)}>
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={toggle}
          className="group flex h-11 w-full items-center gap-2 rounded-t-xl pl-4 pr-3.5 text-left -outline-offset-2"
        >
          {icon ?? <Sparkle />}
          <span className="flex-1 font-medium text-fg">{title}</span>
          <ChevronDown
            className={cn(
              "size-4 text-subtle transition-[transform,color] duration-200 ease-out-quint group-hover:text-fg",
              !open && "-rotate-90",
            )}
            strokeWidth={1.5}
          />
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={bodyId}
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <p className="m-0 px-4 pb-[0.8125rem] pt-0 leading-[1.28125rem] text-muted [&_b]:font-medium [&_b]:text-fg [&_strong]:font-medium [&_strong]:text-fg">
              {children}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
      <footer className="flex h-12 items-center gap-2 border-t border-line pl-4 pr-2.5 @max-[26rem]:h-auto @max-[26rem]:flex-wrap @max-[26rem]:justify-end @max-[26rem]:py-2">
        <span className="flex flex-1 items-center gap-2 whitespace-nowrap text-[0.75rem] text-subtle">
          {signalLabel != null && (
            <>
              <SignalBars strength={signalStrength} />
              {signalLabel}
            </>
          )}
        </span>
        {alternatives && alternatives.length > 0 && (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              {/* api-audit-ignore dead-button DropdownMenu.Trigger asChild injects the click / keyboard handlers that open the menu. */}
              <Button size="sm" className="bg-[#19191b] text-[0.8125rem]" disabled={disabled} leadingIcon={<ArrowUpDown className="!size-3.5 !text-muted" />}>
                {alternativesLabel ?? text.alternatives}
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="z-50 min-w-[15rem] animate-pop-in rounded-lg border border-line bg-overlay p-1 shadow-overlay"
              >
                {alternatives.map((a) => (
                  <DropdownMenu.Item
                    key={a.id}
                    onSelect={() => onSelectAlternative?.(a.id)}
                    className="flex cursor-default select-none items-start gap-2 rounded-md px-2 py-1.5 outline-none data-[highlighted]:bg-hover"
                  >
                    <span className="flex-1">
                      <span className="block text-fg">{a.label}</span>
                      {a.description && <span className="block text-[0.75rem] leading-4 text-subtle">{a.description}</span>}
                    </span>
                    {selectedAlternative === a.id && <Check className="mt-0.5 size-4 text-fg-soft" strokeWidth={1.5} />}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
        <Button size="sm" variant="primary" className="text-[0.8125rem]" disabled={disabled} onClick={onAccept}>
          {acceptLabel}
        </Button>
      </footer>
    </section>
  );
}
