import { useCallback, useEffect, useId, useRef, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Checkbox } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, CornerDownLeft, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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

/** Every piece of UI text, so the card can be translated. */
export interface ApprovalCardLabels {
  /** Name of each risk badge. */
  risk: Record<ApprovalRisk, string>;
  /** Word after the risk name ("Medium risk"). */
  riskSuffix: string;
  /** Count after the listed recipients ("+38 more"). */
  moreRecipients: (count: number) => string;
  /** Default label of the "always allow" checkbox (when `alwaysAllowLabel` is not set). */
  alwaysAllow: string;
  deny: string;
  approve: string;
  /** Keyboard hint on the deny button. */
  escKey: string;
  /** Modifier name in the keyboard hint on the approve button. */
  ctrlKey: string;
  /** Accessible name of the spinner while approving. */
  approving: string;
  /** Receipt word after approval. */
  approved: string;
  /** Receipt word after denial. */
  denied: string;
  /** Default `resolvedTime` shown after the receipt word. */
  justNow: string;
}

export interface ApprovalCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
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
  /** Label of the "always allow" checkbox (default `labels.alwaysAllow`). Pass `null` to hide it. */
  alwaysAllowLabel?: string | null;
  /** State of the "always allow" checkbox (controlled). */
  alwaysAllow?: boolean;
  /** Initial state of the checkbox (uncontrolled). */
  defaultAlwaysAllow?: boolean;
  /** Called when the "always allow" checkbox changes. */
  onAlwaysAllowChange?: (alwaysAllow: boolean) => void;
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
  /** Text after the resolved state (default `labels.justNow`). */
  resolvedTime?: string;
  /** Listens for Ctrl/⌘+Enter (approve) and Esc (deny) while focus is inside the card. */
  shortcuts?: boolean;
  /** Disables all controls. */
  disabled?: boolean;
  /** Override any UI text. */
  labels?: Partial<ApprovalCardLabels>;
}

const riskStyles: Record<ApprovalRisk, string> = {
  low: "bg-[#1c2e22] text-[#7fcf9b]",
  medium: "bg-[#312e1f] text-[#efcd6b]",
  high: "bg-[#3a2220] text-[#f59a8e]",
};

const defaultLabels: ApprovalCardLabels = {
  risk: { low: "Low", medium: "Medium", high: "High" },
  riskSuffix: "risk",
  moreRecipients: (n) => `+${n} more`,
  alwaysAllow: "Always allow this action",
  deny: "Deny",
  approve: "Approve",
  escKey: "Esc",
  ctrlKey: "Ctrl",
  approving: "Approving",
  approved: "Approved",
  denied: "Denied",
  justNow: "just now",
};
const palette = ["#452b58", "#293e53", "#543928", "#254b32", "#4a2a3a", "#2c4a4d"];

const kbd = "inline-flex h-5 items-center gap-1 rounded-[0.3125rem] px-[0.3125rem] text-[0.6875rem] font-medium leading-none";

