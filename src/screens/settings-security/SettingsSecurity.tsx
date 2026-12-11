/**
 * Screen: settings / Security. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{button,badge,switch (ToggleRow)}, radix Select (PickSelect), lucide-react.
 */
import { useState, type ReactNode } from "react";
import { Check, Copy, Globe, Info, Plus } from "lucide-react";
import { Button } from "@/components/button";
import { Badge } from "@/components/badge";
import { SettingsCard, SettingsRow, SettingsSection } from "../_layouts";
import { PickSelect, SettingsPage, ToggleRow, type PickOption } from "../_shared/settings-bits";

export interface SecurityDomain {
  id: string;
  domain: string;
  status: "verified" | "pending";
  statusLabel: string;
  /** Instruction line shown under a pending domain; `record` is rendered as code. */
  instruction?: { before: string; record: string; after: string };
}
export interface SecurityCopyField {
  id: string;
  label: string;
  hint: string;
  value: string;
}

export interface SettingsSecurityProps {
  userName: string;
  title: string;
  description: string;
  domainsTitle: string;
  domainsDescription: string;
  addDomain: string;
  verify: string;
  domains: SecurityDomain[];
  joinByDomain: { label: string; hint: string; checked: boolean };
  signInTitle: string;
  sso: { label: string; hint: string; checked: boolean };
  twoStep: { label: string; hint: string; checked: boolean };
  session: { label: string; hint: string; value: string; options: PickOption[]; icon?: ReactNode };
  idpTitle: string;
  idpDescription: string;
  idpFields: SecurityCopyField[];
  copyLabel: string;
  copiedLabel?: string;
  onAddDomain?: () => void;
  onVerify?: (id: string) => void;
}

const stack = "@max-[34rem]/main:flex-col @max-[34rem]/main:items-stretch @max-[34rem]/main:gap-2";

function CopyRow({ f, copyLabel, copiedLabel }: { f: SecurityCopyField; copyLabel: string; copiedLabel: string }) {
  const [done, setDone] = useState(false);
  return (
    <SettingsRow label={f.label} hint={f.hint} className={stack}>
      <div className="flex items-center gap-2">
        <input readOnly aria-label={f.label} value={f.value} className="h-8 w-[15.75rem] truncate @max-[34rem]/main:w-auto @max-[34rem]/main:min-w-0 @max-[34rem]/main:flex-1 rounded-md border border-line bg-sunken px-2.5 text-[0.8125rem] text-fg-soft outline-none" />
        <Button
          size="sm"
          variant="ghost"
          leadingIcon={done ? <Check /> : <Copy />}
          onClick={() => {
            void navigator.clipboard?.writeText(f.value).catch(() => {});
            setDone(true);
            window.setTimeout(() => setDone(false), 1500);
          }}
        >
          {done ? copiedLabel : copyLabel}
        </Button>
      </div>
    </SettingsRow>
  );
}

/** Workspace security settings page. */
export function SettingsSecurity(p: SettingsSecurityProps) {
  return (
    <SettingsPage activeKey="security" userName={p.userName} title={p.title} description={p.description}>
      <div className="flex flex-col gap-3">
        <section className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-6 @max-[34rem]/main:flex-col @max-[34rem]/main:gap-2">
            <div>
              <h2 className="text-[0.9375rem] font-medium leading-6 text-fg">{p.domainsTitle}</h2>
              <p className="max-w-[35rem] text-[0.875rem] text-muted">{p.domainsDescription}</p>
            </div>
            <Button size="sm" variant="ghost" leadingIcon={<Plus />} onClick={p.onAddDomain}>{p.addDomain}</Button>
          </div>
          <SettingsCard>
            {p.domains.map((d) => (
              <div key={d.id} className="px-4 py-3.5">
                <div className="flex items-center gap-3 @max-[34rem]/main:flex-wrap">
                  <span className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-raised text-muted [&_svg]:size-4"><Globe /></span>
                  <span className="text-[0.875rem] font-medium text-fg">{d.domain}</span>
                  <Badge size="sm" variant={d.status === "verified" ? "success" : "warning"}>{d.statusLabel}</Badge>
                  {d.status === "pending" && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => p.onVerify?.(d.id)}>{p.verify}</Button>}
                </div>
                {d.instruction && (
                  <div className="mt-3.5 flex items-center gap-2 text-[0.8125rem] text-muted @max-[34rem]/main:[&>svg]:shrink-0">
                    <Info className="size-3.5" />
                    <span>
                      {d.instruction.before} <code className="rounded bg-raised px-1 font-mono text-[0.75rem] text-fg-soft">{d.instruction.record}</code> {d.instruction.after}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </SettingsCard>
        </section>
        <SettingsCard>
          <ToggleRow label={p.joinByDomain.label} hint={p.joinByDomain.hint} defaultChecked={p.joinByDomain.checked} />
        </SettingsCard>
      </div>
      <SettingsSection title={p.signInTitle}>
        <SettingsCard>
          <ToggleRow label={p.sso.label} hint={p.sso.hint} defaultChecked={p.sso.checked} />
          <ToggleRow label={p.twoStep.label} hint={p.twoStep.hint} defaultChecked={p.twoStep.checked} />
          <SettingsRow label={p.session.label} hint={p.session.hint} className={stack}>
            <PickSelect label={p.session.label} icon={p.session.icon} options={p.session.options} defaultValue={p.session.value} className="w-[8.75rem] @max-[34rem]/main:w-full" />
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title={p.idpTitle} description={<span className="block w-[43.75rem] @max-[46rem]/main:w-full">{p.idpDescription}</span>}>
        <SettingsCard>
          {p.idpFields.map((f) => (
            <CopyRow key={f.id} f={f} copyLabel={p.copyLabel} copiedLabel={p.copiedLabel ?? "Copied"} />
          ))}
        </SettingsCard>
      </SettingsSection>
    </SettingsPage>
  );
}
