import {
  useId,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { RadioGroup } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { Check, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface PermissionScope {
  /** Unique value, reported through `onScopeChange` / `onAllow`. */
  value: string;
  /** Segmented control label, e.g. "1 hour". */
  label: string;
  /** Text on the primary button when this scope is selected, e.g. "Allow for 1 hour". */
  allowLabel: string;
  /** Title of the resolved row after allowing with this scope, e.g. "Allowed for 1 hour". Defaults to `allowLabel`. */
  grantedLabel?: string;
  /** Second line of the resolved row after allowing, e.g. "1 h left · until 11:30 AM". */
  grantedMeta?: string;
  /** Remaining fraction 0..1 of the bar under the resolved row. Omit for no bar. */
  grantedProgress?: number;
}

/** How a `resolvable` request was answered. */
export type PermissionDecision = { type: "allow"; scope: string } | { type: "deny" };

export interface PermissionDetail {
  /** Stable key. */
  id: string;
  /** Leading icon. */
  icon: ReactNode;
  /** Row text. */
  label: ReactNode;
  /** Right aligned meta (diff counts, deadlines). */
  meta?: ReactNode;
}

/** Every UI text of the request, so it can be translated. */
export interface PermissionRequestLabels {
  /** Accessible name of the grant-duration segmented control. */
  grantDuration: string;
  /** Key hint inside the deny button. */
  escKey: string;
  /** Key hint inside the allow button. */
  enterKey: string;
  /** Title of the resolved row after denying. */
  denied: string;
  /** Second line of the resolved row after denying; `{agent}` is replaced by the agent's name. */
  deniedMeta: string;
  /** Button that reopens a denied request. */
  change: string;
  /** Button that reopens an allowed request. */
  revoke: string;
}

export interface PermissionRequestProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "children" | "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> {
  /** Agent asking for permission. */
  agent: { name: string; icon: ReactNode };
  /** Action phrase shown in bold, e.g. "push to main". */
  action: string;
  /** Verb between agent and action. */
  verb?: string;
  /** Resource the action targets. */
  target: { icon: ReactNode; label: string };
  /** Risk badge text; omit for no badge. */
  risk?: string;
  /** Quoted justification from the agent. */
  reason: ReactNode;
  /** Heading of the details list. */
  detailsTitle: string;
  /** Items listed under the heading. */
  details: PermissionDetail[];
  /** Total count shown in the badge next to the heading. Defaults to `details.length`. */
  detailsCount?: number;
  /** Footer line under the list, e.g. "37 more". */
  detailsMore?: string;
  /** Selectable grant durations. */
  scopes: PermissionScope[];
  /** Controlled scope value. */
  scope?: string;
  /** Initial scope when uncontrolled. Defaults to the first scope. */
  defaultScope?: string;
  /** Called when the scope changes. */
  onScopeChange?: (value: string) => void;
  /** Called with the selected scope when the user allows. */
  onAllow?: (scope: PermissionScope) => void;
  /** Called when the user denies (button or Esc). */
  onDeny?: () => void;
  /** Label of the deny button. */
  denyLabel?: string;
  /** Animate rows in on mount. */
  animateIn?: boolean;
  /** Collapse into a one-row result after Allow or Deny, with a button to reopen the request. */
  resolvable?: boolean;
  /** Controlled decision (`resolvable` only); `null` shows the open request. */
  decision?: PermissionDecision | null;
  /** Initial decision when uncontrolled. */
  defaultDecision?: PermissionDecision | null;
  /** Called when the decision changes, including `null` when the user reopens the request. */
  onDecisionChange?: (decision: PermissionDecision | null) => void;
  /** Override any UI text. */
  labels?: Partial<PermissionRequestLabels>;
}

const defaultLabels: PermissionRequestLabels = {
  grantDuration: "How long",
  escKey: "Esc",
  enterKey: "↵",
  denied: "Denied",
  deniedMeta: "{agent} was told and won't do it",
  change: "Change",
  revoke: "Revoke",
};

const Kbd = ({ children, dark }: { children: ReactNode; dark?: boolean }) => (
  <kbd
    className={cn(
      "inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-[4.5px] px-1 font-sans text-[10.8px] font-medium leading-none",
      dark ? "bg-black/10 text-black/55 light:bg-[#fff]/16 light:text-[#fff]/72" : "bg-white/8 text-subtle",
    )}
  >
    {children}
  </kbd>
);

const ROW_IN =
  "animate-[ui-in_0.26s_var(--ease-grow)_both] [--in-y:3px] motion-reduce:animate-none";

/** Permission prompt for an agent action: who wants to do what to which resource, a risk badge, the agent's reason, the details it would touch, a grant-duration choice, and Allow / Deny. */
export function PermissionRequest({
  agent,
  action,
  verb = "wants to",
  target,
  risk,
  reason,
  detailsTitle,
  details,
  detailsCount,
  detailsMore,
  scopes,
  scope: scopeProp,
  defaultScope,
  onScopeChange,
  onAllow,
  onDeny,
  denyLabel = "Deny",
  animateIn = true,
  resolvable = false,
  decision: decisionProp,
  defaultDecision = null,
  onDecisionChange,
  labels,
  className,
  onKeyDown: onKeyDownProp,
  ...rest
}: PermissionRequestProps) {
  const text = { ...defaultLabels, ...labels };
  const labelId = useId();
  const [value, setScope] = useControllableState({
    value: scopeProp,
    defaultValue: defaultScope ?? scopes[0]?.value ?? "",
    onChange: onScopeChange,
  });
  const current = scopes.find((s) => s.value === value) ?? scopes[0];
  const [decision, setDecision] = useControllableState<PermissionDecision | null>({
    value: decisionProp,
    defaultValue: defaultDecision,
    onChange: onDecisionChange,
  });
  const resolved = resolvable ? decision : null;
  const [ready, setReady] = useState(!animateIn);
  useEffect(() => {
    if (ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [ready]);
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!resolvable || !el) return;
    const ro = new ResizeObserver(() => setHeight(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  }, [resolvable]);

  const allow = () => {
    if (!current) return;
    onAllow?.(current);
    if (resolvable) setDecision({ type: "allow", scope: current.value });
  };
  const deny = () => {
    onDeny?.();
    if (resolvable) setDecision({ type: "deny" });
  };
  const granted =
    resolved?.type === "allow"
      ? scopes.find((s) => s.value === resolved.scope)
      : undefined;

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    onKeyDownProp?.(e);
    if (e.key === "Escape") {
      e.preventDefault();
      deny();
    } else if (
      e.key === "Enter" &&
      !(e.target instanceof HTMLButtonElement) &&
      current
    ) {
      e.preventDefault();
      allow();
    }
  };

  return (
    <div
      className={cn(
        "grid w-fit max-w-full",
        animateIn &&
          (ready
            ? "animate-[ui-in_0.32s_var(--ease-grow)_both] [--in-y:6px] motion-reduce:animate-none"
            : "opacity-0 [filter:blur(0)] [transform:translateY(6px)]"),
      )}
    >
      <div
        {...rest}
        role="dialog"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        style={{ ...rest.style, ...(resolvable && height !== undefined ? { height } : null) }}
        className={cn(
          resolvable && "transition-[height] duration-[380ms] ease-in-out",
          "w-[26.25rem] max-w-full overflow-hidden rounded-[11px] bg-card ring-card",
          animateIn &&
            (ready
              ? "animate-[ui-in_0.26s_var(--ease-grow)_both] [--in-y:3px] motion-reduce:animate-none"
              : "opacity-0 [filter:blur(0)] [transform:translateY(3px)]"),
          className,
        )}
      >
        <div ref={innerRef}>
        {resolved ? (
          <div role="status" className="relative flex items-center gap-[10.5px] px-[17.5px] pb-3 pt-[13px]">
            <span
              className={cn(
                "[&_svg]:size-[17.5px]",
                resolved.type === "allow" ? "text-[#5fc88a]" : "text-[#ff8a7a]",
              )}
            >
              {resolved.type === "allow" ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <circle cx="12" cy="12" r="9.5" />
                  <path d="m8 12.3 2.8 2.8L16.2 9.4" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <circle cx="12" cy="12" r="9.5" />
                  <path d="m9 9 6 6M15 9l-6 6" />
                </svg>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14.04px] font-medium leading-[17px] text-white">
                {resolved.type === "allow" ? (granted?.grantedLabel ?? granted?.allowLabel) : text.denied}
                <span className="font-normal text-subtle">
                  {" · "}
                  <span>{action}</span>
                </span>
              </p>
              <p className="mt-[2.5px] text-[12.96px] leading-4 tabular-nums text-subtle">
                {resolved.type === "allow" ? granted?.grantedMeta : text.deniedMeta.replace("{agent}", agent.name)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDecision(null)}
              className="rounded-[6.5px] px-1 py-1 text-[12.96px] font-medium leading-4 text-fg-soft transition-colors hover:text-white"
            >
              {resolved.type === "allow" ? text.revoke : text.change}
            </button>
            {resolved.type === "allow" && granted?.grantedProgress !== undefined && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-white/4">
                <span
                  className="block h-full origin-left bg-[#5fc88a] transition-transform duration-1000 ease-linear"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, granted.grantedProgress))})` }}
                />
              </span>
            )}
          </div>
        ) : (<>
        <div className="px-[17.5px] pb-[15px] pt-[16.5px]">
          <div className="flex items-start gap-[11px]">
            <span className="mt-[3px] grid size-[30px] shrink-0 place-items-center rounded-[7.5px] bg-card text-white ring-card [&_svg]:size-[17.5px]">
              {agent.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p
                id={labelId}
                className="text-[14.04px] leading-[17px] text-fg-soft"
              >
                <b className="font-medium text-white">{agent.name}</b>
                <span className="whitespace-pre">{` ${verb} `}</span>
                <b className="font-medium text-white">{action}</b>
              </p>
              <p className="mt-[2.5px] flex items-center gap-[5px] text-[12.96px] leading-4 text-subtle [&_svg]:size-[13px] [&_svg]:translate-y-px">
                {target.icon}
                {target.label}
              </p>
            </div>
            {risk && (
              <span className="-mt-[0.5px] inline-flex items-center gap-[4px]  rounded-[4.5px] bg-[#fb6a00]/14 px-1 py-[2px] text-[11.88px] font-medium leading-[15px] text-[#ffb35c] light:text-[#9a5200]">
                <TriangleAlert
                  className="size-[13px]"
                  strokeWidth={1.75}
                  aria-hidden
                />
                {risk}
              </span>
            )}
          </div>
          <blockquote className="ml-[41px] mt-[14.5px] border-l-2 border-white/8 pl-[10.5px] text-[12.96px] leading-[19.5px] text-fg-soft">
            {reason}
          </blockquote>
        </div>

        <div className="border-t border-white/8 px-[17.5px] pb-1 pt-[13px]">
          <h3 className="flex items-center gap-[5.5px] text-[12.96px] font-normal leading-[18px] text-subtle">
            {detailsTitle}
            <span className="inline-flex size-[18px] items-center justify-center rounded-[4.5px] bg-card pt-[2px] text-[10.8px] font-medium leading-none tabular-nums text-fg-soft ring-card">
              {detailsCount ?? details.length}
            </span>
          </h3>
          <ul className="-mx-[6.5px] mt-1 flex flex-col">
            {details.map((d, i) => (
              <li
                key={d.id}
                style={
                  animateIn ? { animationDelay: `${i * 0.04}s` } : undefined
                }
                className={cn(
                  "flex items-center gap-[10.5px] px-[6.5px] py-[7.5px] text-[14.04px] leading-[17px] text-fg",
                  "[&_svg]:size-[17.5px] [&_svg]:shrink-0 [&_svg]:stroke-[1.4]",
                  animateIn && (ready ? ROW_IN : "opacity-0 [filter:blur(0)] [transform:translateY(3px)]"),
                )}
              >
                <span className="text-white/50 light:text-black/60">{d.icon}</span>
                <span className="min-w-0 flex-1 truncate">{d.label}</span>
                {d.meta && (
                  <span className="text-[12.96px] leading-4 tabular-nums text-subtle">
                    {d.meta}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {detailsMore && (
            <p className="pb-2 pl-[35px] pt-1 text-[12.96px] leading-5 text-subtle">
              {detailsMore}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-[13px] border-t border-white/8 px-[17.5px] pb-[17.5px] pt-[13px]">
          <RadioGroup.Root
            value={value}
            onValueChange={setScope}
            aria-label={text.grantDuration}
            className="grid gap-[8.5px]"
            style={{
              gridTemplateColumns: `repeat(${scopes.length}, minmax(0, 1fr))`,
            }}
          >
            {scopes.map((s) => (
              <RadioGroup.Item
                key={s.value}
                value={s.value}
                className={cn(
                  "h-[26px] rounded-[6.5px] pb-px text-[12.96px] font-medium leading-4",
                  "transition-[background-color,color,border-color,box-shadow] duration-[180ms] ease-[ease]",
                  "bg-white/8 text-fg-soft data-[state=unchecked]:hover:bg-white/11 data-[state=unchecked]:hover:text-fg data-[state=checked]:bg-card data-[state=checked]:text-white data-[state=checked]:ring-card",
                )}
              >
                {s.label}
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={deny}
              className="inline-flex h-[30px] items-center gap-[9px] rounded-[6.5px] bg-card pl-[13px] pr-[9px] text-[14.04px] font-medium leading-[17px] text-fg ring-card transition-colors duration-[160ms] hover:bg-white/4 active:scale-[0.97]"
            >
              {denyLabel}
              <Kbd>{text.escKey}</Kbd>
            </button>
            <button
              type="button"
              onClick={allow}
              className="inline-flex h-[30px] items-center gap-[9px] rounded-[6.5px] bg-[#ededed] light:bg-[#171717] pl-[13px] pr-[9px] text-[14.04px] font-medium leading-[17px] text-[#111113] light:text-[#fff] hover:opacity-88 active:scale-[0.97]"
            >
              <span
                key={current?.value}
                className={cn(
                  "leading-[21.5px]",
                  ready
                    ? "animate-[ui-in_0.22s_var(--ease-grow)_both] [--in-y:2px] motion-reduce:animate-none"
                    : "opacity-0 [filter:blur(0)] [transform:translateY(2px)]",
                )}
              >
                {current?.allowLabel}
              </span>
              <Kbd dark>{text.enterKey}</Kbd>
            </button>
          </div>
        </div>
        </>)}
        </div>
      </div>
    </div>
  );
}

export interface PermissionGrantProps {
  /** Bold title, e.g. "Allowed for 1 hour". */
  title: string;
  /** Muted text after the title, e.g. "push to main". */
  subject?: string;
  /** Second line, e.g. "43 min left · until 12:32 PM". */
  meta?: string;
  /** Remaining fraction 0..1 for the progress bar. Omit to hide it. */
  progress?: number;
  /** Label of the revoke action. */
  revokeLabel?: string;
  /** Accessible name of the progress bar. */
  progressLabel?: string;
  /** Called when the user revokes the grant. */
  onRevoke?: () => void;
  className?: string;
}

/** Row showing an active permission grant: title, subject and time left, a progress bar for the remaining time, and a revoke action. */
export function PermissionGrant({
  title,
  subject,
  meta,
  progress,
  revokeLabel = "Revoke",
  progressLabel = "Time left",
  onRevoke,
  className,
}: PermissionGrantProps) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "relative w-[26.25rem] max-w-full overflow-hidden rounded-xl border border-line bg-surface shadow-card",
        className,
      )}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid size-[1.125rem] place-items-center rounded-full border-[1.5px] border-success text-success">
          <Check className="size-2.5" strokeWidth={3} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.875rem] leading-5 text-subtle">
            <span className="font-medium text-fg">{title}</span>
            {subject && <> · {subject}</>}
          </p>
          {meta && (
            <p className="text-[0.8125rem] leading-5 text-subtle">{meta}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onRevoke}
          className="rounded-md px-2 py-1 text-[0.875rem] text-muted transition-colors hover:bg-raised hover:text-fg"
        >
          {revokeLabel}
        </button>
      </div>
      {progress !== undefined && (
        <div
          role="progressbar"
          aria-label={progressLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          className="absolute inset-x-0 bottom-0 h-[0.125rem]"
        >
          <div
            className="h-full rounded-full bg-success/80 transition-[width] duration-1000 ease-linear"
            style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }}
          />
        </div>
      )}
    </motion.div>
  );
}
