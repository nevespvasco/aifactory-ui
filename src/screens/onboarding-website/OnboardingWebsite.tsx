/**
 * Screen: onboarding step "What's your company's website?". Composition of _shared/onboarding-flow.
 * Reuses: @/components/button (via the flow frame), lucide-react.
 */
import { FlowChipInput, OnboardingFlow, PreviewChart, PreviewKnowledge, PreviewSection, PreviewShell, PreviewTestChat, type FlowChrome } from "../_shared/onboarding-flow";

export interface OnboardingWebsiteProps extends FlowChrome {
  title: string;
  subtitle: string;
  placeholder: string;
  addLabel: string;
  domains: string[];
  preview: {
    knowledgeTitle: string;
    knowledgeStatus: string;
    testChatTitle: string;
    question: string;
    assistantName: string;
    answer: string;
    note: string;
  };
  onChange?: (domains: string[]) => void;
  onBack?: () => void;
  onLogOut?: () => void;
}

/** Onboarding step 1: the website the assistant learns from. */
export function OnboardingWebsite({ title, subtitle, placeholder, addLabel, domains, preview, onChange, ...chrome }: OnboardingWebsiteProps) {
  return (
    <OnboardingFlow
      {...chrome}
      stepIndex={0}
      title={title}
      subtitle={subtitle}
      glow
      preview={
        <PreviewShell offset={470}>
          <PreviewChart />
          <PreviewSection title={preview.knowledgeTitle}>
            <PreviewKnowledge source={domains[0]} status={preview.knowledgeStatus} />
          </PreviewSection>
          <PreviewSection title={preview.testChatTitle}>
            <PreviewTestChat question={preview.question} assistantName={preview.assistantName} answer={preview.answer} note={preview.note} />
          </PreviewSection>
        </PreviewShell>
      }
    >
      <FlowChipInput placeholder={placeholder} addLabel={addLabel} chips={domains} onChange={onChange} />
    </OnboardingFlow>
  );
}
