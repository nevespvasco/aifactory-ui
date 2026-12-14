/**
 * Screen: settings / Profile. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{button,form-field (FieldInput),text-area,avatar-like tile}, radix Select (PickSelect), lucide-react.
 */
import { useState, type ReactNode } from "react";
import { Info, Upload } from "lucide-react";
import { Button } from "@/components/button";
import { TextArea } from "@/components/text-area";
import { SettingsCard, SettingsRow, SettingsSection } from "../_layouts";
import { PickSelect, SettingsInput, SettingsPage, type PickOption } from "../_shared/settings-bits";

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
const field = "w-[254.3px] @max-[34rem]/main:w-full";

/** Personal profile page. */
export function SettingsProfile(p: SettingsProfileProps) {
  const [first, setFirst] = useState(p.firstName.value);
  const [last, setLast] = useState(p.lastName.value);
  const [mail, setMail] = useState(p.email.value);
  return (
    <SettingsPage activeKey="profile" userName={p.userName} title={p.title} description={p.description}>
      <p className="-mb-[24.5px] flex items-center gap-[7.7px] rounded-[10.25px] bg-white/3 px-[12.8px] py-[12.8px] text-[13.77px] leading-[19.25px] text-white/62 ring-inset-soft">
        <Info className="size-[16.2px] shrink-0 stroke-[1.5] text-white/50" />
        {p.notice}
      </p>
      <SettingsCard aria-label={p.title}>
        <SettingsRow label={p.picture.label} hint={p.picture.hint} className={stack}>
          <div className="flex items-center gap-[8.5px]">
            <span className="inline-flex size-[42.7px] items-center justify-center rounded-[53px] bg-[#4fb0fe]/16 light:bg-[#0060e2]/8">
              <span className="text-[13.77px] font-medium text-[#4fb0fe] light:text-[#005bb0]">{p.picture.initials}</span>
            </span>
            <Button size="sm" leadingIcon={<Upload />} onClick={p.onUpload}>{p.picture.action}</Button>
          </div>
        </SettingsRow>
        <SettingsRow as="label" label={p.firstName.label} className={stack}>
          <SettingsInput aria-label={p.firstName.label} value={first} onChange={(e) => setFirst(e.target.value)} boxClassName={field} />
        </SettingsRow>
        <SettingsRow as="label" label={p.lastName.label} className={stack}>
          <SettingsInput aria-label={p.lastName.label} value={last} onChange={(e) => setLast(e.target.value)} boxClassName={field} />
        </SettingsRow>
        <SettingsRow label={p.role.label} hint={p.role.hint} className={stack}>
          <PickSelect label={p.role.label} placeholder={p.role.placeholder} defaultValue="" options={p.role.options} className={field} />
        </SettingsRow>
        <SettingsRow label={p.email.label} className={stack}>
          <div className="flex items-center gap-[8.5px]">
            <SettingsInput quiet aria-label={p.email.label} value={mail} onChange={(e) => setMail(e.target.value)} boxClassName="w-[211.6px] @max-[34rem]/main:w-auto @max-[34rem]/main:min-w-0 @max-[34rem]/main:flex-1" />
            <Button size="sm" onClick={p.onChangeEmail}>{p.email.action}</Button>
          </div>
        </SettingsRow>
      </SettingsCard>
      <SettingsSection title={p.timeTitle} description={p.timeDescription}>
        <SettingsCard aria-label={p.timeTitle}>
          <SettingsRow label={p.timezone.label} className={stack}>
            <PickSelect label={p.timezone.label} icon={p.timezone.icon} options={p.timezone.options} defaultValue={p.timezone.value} className={field} />
          </SettingsRow>
          <SettingsRow label={p.weekStart.label} className={stack}>
            <PickSelect label={p.weekStart.label} icon={p.weekStart.icon} options={p.weekStart.options} defaultValue={p.weekStart.value} className={field} />
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title={p.context.title} description={p.context.description} className="gap-0">
        <TextArea label={null} hideLabel aria-label={p.context.title} placeholder={p.context.placeholder} maxLength={p.context.maxLength} showCount minRows={4.29} />
      </SettingsSection>
    </SettingsPage>
  );
}
