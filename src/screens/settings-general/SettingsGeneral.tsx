/**
 * Screen: settings / General. Composition of screens/_layouts SettingsLayout + SettingsCard rows.
 * Reuses: @/components/{button,form-field (FieldInput),text-area}, lucide-react.
 */
import type { ReactNode } from "react";
import { Bell, CreditCard, Cpu, Lock, Palette, Shield, Trash2, Upload, User, Users, Building2 } from "lucide-react";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { FieldInput } from "@/components/form-field";
import { TextArea } from "@/components/text-area";
import { SettingsCard, SettingsLayout, SettingsRow, SettingsSection, type AppNavSection, type SettingsLayoutProps } from "../_layouts";

export interface SettingsGeneralProps
  extends Omit<SettingsLayoutProps, "groups" | "activeKey" | "title" | "description" | "children" | "contentWidth" | "user" | "searchPlaceholder" | "searchShortcut"> {
  /** Settings navigation groups. */
  groups: AppNavSection[];
  /** Active page id. */
  activeKey?: string;
  /** Signed-in user's name in the sidebar footer (overridden by `shell.user`). */
  userName: string;
  title: string;
  description: string;
  icon: { label: string; hint: string; initial: string; uploadLabel: string };
  name: { label: string; hint: string; value: string };
  url: { label: string; hint: string; prefix: string; value: string };
  context: { title: string; description: string; placeholder: string; hint: string; maxLength: number };
  danger: { title: string; label: string; hint: string; action: string };
  /** Workspace name in the field (controlled). `name.value` is the initial value. */
  workspaceName?: string;
  /** Called with the text on every edit of the name field. */
  onWorkspaceNameChange?: (name: string) => void;
  /** Workspace URL slug in the field (controlled). `url.value` is the initial value. */
  slug?: string;
  /** Called with the slug on every edit of the URL field. */
  onSlugChange?: (slug: string) => void;
  /** Company context text (controlled). */
  contextValue?: string;
  /** Initial company context text when uncontrolled. */
  defaultContextValue?: string;
  /** Called with the text on every edit of the company context. */
  onContextChange?: (text: string) => void;
  /** Called when the icon upload button is pressed. */
  onUpload?: () => void;
  /** Called when the delete workspace button is pressed. */
  onDelete?: () => void;
}

/** Narrow content column: label above, control full width below. */
const stack = "@max-[34rem]/main:flex-col @max-[34rem]/main:items-stretch @max-[34rem]/main:gap-2";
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
export function SettingsGeneral({
  groups,
  activeKey = "general",
  userName,
  title,
  description,
  icon,
  name,
  url,
  context,
  danger,
  workspaceName,
  onWorkspaceNameChange,
  slug: slugProp,
  onSlugChange,
  contextValue,
  defaultContextValue,
  onContextChange,
  onUpload,
  onDelete,
  ...frame
}: SettingsGeneralProps) {
  const [wsName, setWsName] = useControllableState({ value: workspaceName, defaultValue: name.value, onChange: onWorkspaceNameChange });
  const [slug, setSlug] = useControllableState({ value: slugProp, defaultValue: url.value, onChange: onSlugChange });
  return (
    <SettingsLayout
      {...frame}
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
        <SettingsRow label={name.label} hint={name.hint} className={stack}>
          <FieldInput aria-label={name.label} value={wsName} onChange={(e) => setWsName(e.target.value)} className="w-[17.25rem] @max-[34rem]/main:w-full" />
        </SettingsRow>
        <SettingsRow label={url.label} hint={url.hint} className={stack}>
          <div className="flex h-[2.0625rem] w-[17.25rem] items-center @max-[34rem]/main:w-full rounded-md border border-line bg-surface px-[0.5625rem] text-[0.8125rem] focus-within:border-accent">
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
          value={contextValue}
          defaultValue={defaultContextValue}
          onValueChange={onContextChange}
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
