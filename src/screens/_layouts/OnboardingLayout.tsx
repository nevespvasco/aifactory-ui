/**
 * OnboardingLayout: AppShell content card with a breadcrumb, a left column (intro, progress, step list, help
 * link) and a right column (step label, title, subtitle, body, footer actions).
 * Reuses: AppShell, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { AppShell, type AppShellProps } from "./AppShell";
import { ScreenBreadcrumb, resolveLayoutShell, type ScreenCrumb, type ScreenShellExtras } from "./shell";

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

/** UI text of the wizard frame, so it can be translated. */
export interface OnboardingLayoutLabels {
  /** Accessible name of the breadcrumb. */
  breadcrumb: string;
  /** Accessible name of the progress bar when `progressLabel` is not set. */
  setupProgress: string;
  /** "Step 2 of 4"; defaults to `${stepWord} ${step} of ${total}`. */
  stepOf: (step: number, total: number) => string;
}

export interface OnboardingLayoutProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /**
   * Props forwarded to the surrounding AppShell (nav, brand, user, sidebarFooter, onNavigate, onSearch, labels, fluid...).
   * Also accepts the `ScreenShell` extras `navLabels`, `sectionLabels`, `brandIcon` and `onBrandClick`.
   */
  shell: Omit<AppShellProps, "children" | "header" | "headerActions" | "aside"> & ScreenShellExtras;
  /** Override the frame's UI text. */
  labels?: Partial<OnboardingLayoutLabels>;
  /** Breadcrumb trail shown at the top; the last item is the current page. Strings or `{ id, label }`. */
  breadcrumb?: (string | ScreenCrumb)[];
  /** Called with the crumb id (the string itself for plain strings) and the crumb when a non-last crumb is pressed. */
  onBreadcrumbSelect?: (id: string, crumb: ScreenCrumb) => void;
  /** Left column eyebrow ("Getting started"). */
  eyebrow?: string;
  /** Left column heading. */
  heading?: string;
  /** Left column description. */
  description?: string;
  /** Steps listed in the left column. */
  steps: OnboardingStep[];
  /**
   * Zero-based index of the current step (drives the "Step n of total" label and progress bar). Controlled when set
   * (the `status` of each step is then taken as given); when omitted the layout owns the index (`defaultStepIndex`) and
   * derives the step statuses from it.
   */
  stepIndex?: number;
  /** Initial step index when `stepIndex` is not set. Defaults to the first step whose status is "current", else 0. */
  defaultStepIndex?: number;
  /** Called with the next index and its step when Back, Continue, Skip or a step in the list moves the wizard. */
  onStepChange?: (index: number, step: OnboardingStep | undefined) => void;
  /** Makes each step in the left list a button; called with the step id and the step. */
  onStepSelect?: (id: string, step: OnboardingStep) => void;
  /** Called after the "Back" footer button's own `onClick`. */
  onBack?: () => void;
  /** Called after the primary footer button's own `onClick`. */
  onNext?: () => void;
  /** Called after the "Skip" footer link's own `onClick`. */
  onSkip?: () => void;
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

const defaultLabels: Omit<OnboardingLayoutLabels, "stepOf"> = { breadcrumb: "Breadcrumb", setupProgress: "Setup progress" };

