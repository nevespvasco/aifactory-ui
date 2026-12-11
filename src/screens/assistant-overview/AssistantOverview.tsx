/**
 * Screen: assistant overview (brand mark, composer, shortcuts and a dashboard of activity, recent chats, usage,
 * generated files and monthly stats). Reuses: _shared/chat-screens, @/components/chat-composer.
 */
import type { ReactNode } from "react";
import { FileSpreadsheet, FileText, MessageSquare } from "lucide-react";
import { cn } from "@/lib/cn";
import { ChatComposer } from "@/components/chat-composer";
import { AssistantShell, PanelToggle, homeComposer, type AssistantShellProps, type HomeComposerText } from "../_shared/chat-screens";

export interface OverviewRow {
  id: string;
  label: string;
  /** Right-aligned meta (time ago, day). */
  meta: string;
}
export interface AssistantOverviewProps extends Omit<AssistantShellProps, "children" | "header" | "headerActions" | "aside"> {
  /** Wordmark next to the logo. */
  brandName: string;
  composer: HomeComposerText;
  activity: { title: string; /** Intensity 0-3 per cell, column-major, 7 rows. */ cells: number[]; summary: string; range: string };
  recent: { title: string; more: string; rows: OverviewRow[] };
  usage: { title: string; value: string; of: string; percent: number; resets: string };
  files: { title: string; more: string; rows: (OverviewRow & { kind: "doc" | "sheet" })[] };
  month: { title: string; stats: { label: string; value: string; delta: string; tone: "up" | "down" }[] };
}

function Card({ className, children, label }: { className?: string; children: ReactNode; label: string }) {
  return (
    <section aria-label={label} className={cn("rounded-xl border border-line bg-[#18181a] px-[0.9375rem] pb-3 pt-3", className)}>
      {children}
    </section>
  );
}
const head = "flex items-center justify-between text-[0.8125rem] font-medium text-fg";
const level = ["bg-[#1d2a4a]", "bg-[#26417a]", "bg-[#2f5bb5]", "bg-[#3b78e0]"];

function Mark() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      <rect x="2" y="2" width="9" height="9" rx="2" fill="#fff" />
      <rect x="13" y="2" width="9" height="9" rx="2" fill="#fff" opacity="0.55" />
      <rect x="2" y="13" width="9" height="9" rx="2" fill="#fff" opacity="0.55" />
      <rect x="13" y="13" width="9" height="9" rx="2" fill="#fff" />
    </svg>
  );
}

/** Assistant overview screen. */
export function AssistantOverview({ brandName, composer, activity, recent, usage, files, month, ...shell }: AssistantOverviewProps) {
  const cols = Math.ceil(activity.cells.length / 7);
  return (
    <AssistantShell {...shell} headerActions={<PanelToggle />} contentClassName="overflow-y-auto">
      <div className="flex min-h-full flex-col items-center px-6 pt-[12.25rem] @max-[48rem]/main:pt-16 @max-[48rem]/main:pb-6">
        <h1 className="flex items-center gap-2 text-[1.5rem] font-medium leading-9 text-fg">
          <Mark />
          {brandName}
        </h1>
        <ChatComposer {...homeComposer(composer, "mt-[1.375rem] max-w-[44.4375rem]")} />
        <div className="mt-[2.4375rem] w-full max-w-[58.3125rem]">
          <div className="flex gap-2.5 @max-[60rem]/main:flex-col">
            <Card label={activity.title} className="w-[28.875rem] @max-[60rem]/main:w-full">
              <div className={head}>{activity.title}</div>
              <div className="mt-2 grid gap-[0.1875rem]" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: "repeat(7, 7px)", gridAutoFlow: "column" }}>
                {activity.cells.map((c, i) => (
                  <span key={i} className={cn("rounded-[0.125rem]", level[c])} />
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[0.8125rem] text-muted">
                <span>{activity.summary}</span>
                <span>{activity.range}</span>
              </div>
            </Card>
            <Card label={recent.title} className="w-[28.875rem] @max-[60rem]/main:w-full">
              <div className={head}>
                {recent.title}
                <span className="font-normal text-muted">{recent.more}</span>
              </div>
              <ul className="mt-2.5 flex flex-col gap-1.5">
                {recent.rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 text-[0.8125rem] text-fg">
                    <MessageSquare className="size-3.5 text-muted" />
                    <span className="flex-1 truncate">{r.label}</span>
                    <span className="text-muted">{r.meta}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <div className="mt-2.5 flex gap-2.5 @max-[60rem]/main:flex-col">
            <Card label={usage.title} className="w-[14.0625rem] @max-[60rem]/main:w-full">
              <div className={head}>{usage.title}</div>
              <div className="mt-2.5 text-[1.375rem] font-medium leading-7 text-fg">
                {usage.value} <span className="text-[0.8125rem] font-normal text-muted">{usage.of}</span>
              </div>
              <div className="mt-1.5 h-1 rounded-full bg-raised">
                <div className="h-full rounded-full bg-info" style={{ width: `${usage.percent}%` }} />
              </div>
              <div className="mt-2 text-[0.8125rem] text-muted">{usage.resets}</div>
            </Card>
            <Card label={files.title} className="w-[29rem] @max-[60rem]/main:w-full">
              <div className={head}>
                {files.title}
                <span className="font-normal text-muted">{files.more}</span>
              </div>
              <ul className="mt-2.5 flex flex-col gap-1.5">
                {files.rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 text-[0.8125rem] text-fg">
                    {r.kind === "sheet" ? <FileSpreadsheet className="size-3.5 text-success" /> : <FileText className="size-3.5 text-info" />}
                    <span className="flex-1 truncate">{r.label}</span>
                    <span className="text-muted">{r.meta}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card label={month.title} className="w-[14.1875rem] @max-[60rem]/main:w-full">
              <div className={head}>{month.title}</div>
              <div className="mt-2.5 flex gap-4">
                {month.stats.map((s) => (
                  <div key={s.label}>
                    <div className="text-[0.8125rem] text-muted">{s.label}</div>
                    <div className="text-[1.375rem] font-medium leading-7 text-fg">
                      {s.value} <span className={cn("text-[0.8125rem] font-normal", s.tone === "up" ? "text-success" : "text-danger")}>{s.delta}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AssistantShell>
  );
}
