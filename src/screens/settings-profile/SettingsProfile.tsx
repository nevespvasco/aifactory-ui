/**
 * Screen: settings / Profile. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{button,form-field (FieldInput),text-area,avatar-like tile}, radix Select (PickSelect), lucide-react.
 */
import { useState, type ReactNode } from "react";
import { Info, Upload } from "lucide-react";
import { Button } from "@/components/button";
import { FieldInput } from "@/components/form-field";
import { TextArea } from "@/components/text-area";
import { SettingsCard, SettingsRow, SettingsSection } from "../_layouts";
import { PickSelect, SettingsPage, type PickOption } from "../_shared/settings-bits";

export interface SettingsProfileProps {
  userName: string;
  title: string;
  /** Description; may contain a link. */
  description: ReactNode;
  notice: string;
  picture: { label: string; hint: string; initials: string; action: string };
  firstName: { label: string; value: string };
  lastName: { label: string; value: string };
  role: { label: string; hint: string; placeholder: string; options: PickOption[] };
  email: { label: string; value: string; action: string };
  timeTitle: string;
  timeDescription: string;
  timezone: { label: string; value: string; icon?: ReactNode; options: PickOption[] };
  weekStart: { label: string; value: string; icon?: ReactNode; options: PickOption[] };
  context: { title: string; description: string; placeholder: string; maxLength: number };
  onUpload?: () => void;
  onChangeEmail?: () => void;
}

const stack = "@max-[34rem]/main:flex-col @max-[34rem]/main:items-stretch @max-[34rem]/main:gap-2";

/** Personal profile page. */
export function SettingsProfile(p: SettingsProfileProps) {
  const [first, setFirst] = useState(p.firstName.value);
  const [last, setLast] = useState(p.lastName.value);
  const [mail, setMail] = useState(p.email.value);
  return (
    <SettingsPage activeKey="profile" userName={p.userName} title={p.title} description={p.description}>
      <div className="-mt-3 flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-[0.875rem] text-fg-soft">
        <Info className="size-4 text-muted" />
        {p.notice}
      </div>
      <SettingsCard className="-mt-1">
        <SettingsRow label={p.picture.label} hint={p.picture.hint} className={stack}>
          <div className="flex items-center gap-2">
            <span className="inline-flex size-9 items-center justify-center rounded-lg bg-info-bg text-[0.8125rem] font-medium text-info">{p.picture.initials}</span>
            <Button size="sm" leadingIcon={<Upload />} onClick={p.onUpload}>{p.picture.action}</Button>
          </div>
        </SettingsRow>
        <SettingsRow label={p.firstName.label} className={stack}>
          <FieldInput aria-label={p.firstName.label} value={first} onChange={(e) => setFirst(e.target.value)} className="w-[17.25rem] @max-[34rem]/main:w-full" />
        </SettingsRow>
        <SettingsRow label={p.lastName.label} className={stack}>
          <FieldInput aria-label={p.lastName.label} value={last} onChange={(e) => setLast(e.target.value)} className="w-[17.25rem] @max-[34rem]/main:w-full" />
        </SettingsRow>
        <SettingsRow label={p.role.label} hint={p.role.hint} className={stack}>
          <PickSelect label={p.role.placeholder} options={p.role.options} className="w-[17.25rem] @max-[34rem]/main:w-full" />
        </SettingsRow>
        <SettingsRow label={p.email.label} className={stack}>
          <div className="flex items-center gap-2">
            <FieldInput aria-label={p.email.label} value={mail} onChange={(e) => setMail(e.target.value)} className="w-[11.875rem] @max-[34rem]/main:w-auto @max-[34rem]/main:min-w-0 @max-[34rem]/main:flex-1" />
            <Button size="sm" variant="ghost" onClick={p.onChangeEmail}>{p.email.action}</Button>
          </div>
        </SettingsRow>
      </SettingsCard>
      <SettingsSection title={p.timeTitle} description={p.timeDescription}>
        <SettingsCard>
          <SettingsRow label={p.timezone.label} className={stack}>
            <PickSelect label={p.timezone.label} icon={p.timezone.icon} options={p.timezone.options} defaultValue={p.timezone.value} className="w-[17.25rem] @max-[34rem]/main:w-full" />
          </SettingsRow>
          <SettingsRow label={p.weekStart.label} className={stack}>
            <PickSelect label={p.weekStart.label} icon={p.weekStart.icon} options={p.weekStart.options} defaultValue={p.weekStart.value} className="w-[17.25rem] @max-[34rem]/main:w-full" />
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title={p.context.title} description={p.context.description}>
        <TextArea label={<span className="sr-only">{p.context.title}</span>} placeholder={p.context.placeholder} maxLength={p.context.maxLength} showCount minRows={4} />
      </SettingsSection>
    </SettingsPage>
  );
}
