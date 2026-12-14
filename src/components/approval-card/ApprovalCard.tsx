import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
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
  /** Enter key glyph after the modifier in the keyboard hint on the approve button. */
  enterKey: string;
  /** Accessible name of the spinner while approving. */
  approving: string;
  /** Receipt word after approval. */
  approved: string;
  /** Receipt word after denial. */
  denied: string;
  /** Default `resolvedTime` shown after the receipt word. */
  justNow: string;
}

export interface ApprovalCardProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "title"
> {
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
  low: "bg-[#7fcf9b]/12 text-[#7fcf9b]",
  medium: "bg-[#e6c24d]/12 text-[#e6c24d]",
  high: "bg-[#f59a8e]/12 text-[#f59a8e]",
};

const defaultLabels: ApprovalCardLabels = {
  risk: { low: "Low", medium: "Medium", high: "High" },
  riskSuffix: "risk",
  moreRecipients: (n) => `+${n} more`,
  alwaysAllow: "Always allow this action",
  deny: "Deny",
  approve: "Approve",
  escKey: "Esc",
  ctrlKey: "⌘",
  enterKey: "↵",
  approving: "Approving",
  approved: "Approved",
  denied: "Denied",
  justNow: "just now",
};
const palette = [
  "#442b5a",
  "#283f53",
  "#503c26",
  "#254d37",
  "#4a2a3a",
  "#2c4a4d",
];

const ease = "cubic-bezier(0.22,1,0.36,1)";
const kbd =
  "inline-flex h-5 items-center rounded-[6px] px-[5px] font-sans tracking-normal text-[0.6875rem] font-medium leading-none";
const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

