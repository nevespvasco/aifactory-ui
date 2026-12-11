import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type CalloutTone = "info" | "success" | "warning" | "danger" | "neutral";

export interface CalloutProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Colour role. `danger` is announced as an alert, the others as a status. */
  tone?: CalloutTone;
  /** Leading icon (16px). */
  icon?: ReactNode;
  /** Bold first line. */
  title?: ReactNode;
  /** Trailing control, usually a small `Button`. */
  action?: ReactNode;
  /** Body text. */
  children?: ReactNode;
}

const tones: Record<CalloutTone, string> = {
  info: "border-info/25 bg-info-bg text-info",
  success: "border-success/25 bg-success-bg text-success",
  warning: "border-warning/25 bg-warning-bg text-warning",
  danger: "border-danger-line bg-danger-bg text-danger",
  neutral: "border-line bg-surface text-muted",
};

/** A short message inside a page or card: an icon, an optional title, the text and an optional action. Compact by design. */
export const Callout = forwardRef<HTMLDivElement, CalloutProps>(function Callout(
  { tone = "info", icon, title, action, children, className, role, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      role={role ?? (tone === "danger" ? "alert" : "status")}
      className={cn("flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[0.8125rem] leading-[1.125rem]", tones[tone], className)}
      {...props}
    >
      {icon && <span aria-hidden className="mt-px shrink-0 [&_svg]:size-4 [&_svg]:stroke-[1.5]">{icon}</span>}
      <div className="min-w-0 flex-1 text-fg-soft">
        {title && <div className="font-medium text-fg">{title}</div>}
        {children}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
});
