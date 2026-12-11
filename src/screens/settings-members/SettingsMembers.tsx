/**
 * Screen: settings / Members & teams. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{avatar,badge,button,segmented-control}, radix Select (PickSelect), lucide-react.
 * The member table is a semantic <table> (DataTable's toolbar/footer chrome does not match the recording).
 */
import type { ComponentProps, ReactNode } from "react";
import { Download, Eye, Info, Mail, MoreHorizontal, Search, Shield, User, UserPlus } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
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

/** Fixed UI text of the page that is not data. */
export interface SettingsMembersLabels {
  /** Accessible name of the Members / Teams switch. */
  membersView: string;
  /** Screen-reader name of the select column header. */
  select: string;
  /** Screen-reader name of the row actions column header. */
  actions: string;
}

const defaultLabels: SettingsMembersLabels = { membersView: "Members view", select: "Select", actions: "Actions" };

type PageFrame = Omit<
  ComponentProps<typeof SettingsPage>,
  "activeKey" | "userName" | "title" | "description" | "children" | "contentWidth" | "searchPlaceholder" | "searchShortcut" | "user"
>;

export interface SettingsMembersProps extends PageFrame {
  /** Override the page's fixed UI text. */
  labels?: Partial<SettingsMembersLabels>;
  /** Signed-in user's name in the sidebar footer (overridden by `shell.user`). */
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
  /** Active tab value (controlled); the first of `tabs` by default. */
  tab?: string;
  /** Initial tab value when uncontrolled. */
  defaultTab?: string;
  /** Called with the tab value when the Members / Teams switch changes. */
  onTabChange?: (tab: string) => void;
  /** Text in the search field (controlled). The list is filtered by it. */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called with the text on every edit of the search field. */
  onQueryChange?: (query: string) => void;
  /** Selected role filter value (controlled); the first option by default. */
  roleValue?: string;
  /** Initial role filter value when uncontrolled. */
  defaultRoleValue?: string;
  /** Called with the role filter value when it changes. */
  onRoleChange?: (role: string) => void;
  /** Chosen plan per member id (controlled); members missing from the map use their `plan`. */
  plans?: Record<string, string>;
  /** Initial plans when uncontrolled. */
  defaultPlans?: Record<string, string>;
  /** Called with the whole map when a member's plan changes. */
  onPlansChange?: (plans: Record<string, string>) => void;
  /** Called with the member id, the new plan and the member when a plan select changes. */
  onPlanChange?: (id: string, plan: string, member: MemberRow) => void;
  /** Called with the member id and the member when its row actions button is pressed. */
  onMemberAction?: (id: string, member: MemberRow) => void;
  /** Called when the Invite button is pressed. */
  onInvite?: () => void;
  /** Called when the Export button is pressed. */
  onExport?: () => void;
}

const roleIcon = { admin: Shield, member: User, viewer: Eye } as const;

/** Members and teams settings page. */
export function SettingsMembers({
  labels,
  userName,
  title,
  description,
  tabs,
  stats,
  notice,
  searchPlaceholder,
  roleFilter,
  exportLabel,
  inviteLabel,
  columns,
  planOptions,
  members,
  rowActionsLabel,
  tab,
  defaultTab,
  onTabChange,
  query,
  defaultQuery,
  onQueryChange,
  roleValue,
  defaultRoleValue,
  onRoleChange,
  plans,
  defaultPlans,
  onPlansChange,
  onPlanChange,
  onMemberAction,
  onInvite,
  onExport,
  ...frame
}: SettingsMembersProps) {
  const t = { ...defaultLabels, ...labels };
  const p = { columns, roleFilter, exportLabel, inviteLabel, planOptions, rowActionsLabel, searchPlaceholder, stats, notice, tabs, onInvite, onExport };
  const [q, setQ] = useControllableState({ value: query, defaultValue: defaultQuery ?? "", onChange: onQueryChange });
  const [chosen, setChosen] = useControllableState<Record<string, string>>({ value: plans, defaultValue: defaultPlans ?? {}, onChange: onPlansChange });
  const rows = members.filter((m) => (m.name + m.email).toLowerCase().includes(q.toLowerCase()));
  return (
    <SettingsPage {...frame} activeKey="members" userName={userName} title={title} description={description} contentWidth={863}>
      <div className="-mt-3 flex flex-col gap-4">
        <SegmentedControl aria-label={t.membersView} variant="track" options={p.tabs} value={tab} defaultValue={defaultTab ?? p.tabs[0]?.value} onValueChange={onTabChange} className="self-start" />
        <div className="grid grid-cols-3 divide-x divide-line @max-[34rem]/main:grid-cols-1 @max-[34rem]/main:divide-x-0 @max-[34rem]/main:divide-y rounded-xl border border-line bg-surface">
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
        <div className="flex items-center gap-2 @max-[34rem]/main:flex-wrap">
          <label className="flex h-8 w-[14.5rem] @max-[34rem]/main:w-full items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted focus-within:border-accent">
            <Search className="size-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={p.searchPlaceholder} aria-label={p.searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-[#909096]" />
          </label>
          <PickSelect label={p.roleFilter.label} options={p.roleFilter.options} value={roleValue} defaultValue={defaultRoleValue} onValueChange={onRoleChange} className="w-[6.25rem]" />
          <Button size="sm" variant="ghost" leadingIcon={<Download />} className="ml-auto" onClick={p.onExport}>{p.exportLabel}</Button>
          <Button size="sm" leadingIcon={<UserPlus />} onClick={p.onInvite}>{p.inviteLabel}</Button>
        </div>
        <div className="overflow-hidden rounded-xl border border-line bg-surface @max-[40rem]/main:overflow-x-auto">
          <table className="w-full table-fixed text-left @max-[40rem]/main:min-w-[40rem] text-[0.875rem]">
            <thead>
              <tr className="h-[2.5625rem] border-b border-line text-[0.8125rem] font-normal text-muted">
                <th className="w-[3rem] pl-4"><span aria-hidden className="block size-4 rounded-[0.25rem] border border-line-strong" /><span className="sr-only">{t.select}</span></th>
                <th className="font-normal">{p.columns.name}</th>
                <th className="w-[8.375rem] font-normal">{p.columns.role}</th>
                <th className="w-[6.25rem] font-normal">{p.columns.plan}</th>
                <th className="w-[9.875rem] font-normal">{p.columns.usage}</th>
                <th className="w-[3.5rem]"><span className="sr-only">{t.actions}</span></th>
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
                        value={chosen[m.id] ?? m.plan}
                        onValueChange={(v) => {
                          setChosen({ ...chosen, [m.id]: v });
                          onPlanChange?.(m.id, v, m);
                        }}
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
                      <button type="button" aria-label={p.rowActionsLabel} onClick={() => onMemberAction?.(m.id, m)} className="rounded-md p-1 text-muted hover:bg-raised hover:text-fg"><MoreHorizontal className="size-4" /></button>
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
