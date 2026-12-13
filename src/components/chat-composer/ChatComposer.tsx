import { useLayoutEffect, useRef, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { ArrowUp, Check, ChevronDown, Hand, Mic, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface ComposerMode {
  /** Mode value. */
  value: string;
  /** Visible label. */
  label: string;
  /** Optional hint shown in the menu. */
  description?: string;
}

export interface ComposerApp {
  /** Stable id. */
  id: string;
  /** Accessible name of the app. */
  label: string;
  /** Brand mark. */
  icon: ReactNode;
}

/** Every piece of UI text, so the composer can be translated. */
export interface ChatComposerLabels {
  /** Default textarea placeholder (when `placeholder` is not set). */
  placeholder: string;
  /** Accessible name of the textarea. */
  message: string;
  /** Accessible name of the whole composer. */
  composer: string;
  /** Accessible name of the "+" button. */
  addAttachment: string;
  /** Accessible name of the microphone button. */
  dictate: string;
  /** Accessible name of the send button. */
  sendMessage: string;
}

export interface ChatComposerProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onSubmit" | "placeholder" | "onChange"> {
  /** Message text (controlled). */
  value?: string;
  /** Initial text when uncontrolled. */
  defaultValue?: string;
  /** Fired on every edit. */
  onValueChange?: (value: string) => void;
  /** Fired on Enter or the send button with the trimmed text. */
  onSubmit?: (value: string) => void;
  /** Placeholder (default `labels.placeholder`). */
  placeholder?: string;
  /** Fired by the "+" button. */
  onAttach?: () => void;
  /** Label of the approval toggle. Hidden when omitted. */
  approvalLabel?: string;
  /** Shows the approval toggle as an icon only; `approvalLabel` stays as its accessible name (and tooltip). */
  approvalIconOnly?: boolean;
  /** `compact` uses a 64px textarea with 16px top padding; `default` is the 82px recording size. */
  size?: "default" | "compact";
  /** Overrides the textarea's minimum height, in px (the field still grows with its content up to 200px). */
  minHeight?: number;
  /** Optional row rendered inside the composer, above the textarea (context chips, attachments, a notice...). */
  header?: ReactNode;
  /** Approval toggle state (controlled). */
  approval?: boolean;
  /** Initial approval state. */
  defaultApproval?: boolean;
  /** Fired when the approval toggle flips. */
  onApprovalChange?: (on: boolean) => void;
  /** Mode menu options. */
  modes?: ComposerMode[];
  /** Selected mode (controlled). */
  mode?: string;
  /** Initial mode. */
  defaultMode?: string;
  /** Fired when the mode changes. */
  onModeChange?: (mode: string) => void;
  /** Fired by the microphone button. Hidden when omitted. */
  onVoice?: () => void;
  /** Footer: workspace action label. */
  workspaceLabel?: string;
  /** Footer: workspace icon. */
  workspaceIcon?: ReactNode;
  /** Footer: workspace action. */
  onWorkspace?: () => void;
  /** Footer: connect-apps label. */
  connectLabel?: string;
  /** Footer: app marks shown after the label. */
  apps?: ComposerApp[];
  /** Footer: connect-apps action. */
  onConnect?: () => void;
  /** Blocks all interaction. */
  disabled?: boolean;
  /** Shows a spinner in the send button and blocks sending. */
  sending?: boolean;
  /** Override any UI text. */
  labels?: Partial<ChatComposerLabels>;
}

const defaultLabels: ChatComposerLabels = {
  placeholder: "Start by typing...",
  message: "Message",
  composer: "Message composer",
  addAttachment: "Add",
  dictate: "Voice input",
  sendMessage: "Send message",
};

const tool =
  "inline-flex h-[34px] items-center gap-[7.5px] rounded-[9.5px] px-[9.5px] text-base text-white/50 transition-colors duration-[160ms] ease-[ease] hover:bg-white/4 hover:text-white/90 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[19.5px] [&_svg]:transition-none [&_path]:transition-none [&_svg]:shrink-0 [&_svg]:stroke-[1.5]";
const foot =
  "flex h-[31.5px] items-center rounded-[9.5px] pl-[8.5px] pr-2.5 text-[14.5px] leading-[18px] text-white/46 transition-colors duration-[160ms] ease-[ease] hover:bg-white/5 hover:text-white/90 disabled:pointer-events-none [&_svg]:transition-none [&_path]:transition-none [&_span]:transition-none";

/** Prompt composer with tool row, mode menu and a connected-apps footer. */
export function ChatComposer({
  value,
  defaultValue = "",
  onValueChange,
  onSubmit,
  placeholder: placeholderProp,
  onAttach,
  approvalLabel,
  approvalIconOnly,
  size = "default",
  minHeight,
  header,
  approval,
  defaultApproval = false,
  onApprovalChange,
  modes = [],
  mode,
  defaultMode,
  onModeChange,
  onVoice,
  workspaceLabel,
  workspaceIcon,
  onWorkspace,
  connectLabel,
  apps = [],
  onConnect,
  disabled,
  sending,
  labels: labelOverrides,
  className,
  ...rest
}: ChatComposerProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const placeholder = placeholderProp ?? t.placeholder;
  const [text, setText] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const [approvalOn, setApprovalOn] = useControllableState({ value: approval, defaultValue: defaultApproval, onChange: onApprovalChange });
  const [currentMode, setCurrentMode] = useControllableState<string | undefined>({ value: mode, defaultValue: defaultMode ?? modes[0]?.value, onChange: (m) => m !== undefined && onModeChange?.(m) });
  const ref = useRef<HTMLTextAreaElement>(null);
  const canSend = text.trim().length > 0 && !disabled && !sending;
  const hasFooter = workspaceLabel || connectLabel || apps.length > 0;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  const submit = () => {
    if (!canSend) return;
    onSubmit?.(text.trim());
    if (value === undefined) setText("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <section
      aria-label={t.composer}
      {...rest}
      className={cn(
        "w-full max-w-[42.5rem] rounded-[19.5px] bg-[#161618] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)]",
        disabled && "opacity-60",
        className,
      )}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.focus();
        }}
        className="flow-root cursor-text rounded-[19.5px] bg-[#1c1c1e] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.04)]"
      >
        {header}
        <textarea
          ref={ref}
          rows={1}
          value={text}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={t.message}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          style={minHeight !== undefined ? { minHeight } : undefined}
          className={cn(
            "mx-[17px] block w-[calc(100%-34px)] resize-none bg-transparent p-0 text-base leading-[22px] text-white outline-none placeholder:text-subtle disabled:cursor-not-allowed",
            size === "compact" ? "mt-4 min-h-[48px]" : "mt-[17px] min-h-[48.5px]",
          )}
        />
        <div className="flex flex-wrap items-center gap-[5px] px-3 pb-3 pt-[17px]">
          {onAttach && (
            <button type="button" aria-label={t.addAttachment} disabled={disabled} onClick={onAttach} className={cn(tool, "w-[34px] justify-center px-0")}>
              <Plus />
            </button>
          )}
          {approvalLabel && (
            <button
              type="button"
              aria-pressed={approvalOn}
              aria-label={approvalIconOnly ? approvalLabel : undefined}
              title={approvalIconOnly ? approvalLabel : undefined}
              disabled={disabled}
              onClick={() => setApprovalOn(!approvalOn)}
              className={cn(tool, "pr-3 text-white/46 [transition:background-color_0.2s_ease,color_0.16s_ease]", approvalIconOnly && "gap-0 px-[7.5px]", approvalOn && "bg-white/[0.07] text-white/90")}
            >
              <Hand />
              {!approvalIconOnly && approvalLabel}
            </button>
          )}
          <span className="flex-1" />
          {modes.length > 0 && (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger disabled={disabled} className={cn(tool, "group gap-[6.5px] pr-[9px] text-white/90 hover:text-white/90")}>
                {modes.find((m) => m.value === currentMode)?.label}
                <ChevronDown className="!size-[17px] text-white/50 transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=open]:rotate-180" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 min-w-[11.25rem] animate-pop-in rounded-lg border border-line bg-overlay p-1 shadow-overlay"
                >
                  <DropdownMenu.RadioGroup
                    value={currentMode}
                    onValueChange={setCurrentMode}
                  >
                    {modes.map((m) => (
                      <DropdownMenu.RadioItem
                        key={m.value}
                        value={m.value}
                        className="flex cursor-default select-none items-center gap-3 rounded-sm px-2 py-1.5 text-[0.875rem] text-fg-soft outline-none data-[highlighted]:bg-hover data-[highlighted]:text-fg"
                      >
                        <span className="flex-1">
                          {m.label}
                          {m.description && <span className="block text-[0.75rem] text-subtle">{m.description}</span>}
                        </span>
                        <DropdownMenu.ItemIndicator>
                          <Check className="size-3.5" />
                        </DropdownMenu.ItemIndicator>
                      </DropdownMenu.RadioItem>
                    ))}
                  </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          )}
          {onVoice && (
            <button type="button" aria-label={t.dictate} disabled={disabled} onClick={onVoice} className={cn(tool, "-ml-0.5 w-[34px] justify-center px-0")}>
              <Mic />
            </button>
          )}
          <button
            type="submit"
            aria-label={t.sendMessage}
            disabled={!canSend}
            className={cn(
              "ml-0.5 grid size-[34px] shrink-0 place-items-center rounded-[9.5px] transition-colors duration-[160ms] ease-[ease]",
              canSend ? "bg-solid text-solid-fg hover:bg-solid-hover" : "bg-[#2e2e30] text-[#6d6d6e]",
            )}
          >
            {sending ? (
              <span aria-hidden className="size-3.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />
            ) : (
              <ArrowUp className="size-[19.5px]" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </form>
      {hasFooter && (
        <div className="flex h-11 items-center justify-between pl-[7.5px] pr-[7px]">
          {workspaceLabel ? (
            <button type="button" disabled={disabled} onClick={onWorkspace} className={cn(foot, "gap-2 [&_svg]:size-[19.5px]")}>
              {workspaceIcon}
              {workspaceLabel}
            </button>
          ) : (
            <span />
          )}
          {(connectLabel || apps.length > 0) && (
            <button
              type="button"
              disabled={disabled}
              onClick={onConnect}
              aria-label={connectLabel || apps.map((a) => a.label).join(", ")}
              className={cn(foot, "gap-[7px]")}
            >
              {connectLabel && <span className="mr-[5px]">{connectLabel}</span>}
              {apps.map((a) => (
                <span key={a.id} title={a.label} className="grid size-4 place-items-center [&_svg]:size-4">
                  {a.icon}
                </span>
              ))}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
