import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Checkbox } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, CornerDownLeft, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type ApprovalRisk = "low" | "medium" | "high";
export type ApprovalStatus = "pending" | "approving" | "approved" | "denied";

export interface ApprovalRecipient {
  /** Display name; the first letter is used as the avatar. */
  name: string;
  /** Avatar background (any CSS colour). Defaults to a rotating palette. */
  color?: string;
}

export interface ApprovalDetail {
  /** Field name, e.g. "Subject". */
  label: string;
  /** Field value. */
  value: ReactNode;
}

export interface ApprovalCardProps {
  /** Action the agent wants to take. */
  title: string;
  /** One-line context under the title. */
  description?: string;
  /** Icon shown in the tile next to the title. */
  icon?: ReactNode;
  /** Risk level shown as a badge. */
  risk?: ApprovalRisk;
  /** People affected by the action. */
  recipients?: ApprovalRecipient[];
  /** Number of additional recipients not listed ("+38 more"). */
  moreRecipients?: number;
  /** Key/value rows describing the action. */
  details?: ApprovalDetail[];
  /** Label of the "always allow" checkbox. Pass `null` to hide it. */
  alwaysAllowLabel?: string | null;
  /** Initial state of the checkbox (uncontrolled). */
  defaultAlwaysAllow?: boolean;
  /** Controlled status. When omitted the card manages its own. */
  status?: ApprovalStatus;
  /** Initial status when uncontrolled. */
  defaultStatus?: ApprovalStatus;
  /** Called on approval. Return a promise to keep the card in its loading state until it settles. */
  onApprove?: (options: { alwaysAllow: boolean }) => void | Promise<unknown>;
  /** Called when the action is denied. */
  onDeny?: () => void;
  /** Called whenever the status changes. */
  onStatusChange?: (status: ApprovalStatus) => void;
  /** Text after the resolved state ("just now"). */
  resolvedTime?: string;
  /** Listens for Ctrl/⌘+Enter (approve) and Esc (deny) while focus is inside the card. */
  shortcuts?: boolean;
  /** Disables all controls. */
  disabled?: boolean;
  className?: string;
}

const riskStyles: Record<ApprovalRisk, { cls: string; label: string }> = {
  low: { cls: "bg-[#1c2e22] text-[#7fcf9b]", label: "Low" },
  medium: { cls: "bg-[#312e1f] text-[#efcd6b]", label: "Medium" },
  high: { cls: "bg-[#3a2220] text-[#f59a8e]", label: "High" },
};
const palette = ["#452b58", "#293e53", "#543928", "#254b32", "#4a2a3a", "#2c4a4d"];

const kbd = "inline-flex h-5 items-center gap-1 rounded-[5px] px-[5px] text-[11px] font-medium leading-none";

