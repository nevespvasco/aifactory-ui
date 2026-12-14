/**
 * Screen: onboarding step "Connect your tools". Composition of screens/_layouts OnboardingLayout.
 * Reuses: @/components/{switch,badge}, screens/app-shell (sidebar data + promo/progress cards), brandIcons.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Headphones } from "lucide-react";
import { Switch } from "@/components/switch";
import { Badge } from "@/components/badge";
import { useControllableState } from "@/lib/use-controllable-state";
import {
  OnboardingLayout,
  shellProgressProps,
  shellPromoProps,
  shellProps,
  translateNav,
  type AppNavSection,
  type OnboardingLayoutLabels,
  type OnboardingStep,
  type ScreenCrumb,
  type ScreenShell,
} from "../_layouts";
import { ShellPromoCard, ShellProgressCard, type ShellProgress, type ShellPromo } from "../app-shell";

export interface OnboardingTool {
  id: string;
  name: string;
  description: string;
  icon: ReactNode;
  /** Initially connected. */
  connected?: boolean;
}

export interface OnboardingScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** App wiring (navigation, search, user, translations, promo and progress cards). */
  shell?: ScreenShell;
  /** Override the wizard frame's UI text (breadcrumb name, progress name, "Step n of m"). */
  layoutLabels?: Partial<OnboardingLayoutLabels>;
  /** Called with the crumb id and the crumb when a breadcrumb step is pressed. */
  onBreadcrumbSelect?: (id: string, crumb: ScreenCrumb) => void;
  /** Called with the step id and the step when a step in the left column is pressed. */
  onStepSelect?: (id: string, step: OnboardingStep) => void;
  /** Which tools are connected, by id (controlled). Pair with `onConnectedChange`. */
  connected?: Record<string, boolean>;
  /** Initially connected tools when `connected` is not set. Defaults to each tool's `connected` flag. */
  defaultConnected?: Record<string, boolean>;
  /** Called with the full record after a switch changes. */
  onConnectedChange?: (connected: Record<string, boolean>) => void;
  nav: AppNavSection[];
  activeNavId?: string;
  workspace: string;
  userName: string;
  promo: ShellPromo;
  progress: ShellProgress;
  breadcrumb: string[];
  eyebrow: string;
  heading: string;
  description: string;
  steps: OnboardingStep[];
  stepIndex: number;
  progressLabel: string;
  help: { title: string; description: string };
  title: string;
  subtitle: string;
  connectedLabel: string;
  tools: OnboardingTool[];
  skipLabel: string;
  backLabel: string;
  continueLabel: string;
  onSkip?: () => void;
  onBack?: () => void;
  onContinue?: () => void;
  onToolChange?: (id: string, on: boolean) => void;
}

/** Onboarding wizard step: connect tools. */
export function OnboardingScreen({
  shell, layoutLabels, onBreadcrumbSelect, onStepSelect, connected, defaultConnected, onConnectedChange,
  nav, activeNavId, workspace, userName, promo, progress, breadcrumb, eyebrow, heading, description, steps, stepIndex, progressLabel,
  help, title, subtitle, connectedLabel, tools, skipLabel, backLabel, continueLabel, onSkip, onBack, onContinue, onToolChange, ...rest
}: OnboardingScreenProps) {
  const p = { promo, progress, tools, connectedLabel, onToolChange };
  const [on, setOn] = useControllableState<Record<string, boolean>>({
    value: connected,
    defaultValue: defaultConnected ?? Object.fromEntries(tools.map((t) => [t.id, !!t.connected])),
    onChange: onConnectedChange,
  });
  return (
    <OnboardingLayout
      {...rest}
      labels={layoutLabels}
      onBreadcrumbSelect={onBreadcrumbSelect}
      onStepSelect={onStepSelect}
      shell={{
        ...shellProps(shell, { name: workspace }, { user: { name: userName, initials: "AM" } }),
        nav: translateNav(nav, shell),
        activeId: activeNavId,
        sidebarFooter: (
          <>
            <ShellPromoCard promo={p.promo} {...shellPromoProps(shell)} />
            <ShellProgressCard p={p.progress} {...shellProgressProps(shell)} />
          </>
        ),
      }}
      breadcrumb={breadcrumb}
      eyebrow={eyebrow}
      heading={heading}
      description={description}
      steps={steps}
      stepIndex={stepIndex}
      progressLabel={progressLabel}
      help={{ icon: <Headphones />, ...help }}
      title={title}
      subtitle={subtitle}
      skip={{ label: skipLabel, onClick: onSkip }}
      secondary={{ label: backLabel, onClick: onBack }}
      primary={{ label: continueLabel, onClick: onContinue }}
    >
      <ul className="overflow-hidden rounded-[12.8px] bg-[#1b1b1e] py-[4.3px] ring-card">
        {p.tools.map((t) => (
          <li key={t.id} className="flex h-[59.3px] items-center gap-[12.8px] px-[14.5px] [box-shadow:inset_0_1px_0_0_rgb(255_255_255/0.05)] first:shadow-none first:[box-shadow:none]">
            <span className="inline-flex size-[29.9px] shrink-0 items-center justify-center overflow-hidden rounded-[8.5px] bg-white text-[16.2px] [box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.12),0_1px_1.5px_rgb(0_0_0/0.08)] [&_svg]:size-[16.2px]">{t.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="flex h-[17px] items-center gap-2 text-[13.77px] font-medium leading-[17px] text-fg">
                {t.name}
                {on[t.id] && <Badge variant="success" size="sm">{p.connectedLabel}</Badge>}
              </div>
              <div className="mt-[4.3px] truncate text-[13.2px] leading-[16.2px] text-muted">{t.description}</div>
            </div>
            <Switch
              aria-label={t.name}
              checked={!!on[t.id]}
              onCheckedChange={(v) => {
                setOn((s) => ({ ...s, [t.id]: v }));
                p.onToolChange?.(t.id, v);
              }}
            />
          </li>
        ))}
      </ul>
    </OnboardingLayout>
  );
}
