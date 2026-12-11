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
  /** Default textarea placeholder and its accessible name (when `placeholder` is not set). */
  placeholder: string;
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
  addAttachment: "Add attachment",
  dictate: "Dictate",
  sendMessage: "Send message",
};

const tool =
  "inline-flex h-8 items-center gap-2 rounded-md px-1.5 text-[0.9375rem] text-muted transition-[background-color,color,transform] duration-150 ease-out-quint hover:bg-white/[0.05] hover:text-fg active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[1.125rem] [&_svg]:shrink-0 [&_svg]:stroke-[1.5]";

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
    <div
      {...rest}
      className={cn(
        "w-full max-w-[42.5rem] rounded-[1.1875rem] border border-line bg-[#18181a] shadow-card",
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
        className="-m-px cursor-text rounded-[1.1875rem] border border-line bg-[#1c1c1e] transition-[border-color] duration-150 focus-within:border-line-strong"
      >
        {header}
        <textarea
          ref={ref}
          rows={1}
          value={text}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          style={minHeight !== undefined ? { minHeight } : undefined}
          className={cn(
            "block w-full resize-none bg-transparent px-[1.0625rem] pb-2 text-[0.984375rem] leading-[1.375rem] text-fg outline-none placeholder:text-subtle disabled:cursor-not-allowed",
            size === "compact" ? "min-h-[4rem] pt-4" : "min-h-[5.125rem] pt-[1.1875rem]",
          )}
        />
        <div className="flex flex-wrap items-center gap-2 pb-3 pl-3 pr-3">
          {onAttach && (
            <button type="button" aria-label={t.addAttachment} disabled={disabled} onClick={onAttach} className={cn(tool, "w-8 justify-center px-0")}>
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
              className={cn(tool, "pr-2.5", approvalIconOnly && "gap-0", approvalOn && "bg-white/[0.07] text-fg")}
            >
              <Hand />
              {!approvalIconOnly && approvalLabel}
            </button>
          )}
          <span className="flex-1" />
          {modes.length > 0 && (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger disabled={disabled} className={cn(tool, "group gap-1.5 pl-2 font-normal text-fg")}>
                {modes.find((m) => m.value === currentMode)?.label}
                <ChevronDown className="!size-4 text-muted transition-transform duration-200 ease-out-quint group-data-[state=open]:rotate-180" />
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
            <button type="button" aria-label={t.dictate} disabled={disabled} onClick={onVoice} className={cn(tool, "w-8 justify-center px-0")}>
              <Mic />
            </button>
          )}
          <button
            type="submit"
            aria-label={t.sendMessage}
            disabled={!canSend}
            className={cn(
              "ml-1 grid size-[2.125rem] shrink-0 place-items-center rounded-[0.625rem] transition-[background-color,color,transform] duration-200 ease-out-quint active:scale-[0.94]",
              canSend ? "bg-solid text-solid-fg hover:bg-solid-hover" : "bg-[#2a2a2c] text-subtle",
            )}
          >
            {sending ? (
              <span aria-hidden className="size-3.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />
            ) : (
              <ArrowUp className="size-[1.125rem]" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </form>
      {hasFooter && (
        <div className="flex h-[2.625rem] items-center justify-between pl-[0.375rem] pr-[0.4375rem]">
          {workspaceLabel ? (
            <button
              type="button"
              disabled={disabled}
              onClick={onWorkspace}
              className="flex h-7 items-center gap-2.5 rounded-md px-2 text-[0.84375rem] text-muted transition-colors duration-150 hover:bg-white/[0.05] hover:text-fg disabled:pointer-events-none [&_svg]:size-[1.125rem]"
            >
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
              aria-label={[connectLabel, apps.map((a) => a.label).join(", ")].filter(Boolean).join(": ")}
              className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.84375rem] text-muted transition-colors duration-150 hover:bg-white/[0.05] hover:text-fg disabled:pointer-events-none"
            >
              {connectLabel && <span className="mr-1.5">{connectLabel}</span>}
              {apps.map((a) => (
                <span key={a.id} title={a.label} className="grid size-4 place-items-center [&_svg]:size-4">
                  {a.icon}
                </span>
              ))}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