/** Wizard frame. Used by screens: onboarding (and every onboarding-* screen). */
export function OnboardingLayout({
  shell,
  labels,
  breadcrumb,
  onBreadcrumbSelect,
  eyebrow,
  heading,
  description,
  steps,
  stepIndex: stepIndexProp,
  defaultStepIndex,
  onStepChange,
  onStepSelect,
  onBack,
  onNext,
  onSkip,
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
  ...rest
}: OnboardingLayoutProps) {
  const t = { ...defaultLabels, ...labels };
  const owned = stepIndexProp === undefined;
  const [stepIndex, setStepIndex] = useControllableState<number>({
    value: stepIndexProp,
    defaultValue: defaultStepIndex ?? Math.max(0, steps.findIndex((s) => s.status === "current")),
    onChange: (i) => onStepChange?.(i, steps[i]),
  });
  const shown = owned ? steps.map((s, i) => ({ ...s, status: (i < stepIndex ? "done" : i === stepIndex ? "current" : "todo") as OnboardingStepStatus })) : steps;
  const total = stepTotal ?? steps.length;
  const doneCount = shown.filter((s) => s.status === "done").length;
  const goTo = (i: number) => {
    if (i >= 0 && i < total) setStepIndex(i);
  };
  return (
    <AppShell
      {...resolveLayoutShell(shell)}
      {...rest}
      className={className}
      header={breadcrumb && <ScreenBreadcrumb items={breadcrumb} onSelect={onBreadcrumbSelect} label={t.breadcrumb} className="pl-7" grouped />}
    >
      <div className="mx-auto flex w-full max-w-[60.375rem] gap-[4.25rem] pt-4 @max-[62rem]/main:flex-col @max-[62rem]/main:gap-6 @max-[62rem]/main:px-4">
        <div className="w-[16.375rem] shrink-0 pt-1 @max-[62rem]/main:w-full">
          {eyebrow && <div className="text-[0.875rem] text-muted">{eyebrow}</div>}
          {heading && <h1 className="mt-1 text-[1.25rem] font-medium leading-7 text-fg">{heading}</h1>}
          {description && <p className="mt-0.5 text-[0.875rem] text-muted">{description}</p>}
          <div className="mt-5 h-0.5 rounded-full bg-raised" role="progressbar" aria-label={progressLabel ?? t.setupProgress} aria-valuemin={0} aria-valuemax={total} aria-valuenow={doneCount}>
            <div className="h-full rounded-full bg-fg-soft" style={{ width: `${total > 0 ? (doneCount / total) * 100 : 0}%` }} />
          </div>
          {progressLabel && <div className="mt-2 text-[0.8125rem] text-muted">{progressLabel}</div>}
          <ol className="mt-3 flex flex-col gap-1">
            {shown.map((s) => {
              const content = (
                <>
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
                </>
              );
              return (
                <li
                  key={s.id}
                  aria-current={s.status === "current" ? "step" : undefined}
                  className={cn("flex items-start gap-2.5 rounded-lg px-2.5 py-2", s.status === "current" && "bg-surface")}
                >
                  {onStepSelect || onStepChange ? (
                    <button
                      type="button"
                      onClick={() => {
                        onStepSelect?.(s.id, steps.find((x) => x.id === s.id) ?? s);
                        goTo(steps.findIndex((x) => x.id === s.id));
                      }}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                    >
                      {content}
                    </button>
                  ) : (
                    content
                  )}
                </li>
              );
            })}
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
            {(labels?.stepOf ?? ((n: number, of: number) => `${stepWord} ${n} of ${of}`))(stepIndex + 1, total)}
          </div>
          <h2 className="mt-1 text-[1.375rem] font-medium leading-8 text-fg">{title}</h2>
          {subtitle && <p className="mt-1 text-[0.875rem] text-muted">{subtitle}</p>}
          <div className="mt-4">{children}</div>
          {(skip || secondary || primary) && (
            <div className="mt-5 flex items-center justify-between">
              {skip ? (
                <button
                  type="button"
                  onClick={() => {
                    skip.onClick?.();
                    onSkip?.();
                    goTo(stepIndex + 1);
                  }}
                  disabled={skip.disabled}
                  className="text-[0.875rem] text-muted transition-colors hover:text-fg disabled:opacity-45"
                >
                  {skip.label}
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                {secondary && (
                  <Button variant="secondary" size="sm" leadingIcon={<ChevronLeft />} onClick={() => {
                      secondary.onClick?.();
                      onBack?.();
                      goTo(stepIndex - 1);
                    }}
                    disabled={secondary.disabled}
                  >
                    {secondary.label}
                  </Button>
                )}
                {primary && (
                  <Button variant="primary" size="sm" trailingIcon={<ChevronRight />} onClick={() => {
                      primary.onClick?.();
                      onNext?.();
                      goTo(stepIndex + 1);
                    }}
                    disabled={primary.disabled}
                  >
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
