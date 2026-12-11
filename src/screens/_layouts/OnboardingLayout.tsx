/**
 * OnboardingLayout: AppShell content card with a breadcrumb, a left column (intro, progress, step list, help
 * link) and a right column (step label, title, subtitle, body, footer actions).
 * Reuses: AppShell, @/components/button, lucide-react.
 */
import type { ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { AppShell, type AppShellProps } from "./AppShell";

export type OnboardingStepStatus = "done" | "current" | "todo";

export interface OnboardingStep {
  /** Stable id. */
  id: string;
  /** Step title. */
  title: string;
  /** Muted meta line (status or time estimate). */
  meta?: string;
  /** Visual state. */
  status: OnboardingStepStatus;
}

export interface OnboardingAction {
  /** Button label. */
  label: string;
  /** Click handler. */
  onClick?: () => void;
  /** Disables the button. */
  disabled?: boolean;
}

export interface OnboardingLayoutProps {
  /** Props forwarded to the surrounding AppShell (nav, brand, user, sidebarFooter...). */
  shell: Omit<AppShellProps, "children" | "header" | "headerActions" | "aside">;
  /** Breadcrumb trail shown at the top; the last item is the current page. */
  breadcrumb?: string[];
  /** Left column eyebrow ("Getting started"). */
  eyebrow?: string;
  /** Left column heading. */
  heading?: string;
  /** Left column description. */
  description?: string;
  /** Steps listed in the left column. */
  steps: OnboardingStep[];
  /** Zero-based index of the current step (drives the "Step n of total" label and progress bar). */
  stepIndex: number;
  /** Number of steps. Defaults to `steps.length`. */
  stepTotal?: number;
  /** Text next to the progress bar ("1 of 4 done"). */
  progressLabel?: string;
  /** Help block at the end of the left column. */
  help?: { icon?: ReactNode; title: string; description: string; onClick?: () => void };
  /** Label before the step number. Default "Step". */
  stepWord?: string;
  /** Right column title. */
  title: ReactNode;
  /** Right column subtitle. */
  subtitle?: ReactNode;
  /** Step body (card list, form...). */
  children?: ReactNode;
  /** Text-style link at the left of the footer ("Skip for now"). */
  skip?: OnboardingAction;
  /** Secondary footer button ("Back"). */
  secondary?: OnboardingAction;
  /** Primary footer button ("Continue"). */
  primary?: OnboardingAction;
  /** Extra classes on the root. */
  className?: string;
}

/** Wizard frame. Used by screens: onboarding (and every onboarding-* screen). */
export function OnboardingLayout({
  shell,
  breadcrumb,
  eyebrow,
  heading,
  description,
  steps,
  stepIndex,
  stepTotal,
  progressLabel,
  help,
  stepWord = "Step",
  title,
  subtitle,
  children,
  skip,
  secondary,
  primary,
  className,
}: OnboardingLayoutProps) {
  const total = stepTotal ?? steps.length;
  const doneCount = steps.filter((s) => s.status === "done").length;
  return (
    <AppShell
      {...shell}
      className={className}
      header={
        breadcrumb && (
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 pl-7 text-[0.875rem]">
            {breadcrumb.map((b, i) => (
              <span key={b} className="flex items-center gap-2">
                {i > 0 && <span className="text-faint">/</span>}
                <span className={i === breadcrumb.length - 1 ? "text-fg" : "text-muted"}>{b}</span>
              </span>
            ))}
          </nav>
        )
      }
    >
      <div className="mx-auto flex w-[60.375rem] gap-[4.25rem] pt-4">
        <div className="w-[16.375rem] shrink-0 pt-1">
          {eyebrow && <div className="text-[0.875rem] text-muted">{eyebrow}</div>}
          {heading && <h1 className="mt-1 text-[1.25rem] font-medium leading-7 text-fg">{heading}</h1>}
          {description && <p className="mt-0.5 text-[0.875rem] text-muted">{description}</p>}
          <div className="mt-5 h-0.5 rounded-full bg-raised" role="progressbar" aria-label={progressLabel ?? "Setup progress"} aria-valuemin={0} aria-valuemax={total} aria-valuenow={doneCount}>
            <div className="h-full rounded-full bg-fg-soft" style={{ width: `${(doneCount / total) * 100}%` }} />
          </div>
          {progressLabel && <div className="mt-2 text-[0.8125rem] text-muted">{progressLabel}</div>}
          <ol className="mt-3 flex flex-col gap-1">
            {steps.map((s) => (
              <li
                key={s.id}
                aria-current={s.status === "current" ? "step" : undefined}
                className={cn("flex items-start gap-2.5 rounded-lg px-2.5 py-2", s.status === "current" && "bg-surface")}
              >
                <span
                  className={cn(
                    "mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border",
                    s.status === "done" ? "border-transparent bg-success-bg text-success" : s.status === "current" ? "border-muted" : "border-line-strong",
                  )}
                >
                  {s.status === "done" && <Check className="size-3" />}
                </span>
                <div className="min-w-0">
                  <div className="text-[0.875rem] leading-5 text-fg">{s.title}</div>
                  {s.meta && <div className="text-[0.8125rem] leading-4 text-muted">{s.meta}</div>}
                </div>
              </li>
            ))}
          </ol>
          {help && (
            <button
              type="button"
              onClick={help.onClick}
              className="mt-6 flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-white/[0.04] [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]"
            >
              <span className="text-muted">{help.icon}</span>
              <span>
                <span className="block text-[0.875rem] leading-5 text-fg">{help.title}</span>
                <span className="block text-[0.8125rem] leading-4 text-muted">{help.description}</span>
              </span>
            </button>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col pt-1">
          <div className="text-[0.875rem] text-muted">
            {stepWord} {stepIndex + 1} of {total}
          </div>
          <h2 className="mt-1 text-[1.375rem] font-medium leading-8 text-fg">{title}</h2>
          {subtitle && <p className="mt-1 text-[0.875rem] text-muted">{subtitle}</p>}
          <div className="mt-4">{children}</div>
          {(skip || secondary || primary) && (
            <div className="mt-5 flex items-center justify-between">
              {skip ? (
                <button type="button" onClick={skip.onClick} disabled={skip.disabled} className="text-[0.875rem] text-muted transition-colors hover:text-fg disabled:opacity-45">
                  {skip.label}
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                {secondary && (
                  <Button variant="secondary" size="sm" leadingIcon={<ChevronLeft />} onClick={secondary.onClick} disabled={secondary.disabled}>
                    {secondary.label}
                  </Button>
                )}
                {primary && (
                  <Button variant="primary" size="sm" trailingIcon={<ChevronRight />} onClick={primary.onClick} disabled={primary.disabled}>
                    {primary.label}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
