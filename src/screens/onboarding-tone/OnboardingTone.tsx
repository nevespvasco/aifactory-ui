/**
 * Screen: onboarding step "How should your assistant sound?". Composition of _shared/onboarding-flow.
 * Reuses: @/components/{segmented-control,switch}, form-field (FieldInput), lucide-react.
 */
import { useState } from "react";
import { FieldInput } from "@/components/form-field";
import { Switch } from "@/components/switch";
import { SegmentedControl, type SegmentedControlOption } from "@/components/segmented-control";
import { FlowPrimary, OnboardingFlow, PreviewKnowledge, PreviewSection, PreviewShell, PreviewTestChat, type FlowChrome } from "../_shared/onboarding-flow";

export interface OnboardingToneProps extends FlowChrome {
  title: string;
  subtitle: string;
  name: { label: string; value: string };
  tone: { label: string; options: SegmentedControlOption[]; value: string };
  length: { label: string; options: SegmentedControlOption[]; value: string };
  handover: { label: string; hint: string; checked: boolean; email: string };
  continueLabel: string;
  preview: { testChatTitle: string; question: string; assistantName: string; answer: string; note: string; noteLink: string };
  onContinue?: () => void;
  onBack?: () => void;
  onLogOut?: () => void;
}

const segment = "w-full [&>button]:h-8 [&>button]:flex-1 [&>button]:justify-center [&>button]:text-[0.875rem] [&>button>span]:font-normal";

/** Onboarding step 3: name, tone, reply length and hand-over contact. */
export function OnboardingTone({ title, subtitle, name, tone, length, handover, continueLabel, preview, onContinue, ...chrome }: OnboardingToneProps) {
  const [nm, setNm] = useState(name.value);
  const [on, setOn] = useState(handover.checked);
  const [mail, setMail] = useState(handover.email);
  return (
    <OnboardingFlow
      {...chrome}
      stepIndex={2}
      title={title}
      subtitle={subtitle}
      preview={
        <PreviewShell offset={0}>
          <PreviewKnowledge />
          <PreviewSection title={preview.testChatTitle}>
            <PreviewTestChat {...preview} />
          </PreviewSection>
        </PreviewShell>
      }
    >
      <div className="flex flex-col gap-4 text-[0.875rem]">
        <label className="flex flex-col gap-2 text-fg">
          <span className="font-medium">{name.label}</span>
          <FieldInput value={nm} onChange={(e) => setNm(e.target.value)} className="h-[2.4375rem]" />
        </label>
        <div className="flex flex-col gap-2">
          <span className="font-medium text-fg">{tone.label}</span>
          <SegmentedControl aria-label={tone.label} variant="track" options={tone.options} defaultValue={tone.value} className={segment} />
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-medium text-fg">{length.label}</span>
          <SegmentedControl aria-label={length.label} variant="track" options={length.options} defaultValue={length.value} className={segment} />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-fg">{handover.label}</div>
              <div className="text-[0.8125rem] text-muted">{handover.hint}</div>
            </div>
            <Switch aria-label={handover.label} checked={on} onCheckedChange={setOn} />
          </div>
          <FieldInput aria-label={handover.label} value={mail} disabled={!on} onChange={(e) => setMail(e.target.value)} className="h-[2.4375rem]" />
        </div>
        <FlowPrimary onClick={onContinue}>{continueLabel}</FlowPrimary>
      </div>
    </OnboardingFlow>
  );
}
