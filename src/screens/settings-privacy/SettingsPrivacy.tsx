/**
 * Screen: settings / Privacy. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{button,badge,switch (ToggleRow)}, lucide-react.
 */
import type { ComponentProps, ReactNode } from "react";
import { useControllableState } from "@/lib/use-controllable-state";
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

type PageFrame = Omit<
  ComponentProps<typeof SettingsPage>,
  "activeKey" | "userName" | "title" | "description" | "children" | "contentWidth" | "searchPlaceholder" | "searchShortcut" | "user"
>;

export interface SettingsPrivacyProps extends PageFrame {
  /** Signed-in user's name in the sidebar footer (overridden by `shell.user`). */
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
  /** Ids of the toggles that are on (controlled). */
  checkedToggles?: string[];
  /** Initial ids of the toggles that are on when uncontrolled; defaults to the toggles with `checked`. */
  defaultCheckedToggles?: string[];
  /** Called with the ids of the toggles that are on when one is switched. */
  onCheckedTogglesChange?: (ids: string[]) => void;
  /** Called with the toggle id, its new state and the toggle when a switch is pressed. */
  onToggleChange?: (id: string, checked: boolean, toggle: PrivacyToggle) => void;
  /** Called with the toggle id and the toggle when its link is pressed (the link still follows its `href`). */
  onToggleLink?: (id: string, toggle: PrivacyToggle) => void;
  /** Called when the cookies button is pressed. */
  onCookiesAction?: () => void;
  /** Called when the emails button is pressed. */
  onEmailsAction?: () => void;
  /** Called with the session id when its sign out button is pressed. */
  onSignOut?: (id: string, session: PrivacySession) => void;
  /** Called when the sign out of other sessions button is pressed. */
  onSignOutOthers?: () => void;
}

/** Privacy settings page. */
export function SettingsPrivacy({
  userName,
  title,
  description,
  dataTitle,
  dataDescription,
  toggles,
  cookies,
  emailsTitle,
  emails,
  sessionsTitle,
  sessionsDescription,
  signOutOthers,
  sessions,
  signOutLabel,
  checkedToggles,
  defaultCheckedToggles,
  onCheckedTogglesChange,
  onToggleChange,
  onToggleLink,
  onCookiesAction,
  onEmailsAction,
  onSignOut,
  onSignOutOthers,
  ...frame
}: SettingsPrivacyProps) {
  const [on, setOn] = useControllableState<string[]>({
    value: checkedToggles,
    defaultValue: defaultCheckedToggles ?? toggles.filter((t) => t.checked).map((t) => t.id),
    onChange: onCheckedTogglesChange,
  });
  return (
    <SettingsPage {...frame} activeKey="privacy" userName={userName} title={title} description={description}>
      <SettingsSection title={dataTitle} description={dataDescription}>
        <SettingsCard>
          {toggles.map((t) => (
            <ToggleRow
              key={t.id}
              label={t.label}
              hint={t.hint}
              checked={on.includes(t.id)}
              onCheckedChange={(v) => {
                setOn(v ? [...on, t.id] : on.filter((x) => x !== t.id));
                onToggleChange?.(t.id, v, t);
              }}
            >
              {t.link && (
                <a href="#privacy-policy" onClick={() => onToggleLink?.(t.id, t)} className="block text-[0.8125rem] text-fg-soft hover:text-fg">{t.link}</a>
              )}
            </ToggleRow>
          ))}
          <SettingsRow label={cookies.label} hint={cookies.hint}>
            <Button size="sm" variant="ghost" onClick={onCookiesAction}>{cookies.action}</Button>
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title={emailsTitle}>
        <SettingsCard>
          <SettingsRow label={emails.label} hint={emails.hint}>
            <Button size="sm" onClick={onEmailsAction}>{emails.action}</Button>
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
      <section className="flex flex-col gap-2">
        <div className="flex items-end justify-between @max-[34rem]/main:flex-col @max-[34rem]/main:items-start @max-[34rem]/main:gap-2">
          <div>
            <h2 className="text-[0.9375rem] font-medium leading-6 text-fg">{sessionsTitle}</h2>
            <p className="text-[0.875rem] text-muted">{sessionsDescription}</p>
          </div>
          <Button size="sm" leadingIcon={signOutOthers.icon} onClick={onSignOutOthers}>{signOutOthers.label}</Button>
        </div>
        <SettingsCard>
          {sessions.map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3">
              <span className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-raised text-muted [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">{s.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[0.875rem] font-medium text-fg">
                  {s.label}
                  {s.current && <Badge size="sm">{s.current}</Badge>}
                </div>
                <div className="text-[0.8125rem] text-muted">{s.detail}</div>
              </div>
              {!s.current && <Button size="sm" variant="ghost" onClick={() => onSignOut?.(s.id, s)}>{signOutLabel}</Button>}
            </div>
          ))}
        </SettingsCard>
      </section>
    </SettingsPage>
  );
}
