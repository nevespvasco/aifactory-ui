/**
 * Screen: settings / Members & teams. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{avatar,badge,button,segmented-control}, radix Select (PickSelect), lucide-react.
 * The member table is a semantic <table> (DataTable's toolbar/footer chrome does not match the recording).
 */
import { useState, type ReactNode } from "react";
import { Download, Eye, Info, Mail, MoreHorizontal, Search, Shield, User, UserPlus } from "lucide-react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { SegmentedControl, type SegmentedControlOption } from "@/components/segmented-control";
import { PickSelect, SettingsPage, type PickOption } from "../_shared/settings-bits";

export interface MemberRow {
  id: string;
  name: string;
  email: string;
  /** Marker after the name ("(You)"). */
  you?: string;
  /** Pending invite: shows the email only with this badge text. */
  invited?: string;
  role: "admin" | "member" | "viewer";
  roleLabel: string;
  plan: string;
  /** Usage percent; omit for none. */
  usage?: number;
}
export interface MemberStat {
  label: string;
  value: string;
  hint: string;
  /** "of 10" style suffix next to the value. */
  suffix?: string;
  /** Progress 0-100 under the value. */
  progress?: number;
}

export interface SettingsMembersProps {
  userName: string;
  title: string;
  description: ReactNode;
  tabs: SegmentedControlOption[];
  stats: MemberStat[];
  notice: ReactNode;
  searchPlaceholder: string;
  roleFilter: { label: string; options: PickOption[] };
  exportLabel: string;
  inviteLabel: string;
  columns: { name: string; role: string; plan: string; usage: string };
  planOptions: PickOption[];
  members: MemberRow[];
  rowActionsLabel: string;
  onInvite?: () => void;
  onExport?: () => void;
}

const roleIcon = { admin: Shield, member: User, viewer: Eye } as const;

/** Members and teams settings page. */
export function SettingsMembers(p: SettingsMembersProps) {
  const [q, setQ] = useState("");
  const rows = p.members.filter((m) => (m.name + m.email).toLowerCase().includes(q.toLowerCase()));
  return (
    <SettingsPage activeKey="members" userName={p.userName} title={p.title} description={p.description} contentWidth={863}>
      <div className="-mt-3 flex flex-col gap-4">
        <SegmentedControl aria-label="Members view" variant="track" options={p.tabs} defaultValue={p.tabs[0]?.value} className="self-start" />
        <div className="grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-surface">
          {p.stats.map((s) => (
            <div key={s.label} className="px-4 py-3.5">
              <div className="text-[0.8125rem] text-muted">{s.label}</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[1.375rem] font-medium leading-7 text-fg">{s.value}</span>
                {s.suffix && <span className="text-[0.875rem] text-muted">{s.suffix}</span>}
              </div>
              {s.progress != null && (
                <div className="mt-1 h-[0.1875rem] rounded-full bg-raised">
                  <div className="h-full rounded-full bg-info" style={{ width: `${s.progress}%` }} />
                </div>
              )}
              <div className="mt-1 text-[0.8125rem] text-muted">{s.hint}</div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2.5 rounded-xl bg-info-bg/50 px-4 py-2.5 text-[0.875rem] text-info">
          <Info className="size-4" />
          <span className="text-fg-soft [&_a]:font-medium [&_a]:text-info [&_a]:underline">{p.notice}</span>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex h-8 w-[14.5rem] items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted focus-within:border-accent">
            <Search className="size-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={p.searchPlaceholder} aria-label={p.searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-[#909096]" />
          </label>
          <PickSelect label={p.roleFilter.label} options={p.roleFilter.options} className="w-[6.25rem]" />
          <Button size="sm" variant="ghost" leadingIcon={<Download />} className="ml-auto" onClick={p.onExport}>{p.exportLabel}</Button>
          <Button size="sm" leadingIcon={<UserPlus />} onClick={p.onInvite}>{p.inviteLabel}</Button>
        </div>
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full table-fixed text-left text-[0.875rem]">
            <thead>
              <tr className="h-[2.5625rem] border-b border-line text-[0.8125rem] font-normal text-muted">
                <th className="w-[3rem] pl-4"><span aria-hidden className="block size-4 rounded-[0.25rem] border border-line-strong" /><span className="sr-only">Select</span></th>
                <th className="font-normal">{p.columns.name}</th>
                <th className="w-[8.375rem] font-normal">{p.columns.role}</th>
                <th className="w-[6.25rem] font-normal">{p.columns.plan}</th>
                <th className="w-[9.875rem] font-normal">{p.columns.usage}</th>
                <th className="w-[3.5rem]"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((m) => {
                const Icon = roleIcon[m.role];
                const hot = (m.usage ?? 0) > 75;
                return (
                  <tr key={m.id} className="h-[3.6875rem] hover:bg-white/[0.02]">
                    <td className="pl-4"><span className="block size-4 rounded-[0.25rem] border border-line-strong" /></td>
                    <td>
                      <div className="flex items-center gap-3">
                        {m.invited ? (
                          <span className="inline-flex size-8 items-center justify-center rounded-full border border-line-strong text-muted"><Mail className="size-4" /></span>
                        ) : (
                          <Avatar name={m.name} size="md" />
                        )}
                        {m.invited ? (
                          <span className="flex items-center gap-2 font-medium text-fg">{m.email}<Badge size="sm">{m.invited}</Badge></span>
                        ) : (
                          <div className="min-w-0">
                            <div className="font-medium leading-5 text-fg">{m.name} {m.you && <span className="font-normal text-muted">{m.you}</span>}</div>
                            <div className="text-[0.8125rem] leading-4 text-muted">{m.email}</div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td><span className="flex items-center gap-2 text-fg-soft"><Icon className="size-4 text-muted" />{m.roleLabel}</span></td>
                    <td>
                      <PickSelect
                        label={m.name}
                        options={p.planOptions}
                        defaultValue={m.plan}
                        className={cn("h-7 w-fit gap-1 px-2 text-[0.8125rem]", m.plan === "business" && "border-transparent bg-info-bg text-info")}
                      />
                    </td>
                    <td>
                      {m.usage == null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <div className="flex items-center gap-3">
                          <div className="h-[0.1875rem] w-[5.125rem] rounded-full bg-raised"><div className={cn("h-full rounded-full", hot ? "bg-warning" : "bg-fg-soft")} style={{ width: `${m.usage}%` }} /></div>
                          <span className="text-[0.8125rem] text-fg-soft">{m.usage}%</span>
                        </div>
                      )}
                    </td>
                    <td>
                      <button type="button" aria-label={p.rowActionsLabel} className="rounded-md p-1 text-muted hover:bg-raised hover:text-fg"><MoreHorizontal className="size-4" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </SettingsPage>
  );
}
