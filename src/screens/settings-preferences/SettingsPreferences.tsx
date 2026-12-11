/**
 * Screen: settings / Preferences. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{button,segmented-control,checkbox,text-area,badge}, radix Select (PickSelect), lucide-react.
 */
import type { ComponentProps, ReactNode } from "react";
import { Wand2 } from "lucide-react";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { Badge } from "@/components/badge";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check } from "lucide-react";
import { SegmentedControl, type SegmentedControlOption } from "@/components/segmented-control";
import { SettingsCard, SettingsRow, SettingsSection } from "../_layouts";
import { PickSelect, SettingsPage, ToggleRow, type PickOption } from "../_shared/settings-bits";

export interface PreferencesTool {
  id: string;
  title: string;
  description: string;
  icon: ReactNode;
  checked?: boolean;
}

type PageFrame = Omit<
  ComponentProps<typeof SettingsPage>,
  "activeKey" | "userName" | "title" | "description" | "children" | "contentWidth" | "searchPlaceholder" | "searchShortcut" | "user"
>;

// api-audit-ignore default-only `defaultModel` is the data object of the "Default model" row, not the initial value of a `model` prop; its selection is `modelValue`
export interface SettingsPreferencesProps extends PageFrame {
  /** Signed-in user's name in the sidebar footer (overridden by `shell.user`). */
  userName: string;
  title: string;
  description: string;
  modelsTitle: string;
  defaultModel: { label: string; hint: string; options: PickOption[]; value: string };
  auto: { title: string; description: string; action: string; icon?: ReactNode };
  imageModel: { label: string; hint: string; options: PickOption[]; value: string };
  language: { label: string; hint: string; options: PickOption[]; value: string };
  appearance: { label: string; hint: string; options: SegmentedControlOption[]; value: string };
  appActions: { label: string; badge: string; hint: string; checked: boolean };
  toolsTitle: string;
  toolsDescription: string;
  tools: PreferencesTool[];
  instructionsTitle: string;
  instructionsDescription: string;
  /** Selected default model (controlled). `defaultModel.value` is the initial value. */
  modelValue?: string;
  /** Called with the option value when the default model changes. */
  onModelChange?: (value: string) => void;
  /** Selected image model (controlled). `imageModel.value` is the initial value. */
  imageModelValue?: string;
  /** Called with the option value when the image model changes. */
  onImageModelChange?: (value: string) => void;
  /** Selected language (controlled). `language.value` is the initial value. */
  languageValue?: string;
  /** Called with the option value when the language changes. */
  onLanguageChange?: (value: string) => void;
  /** Selected appearance (controlled). `appearance.value` is the initial value. */
  appearanceValue?: string;
  /** Called with the option value when the appearance changes. */
  onAppearanceChange?: (value: string) => void;
  /** Whether app actions are on (controlled). `appActions.checked` is the initial value. */
  appActionsChecked?: boolean;
  /** Called with the new state when the app actions switch changes. */
  onAppActionsChange?: (checked: boolean) => void;
  /** Ids of the ticked tool cards (controlled). */
  checkedTools?: string[];
  /** Initial ticked tool ids when uncontrolled; defaults to the tools with `checked`. */
  defaultCheckedTools?: string[];
  /** Called with the ticked tool ids when a tool card is toggled. */
  onCheckedToolsChange?: (ids: string[]) => void;
  /** Called with the tool id, its new state and the tool when a tool card is toggled. */
  onToolToggle?: (id: string, checked: boolean, tool: PreferencesTool) => void;
  /** Called when the Auto button is pressed. */
  onAutoClick?: () => void;
}

