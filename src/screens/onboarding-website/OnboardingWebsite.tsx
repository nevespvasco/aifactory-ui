/**
 * Screen: onboarding step "What's your company's website?". Composition of _shared/onboarding-flow.
 * Reuses: @/components/button (via the flow frame), lucide-react.
 */
import { FlowChipInput, OnboardingFlow, OnboardingPreview, type FlowChrome, type OnboardingPreviewLabels } from "../_shared/onboarding-flow";

export interface OnboardingWebsiteProps extends FlowChrome {
  title: string;
  subtitle: string;
  placeholder: string;
  addLabel: string;
  /** Accessible name of the arrow that goes to the next step. Default "Continue". */
  continueLabel?: string;
  domains: string[];
  preview: {
    knowledgeTitle: string;
    knowledgeStatus: string;
    testChatTitle: string;
    question: string;
    assistantName: string;
    answer: string;
    note: string;
    /** Headings of the other preview sections. */
    labels?: Partial<OnboardingPreviewLabels>;
  };
  onChange?: (domains: string[]) => void;
  /** Called when the continue arrow is pressed. */
  onContinue?: () => void;
  onBack?: () => void;
  onLogOut?: () => void;
}

/** Onboarding step 1: the website the assistant learns from. */
export function OnboardingWebsite({ title, subtitle, placeholder, addLabel, continueLabel = "Continue", domains, preview, onChange, onContinue, ...chrome }: OnboardingWebsiteProps) {
  return (
    <OnboardingFlow
      {...chrome}
      stepIndex={0}
      title={title}
      subtitle={subtitle}
      previewBleed
      preview={
        <OnboardingPreview
          top={-648.46}
          labels={{ ...preview.labels, knowledge: preview.knowledgeTitle, testChat: preview.testChatTitle }}
          knowledge={domains[0] ? { source: domains[0], status: preview.knowledgeStatus, statusTone: "neutral" } : undefined}
          testChat={{ question: preview.question, assistantName: preview.assistantName, answer: preview.answer, note: preview.note }}
        />
      }
    >
      <FlowChipInput glow placeholder={placeholder} addLabel={addLabel} continueLabel={continueLabel} onContinue={onContinue} hiddenChips={domains} chips={domains} onChange={onChange} />
    </OnboardingFlow>
  );
}