/** Human-in-the-loop approval request that collapses into a receipt once resolved. */
export function ApprovalCard({
  title,
  description,
  icon,
  risk,
  recipients = [],
  moreRecipients = 0,
  details = [],
  alwaysAllowLabel = "Always allow this action",
  defaultAlwaysAllow = false,
  status: statusProp,
  defaultStatus = "pending",
  onApprove,
  onDeny,
  onStatusChange,
  resolvedTime = "just now",
  shortcuts = true,
  disabled,
  className,
}: ApprovalCardProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const [inner, setInner] = useState<ApprovalStatus>(defaultStatus);
  const status = statusProp ?? inner;
  const [alwaysAllow, setAlwaysAllow] = useState(defaultAlwaysAllow);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const setStatus = useCallback(
    (next: ApprovalStatus) => {
      if (!mounted.current) return;
      setInner(next);
      onStatusChange?.(next);
    },
    [onStatusChange],
  );

  const busy = status === "approving";
  const locked = disabled || busy;

  const approve = useCallback(() => {
    if (disabled || status !== "pending") return;
    const result = onApprove?.({ alwaysAllow });
    if (result && typeof (result as Promise<unknown>).then === "function") {
      setStatus("approving");
      (result as Promise<unknown>).then(
        () => setStatus("approved"),
        () => setStatus("pending"),
      );
    } else {
      setStatus("approved");
    }
  }, [alwaysAllow, disabled, onApprove, setStatus, status]);

  const deny = useCallback(() => {
    if (disabled || status !== "pending") return;
    onDeny?.();
    setStatus("denied");
  }, [disabled, onDeny, setStatus, status]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!shortcuts) return;
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      approve();
    } else if (e.key === "Escape") {
      e.preventDefault();
      deny();
    }
  };

  const resolved = status === "approved" || status === "denied";
  const fade = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, filter: "blur(6px)", y: -3 },
        animate: { opacity: 1, filter: "blur(0px)", y: 0 },
        exit: { opacity: 0, filter: "blur(6px)", y: -3 },
      };

  return (
    <div className={cn("w-[419px] max-w-full", className)} aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        {resolved ? (
          <motion.div
            key="resolved"
            {...fade}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex h-[47px] items-center gap-[10px] rounded-[14px] border border-line bg-[#19191b] pl-[13px] pr-[13px] shadow-card"
          >
            <motion.span
              initial={reduced ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.08, duration: 0.3, ease: [0.34, 1.36, 0.64, 1] }}
              className={cn(
                "flex size-[22px] shrink-0 items-center justify-center rounded-full",
                status === "approved" ? "bg-[#22362b] text-[#6fcf97]" : "bg-[#3a2220] text-[#f59a8e]",
              )}
            >
              {status === "approved" ? (
                <Check className="size-3" strokeWidth={2.5} />
              ) : (
                <X className="size-3" strokeWidth={2.5} />
              )}
            </motion.span>
            <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-fg">{title}</span>
            <span className="shrink-0 text-[13px] text-[#919095]">
              {status === "approved" ? "Approved" : "Denied"} · {resolvedTime}
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="pending"
            {...fade}
            transition={{ duration: 0.18, ease: "easeOut" }}
            role="group"
            aria-labelledby={`${id}-title`}
            aria-busy={busy || undefined}
            onKeyDown={onKeyDown}
            className="rounded-[14px] border border-line bg-[#19191b] p-[15px] shadow-card"
          >
            <div className="flex items-start gap-3">
              {icon && (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line-strong text-fg [&_svg]:size-[14px] [&_svg]:stroke-[1.75]">
                  {icon}
                </span>
              )}
              <div className="min-w-0 flex-1 pt-px">
                <p id={`${id}-title`} className="truncate text-[14px] font-medium leading-5 text-fg">
                  {title}
                </p>
                {description && <p className="truncate text-[13px] leading-5 text-[#aeaeb0]">{description}</p>}
              </div>
              {risk && (
                <span
                  className={cn(
                    "mt-px inline-flex h-[22px] shrink-0 items-center gap-[9px] rounded-[6px] px-[7px] text-[12.5px]",
                    riskStyles[risk].cls,
                  )}
                >
                  <span className="font-medium">{riskStyles[risk].label}</span>
                  <span>risk</span>
                </span>
              )}
            </div>

            {(recipients.length > 0 || details.length > 0) && (
              <div className="mt-[14px] border-t border-line pt-[12px]">
                {recipients.length > 0 && (
                  <div className="flex h-[26px] items-center">
                    <span className="flex shrink-0 items-center" aria-hidden>
                      {recipients.map((r, i) => (
                        <span
                          key={r.name}
                          className={cn(
                            "flex size-[22px] items-center justify-center rounded-full text-[10.5px] font-semibold text-[#ececee] shadow-[0_0_0_2px_#19191b]",
                            i > 0 && "-ml-1",
                          )}
                          style={{ background: r.color ?? palette[i % palette.length] }}
                        >
                          {r.name.charAt(0).toUpperCase()}
                        </span>
                      ))}
                    </span>
                    <span className="ml-[11px] truncate text-[13px] text-fg">{recipients.map((r) => r.name).join(", ")}</span>
                    {moreRecipients > 0 && (
                      <span className="ml-[7px] shrink-0 text-[13px] text-[#848486]">+{moreRecipients} more</span>
                    )}
                  </div>
                )}
                {details.length > 0 && (
                  <dl className={cn("grid grid-cols-[62px_1fr] gap-y-[5px] text-[13px] leading-5", recipients.length > 0 && "mt-[13px]")}>
                    {details.map((d) => (
                      <div key={d.label} className="contents">
                        <dt className="text-[#939297]">{d.label}</dt>
                        <dd className="min-w-0 truncate text-fg">{d.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}

            <div
              className={cn(
                "mt-[15px] flex border-t border-line pt-[15px]",
                busy ? "h-[49px] flex-row items-center justify-between pt-[15px]" : "flex-col",
              )}
            >
              {alwaysAllowLabel !== null && (
                <label
                  htmlFor={`${id}-always`}
                  className={cn(
                    "group flex h-[18px] w-fit items-center gap-2 text-[13px] text-[#ababad] transition-opacity duration-150",
                    locked ? "opacity-45" : "cursor-pointer hover:text-fg",
                  )}
                >
                  <Checkbox.Root
                    id={`${id}-always`}
                    checked={alwaysAllow}
                    disabled={locked}
                    onCheckedChange={(v) => setAlwaysAllow(v === true)}
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-[#48484a] transition-colors duration-150 ease-out-quint",
                      "group-hover:border-[#6a6a6e] data-[state=checked]:border-solid data-[state=checked]:bg-solid data-[state=checked]:text-solid-fg",
                    )}
                  >
                    <Checkbox.Indicator>
                      <Check className="size-3" strokeWidth={3} />
                    </Checkbox.Indicator>
                  </Checkbox.Root>
                  {alwaysAllowLabel}
                </label>
              )}
              <div className={cn("flex items-center justify-end gap-2", !busy && alwaysAllowLabel !== null && "mt-[7px]", "ml-auto")}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={deny}
                  className="inline-flex h-[33px] items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-fg transition-[background-color,opacity,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
                >
                  Deny
                  {shortcuts && <kbd className={cn(kbd, "bg-[#2c2c2e] font-sans text-[#919095]")}>Esc</kbd>}
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  aria-disabled={busy || undefined}
                  onClick={approve}
                  className="inline-flex h-[33px] items-center gap-1.5 rounded-[10px] bg-solid pl-2.5 pr-2 text-[13px] font-medium text-solid-fg shadow-button transition-[background-color,transform] duration-150 ease-out-quint hover:bg-solid-hover active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
                >
                  Approve
                  {busy ? (
                    <span className="flex h-5 w-[22px] items-center justify-center">
                      <span
                        role="status"
                        aria-label="Approving"
                        className="size-[13px] animate-spin rounded-full border-[1.75px] border-current border-l-transparent"
                      />
                    </span>
                  ) : (
                    shortcuts && (
                      <kbd className={cn(kbd, "bg-[#dbdbdb] font-sans text-[#6b6b6e]")}>
                        Ctrl <CornerDownLeft className="size-[9px]" strokeWidth={2.25} />
                      </kbd>
                    )
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