/** Personal preferences page. */
export function SettingsPreferences({
  userName, title, description, modelsTitle, defaultModel, auto, imageModel, language, appearance, appActions, toolsTitle, toolsDescription, tools, instructionsTitle, instructionsDescription,
  modelValue,
  onModelChange,
  imageModelValue,
  onImageModelChange,
  languageValue,
  onLanguageChange,
  appearanceValue,
  onAppearanceChange,
  appActionsChecked,
  onAppActionsChange,
  checkedTools,
  defaultCheckedTools,
  onCheckedToolsChange,
  onToolToggle,
  onAutoClick,
  ...frame
}: SettingsPreferencesProps) {
  const [ticked, setTicked] = useControllableState<string[]>({
    value: checkedTools,
    defaultValue: defaultCheckedTools ?? tools.filter((t) => t.checked).map((t) => t.id),
    onChange: onCheckedToolsChange,
  });
  return (
    <SettingsPage {...frame} activeKey="preferences" userName={userName} title={title} description={description}>
      <SettingsSection title={modelsTitle}>
        <div className="flex flex-col gap-3">
          <SettingsCard>
            <SettingsRow label={defaultModel.label} hint={defaultModel.hint}>
              <PickSelect label={defaultModel.label} options={defaultModel.options} value={modelValue} defaultValue={defaultModel.value} onValueChange={onModelChange} className="w-[13.125rem]" />
            </SettingsRow>
            <div className="p-3">
              <div className="flex items-center gap-4 rounded-lg bg-raised/60 px-4 py-3 @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-x-3 @max-[34rem]/main:gap-y-2">
                <span className="inline-flex size-6 items-center justify-center text-muted [&_svg]:size-4">{auto.icon ?? <Wand2 />}</span>
                <div className="min-w-0 flex-1 @max-[34rem]/main:min-w-[10rem]">
                  <div className="text-[0.875rem] font-medium text-fg">{auto.title}</div>
                  <div className="text-[0.8125rem] text-muted">{auto.description}</div>
                </div>
                <Button size="sm" onClick={onAutoClick}>{auto.action}</Button>
              </div>
            </div>
            <SettingsRow label={imageModel.label} hint={imageModel.hint}>
              <PickSelect label={imageModel.label} options={imageModel.options} value={imageModelValue} defaultValue={imageModel.value} onValueChange={onImageModelChange} className="w-[13.125rem]" />
            </SettingsRow>
          </SettingsCard>
          <SettingsCard>
            <SettingsRow label={language.label} hint={language.hint}>
              <PickSelect label={language.label} options={language.options} value={languageValue} defaultValue={language.value} onValueChange={onLanguageChange} className="w-[10rem]" />
            </SettingsRow>
            <SettingsRow label={appearance.label} hint={appearance.hint}>
              <SegmentedControl aria-label={appearance.label} variant="track" options={appearance.options} value={appearanceValue} defaultValue={appearance.value} onValueChange={onAppearanceChange} />
            </SettingsRow>
          </SettingsCard>
          <SettingsCard>
            <ToggleRow
              ariaLabel={String(appActions.label)}
              label={
                <span className="flex items-center gap-2">
                  {appActions.label}
                  <Badge size="sm">{appActions.badge}</Badge>
                </span>
              }
              hint={appActions.hint}
              checked={appActionsChecked}
              defaultChecked={appActions.checked}
              onCheckedChange={onAppActionsChange}
            />
          </SettingsCard>
        </div>
      </SettingsSection>
      <SettingsSection title={toolsTitle} description={toolsDescription}>
        <div className="grid grid-cols-3 gap-3 @max-[34rem]/main:grid-cols-2 @max-[26rem]/main:grid-cols-1">
          {tools.map((t) => (
            <CheckboxPrimitive.Root
              key={t.id}
              checked={ticked.includes(t.id)}
              onCheckedChange={(v) => {
                const on = v === true;
                setTicked(on ? [...ticked, t.id] : ticked.filter((x) => x !== t.id));
                onToolToggle?.(t.id, on, t);
              }}
              aria-label={t.title}
              className="group flex h-[7.125rem] flex-col items-start gap-0 rounded-xl border border-line bg-surface p-4 text-left outline-none transition-colors hover:bg-raised/60 data-[state=checked]:border-line-strong"
            >
              <span className="flex w-full items-center justify-between text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]">
                {t.icon}
                <span className="inline-flex size-[1.125rem] items-center justify-center rounded-[0.3125rem] border border-line-strong text-white group-data-[state=checked]:border-transparent group-data-[state=checked]:bg-info">
                  <CheckboxPrimitive.Indicator><Check className="!size-3 !stroke-[3]" /></CheckboxPrimitive.Indicator>
                </span>
              </span>
              <span className="mt-3 text-[0.875rem] font-medium text-fg">{t.title}</span>
              <span className="mt-0.5 text-[0.8125rem] leading-[1.125rem] text-muted">{t.description}</span>
            </CheckboxPrimitive.Root>
          ))}
        </div>
      </SettingsSection>
      <SettingsSection title={instructionsTitle} description={instructionsDescription} />
    </SettingsPage>
  );
}
