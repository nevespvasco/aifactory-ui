import { useId, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { RadioGroup } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { CornerDownLeft, Check, TriangleAlert } from "lucide-react";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface PermissionScope {
  /** Unique value, reported through `onScopeChange` / `onAllow`. */
  value: string;
  /** Segmented control label, e.g. "1 hour". */
  label: string;
  /** Text on the primary button when this scope is selected, e.g. "Allow for 1 hour". */
  allowLabel: string;
}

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
}

export interface PermissionRequestProps
  extends Omit<HTMLAttributes<HTMLElement>, "children" | "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"> {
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
  /** Override any UI text. */
  labels?: Partial<PermissionRequestLabels>;
}

const defaultLabels: PermissionRequestLabels = {
  grantDuration: "Grant duration",
  escKey: "Esc",
};

const Kbd = ({ children, dark }: { children: ReactNode; dark?: boolean }) => (
  <kbd
    className={cn(
      "inline-flex h-5 min-w-5 items-center justify-center rounded-sm px-1 font-sans text-[0.6875rem] leading-none",
      dark ? "bg-black/10 text-solid-fg/60" : "bg-raised text-subtle",
    )}
  >
    {children}
  </kbd>
);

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
  labels,
  className,
  onKeyDown: onKeyDownProp,
  ...rest
}: PermissionRequestProps) {
  const text = { ...defaultLabels, ...labels };
  const reduce = useReducedMotion();
  const labelId = useId();
  const [value, setScope] = useControllableState({
    value: scopeProp,
    defaultValue: defaultScope ?? scopes[0]?.value ?? "",
    onChange: onScopeChange,
  });
  const current = scopes.find((s) => s.value === value) ?? scopes[0];
  const animate = animateIn && !reduce;

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    onKeyDownProp?.(e);
    if (e.key === "Escape") {
      e.preventDefault();
      onDeny?.();
    } else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement) && current) {
      e.preventDefault();
      onAllow?.(current);
    }
  };

  const item = (i: number) =>
    animate
      ? {
          initial: { opacity: 0, y: 6 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.35, delay: 0.12 + i * 0.07, ease: [0.22, 1, 0.36, 1] as const },
        }
      : {};

  return (
    <motion.section
      {...rest}
      role="group"
      aria-labelledby={labelId}
      onKeyDown={onKeyDown}
      initial={animate ? { opacity: 0, scale: 0.98, y: 8 } : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className={cn("w-[25.875rem] max-w-full overflow-hidden rounded-xl border border-line bg-surface shadow-card", className)}
    >
      <div className="px-4 pb-3 pt-4">
        <div className="flex items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-canvas text-fg [&_svg]:size-[1.125rem]">
            {agent.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p id={labelId} className="text-[0.875rem] leading-5 text-muted">
              <span className="font-medium text-fg">{agent.name}</span> {verb}{" "}
              <span className="font-medium text-fg">{action}</span>
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[0.8125rem] leading-5 text-subtle [&_svg]:size-3.5">
              {target.icon}
              {target.label}
            </p>
          </div>
          {risk && (
            <span className="inline-flex h-5 items-center gap-1 rounded-sm bg-warning-bg px-1.5 text-[0.75rem] font-medium text-warning">
              <TriangleAlert className="size-3" strokeWidth={1.75} aria-hidden />
              {risk}
            </span>
          )}
        </div>
        <blockquote className="ml-[2.4375rem] mt-[0.5625rem] border-l-2 border-line-strong pl-3 text-[0.8125rem] leading-5 text-muted">
          {reason}
        </blockquote>
      </div>

      <div className="border-t border-line px-4 pb-2 pt-3.5">
        <h3 className="flex items-center gap-2 text-[0.78125rem] font-normal leading-5 text-subtle">
          {detailsTitle}
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-line px-1 text-[0.6875rem] text-muted">
            {detailsCount ?? details.length}
          </span>
        </h3>
        <ul className="mt-2 flex flex-col gap-[0.8125rem]">
          {details.map((d, i) => (
            <motion.li
              key={d.id}
              {...item(i)}
              className="flex items-center gap-3 text-[0.875rem] leading-5 text-fg [&_svg]:size-[1.125rem] [&_svg]:shrink-0 [&_svg]:stroke-[1.4]"
            >
              <span className="text-muted">{d.icon}</span>
              <span className="min-w-0 flex-1 truncate">{d.label}</span>
              {d.meta && <span className="text-[0.8125rem] text-subtle">{d.meta}</span>}
            </motion.li>
          ))}
        </ul>
        {detailsMore && <p className="mt-2.5 pl-[1.875rem] text-[0.8125rem] leading-5 text-subtle">{detailsMore}</p>}
      </div>

      <div className="flex flex-col gap-2.5 border-t border-line px-4 pb-4 pt-3">
        <RadioGroup.Root
          value={value}
          onValueChange={setScope}
          aria-label={text.grantDuration}
          className="grid gap-2.5"
          style={{ gridTemplateColumns: `repeat(${scopes.length}, minmax(0, 1fr))` }}
        >
          {scopes.map((s) => (
            <RadioGroup.Item
              key={s.value}
              value={s.value}
              className={cn(
                "h-8 rounded-md border border-transparent text-[0.875rem] transition-[background-color,color,border-color] duration-200 ease-out-quint",
                "bg-hover/70 text-muted hover:text-fg",
                "data-[state=checked]:border-line data-[state=checked]:bg-sunken data-[state=checked]:text-fg",
              )}
            >
              {s.label}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
        <div className="flex justify-end gap-2.5">
          <Button
            variant="ghost"
            className="h-[1.875rem] border border-line px-[0.5rem] text-fg hover:bg-raised"
            trailingIcon={<Kbd>{text.escKey}</Kbd>}
            onClick={onDeny}
          >
            {denyLabel}
          </Button>
          <Button
            variant="primary"
            className="h-[1.875rem] px-[0.5rem]"
            trailingIcon={
              <Kbd dark>
                <CornerDownLeft className="!size-3" aria-hidden />
              </Kbd>
            }
            onClick={() => current && onAllow?.(current)}
          >
            {current?.allowLabel}
          </Button>
        </div>
      </div>
    </motion.section>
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
      className={cn("relative w-[26.25rem] max-w-full overflow-hidden rounded-xl border border-line bg-surface shadow-card", className)}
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
          {meta && <p className="text-[0.8125rem] leading-5 text-subtle">{meta}</p>}
        </div>
        <button
          type="button"
          onClick={onRevoke}
          className="rounded-md px-2 py-1 text-[0.875rem] text-muted transition-colors duration-150 hover:bg-raised hover:text-fg"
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
