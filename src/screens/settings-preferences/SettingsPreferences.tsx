/**
 * Screen: settings / Preferences. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{button,segmented-control,checkbox,text-area,badge}, radix Select (PickSelect), lucide-react.
 */
import type { ReactNode } from "react";
import { Wand2 } from "lucide-react";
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

export interface SettingsPreferencesProps {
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
  onAutoClick?: () => void;
}

/** Personal preferences page. */
export function SettingsPreferences(p: SettingsPreferencesProps) {
  return (
    <SettingsPage activeKey="preferences" userName={p.userName} title={p.title} description={p.description}>
      <SettingsSection title={p.modelsTitle}>
        <div className="flex flex-col gap-3">
          <SettingsCard>
            <SettingsRow label={p.defaultModel.label} hint={p.defaultModel.hint}>
              <PickSelect label={p.defaultModel.label} options={p.defaultModel.options} defaultValue={p.defaultModel.value} className="w-[13.125rem]" />
            </SettingsRow>
            <div className="p-3">
              <div className="flex items-center gap-4 rounded-lg bg-raised/60 px-4 py-3">
                <span className="inline-flex size-6 items-center justify-center text-muted [&_svg]:size-4">{p.auto.icon ?? <Wand2 />}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[0.875rem] font-medium text-fg">{p.auto.title}</div>
                  <div className="text-[0.8125rem] text-muted">{p.auto.description}</div>
                </div>
                <Button size="sm" onClick={p.onAutoClick}>{p.auto.action}</Button>
              </div>
            </div>
            <SettingsRow label={p.imageModel.label} hint={p.imageModel.hint}>
              <PickSelect label={p.imageModel.label} options={p.imageModel.options} defaultValue={p.imageModel.value} className="w-[13.125rem]" />
            </SettingsRow>
          </SettingsCard>
          <SettingsCard>
            <SettingsRow label={p.language.label} hint={p.language.hint}>
              <PickSelect label={p.language.label} options={p.language.options} defaultValue={p.language.value} className="w-[10rem]" />
            </SettingsRow>
            <SettingsRow label={p.appearance.label} hint={p.appearance.hint}>
              <SegmentedControl aria-label={p.appearance.label} variant="track" options={p.appearance.options} defaultValue={p.appearance.value} />
            </SettingsRow>
          </SettingsCard>
          <SettingsCard>
            <ToggleRow
              ariaLabel={String(p.appActions.label)}
              label={
                <span className="flex items-center gap-2">
                  {p.appActions.label}
                  <Badge size="sm">{p.appActions.badge}</Badge>
                </span>
              }
              hint={p.appActions.hint}
              defaultChecked={p.appActions.checked}
            />
          </SettingsCard>
        </div>
      </SettingsSection>
      <SettingsSection title={p.toolsTitle} description={p.toolsDescription}>
        <div className="grid grid-cols-3 gap-3">
          {p.tools.map((t) => (
            <CheckboxPrimitive.Root
              key={t.id}
              defaultChecked={t.checked}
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
      <SettingsSection title={p.instructionsTitle} description={p.instructionsDescription} />
    </SettingsPage>
  );
}