type Shown = { resolved: boolean; status: ApprovalStatus };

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
  const alwaysAllowLabel =
    alwaysAllowLabelProp === undefined ? t.alwaysAllow : alwaysAllowLabelProp;
  const resolvedTime = resolvedTimeProp ?? t.justNow;
  const [status, setStatusState] = useControllableState<ApprovalStatus>({
    value: statusProp,
    defaultValue: defaultStatus,
    onChange: onStatusChange,
  });
  const [alwaysAllow, setAlwaysAllow] = useControllableState({
    value: alwaysAllowProp,
    defaultValue: defaultAlwaysAllow,
    onChange: onAlwaysAllowChange,
  });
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
  const [shown, setShown] = useState<Shown>({ resolved, status });
  const [leaving, setLeaving] = useState<(Shown & { key: number }) | null>(
    null,
  );
  const [changed, setChanged] = useState(false);
  const leavingKey = useRef(0);
  if (shown.resolved !== resolved || (resolved && shown.status !== status)) {
    setLeaving({ ...shown, key: leavingKey.current++ });
    setChanged(true);
    setShown({ resolved, status });
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), 320);
    return () => clearTimeout(timer);
  }, [leaving]);

  const bodyRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    setHeight(el.offsetHeight);
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [resolved]);

  const receipt = (st: ApprovalStatus) => (
    <div role="status">
      <span className="sr-only">{`${st === "approved" ? t.approved : t.denied}: ${title}`}</span>
      <div className="flex h-12 items-center gap-2.5 rounded-2xl bg-[#19191b] px-3.5 [box-shadow:inset_0_0_0_1px_#2a2a2e]">
        <span
          className={cn(
            "flex size-[1.375rem] shrink-0 items-center justify-center rounded-[50%]",
            changed &&
              !reduced &&
              "animate-[ui-pop_0.46s_cubic-bezier(0.22,1,0.36,1)_0.14s_both] [--pop-from:0.5]",
            st === "approved"
              ? "bg-[#22362b] text-[#6fcf97]"
              : "bg-[#29292b] text-[#a1a1a1]",
          )}
        >
          <svg viewBox="0 0 12 12" className="size-3" fill="none" aria-hidden>
            <path
              d={st === "approved" ? "M4 6l2 2 3-5" : "M4 3l5 5M9 3l-5 5"}
              pathLength={1}
              stroke="currentColor"
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={cn(
                "[stroke-dasharray:1]",
                changed &&
                  !reduced &&
                  "animate-[ui-draw_0.42s_cubic-bezier(0.22,1,0.36,1)_0.3s_both]",
              )}
            />
          </svg>
        </span>
        <span className="min-w-0 flex-1 truncate text-[0.84375rem] font-medium text-[#ededed]">
          {title}
        </span>
        <span className="shrink-0 text-[0.8125rem] text-[#8b8b92]">
          <span>{st === "approved" ? t.approved : t.denied}</span>
          <span>{` · ${resolvedTime}`}</span>
        </span>
      </div>
    </div>
  );

  const pending = (live: boolean) => (
    <div
      role={live ? "group" : undefined}
      aria-labelledby={live ? `${id}-title` : undefined}
      aria-busy={live ? busy || undefined : undefined}
      onKeyDown={live ? onKeyDown : undefined}
    >
      <div className="rounded-2xl bg-[#19191b] p-4 [box-shadow:inset_0_0_0_1px_#2a2a2e]">
        <div className="flex items-start gap-3">
          {icon && (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] text-[#ededed] [box-shadow:inset_0_0_0_1px_#2a2a2e] [&_svg]:size-4 [&_svg]:stroke-[1.5]">
              {icon}
            </span>
          )}
          <div className="min-w-0 flex-1 pt-0.5">
            <h3
              id={live ? `${id}-title` : undefined}
              className="truncate text-[0.875rem] font-[550] leading-[17px] tracking-[-0.01em] text-[#ededed]"
            >
              {title}
            </h3>
            {description && (
              <p className="mt-1 truncate text-[0.8125rem] leading-4 text-[#a1a1a1]">
                {description}
              </p>
            )}
          </div>
          {risk && (
            <span
              className={cn(
                "mt-px inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-[6px] pl-[7px] pr-[6.5px] text-xs font-medium",
                riskStyles[risk],
              )}
            >
              {t.risk[risk]}
              <span>{`${t.riskSuffix}\u00a0`}</span>
            </span>
          )}
        </div>

        {(recipients.length > 0 || details.length > 0) && (
          <div className="mt-[15px] border-t border-[#2a2a2e] pb-0.5 pt-3.5">
            {recipients.length > 0 && (
              <div className="flex h-[23px] items-center">
                <span className="ml-px flex shrink-0 items-center tracking-normal" aria-hidden>
                  {recipients.map((r, i) => (
                    <span
                      key={r.name}
                      className={cn(
                        "flex size-[1.375rem] items-center justify-center rounded-[50%] text-[0.65625rem] font-semibold text-[#ededed] [box-shadow:0_0_0_2px_#1f1f22]",
                        i > 0 && "-ml-1",
                      )}
                      style={{
                        background: r.color ?? palette[i % palette.length],
                      }}
                    >
                      {r.name.charAt(0).toUpperCase()}
                    </span>
                  ))}
                </span>
                <span className="ml-[11px] truncate text-[0.8125rem] text-[#ededed]">
                  {recipients.map((r) => r.name).join(", ")}
                </span>
                {moreRecipients > 0 && (
                  <span className="ml-1.5 shrink-0 text-[0.8125rem] text-[#7c7c7c]">
                    {t.moreRecipients(moreRecipients)}
                  </span>
                )}
              </div>
            )}
            {details.length > 0 && (
              <dl
                className={cn(
                  "grid grid-cols-[62px_1fr] gap-y-[8.5px] text-[0.8125rem] leading-4",
                  recipients.length > 0 && "mt-4",
                )}
              >
                {details.map((d) => (
                  <div key={d.label} className="contents">
                    <dt className="text-[#8b8b92]">{d.label}</dt>
                    <dd className="min-w-0 truncate text-[#ededed]">
                      {d.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-y-2.5 border-t border-[#2a2a2e] pt-3.5">
          {alwaysAllowLabel !== null && (
            <label
              className={cn(
                "flex shrink-0 items-center gap-2 whitespace-nowrap text-[0.8125rem] text-[#a1a1a1] transition-opacity",
                disabled || busy ? "opacity-45" : "cursor-pointer",
              )}
            >
              <span className="relative flex size-4 shrink-0">
                <input
                  type="checkbox"
                  id={live ? `${id}-always` : undefined}
                  checked={alwaysAllow}
                  disabled={disabled || busy}
                  onChange={(e) => setAlwaysAllow(e.target.checked)}
                  className={cn(
                    "peer size-4 shrink-0 cursor-[inherit] appearance-none rounded-[5px] bg-[#19191b] transition-[background-color,box-shadow] duration-[160ms]",
                    "[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.2)] hover:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.32)]",
                    "checked:bg-[#ededed] checked:[box-shadow:inset_0_0_0_1px_#ededed]",
                    focusRing,
                  )}
                />
                <Check
                  className={cn(
                    "pointer-events-none absolute inset-0 size-4 p-[2px] text-[#19191b] [transition:opacity_160ms_ease,transform_260ms_cubic-bezier(0.22,1,0.36,1)]",
                    alwaysAllow
                      ? "[transform:none] opacity-100"
                      : "[transform:scale(0.6)] opacity-0",
                  )}
                  strokeWidth={3}
                  aria-hidden
                />
              </span>
              <span>{alwaysAllowLabel}</span>
            </label>
          )}
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              disabled={disabled || busy}
              onClick={deny}
              className={cn(
                "inline-flex h-[34px] cursor-pointer items-center gap-2 rounded-[10px] pl-3 pr-2 tracking-normal text-[0.8125rem] font-medium text-[#ededed] transition-colors duration-[160ms] hover:bg-[#222225] disabled:pointer-events-none disabled:opacity-45",
                focusRing,
              )}
            >
              {t.deny}
              {shortcuts && (
                <kbd className={cn(kbd, "bg-white/7 text-[#8b8b92]")}>
                  {t.escKey}
                </kbd>
              )}
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-disabled={busy || undefined}
              onClick={approve}
              className={cn(
                "inline-flex h-[34px] cursor-pointer items-center gap-2 rounded-[10px] bg-[#ededed] pl-3 pr-2 tracking-normal text-[0.8125rem] font-medium text-[#19191b] transition-colors duration-[160ms] [box-shadow:0_1px_2px_rgb(0_0_0/0.12)] hover:bg-white disabled:pointer-events-none disabled:opacity-45",
                focusRing,
              )}
            >
              {t.approve}
              {busy ? (
                <span className="relative flex h-3.5 w-[31.5px] items-center justify-center">
                  <svg
                    role="status"
                    aria-label={t.approving}
                    viewBox="0 0 24 25"
                    fill="none"
                    className="absolute left-2.5 top-[-4.5px] h-[25px] w-6 animate-[spin_0.8s_linear_infinite]"
                  >
                    <circle
                      cx="12"
                      cy="12.5"
                      r="6"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeDasharray="28 10"
                    />
                  </svg>
                </span>
              ) : (
                shortcuts && (
                  <kbd
                    className={cn(kbd, "bg-black/8 text-[#19191b]/60")}
                  >{`${t.ctrlKey}${t.enterKey}`}</kbd>
                )
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const content = (st: Shown, live: boolean) =>
    st.resolved ? receipt(st.status) : pending(live);

  return (
    <div
      {...rest}
      className={cn("w-[26.25rem] max-w-full tracking-[-0.078px]", className)}
      aria-live="polite"
    >
      <div
        className="relative overflow-hidden transition-[height] duration-[520ms] ease-out-quint motion-reduce:transition-none"
        style={{ height: height ?? undefined }}
      >
        {leaving ? (
          <div
            key={leaving.key}
            aria-hidden
            inert
            className="pointer-events-none absolute inset-x-0 top-0 animate-[ui-out_0.3s_cubic-bezier(0.22,1,0.36,1)_both] [--out-blur:2px] [--out-scale:0.985] [--out-y:-6px]"
            style={{ transformOrigin: "50% 0" } as CSSProperties}
          >
            {content(leaving, false)}
          </div>
        ) : null}
        <div
          key={resolved ? "resolved" : "pending"}
          ref={bodyRef}
          className={cn(
            changed &&
              !reduced &&
              "animate-[ui-in_0.42s_cubic-bezier(0.22,1,0.36,1)_0.12s_both] [--in-blur:2px] [--in-y:4px]",
          )}
          style={{ transformOrigin: "50% 0" } as CSSProperties}
        >
          {content(shown, true)}
        </div>
      </div>
    </div>
  );
}
