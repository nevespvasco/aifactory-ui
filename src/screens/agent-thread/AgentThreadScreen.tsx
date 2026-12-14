/**
 * Screen: the orchestrator thread: messages, task cards, file chips, a parallel tool group and the composer.
 * Reuses: _shared/agent-app (AgentApp), @/components/{chat-composer,spinner,button}, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Check, CircleDashed, PanelRight, Square } from "lucide-react";
import { Button } from "@/components/button";
import { ChatComposer, type ChatComposerProps } from "@/components/chat-composer";
import { Spinner } from "@/components/spinner";
import { cn } from "@/lib/cn";
import { AgentApp, type AgentNavGroup } from "../_shared/agent-app";
import type { ScreenShell } from "../_layouts";

export interface ThreadTask {
  id: string;
  title: string;
  activity: string;
  progress: string;
}
export interface ThreadFile {
  id: string;
  name: string;
  icon: ReactNode;
}
export interface ThreadToolRow {
  id: string;
  label: string;
  icon: ReactNode;
  duration: string;
  state: "done" | "running";
}
export type ThreadItem =
  | { kind: "ran"; id: string; text: string }
  | { kind: "text"; id: string; text: string }
  | { kind: "tasks"; id: string; tasks: ThreadTask[] }
  | { kind: "user"; id: string; text: string }
  | { kind: "agent"; id: string; name: string; time: string }
  | { kind: "files"; id: string; files: ThreadFile[] }
  | { kind: "parallel"; id: string; title: string; rows: ThreadToolRow[] };

/** Fixed text of the screen (accessible names); English by default. */
export interface AgentThreadLabels {
  /** Accessible name of the panel toggle at the top right. */
  togglePanel: string;
}
const defaultLabels: AgentThreadLabels = { togglePanel: "Toggle panel" };

export interface AgentThreadScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. Nav item ids are the English labels. */
  shell?: ScreenShell;
  /** Translated fixed text. */
  labels?: Partial<AgentThreadLabels>;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  /** "9 running" / "5 need you" status pills at the top right. */
  running: string;
  needYou: string;
  items: ThreadItem[];
  open: string;
  stop: string;
  placeholder: string;
  approvalLabel: string;
  /** Called by the "Stop" button. */
  onStop?: () => void;
  /** Called with the task id (and the task) by a task card's "Open" button. */
  onOpenTask?: (id: string, task: ThreadTask) => void;
  /** Called when the panel toggle (top right) is pressed. */
  onTogglePanel?: () => void;
  /**
   * Props of the docked composer, merged last: the app sends messages with `onSubmit`, owns the text with
   * `value` / `onValueChange`, and can change `placeholder`, `labels`, `onAttach`, `onVoice`...
   */
  composer?: ChatComposerProps;
}

/** Thread screen. */
export function AgentThreadScreen({
  shell, labels, workspace, nav, activeNav, running, needYou, items, open, stop, placeholder, approvalLabel, onStop, onOpenTask, onTogglePanel, composer, ...rest
}: AgentThreadScreenProps) {
  const t = { ...defaultLabels, ...labels };
  return (
    <AgentApp
      {...rest}
      shell={shell}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      header={<span />}
      headerActions={
        <>
          <span className="flex items-center gap-1.5 text-[0.8125rem] text-muted"><span className="size-1.5 rounded-full bg-info" /><b className="font-normal text-fg">{running.split(" ")[0]}</b>{running.split(" ").slice(1).join(" ")}</span>
          <span className="mx-1 text-[#909096] light:text-[#68686e]">·</span>
          <span className="flex items-center gap-1.5 text-[0.8125rem] text-muted"><span className="size-1.5 rounded-full bg-warning" /><b className="font-normal text-fg">{needYou.split(" ")[0]}</b>{needYou.split(" ").slice(1).join(" ")}</span>
          <button type="button" aria-label={t.togglePanel} onClick={onTogglePanel} className="ml-3 inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><PanelRight className="size-[1.125rem] stroke-[1.5]" /></button>
        </>
      }
      contentClassName="overflow-hidden"
    >
      <div className="flex h-full flex-col">
        <div className="mx-auto flex min-h-0 w-full max-w-[45.0625rem] flex-1 flex-col justify-end gap-4 @max-[48rem]/main:px-4 overflow-hidden pb-3 text-[0.9375rem] leading-[1.6875rem] text-fg" role="log" aria-live="polite">
          {items.map((it) => {
            switch (it.kind) {
              case "ran":
                return <div key={it.id} className="flex items-center gap-2 text-[0.8125rem] leading-5 text-muted"><Check className="size-3.5" />{it.text}</div>;
              case "text":
                return <p key={it.id}>{it.text}</p>;
              case "user":
                return <div key={it.id} className="ml-auto max-w-[35rem] rounded-xl bg-surface px-4 py-2.5">{it.text}</div>;
              case "agent":
                return <div key={it.id} className="mt-1 flex items-center gap-2 text-[0.875rem] leading-5"><span className="inline-block size-3.5 rounded-[0.1875rem] bg-[#8a7ad6]/60" /><span className="font-medium">{it.name}</span><span className="text-muted">{it.time}</span></div>;
              case "tasks":
                return (
                  <div key={it.id} className="flex flex-col gap-2">
                    {it.tasks.map((task) => (
                      <div key={task.id} className="flex h-[3.25rem] items-center gap-3 rounded-xl border border-line bg-surface px-3.5">
                        <CircleDashed className="size-4 text-warning" />
                        <div className="min-w-0 flex-1"><div className="text-[0.875rem] font-medium leading-5">{task.title}</div><div className="text-[0.8125rem] leading-5 text-muted">{task.activity}</div></div>
                        <span className="text-[0.8125rem] text-muted">{task.progress}</span>
                        <Button size="sm" variant="ghost" onClick={() => onOpenTask?.(task.id, task)}>{open}</Button>
                      </div>
                    ))}
                  </div>
                );
              case "files":
                return (
                  <div key={it.id} className="flex gap-2">
                    {it.files.map((f) => <span key={f.id} className="inline-flex h-6 items-center gap-1.5 rounded-md border border-line px-2 text-[0.8125rem] [&_svg]:size-3">{f.icon}{f.name}</span>)}
                  </div>
                );
              case "parallel":
                return (
                  <div key={it.id}>
                    <div className="flex items-center gap-2 text-[0.8125rem] leading-5 text-muted"><Spinner size={12} label="" />{it.title}</div>
                    <ul className="mt-2 flex flex-col gap-2.5">
                      {it.rows.map((r) => (
                        <li key={r.id} className="flex items-center gap-2 pl-0.5 text-[0.875rem] leading-5 [&_svg]:size-3.5">
                          {r.state === "done" ? <Check className="text-muted" /> : <Spinner size={12} label="" />}
                          <span className="ml-1 text-muted">{r.icon}</span>
                          <span className="flex-1">{r.label}</span>
                          <span className="text-[0.8125rem] tabular-nums text-muted">{r.duration}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
            }
          })}
          <div className="mt-4 flex justify-end"><Button size="sm" variant="secondary" leadingIcon={<Square className="!size-3 fill-current" />} onClick={onStop}>{stop}</Button></div>
        </div>
        <div className="mx-auto w-full max-w-[45.0625rem] shrink-0 pb-3 @max-[48rem]/main:px-3">
          <ChatComposer placeholder={placeholder} approvalLabel={approvalLabel} onAttach={() => {}} onVoice={() => {}} minHeight={76} {...composer} className={cn("max-w-none", composer?.className)} />
        </div>
      </div>
    </AgentApp>
  );
}
