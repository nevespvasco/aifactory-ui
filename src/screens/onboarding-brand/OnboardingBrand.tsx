/**
 * Screen: onboarding step "What's your company called?". Composition of _shared/onboarding-flow.
 * Reuses: @/components/button (via the flow frame), lucide-react.
 */
import { FlowChipInput, OnboardingFlow, PreviewAssistant, PreviewChart, PreviewKnowledge, PreviewSection, PreviewShell, type FlowChrome } from "../_shared/onboarding-flow";

export interface OnboardingBrandProps extends FlowChrome {
  title: string;
  subtitle: string;
  placeholder: string;
  addLabel: string;
  names: string[];
  hint: string;
  preview: {
    assistantTitle: string;
    assistantName: string;
    draft: string;
    greeting: string;
    answersToLabel: string;
    conversationsTitle: string;
    knowledgeTitle: string;
    knowledgeSource: string;
    knowledgeStatus: string;
  };
  onChange?: (names: string[]) => void;
  onBack?: () => void;
  onLogOut?: () => void;
}

/** Onboarding step 2: the company name(s) the assistant introduces itself with. */
export function OnboardingBrand({ title, subtitle, placeholder, addLabel, names, hint, preview, onChange, ...chrome }: OnboardingBrandProps) {
  return (
    <OnboardingFlow
      {...chrome}
      stepIndex={1}
      title={title}
      subtitle={subtitle}
      glow
      preview={
        <PreviewShell offset={0}>
          <PreviewSection title={preview.assistantTitle} className="mt-[7.5rem]">
            <PreviewAssistant name={preview.assistantName} status={preview.draft} greeting={preview.greeting} answersTo={names[1] ?? names[0] ?? ""} answersToLabel={preview.answersToLabel} />
          </PreviewSection>
          <PreviewSection title={preview.conversationsTitle}>
            <PreviewChart />
          </PreviewSection>
          <PreviewSection title={preview.knowledgeTitle}>
            <PreviewKnowledge source={preview.knowledgeSource} status={preview.knowledgeStatus} />
          </PreviewSection>
        </PreviewShell>
      }
    >
      <FlowChipInput placeholder={placeholder} addLabel={addLabel} chips={names} hint={hint} onChange={onChange} />
    </OnboardingFlow>
  );
}
