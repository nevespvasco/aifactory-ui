/**
 * Screen: settings / Privacy. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{button,badge,switch (ToggleRow)}, lucide-react.
 */
import type { ReactNode } from "react";
import { Button } from "@/components/button";
import { Badge } from "@/components/badge";
import { SettingsCard, SettingsRow, SettingsSection } from "../_layouts";
import { SettingsPage, ToggleRow } from "../_shared/settings-bits";

export interface PrivacyToggle {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  /** Optional link under the hint. */
  link?: string;
}
export interface PrivacySession {
  id: string;
  label: string;
  detail: string;
  icon: ReactNode;
  /** Marks the session of this device (badge text). */
  current?: string;
}

export interface SettingsPrivacyProps {
  userName: string;
  title: string;
  description: string;
  dataTitle: string;
  dataDescription: string;
  toggles: PrivacyToggle[];
  cookies: { label: string; hint: string; action: string };
  emailsTitle: string;
  emails: { label: string; hint: string; action: string };
  sessionsTitle: string;
  sessionsDescription: string;
  signOutOthers: { label: string; icon?: ReactNode };
  sessions: PrivacySession[];
  signOutLabel: string;
  onSignOut?: (id: string) => void;
  onSignOutOthers?: () => void;
}

/** Privacy settings page. */
export function SettingsPrivacy(p: SettingsPrivacyProps) {
  return (
    <SettingsPage activeKey="privacy" userName={p.userName} title={p.title} description={p.description}>
      <SettingsSection title={p.dataTitle} description={p.dataDescription}>
        <SettingsCard>
          {p.toggles.map((t) => (
            <ToggleRow key={t.id} label={t.label} hint={t.hint} defaultChecked={t.checked}>
              {t.link && (
                <a href="#privacy-policy" className="block text-[0.8125rem] text-fg-soft hover:text-fg">{t.link}</a>
              )}
            </ToggleRow>
          ))}
          <SettingsRow label={p.cookies.label} hint={p.cookies.hint}>
            <Button size="sm" variant="ghost">{p.cookies.action}</Button>
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title={p.emailsTitle}>
        <SettingsCard>
          <SettingsRow label={p.emails.label} hint={p.emails.hint}>
            <Button size="sm">{p.emails.action}</Button>
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
      <section className="flex flex-col gap-2">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-[0.9375rem] font-medium leading-6 text-fg">{p.sessionsTitle}</h2>
            <p className="text-[0.875rem] text-muted">{p.sessionsDescription}</p>
          </div>
          <Button size="sm" leadingIcon={p.signOutOthers.icon} onClick={p.onSignOutOthers}>{p.signOutOthers.label}</Button>
        </div>
        <SettingsCard>
          {p.sessions.map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3">
              <span className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-raised text-muted [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">{s.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[0.875rem] font-medium text-fg">
                  {s.label}
                  {s.current && <Badge size="sm">{s.current}</Badge>}
                </div>
                <div className="text-[0.8125rem] text-muted">{s.detail}</div>
              </div>
              {!s.current && <Button size="sm" variant="ghost" onClick={() => p.onSignOut?.(s.id)}>{p.signOutLabel}</Button>}
            </div>
          ))}
        </SettingsCard>
      </section>
    </SettingsPage>
  );
}
