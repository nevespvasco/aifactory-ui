/**
 * Screen: settings / Notifications. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: radix Select (PickSelect), @/components/switch (ToggleRow), lucide-react.
 */
import { SettingsCard, SettingsRow, SettingsSection } from "../_layouts";
import { PickSelect, SettingsPage, ToggleRow, type PickOption } from "../_shared/settings-bits";

export interface NotificationType {
  id: string;
  label: string;
  hint: string;
  /** Initial delivery channel (an option value). */
  channel: string;
}

export interface SettingsNotificationsProps {
  userName: string;
  title: string;
  description: string;
  digestTitle: string;
  digestDescription: string;
  daily: { label: string; hint: string; checked: boolean };
  sendAt: { label: string; hint: string; value: string; options: PickOption[]; icon?: React.ReactNode };
  weekly: { label: string; hint: string; checked: boolean };
  typesTitle: string;
  typesDescription: string;
  headerLeft: string;
  headerRight: string;
  channels: PickOption[];
  types: NotificationType[];
}

/** Notification preferences page. */
export function SettingsNotifications(p: SettingsNotificationsProps) {
  return (
    <SettingsPage activeKey="notifications" userName={p.userName} title={p.title} description={p.description}>
      <SettingsSection title={p.digestTitle} description={p.digestDescription}>
        <SettingsCard>
          <ToggleRow label={p.daily.label} hint={p.daily.hint} defaultChecked={p.daily.checked} />
          <SettingsRow label={p.sendAt.label} hint={p.sendAt.hint}>
            <PickSelect label={p.sendAt.label} icon={p.sendAt.icon} options={p.sendAt.options} defaultValue={p.sendAt.value} className="w-[7.25rem]" />
          </SettingsRow>
          <ToggleRow label={p.weekly.label} hint={p.weekly.hint} defaultChecked={p.weekly.checked} />
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title={p.typesTitle} description={p.typesDescription}>
        <SettingsCard>
          <div className="flex items-center justify-between px-4 py-2.5 text-[0.8125rem] text-muted">
            <span>{p.headerLeft}</span>
            <span className="mr-10">{p.headerRight}</span>
          </div>
          {p.types.map((t) => (
            <SettingsRow key={t.id} label={t.label} hint={t.hint}>
              <PickSelect label={t.label} options={p.channels} defaultValue={t.channel} className="w-[11.875rem]" />
            </SettingsRow>
          ))}
        </SettingsCard>
      </SettingsSection>
    </SettingsPage>
  );
}
