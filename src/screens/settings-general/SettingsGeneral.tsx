/**
 * Screen: settings / General. Composition of screens/_layouts SettingsLayout + SettingsCard rows.
 * Reuses: @/components/{button,form-field (FieldInput),text-area}, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { Bell, CreditCard, Cpu, Lock, Palette, Shield, Trash2, Upload, User, Users, Building2 } from "lucide-react";
import { Button } from "@/components/button";
import { FieldInput } from "@/components/form-field";
import { TextArea } from "@/components/text-area";
import { SettingsCard, SettingsLayout, SettingsRow, SettingsSection, type AppNavSection } from "../_layouts";

export interface SettingsGeneralProps {
  /** Settings navigation groups. */
  groups: AppNavSection[];
  /** Active page id. */
  activeKey?: string;
  userName: string;
  title: string;
  description: string;
  icon: { label: string; hint: string; initial: string; uploadLabel: string };
  name: { label: string; hint: string; value: string };
  url: { label: string; hint: string; prefix: string; value: string };
  context: { title: string; description: string; placeholder: string; hint: string; maxLength: number };
  danger: { title: string; label: string; hint: string; action: string };
  onUpload?: () => void;
  onDelete?: () => void;
}

const ic = "size-[1.125rem] stroke-[1.5]";
const item = (id: string, label: string, icon: ReactNode) => ({ id, label, icon });

/** Navigation of the recording. */
export const settingsGroups: AppNavSection[] = [
  {
    id: "personal",
    label: "Personal",
    items: [
      item("profile", "Profile", <User className={ic} />),
      item("preferences", "Preferences", <Palette className={ic} />),
      item("notifications", "Notifications", <Bell className={ic} />),
      item("privacy", "Privacy", <Lock className={ic} />),
    ],
  },
  {
    id: "workspace",
    label: "Workspace",
    items: [
      item("general", "General", <Building2 className={ic} />),
      item("members", "Members", <Users className={ic} />),
      item("models", "Models", <Cpu className={ic} />),
      item("security", "Security", <Shield className={ic} />),
      item("billing", "Billing", <CreditCard className={ic} />),
    ],
  },
];

/** Workspace general settings page. */
export function SettingsGeneral({ groups, activeKey = "general", userName, title, description, icon, name, url, context, danger, onUpload, onDelete }: SettingsGeneralProps) {
  const [wsName, setWsName] = useState(name.value);
  const [slug, setSlug] = useState(url.value);
  return (
    <SettingsLayout
      groups={groups}
      activeKey={activeKey}
      searchPlaceholder="Search..."
      searchShortcut="⌘K"
      user={{ name: userName, initials: "AM" }}
      title={title}
      description={description}
      contentWidth={737}
    >
      <SettingsCard>
        <SettingsRow label={icon.label} hint={icon.hint}>
          <div className="flex items-center gap-2">
            <span className="inline-flex size-9 items-center justify-center rounded-lg border border-line-strong bg-raised text-[0.9375rem] font-medium text-fg">{icon.initial}</span>
            <Button size="sm" leadingIcon={<Upload />} onClick={onUpload}>{icon.uploadLabel}</Button>
          </div>
        </SettingsRow>
        <SettingsRow label={name.label} hint={name.hint}>
          <FieldInput aria-label={name.label} value={wsName} onChange={(e) => setWsName(e.target.value)} className="w-[17.25rem]" />
        </SettingsRow>
        <SettingsRow label={url.label} hint={url.hint}>
          <div className="flex h-[2.0625rem] w-[17.25rem] items-center rounded-md border border-line bg-surface px-[0.5625rem] text-[0.8125rem] focus-within:border-accent">
            <span className="text-[#909096]">{url.prefix}</span>
            <input aria-label={url.label} value={slug} onChange={(e) => setSlug(e.target.value)} className="min-w-0 flex-1 bg-transparent text-fg outline-none" />
          </div>
        </SettingsRow>
      </SettingsCard>

      <SettingsSection title={context.title} description={context.description}>
        <TextArea
          label={<span className="sr-only">{context.title}</span>}
          placeholder={context.placeholder}
          hint={context.hint}
          maxLength={context.maxLength}
          showCount
          expandable
          minRows={6}
        />
      </SettingsSection>

      <SettingsSection title={danger.title}>
        <SettingsCard>
          <SettingsRow label={danger.label} hint={danger.hint}>
            <Button variant="danger" size="sm" leadingIcon={<Trash2 />} onClick={onDelete}>{danger.action}</Button>
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
    </SettingsLayout>
  );
}
