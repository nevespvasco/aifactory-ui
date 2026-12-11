/**
 * Screen: onboarding step "How should your assistant sound?". Composition of _shared/onboarding-flow.
 * Reuses: @/components/{segmented-control,switch}, form-field (FieldInput), lucide-react.
 */
import { useControllableState } from "@/lib/use-controllable-state";
import { FieldInput } from "@/components/form-field";
import { Switch } from "@/components/switch";
import { SegmentedControl, type SegmentedControlOption } from "@/components/segmented-control";
import { FlowPrimary, OnboardingFlow, PreviewKnowledge, PreviewSection, PreviewShell, PreviewTestChat, type OnboardingFlowProps } from "../_shared/onboarding-flow";

/**
 * Besides the step's own props it takes the frame's: `labels` (progress bar name), `onFooterLink`, `onBack`, `onLogOut`,
 * `className` and the root's HTML attributes.
 */
export interface OnboardingToneProps extends Omit<OnboardingFlowProps, "stepIndex" | "title" | "subtitle" | "children" | "preview" | "glow"> {
  title: string;
  subtitle: string;
  name: { label: string; value: string };
  tone: { label: string; options: SegmentedControlOption[]; value: string };
  length: { label: string; options: SegmentedControlOption[]; value: string };
  handover: { label: string; hint: string; checked: boolean; email: string };
  continueLabel: string;
  preview: { testChatTitle: string; question: string; assistantName: string; answer: string; note: string; noteLink: string };
  /** Assistant name in the field (controlled). `name.value` is the initial value. */
  nameValue?: string;
  /** Called with the text on every edit of the name field. */
  onNameChange?: (name: string) => void;
  /** Selected tone (controlled). `tone.value` is the initial value. */
  toneValue?: string;
  /** Called with the option value when the tone changes. */
  onToneChange?: (tone: string) => void;
  /** Selected reply length (controlled). `length.value` is the initial value. */
  lengthValue?: string;
  /** Called with the option value when the reply length changes. */
  onLengthChange?: (length: string) => void;
  /** Whether hand-over to a person is on (controlled). `handover.checked` is the initial value. */
  handoverChecked?: boolean;
  /** Called with the new state when the hand-over switch changes. */
  onHandoverCheckedChange?: (checked: boolean) => void;
  /** Hand-over contact email in the field (controlled). `handover.email` is the initial value. */
  handoverEmail?: string;
  /** Called with the text on every edit of the hand-over email. */
  onHandoverEmailChange?: (email: string) => void;
  /** Called when the Continue button is pressed. */
  onContinue?: () => void;
}

const segment = "w-full [&>button]:h-8 [&>button]:flex-1 [&>button]:justify-center [&>button]:text-[0.875rem] [&>button>span]:font-normal";

/** Onboarding step 3: name, tone, reply length and hand-over contact. */
export function OnboardingTone({
  title,
  subtitle,
  name,
  tone,
  length,
  handover,
  continueLabel,
  preview,
  nameValue,
  onNameChange,
  toneValue,
  onToneChange,
  lengthValue,
  onLengthChange,
  handoverChecked,
  onHandoverCheckedChange,
  handoverEmail,
  onHandoverEmailChange,
  onContinue,
  ...chrome
}: OnboardingToneProps) {
  const [nm, setNm] = useControllableState({ value: nameValue, defaultValue: name.value, onChange: onNameChange });
  const [on, setOn] = useControllableState({ value: handoverChecked, defaultValue: handover.checked, onChange: onHandoverCheckedChange });
  const [mail, setMail] = useControllableState({ value: handoverEmail, defaultValue: handover.email, onChange: onHandoverEmailChange });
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
          <SegmentedControl aria-label={tone.label} variant="track" options={tone.options} value={toneValue} defaultValue={tone.value} onValueChange={onToneChange} className={segment} />
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-medium text-fg">{length.label}</span>
          <SegmentedControl aria-label={length.label} variant="track" options={length.options} value={lengthValue} defaultValue={length.value} onValueChange={onLengthChange} className={segment} />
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
