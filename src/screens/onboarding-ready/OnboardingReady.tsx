/**
 * Screen: onboarding final step "Your assistant is ready". Composition of _shared/onboarding-flow.
 * Reuses: @/components/button, lucide-react.
 */
import type { ReactNode } from "react";
import { Button } from "@/components/button";
import { FlowPrimary, OnboardingFlow, PreviewAssistant, PreviewChart, PreviewSection, PreviewShell, PreviewStats, PreviewTabs, type FlowChrome } from "../_shared/onboarding-flow";

export interface ReadySummaryRow {
  id: string;
  label: string;
  value: string;
  /** Glyph before the value. */
  icon?: ReactNode;
}

export interface OnboardingReadyProps extends FlowChrome {
  title: string;
  subtitle: string;
  summary: ReadySummaryRow[];
  editLabel: string;
  openLabel: string;
  preview: {
    workspace: string;
    header: string;
    tabs: string[];
    stats: { label: string; value: string }[];
    assistantTitle: string;
    assistantName: string;
    live: string;
    greeting: string;
    answersToLabel: string;
    answersTo: string;
    conversationsTitle: string;
  };
  onEdit?: (id: string) => void;
  onOpen?: () => void;
  onBack?: () => void;
  onLogOut?: () => void;
}

/** Onboarding final step: summary of what the assistant knows. */
export function OnboardingReady({ title, subtitle, summary, editLabel, openLabel, preview, onEdit, onOpen, ...chrome }: OnboardingReadyProps) {
  return (
    <OnboardingFlow
      {...chrome}
      stepIndex={chrome.steps - 1}
      title={title}
      subtitle={subtitle}
      preview={
        <PreviewShell workspace={preview.workspace} header={preview.header}>
          <PreviewTabs tabs={preview.tabs} />
          <PreviewStats items={preview.stats} />
          <PreviewSection title={preview.assistantTitle}>
            <PreviewAssistant name={preview.assistantName} status={preview.live} live greeting={preview.greeting} answersTo={preview.answersTo} answersToLabel={preview.answersToLabel} />
          </PreviewSection>
          <PreviewSection title={preview.conversationsTitle}>
            <PreviewChart />
          </PreviewSection>
        </PreviewShell>
      }
    >
      <ul className="flex flex-col text-[0.875rem]">
        {summary.map((r) => (
          <li key={r.id} className="flex h-[3.1875rem] items-center">
            <span className="w-[8.25rem] text-muted">{r.label}</span>
            <span className="flex flex-1 items-center gap-2 font-medium text-fg">{r.icon}{r.value}</span>
            <Button size="sm" variant="ghost" onClick={() => onEdit?.(r.id)} aria-label={`${editLabel} ${r.label}`} className="text-muted">{editLabel}</Button>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <FlowPrimary onClick={onOpen}>{openLabel}</FlowPrimary>
      </div>
    </OnboardingFlow>
  );
}