/** Human-in-the-loop approval request that collapses into a receipt once resolved. */
export function ApprovalCard({
  title,
  description,
  icon,
  risk,
  recipients = [],
  moreRecipients = 0,
  details = [],
  alwaysAllowLabel: alwaysAllowLabelProp,
  alwaysAllow: alwaysAllowProp,
  defaultAlwaysAllow = false,
  onAlwaysAllowChange,
  status: statusProp,
  defaultStatus = "pending",
  onApprove,
  onDeny,
  onStatusChange,
  resolvedTime: resolvedTimeProp,
  shortcuts = true,
  disabled,
  labels: labelOverrides,
  className,
  ...rest
}: ApprovalCardProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const t = { ...defaultLabels, ...labelOverrides };
  const alwaysAllowLabel = alwaysAllowLabelProp === undefined ? t.alwaysAllow : alwaysAllowLabelProp;
  const resolvedTime = resolvedTimeProp ?? t.justNow;
  const [status, setStatusState] = useControllableState<ApprovalStatus>({ value: statusProp, defaultValue: defaultStatus, onChange: onStatusChange });
  const [alwaysAllow, setAlwaysAllow] = useControllableState({ value: alwaysAllowProp, defaultValue: defaultAlwaysAllow, onChange: onAlwaysAllowChange });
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
      setStatusState(next);
    },
    [setStatusState],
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
    <div {...rest} className={cn("w-[26.1875rem] max-w-full", className)} aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        {resolved ? (
          <motion.div
            key="resolved"
            {...fade}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex h-[2.9375rem] items-center gap-[0.625rem] rounded-[0.875rem] border border-line bg-[#19191b] pl-[0.8125rem] pr-[0.8125rem] shadow-card"
          >
            <motion.span
              initial={reduced ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.08, duration: 0.3, ease: [0.34, 1.36, 0.64, 1] }}
              className={cn(
                "flex size-[1.375rem] shrink-0 items-center justify-center rounded-full",
                status === "approved" ? "bg-[#22362b] text-[#6fcf97]" : "bg-[#3a2220] text-[#f59a8e]",
              )}
            >
              {status === "approved" ? (
                <Check className="size-3" strokeWidth={2.5} />
              ) : (
                <X className="size-3" strokeWidth={2.5} />
              )}
            </motion.span>
            <span className="min-w-0 flex-1 truncate text-[0.875rem] font-medium text-fg">{title}</span>
            <span className="shrink-0 text-[0.8125rem] text-[#919095]">
              {status === "approved" ? t.approved : t.denied} · {resolvedTime}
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
            className="rounded-[0.875rem] border border-line bg-[#19191b] p-[0.9375rem] shadow-card"
          >
            <div className="flex items-start gap-3">
              {icon && (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line-strong text-fg [&_svg]:size-[0.875rem] [&_svg]:stroke-[1.75]">
                  {icon}
                </span>
              )}
              <div className="min-w-0 flex-1 pt-px">
                <p id={`${id}-title`} className="truncate text-[0.875rem] font-medium leading-5 text-fg">
                  {title}
                </p>
                {description && <p className="truncate text-[0.8125rem] leading-5 text-[#aeaeb0]">{description}</p>}
              </div>
              {risk && (
                <span
                  className={cn(
                    "mt-px inline-flex h-[1.375rem] shrink-0 items-center gap-[0.5625rem] rounded-[0.375rem] px-[0.4375rem] text-[0.78125rem]",
                    riskStyles[risk],
                  )}
                >
                  <span className="font-medium">{t.risk[risk]}</span>
                  <span>{t.riskSuffix}</span>
                </span>
              )}
            </div>

            {(recipients.length > 0 || details.length > 0) && (
              <div className="mt-[0.875rem] border-t border-line pt-[0.75rem]">
                {recipients.length > 0 && (
                  <div className="flex h-[1.625rem] items-center">
                    <span className="flex shrink-0 items-center" aria-hidden>
                      {recipients.map((r, i) => (
                        <span
                          key={r.name}
                          className={cn(
                            "flex size-[1.375rem] items-center justify-center rounded-full text-[0.65625rem] font-semibold text-[#ececee] shadow-[0_0_0_2px_#19191b]",
                            i > 0 && "-ml-1",
                          )}
                          style={{ background: r.color ?? palette[i % palette.length] }}
                        >
                          {r.name.charAt(0).toUpperCase()}
                        </span>
                      ))}
                    </span>
                    <span className="ml-[0.6875rem] truncate text-[0.8125rem] text-fg">{recipients.map((r) => r.name).join(", ")}</span>
                    {moreRecipients > 0 && (
                      <span className="ml-[0.4375rem] shrink-0 text-[0.8125rem] text-[#848486]">{t.moreRecipients(moreRecipients)}</span>
                    )}
                  </div>
                )}
                {details.length > 0 && (
                  <dl className={cn("grid grid-cols-[62px_1fr] gap-y-[0.3125rem] text-[0.8125rem] leading-5", recipients.length > 0 && "mt-[0.8125rem]")}>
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
                "mt-[0.9375rem] flex border-t border-line pt-[0.9375rem]",
                busy ? "h-[3.0625rem] flex-row items-center justify-between pt-[0.9375rem]" : "flex-col",
              )}
            >
              {alwaysAllowLabel !== null && (
                <label
                  htmlFor={`${id}-always`}
                  className={cn(
                    "group flex h-[1.125rem] w-fit items-center gap-2 text-[0.8125rem] text-[#ababad] transition-opacity duration-150",
                    locked ? "opacity-45" : "cursor-pointer hover:text-fg",
                  )}
                >
                  <Checkbox.Root
                    id={`${id}-always`}
                    checked={alwaysAllow}
                    disabled={locked}
                    onCheckedChange={(v) => setAlwaysAllow(v === true)}
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded-[0.25rem] border border-[#48484a] transition-colors duration-150 ease-out-quint",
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
              <div className={cn("flex items-center justify-end gap-2", !busy && alwaysAllowLabel !== null && "mt-[0.4375rem]", "ml-auto")}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={deny}
                  className="inline-flex h-[2.0625rem] items-center gap-1.5 rounded-lg px-2 text-[0.8125rem] font-medium text-fg transition-[background-color,opacity,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
                >
                  {t.deny}
                  {shortcuts && <kbd className={cn(kbd, "bg-[#2c2c2e] font-sans text-[#919095]")}>{t.escKey}</kbd>}
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  aria-disabled={busy || undefined}
                  onClick={approve}
                  className="inline-flex h-[2.0625rem] items-center gap-1.5 rounded-[0.625rem] bg-solid pl-2.5 pr-2 text-[0.8125rem] font-medium text-solid-fg shadow-button transition-[background-color,transform] duration-150 ease-out-quint hover:bg-solid-hover active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
                >
                  {t.approve}
                  {busy ? (
                    <span className="flex h-5 w-[1.375rem] items-center justify-center">
                      <span
                        role="status"
                        aria-label={t.approving}
                        className="size-[0.8125rem] animate-spin rounded-full border-[1.75px] border-current border-l-transparent"
                      />
                    </span>
                  ) : (
                    shortcuts && (
                      <kbd className={cn(kbd, "bg-[#dbdbdb] font-sans text-[#6b6b6e]")}>
                        {t.ctrlKey} <CornerDownLeft className="size-[0.5625rem]" strokeWidth={2.25} />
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
