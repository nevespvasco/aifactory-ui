/**
 * Screen: onboarding step "Connect your tools". Composition of screens/_layouts OnboardingLayout.
 * Reuses: @/components/{switch,badge}, screens/app-shell (sidebar data + promo/progress cards), brandIcons.
 */
import { useState, type ReactNode } from "react";
import { Headphones } from "lucide-react";
import { Switch } from "@/components/switch";
import { Badge } from "@/components/badge";
import { OnboardingLayout, type AppNavSection, type OnboardingStep } from "../_layouts";
import { ShellPromoCard, ShellProgressCard, type ShellProgress, type ShellPromo } from "../app-shell";

export interface OnboardingTool {
  id: string;
  name: string;
  description: string;
  icon: ReactNode;
  /** Initially connected. */
  connected?: boolean;
}

export interface OnboardingScreenProps {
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
export function OnboardingScreen(p: OnboardingScreenProps) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(p.tools.map((t) => [t.id, !!t.connected])));
  return (
    <OnboardingLayout
      shell={{
        brand: { name: p.workspace },
        nav: p.nav,
        activeId: p.activeNavId,
        searchPlaceholder: "Search...",
        searchShortcut: "⌘K",
        user: { name: p.userName, initials: "AM" },
        sidebarFooter: (
          <>
            <ShellPromoCard promo={p.promo} />
            <ShellProgressCard p={p.progress} />
          </>
        ),
      }}
      breadcrumb={p.breadcrumb}
      eyebrow={p.eyebrow}
      heading={p.heading}
      description={p.description}
      steps={p.steps}
      stepIndex={p.stepIndex}
      progressLabel={p.progressLabel}
      help={{ icon: <Headphones />, ...p.help }}
      title={p.title}
      subtitle={p.subtitle}
      skip={{ label: p.skipLabel, onClick: p.onSkip }}
      secondary={{ label: p.backLabel, onClick: p.onBack }}
      primary={{ label: p.continueLabel, onClick: p.onContinue }}
    >
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-[#171719]">
        {p.tools.map((t) => (
          <li key={t.id} className="flex h-[3.6875rem] items-center gap-3 px-3.5">
            <span className="inline-flex size-[1.8125rem] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-raised text-[1.125rem]">{t.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[0.875rem] font-medium leading-5 text-fg">
                {t.name}
                {on[t.id] && <Badge variant="success" size="sm">{p.connectedLabel}</Badge>}
              </div>
              <div className="truncate text-[0.8125rem] leading-4 text-muted">{t.description}</div>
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
