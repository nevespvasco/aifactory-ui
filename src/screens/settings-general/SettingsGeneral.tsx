/**
 * Screen: settings / General. Composition of screens/_layouts SettingsLayout + SettingsCard rows.
 * Reuses: @/components/{button,text-area}, _shared/settings-bits (SettingsInput), lucide-react.
 */
import type { ReactNode } from "react";
import { Bell, CreditCard, Cpu, Lock, Palette, Shield, Trash2, Upload, User, Users, Building2 } from "lucide-react";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { TextArea } from "@/components/text-area";
import { SettingsCard, SettingsLayout, SettingsRow, SettingsSection, type AppNavSection, type SettingsLayoutProps } from "../_layouts";
import { SettingsInput } from "../_shared/settings-bits";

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
  /** Accessible name of the card with the icon, name and URL rows. Default "Workspace". */
  cardLabel?: string;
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
const field = "w-[275.6px] @max-[34rem]/main:w-full";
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
  cardLabel = "Workspace",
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
      searchPlaceholder="Search…"
      resizable
      searchShortcut="⌘K"
      user={{ name: userName, initials: "AM" }}
      title={title}
      description={description}
      contentWidth={737}
    >
      <SettingsCard aria-label={cardLabel}>
        <SettingsRow label={icon.label} hint={icon.hint}>
          <div className="flex items-center gap-[8.5px]">
            <span className="inline-flex size-[38.4px] items-center justify-center rounded-[10.25px] bg-[#2a2a2e] [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.06)] light:bg-white">
              <span className="text-[14.83px] font-medium text-white/90">{icon.initial}</span>
            </span>
            <Button size="sm" leadingIcon={<Upload />} onClick={onUpload}>{icon.uploadLabel}</Button>
          </div>
        </SettingsRow>
        <SettingsRow as="label" label={name.label} hint={name.hint} className={stack}>
          <SettingsInput aria-label={name.label} value={wsName} onChange={(e) => setWsName(e.target.value)} boxClassName={field} />
        </SettingsRow>
        <SettingsRow as="label" label={url.label} hint={url.hint} className={stack}>
          <SettingsInput aria-label={url.label} prefix={url.prefix} value={slug} onChange={(e) => setSlug(e.target.value)} boxClassName={field} />
        </SettingsRow>
      </SettingsCard>

      <SettingsSection title={context.title} description={context.description} className="gap-0">
        <TextArea
          label={null} hideLabel
          aria-label={context.title}
          placeholder={context.placeholder}
          hint={context.hint}
          value={contextValue}
          defaultValue={defaultContextValue}
          onValueChange={onContextChange}
          maxLength={context.maxLength}
          showCount
          expandable
          minRows={6.38}
        />
      </SettingsSection>

      <SettingsSection title={danger.title}>
        <SettingsCard aria-label={danger.title}>
          <SettingsRow label={danger.label} hint={danger.hint}>
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex h-[26.4px] items-center gap-[6px] rounded-[8.5px] px-[13.2px] text-[13.77px] font-medium text-[#ff6b5f] outline-none transition-colors [box-shadow:inset_0_0_0_0.5px_rgb(240_68_56/0.35)] hover:bg-[#f04438]/10 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:outline-[#4fb0fe]/60 light:text-danger"
            >
              <Trash2 className="size-[16.2px] stroke-[1.5]" />
              {danger.action}
            </button>
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
    </SettingsLayout>
  );
}
