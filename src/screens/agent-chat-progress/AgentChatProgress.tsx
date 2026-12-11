/**
 * Screen: agent chat with tool calls and a progress panel (progress steps, outputs, resources used).
 * Reuses: _shared/{chat-screens (AssistantShell), chat-aside}, @/components/tool-call-card (ToolCallCard), lucide-react.
 */
import type { ReactNode } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { ToolCallCard, type ToolCall } from "@/components/tool-call-card";
import type { ChatComposerProps } from "@/components/chat-composer";
import type { AssistantShellProps } from "../_shared/chat-screens";
import { BareAssistantShell } from "../_shared/chat-shell-bare";
import { AsideFrame, ThreadColumn, UserMessage } from "../_shared/chat-aside";

export type AgentChatProgressThreadItem =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "tool"; call: ToolCall }
  | { id: string; kind: "text"; text: string }
  | { id: string; kind: "list"; title: string; items: string[] };

export interface OutputFile { id: string; name: string; meta: string; icon: ReactNode; /** meta under the name instead of right. */ stacked?: boolean }
export interface UsedRow { id: string; label: string; icon: ReactNode; value?: string; icons?: ReactNode[] }
/** Fixed words of the screen (accessible names); English by default. */
export interface AgentChatProgressLabels {
  /** Accessible name of the progress panel's close button. */
  closePanel: string;
}
const defaultLabels: AgentChatProgressLabels = { closePanel: "Close panel" };

export interface AgentChatProgressProps extends Omit<AssistantShellProps, "children" | "header" | "headerActions" | "aside" | "asideWidth"> {
  thread: AgentChatProgressThreadItem[];
  /** The docked composer: pass `onSubmit`, `value` / `onValueChange`, `onModeChange`... to let the app send a message. */
  composer: ChatComposerProps;
  stepsPanel: { title: string; earlier: string; steps: { id: string; label: string; done?: boolean }[] };
  outputs: { title: string; preview: { title: string; body: string }; files: OutputFile[] };
  used: { title: string; rows: UsedRow[] };
  /** Called by the close button of the progress panel. */
  onClose?: () => void;
  /** Translated fixed words (accessible names). */
  labels?: Partial<AgentChatProgressLabels>;
}

const head = "flex items-center gap-1.5 text-[0.9375rem] font-medium text-fg [&_svg]:size-3.5 [&_svg]:text-muted";

/** Agent chat + progress panel screen. */
export function AgentChatProgress({ thread, composer, stepsPanel, outputs, used, onClose, labels, ...shell }: AgentChatProgressProps) {
  const t = { ...defaultLabels, ...labels };
  return (
    <BareAssistantShell
      {...shell}
      asideWidth={316}
      aside={
        <AsideFrame bodyClassName="px-4 pt-3">
          <div className="flex items-start justify-between">
            <h2 className={head}>
              {stepsPanel.title}
              <ChevronDown />
            </h2>
            <button type="button" aria-label={t.closePanel} onClick={onClose} className="inline-flex size-6 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
              <X className="size-4" />
            </button>
          </div>
          <ol className="mt-2 flex flex-col gap-2 text-[0.875rem] leading-5 text-muted">
            <li className="ml-[0.3125rem] border-l border-dashed border-line-strong pl-5">{stepsPanel.earlier}</li>
            {stepsPanel.steps.map((s) => (
              <li key={s.id} className="flex gap-3">
                {s.done ? (
                  <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-muted text-[#18181a]"><Check className="size-2.5" strokeWidth={3} /></span>
                ) : (
                  <span className="ml-[0.3125rem] w-[0.6875rem] shrink-0 self-stretch border-l border-dashed border-line-strong" />
                )}
                {s.label}
              </li>
            ))}
          </ol>
          <hr className="my-4 border-line" />
          <h2 className={head}>{outputs.title}<ChevronDown /></h2>
          <div className="mt-3 rounded-xl border border-line bg-[#18181a] p-4">
            <p className="font-serif text-[0.9375rem] text-fg">{outputs.preview.title}</p>
            <p className="mt-2 text-[0.75rem] leading-[1.0625rem] text-muted">{outputs.preview.body}</p>
            <div className="mt-3 flex flex-col gap-1.5">
              {[100, 85, 66].map((w) => (
                <span key={w} className="h-[0.1875rem] rounded-full bg-raised" style={{ width: `${w}%` }} />
              ))}
            </div>
          </div>
          <ul className="mt-3 flex flex-col gap-3">
            {outputs.files.map((f) => (
              <li key={f.id} className="flex items-center gap-3 text-[0.875rem] leading-5 text-fg [&_svg]:size-4">
                {f.icon}
                {f.stacked ? (
                  <span className="min-w-0"><span className="block truncate">{f.name}</span><span className="block text-[0.75rem] leading-4 text-muted">{f.meta}</span></span>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate">{f.name}</span>
                    <span className="text-[0.8125rem] text-muted">{f.meta}</span>
                  </>
                )}
              </li>
            ))}
          </ul>
          <hr className="my-4 border-line" />
          <h2 className={head}>{used.title}<ChevronDown /></h2>
          <ul className="mt-3 flex flex-col gap-3.5">
            {used.rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 text-[0.875rem] leading-5 text-muted [&>svg]:size-4 [&>svg]:stroke-[1.5]">
                {r.icon}
                <span className="flex-1">{r.label}</span>
                {r.icons ? <span className="flex gap-1.5 text-[0.875rem] [&_svg]:size-4">{r.icons}</span> : <span className="text-[0.8125rem]">{r.value}</span>}
              </li>
            ))}
          </ul>
        </AsideFrame>
      }
    >
      <ThreadColumn composer={composer} topPad={60} width={720} className="[&>div]:max-w-full [&>div>div]:max-w-full @max-[46rem]/main:[&>div]:px-4 @max-[46rem]/main:[&>div>div]:px-4 @max-[22rem]/main:[&_form>div.pb-3]:flex-wrap">
        {thread.map((t, i) => {
          const prev = thread[i - 1]?.kind;
          const gap = i === 0 ? "" : t.kind === "user" ? "mt-5" : t.kind === "tool" && prev === "user" ? "mt-[1.3125rem]" : "mt-[0.8125rem]";
          if (t.kind === "user") return <div key={t.id} className={cn(gap, "[&>div]:w-fit [&>div]:max-w-[35.9375rem]")}><UserMessage>{t.text}</UserMessage></div>;
          if (t.kind === "tool") return <ToolCallCard key={t.id} call={t.call} className={cn(gap, "min-h-[2.9375rem] border-0 bg-surface shadow-none @max-[24rem]/main:[&>button>span:nth-child(2)]:min-w-0 @max-[24rem]/main:[&>button>span:nth-child(2)]:shrink @max-[24rem]/main:[&>button>span:nth-child(2)]:truncate")} />;
          if (t.kind === "text") return <p key={t.id} className={cn(gap, "text-[0.925rem]")}>{t.text}</p>;
          return (
            <div key={t.id} className={cn(gap, "text-[0.925rem]")}>
              <p className="font-medium">{t.title}</p>
              <ul className="mt-1 list-disc pl-6 marker:text-fg [&_li]:mb-1">
                {t.items.map((x) => <li key={x} className="pl-1">{x}</li>)}
              </ul>
            </div>
          );
        })}
      </ThreadColumn>
    </BareAssistantShell>
  );
}
