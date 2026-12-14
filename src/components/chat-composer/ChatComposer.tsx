import { useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { ArrowUp, Check, ChevronDown, Hand, Mic, Plus, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface ComposerMode {
  /** Mode value. */
  value: string;
  /** Visible label. */
  label: string;
  /** Optional hint shown in the menu. */
  description?: string;
  /** Optional mark shown before the label in the menu. */
  icon?: ReactNode;
}

export interface ComposerApp {
  /** Stable id. */
  id: string;
  /** Accessible name of the app. */
  label: string;
  /** Brand mark. */
  icon: ReactNode;
}

/** A row of the "+" menu, the folder list or the approval menu. */
export interface ComposerMenuItem {
  /** Stable id (the value reported on select). */
  id: string;
  /** Visible label. */
  label: string;
  /** Muted hint after the label. */
  description?: string;
  /** Leading icon. */
  icon?: ReactNode;
  /** "+" menu only: heading of the section the item goes in (items without one go in the first, headed `labels.addHeading`). */
  group?: string;
}

export interface ComposerApprovalOption {
  /** Option value. */
  value: string;
  /** Visible label (also the trigger's label when selected). */
  label: string;
  /** Hint under the label. */
  description?: string;
  /** Leading icon (also the trigger's icon when selected). */
  icon?: ReactNode;
  /** `danger` paints the label and icon red. */
  tone?: "default" | "danger";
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
  /** Accessible name of the "+" menu. */
  addMenu: string;
  /** Heading of the "+" menu. */
  addHeading: string;
  /** Accessible name of the mode menu. */
  modeMenu: string;
  /** Heading of the approval menu. */
  approvalMenu: string;
  /** Link in the approval menu header. */
  learnMore: string;
  /** Heading of the apps menu. */
  appsHeading: string;
  /** Accessible name of the discard button while recording. */
  discardRecording: string;
  /** Accessible name of the accept button while recording. */
  useRecording: string;
  /** Announced when recording starts. */
  recordingStatus: string;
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
  /** Items of the menu the "+" button opens (the button only fires `onAttach` when omitted). */
  addMenu?: ComposerMenuItem[];
  /** Fired with the id of the "+" menu item picked. */
  onAddSelect?: (id: string) => void;
  /** Label of the approval toggle. Hidden when omitted (unless `approvalOptions` is set). */
  approvalLabel?: string;
  /** Shows the approval toggle as an icon only; `approvalLabel` stays as its accessible name (and tooltip). */
  approvalIconOnly?: boolean;
  /** `compact` uses a 64px textarea with 16px top padding; `default` is the 82px recording size; `small` is the whole composer at 82% (13px text, 28px buttons). */
  size?: "default" | "compact" | "small";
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
  /** Turns the approval toggle into a menu of these options. */
  approvalOptions?: ComposerApprovalOption[];
  /** Selected approval option (controlled). */
  approvalMode?: string;
  /** Initial approval option. */
  defaultApprovalMode?: string;
  /** Fired when an approval option is picked. */
  onApprovalModeChange?: (mode: string) => void;
  /** Shows "Learn more" in the approval menu header and fires on it. */
  onLearnMore?: () => void;
  /** Mode menu options. */
  modes?: ComposerMode[];
  /** Selected mode (controlled). */
  mode?: string;
  /** Initial mode. */
  defaultMode?: string;
  /** Fired when the mode changes. */
  onModeChange?: (mode: string) => void;
  /** Fired by the microphone button. Hidden when omitted (unless `recordable`). */
  onVoice?: () => void;
  /** The microphone button opens an in-place recording bar (waveform, discard, use). */
  recordable?: boolean;
  /** Recording state (controlled). */
  recording?: boolean;
  /** Initial recording state. */
  defaultRecording?: boolean;
  /** Fired when recording starts or stops. */
  onRecordingChange?: (recording: boolean) => void;
  /** Live transcript shown in the field while recording. */
  transcript?: string;
  /** Input levels 0–1 drawn by the waveform, most recent last. */
  levels?: number[];
  /** Fired by the accept button with the transcript (which is also appended to the text). */
  onRecordingUse?: (transcript: string) => void;
  /** Fired by the discard button or Escape. */
  onRecordingDiscard?: () => void;
  /** Footer: workspace action label. */
  workspaceLabel?: string;
  /** Footer: workspace icon. */
  workspaceIcon?: ReactNode;
  /** Footer: workspace action. */
  onWorkspace?: () => void;
  /** Footer: folders the workspace button lists (it only fires `onWorkspace` when omitted). */
  folders?: ComposerMenuItem[];
  /** Selected folder id (controlled). */
  folder?: string;
  /** Initial folder id. */
  defaultFolder?: string;
  /** Fired when a folder is picked. */
  onFolderChange?: (id: string) => void;
  /** Footer: connect-apps label. */
  connectLabel?: string;
  /** Footer: app marks shown after the label. */
  apps?: ComposerApp[];
  /** Footer: connect-apps action. */
  onConnect?: () => void;
  /** The connect-apps button opens a list of `apps`. */
  appsMenu?: boolean;
  /** Fired with the id of the app picked in the apps list. */
  onAppSelect?: (id: string) => void;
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
  addMenu: "Add to the chat",
  addHeading: "Add",
  modeMenu: "Select a model",
  approvalMenu: "How should actions be approved?",
  learnMore: "Learn more",
  appsHeading: "Apps",
  discardRecording: "Discard recording",
  useRecording: "Use recording",
  recordingStatus: "Recording. Press Escape to discard.",
};

const SMALL = 0.8233;
const BARS = 16;

const tool =
  "inline-flex h-[34px] items-center gap-[7.5px] rounded-[9.5px] px-[9.5px] text-[15.79px] text-white/50 transition-colors duration-[160ms] ease-[ease] hover:bg-white/4 hover:text-white/90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40 disabled:pointer-events-none disabled:opacity-45 data-[state=open]:bg-white/4 data-[state=open]:text-white/90 [&_svg]:size-[19.5px] [&_svg]:shrink-0 [&_svg]:stroke-[1.5]";
const foot =
  "flex h-[31.5px] items-center rounded-[9.5px] pl-[8.5px] pr-2.5 text-[14.57px] leading-[18px] text-white/50 light:text-black/60 transition-colors duration-[160ms] ease-[ease] hover:bg-white/5 hover:text-white/90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40 disabled:pointer-events-none data-[state=open]:bg-white/5 data-[state=open]:text-white/90";
const pop =
  "z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto overscroll-contain bg-surface outline-none [transition:clip-path_0.38s_cubic-bezier(0.32,0.72,0,1)]";
const listPop = cn(
  pop,
  "rounded-[12px] p-[4.86px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] [clip-path:inset(-40px_round_10px)] starting:[clip-path:inset(0px)]",
);
const fadeIn = "[transition:opacity_0.22s_ease-out_0.1s] starting:opacity-0";
const row =
  "flex cursor-default select-none items-center rounded-[9.5px] px-[9.5px] text-[15.79px] leading-[19.5px] text-white/90 outline-none transition-colors duration-[160ms] ease-[ease] data-[highlighted]:bg-white/5 data-[state=checked]:text-white [&_svg]:size-[19.5px] [&_svg]:shrink-0";
const heading = "flex h-[29.15px] items-start px-[9.5px] pt-[7.5px] text-[14.57px] leading-[18px] text-white/50 light:text-black/60";

type MenuName = "add" | "approval" | "mode" | "folder" | "apps";

function RowIcon({ icon, show, className }: { icon?: ReactNode; show: boolean; className?: string }) {
  if (!show) return null;
  return <span className={cn("mr-3 grid size-[19.5px] shrink-0 place-items-center text-white/50 [&_svg]:stroke-[1.5]", className)}>{icon}</span>;
}

function Tick() {
  return (
    <DropdownMenu.ItemIndicator className="ml-auto grid shrink-0 place-items-center pl-3 text-white/90">
      <Check strokeWidth={1.5} />
    </DropdownMenu.ItemIndicator>
  );
}

/** Prompt composer with tool row, mode menu and a connected-apps footer. */
export function ChatComposer({
  value,
  defaultValue = "",
  onValueChange,
  onSubmit,
  placeholder: placeholderProp,
  onAttach,
  addMenu = [],
  onAddSelect,
  approvalLabel,
  approvalIconOnly,
  size = "default",
  minHeight,
  header,
  approval,
  defaultApproval = false,
  onApprovalChange,
  approvalOptions = [],
  approvalMode,
  defaultApprovalMode,
  onApprovalModeChange,
  onLearnMore,
  modes = [],
  mode,
  defaultMode,
  onModeChange,
  onVoice,
  recordable,
  recording,
  defaultRecording = false,
  onRecordingChange,
  transcript = "",
  levels = [],
  onRecordingUse,
  onRecordingDiscard,
  workspaceLabel,
  workspaceIcon,
  onWorkspace,
  folders = [],
  folder,
  defaultFolder,
  onFolderChange,
  connectLabel,
  apps = [],
  onConnect,
  appsMenu,
  onAppSelect,
  disabled,
  sending,
  labels: labelOverrides,
  className,
  onKeyDown: onSectionKeyDown,
  ...rest
}: ChatComposerProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const placeholder = placeholderProp ?? t.placeholder;
  const [text, setText] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const [approvalOn, setApprovalOn] = useControllableState({ value: approval, defaultValue: defaultApproval, onChange: onApprovalChange });
  const [currentMode, setCurrentMode] = useControllableState<string | undefined>({ value: mode, defaultValue: defaultMode ?? modes[0]?.value, onChange: (m) => m !== undefined && onModeChange?.(m) });
  const [currentApproval, setCurrentApproval] = useControllableState<string | undefined>({
    value: approvalMode,
    defaultValue: defaultApprovalMode ?? approvalOptions[0]?.value,
    onChange: (m) => m !== undefined && onApprovalModeChange?.(m),
  });
  const [currentFolder, setCurrentFolder] = useControllableState<string | undefined>({ value: folder, defaultValue: defaultFolder, onChange: (f) => f !== undefined && onFolderChange?.(f) });
  const [isRecording, setRecording] = useControllableState({ value: recording, defaultValue: defaultRecording, onChange: onRecordingChange });
  const [menu, setMenu] = useState<MenuName | null>(null);
  const openRef = useRef<MenuName | null>(null);
  const [place, setPlace] = useState({ avoid: false, addSide: 0, addAlign: 0, addWidth: 0 });
  const ref = useRef<HTMLTextAreaElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const micRef = useRef<HTMLButtonElement>(null);
  const discardRef = useRef<HTMLButtonElement>(null);
  const triggers = useRef<Partial<Record<MenuName, HTMLElement | null>>>({});
  const canSend = text.trim().length > 0 && !disabled && !sending;
  const hasFooter = workspaceLabel || connectLabel || apps.length > 0;
  const z = size === "small" ? SMALL : 1;
  const zoomed = size === "small" && "[zoom:0.8233]";
  const recordingOn = !!recordable && isRecording;
  const approvalMenu = approvalOptions.length > 0;
  const selectedApproval = approvalOptions.find((o) => o.value === currentApproval);
  const approvalText = selectedApproval?.label ?? approvalLabel;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    const floor = el.getBoundingClientRect().height / z;
    const content = el.scrollHeight;
    el.style.height = `${content <= Math.ceil(floor) ? floor : Math.min(content, 200)}px`;
  }, [text, z]);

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

  /** Opens one menu at a time; menus sit above their trigger unless there is too little room there. */
  const openMenu = (name: MenuName, open: boolean, trigger: HTMLElement | null) => {
    if (open && trigger) {
      const r = trigger.getBoundingClientRect();
      const s = sectionRef.current?.getBoundingClientRect() ?? r;
      const w = { add: 0, approval: 568.5, mode: 315.5, folder: 315.5, apps: 315.5 }[name] * z;
      const cramped = name === "mode" || name === "apps" ? r.right - w < 9.5 : r.left + w > window.innerWidth - 9.5;
      setPlace({ avoid: (name === "add" ? s.top : r.top) < 170 || cramped, addSide: r.top - s.top + 7.5, addAlign: s.left - r.left, addWidth: s.width / z });
    }
    if (open) openRef.current = name;
    else if (openRef.current === name) openRef.current = null;
    setMenu((m) => (open ? name : m === name ? null : m));
  };
  const menuProps = (name: MenuName) => ({ open: menu === name, onOpenChange: (o: boolean) => openMenu(name, o, triggers.current[name] ?? null), modal: false });
  const contentProps = {
    side: "top" as const,
    sideOffset: 0,
    collisionPadding: 9.5,
    avoidCollisions: place.avoid,
    onCloseAutoFocus: (e: Event) => {
      if (openRef.current) e.preventDefault();
    },
  };

  const startRecording = () => {
    onVoice?.();
    if (!recordable) return;
    setRecording(true);
    requestAnimationFrame(() => discardRef.current?.focus());
  };
  const stopRecording = (use: boolean) => {
    setRecording(false);
    if (use) {
      onRecordingUse?.(transcript);
      if (transcript.trim()) setText((prev) => (prev.trim() ? `${prev.replace(/\s+$/, "")} ${transcript.trim()}` : transcript.trim()));
      requestAnimationFrame(() => ref.current?.focus());
    } else {
      onRecordingDiscard?.();
      requestAnimationFrame(() => micRef.current?.focus());
    }
  };

  const addButton = (onAttach || addMenu.length > 0) && (
    <button
      ref={(el) => {
        triggers.current.add = el;
      }}
      type="button"
      aria-label={t.addAttachment}
      disabled={disabled}
      onClick={onAttach}
      className={cn(tool, "w-[34px] justify-center px-0")}
    >
      <Plus />
    </button>
  );

  const approvalButton = (approvalLabel || approvalMenu) && (
    <button
      ref={(el) => {
        triggers.current.approval = el;
      }}
      type="button"
      aria-pressed={approvalMenu ? undefined : approvalOn}
      aria-label={approvalIconOnly ? approvalText : undefined}
      title={approvalIconOnly ? approvalText : undefined}
      disabled={disabled}
      onClick={approvalMenu ? undefined : () => setApprovalOn(!approvalOn)}
      className={cn(
        tool,
        "pr-3 text-white/50 light:text-black/60 [transition:background-color_0.2s_ease,color_0.16s_ease] [&>span>svg]:text-white/50",
        approvalIconOnly && "gap-0 px-[7.5px]",
        !approvalMenu && approvalOn && "bg-white/[0.07] text-white/90",
        selectedApproval?.tone === "danger" && "text-[#ff8a7a] hover:text-[#ff8a7a] data-[state=open]:text-[#ff8a7a] light:text-[#d4422f] light:hover:text-[#d4422f] light:data-[state=open]:text-[#d4422f] [&>span>svg]:text-[#ff8a7a] light:[&>span>svg]:text-[#d4422f]",
      )}
    >
      <span className="inline-flex items-center gap-[7.5px]">
        {selectedApproval?.icon ?? <Hand />}
        {!approvalIconOnly && <span>{approvalText}</span>}
      </span>
    </button>
  );

  const modeButton = modes.length > 0 && (
    <button
      ref={(el) => {
        triggers.current.mode = el;
      }}
      type="button"
      disabled={disabled}
      className={cn(tool, "group gap-[6.5px] pr-[8.5px] text-white/90 hover:text-white/90")}
    >
      <span>{modes.find((m) => m.value === currentMode)?.label}</span>
      <ChevronDown className="!size-[17px] text-white/50 [transition:transform_0.22s_cubic-bezier(0.22,1,0.36,1)] group-data-[state=open]:[transform:rotate(180deg)]" />
    </button>
  );

  const folderButton = workspaceLabel && (
    <button
      ref={(el) => {
        triggers.current.folder = el;
      }}
      type="button"
      disabled={disabled}
      onClick={onWorkspace}
      className={cn(foot, "gap-2 [&_svg]:size-[19.5px]")}
    >
      {workspaceIcon && <span className="grid size-[19.5px] shrink-0 place-items-center">{workspaceIcon}</span>}
      <span>{folders.find((f) => f.id === currentFolder)?.label ?? workspaceLabel}</span>
    </button>
  );

  const connectButton = (connectLabel || apps.length > 0) && (
    <button
      ref={(el) => {
        triggers.current.apps = el;
      }}
      type="button"
      disabled={disabled}
      onClick={onConnect}
      aria-label={connectLabel || apps.map((a) => a.label).join(", ")}
      className={cn(foot, "pr-[9.5px]")}
    >
      {connectLabel}
      {apps.length > 0 && (
        <span className={cn("flex items-center gap-[7px]", connectLabel && "ml-3")}>
          {apps.map((a) => (
            <span key={a.id} title={a.label} className="grid size-4 place-items-center [&_svg]:size-4">
              {a.icon}
            </span>
          ))}
        </span>
      )}
    </button>
  );

  const withMenu = (name: MenuName, on: boolean, trigger: ReactNode, content: ReactNode) =>
    on ? (
      <DropdownMenu.Root {...menuProps(name)}>
        <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
        <DropdownMenu.Portal>{content}</DropdownMenu.Portal>
      </DropdownMenu.Root>
    ) : (
      trigger
    );

  const addHasIcons = addMenu.some((i) => i.icon);
  const addGroups = [...new Set(addMenu.map((i) => i.group ?? t.addHeading))];
  const addContent = (
    <DropdownMenu.Content
      {...contentProps}
      align="start"
      sideOffset={place.addSide}
      alignOffset={place.addAlign}
      aria-label={t.addMenu}
      style={{ width: place.addWidth || undefined }}
      className={cn(pop, "rounded-[19.5px] p-[4.86px] ring-card [clip-path:inset(-2px_round_16px)] starting:[clip-path:inset(0px)]", zoomed)}
    >
      {addGroups.map((g) => (
        <DropdownMenu.Group key={g} aria-label={g} className={fadeIn}>
          <DropdownMenu.Label className={heading}>{g}</DropdownMenu.Label>
          {addMenu
            .filter((i) => (i.group ?? t.addHeading) === g)
            .map((i) => (
              <DropdownMenu.Item key={i.id} onSelect={() => onAddSelect?.(i.id)} className={cn(row, "h-[38.86px] leading-[24.5px]")}>
                <RowIcon icon={i.icon} show={addHasIcons} />
                <span className="shrink-0">{i.label}</span>
                {i.description && <span className="ml-[9.5px] min-w-0 truncate text-white/50 light:text-black/60">{i.description}</span>}
              </DropdownMenu.Item>
            ))}
        </DropdownMenu.Group>
      ))}
    </DropdownMenu.Content>
  );

  const approvalHasIcons = approvalOptions.some((o) => o.icon);
  const approvalContent = (
    <DropdownMenu.Content {...contentProps} align="start" aria-label={t.approvalMenu} className={cn(listPop, "w-[568.5px] max-w-[calc(100vw-19px)]", zoomed)}>
      <div className={cn("flex h-[31.5px] items-start justify-between gap-3 pl-[9.5px] pr-[10px] pt-[7.5px] text-[14.57px] leading-[18px]", fadeIn)}>
        <span className="text-white/50 light:text-black/60">{t.approvalMenu}</span>
        {onLearnMore && (
          <DropdownMenu.Item onSelect={onLearnMore} className="cursor-pointer rounded-[4px] text-white/50 light:text-black/60 outline-none transition-colors duration-[160ms] ease-[ease] data-[highlighted]:text-white/90">
            {t.learnMore}
          </DropdownMenu.Item>
        )}
      </div>
      <DropdownMenu.RadioGroup value={currentApproval} onValueChange={setCurrentApproval} className={fadeIn}>
        {approvalOptions.map((o) => (
          <DropdownMenu.RadioItem key={o.value} value={o.value} className={cn(row, "items-start py-[9.25px]", o.tone === "danger" && "text-[#ff8a7a] data-[state=checked]:text-[#ff8a7a] light:text-[#d4422f] light:data-[state=checked]:text-[#d4422f]")}>
            <RowIcon icon={o.icon} show={approvalHasIcons} className={cn(o.tone === "danger" && "text-[#ff8a7a] light:text-[#d4422f]")} />
            <span className="min-w-0 flex-1">
              <span className="block">{o.label}</span>
              {o.description && <span className="mt-[2.5px] block text-[14.57px] leading-[18px] text-white/50 light:text-black/60">{o.description}</span>}
            </span>
            <Tick />
          </DropdownMenu.RadioItem>
        ))}
      </DropdownMenu.RadioGroup>
    </DropdownMenu.Content>
  );

  const modeHasIcons = modes.some((m) => m.icon);
  const modeContent = (
    <DropdownMenu.Content {...contentProps} align="end" aria-label={t.modeMenu} className={cn(listPop, "w-[315.5px]", zoomed)}>
      <DropdownMenu.RadioGroup value={currentMode} onValueChange={setCurrentMode} className={fadeIn}>
        {modes.map((m) => (
          <DropdownMenu.RadioItem key={m.value} value={m.value} className={cn(row, m.description ? "items-start py-[9.25px]" : "h-[38.86px] leading-[24.5px]")}>
            <RowIcon icon={m.icon} show={modeHasIcons} />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{m.label}</span>
              {m.description && <span className="mt-[2.5px] block text-[14.57px] leading-[18px] text-white/50 light:text-black/60">{m.description}</span>}
            </span>
            <Tick />
          </DropdownMenu.RadioItem>
        ))}
      </DropdownMenu.RadioGroup>
    </DropdownMenu.Content>
  );

  const folderHasIcons = folders.some((f) => f.icon);
  const folderContent = (
    <DropdownMenu.Content {...contentProps} align="start" aria-label={workspaceLabel} className={cn(listPop, "w-[315.5px]", zoomed)}>
      <DropdownMenu.RadioGroup aria-label={workspaceLabel} value={currentFolder ?? ""} onValueChange={setCurrentFolder} className={fadeIn}>
        <DropdownMenu.Label className={heading}>{workspaceLabel}</DropdownMenu.Label>
        {folders.map((f) => (
          <DropdownMenu.RadioItem key={f.id} value={f.id} className={cn(row, "h-[38.86px] leading-[24.5px]")}>
            <RowIcon icon={f.icon} show={folderHasIcons} />
            <span className="min-w-0 flex-1 truncate">{f.label}</span>
            <Tick />
          </DropdownMenu.RadioItem>
        ))}
      </DropdownMenu.RadioGroup>
    </DropdownMenu.Content>
  );

  const appsContent = (
    <DropdownMenu.Content {...contentProps} align="end" aria-label={t.appsHeading} className={cn(listPop, "w-[315.5px]", zoomed)}>
      <DropdownMenu.Group aria-label={t.appsHeading} className={fadeIn}>
        <DropdownMenu.Label className={heading}>{t.appsHeading}</DropdownMenu.Label>
        {apps.map((a) => (
          <DropdownMenu.Item key={a.id} onSelect={() => onAppSelect?.(a.id)} className={cn(row, "h-[38.86px] leading-[24.5px]")}>
            <RowIcon icon={a.icon} show />
            <span className="min-w-0 flex-1 truncate">{a.label}</span>
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Group>
    </DropdownMenu.Content>
  );

  const padded = levels.slice(-BARS);
  const bars = [...Array<number>(BARS - padded.length).fill(0), ...padded];
  const swap = "[transition:opacity_0.22s_ease-out,transform_0.32s_cubic-bezier(0.22,1,0.36,1)]";

  return (
    <section
      ref={sectionRef}
      aria-label={t.composer}
      {...rest}
      onKeyDown={(e) => {
        onSectionKeyDown?.(e as unknown as KeyboardEvent<HTMLDivElement>);
        if (recordingOn && e.key === "Escape") {
          e.preventDefault();
          stopRecording(false);
        }
      }}
      className={cn(
        "w-full max-w-[42.5rem] rounded-[19.5px] ring-card",
        hasFooter ? "bg-[#161618] light:bg-[#f5f5f5]" : "bg-surface",
        size === "small" && "max-w-[826px] [zoom:0.8233]",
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
        className={cn(
          "flow-root cursor-text rounded-[19.5px] bg-surface",
          hasFooter && "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.04)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.04)]",
        )}
      >
        {header}
        <div className={cn("relative mx-[17px]", size === "compact" ? "mt-4" : "mt-[17px]")}>
          <textarea
            ref={ref}
            rows={1}
            value={text}
            disabled={disabled}
            readOnly={recordingOn}
            placeholder={placeholder}
            aria-label={t.message}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            style={minHeight !== undefined ? { minHeight: minHeight / z } : undefined}
            className={cn(
              "block w-full resize-none bg-transparent p-0 text-base leading-[22px] text-white outline-none placeholder:text-subtle disabled:cursor-not-allowed",
              size === "compact" ? "min-h-[48px]" : "min-h-[48.5px]",
              recordingOn && "text-transparent placeholder:text-transparent",
            )}
          />
          {recordingOn && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden text-[15.79px] leading-[22px] text-white/50 light:text-black/60">
              <span>{transcript}</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-[5px] px-3 pb-3 pt-[17px]">
          {withMenu("add", addMenu.length > 0, addButton, addContent)}
          {withMenu("approval", approvalMenu, approvalButton, approvalContent)}
          <span className="flex-1" />
          <div className="relative">
            <div
              inert={recordingOn}
              className={cn("flex items-center gap-[4.5px]", recordable && swap, recordingOn && "opacity-0 [transform:translateY(-6px)]")}
            >
              {withMenu("mode", modes.length > 0, modeButton, modeContent)}
              {(onVoice || recordable) && (
                <button ref={micRef} type="button" aria-label={t.dictate} disabled={disabled} onClick={startRecording} className={cn(tool, "w-[34px] justify-center px-0")}>
                  <Mic />
                </button>
              )}
              <button
                type="submit"
                aria-label={t.sendMessage}
                disabled={!canSend}
                className={cn(
                  "ml-[3px] grid size-[34px] shrink-0 place-items-center rounded-[9.5px] transition-colors duration-[160ms] ease-[ease] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40",
                  canSend ? "bg-solid text-solid-fg hover:bg-solid-hover" : "bg-white/8 text-white/50 light:text-black/60",
                )}
              >
                {sending ? (
                  <span aria-hidden className="size-3.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />
                ) : (
                  <ArrowUp className="size-[19.5px]" strokeWidth={1.5} />
                )}
              </button>
            </div>
            {recordable && (
              <div
                inert={!recordingOn}
                className={cn("absolute right-0 top-0 flex h-[34px] items-center", swap, !recordingOn && "pointer-events-none opacity-0 [transform:translateY(6px)]")}
              >
                <span aria-hidden className="flex h-[34px] items-center gap-[3.64px]">
                  {bars.map((l, i) => (
                    <span
                      key={i}
                      className="w-[2.43px] shrink-0 rounded-[1px] bg-[#4fb0fe] light:bg-[#0070d6] [transition:height_0.11s_ease-out]"
                      style={{ height: Math.max(2.43, Math.min(1, Math.max(0, l)) * 14.6) }}
                    />
                  ))}
                </span>
                <button
                  ref={discardRef}
                  type="button"
                  aria-label={t.discardRecording}
                  onClick={() => stopRecording(false)}
                  className="ml-[14.5px] grid size-[34px] place-items-center rounded-[9.5px] bg-surface text-white/90 ring-card transition-colors duration-[160ms] ease-[ease] hover:bg-white/3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40 [&_svg]:size-[19.5px]"
                >
                  <X strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  aria-label={t.useRecording}
                  onClick={() => stopRecording(true)}
                  className="ml-[10px] grid size-[34px] place-items-center rounded-[9.5px] bg-white/92 text-[#161618] light:text-[#fff] transition-colors duration-[160ms] ease-[ease] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40 [&_svg]:size-[19.5px]"
                >
                  <Check strokeWidth={1.5} />
                </button>
              </div>
            )}
          </div>
        </div>
      </form>
      {hasFooter && (
        <div className="flex h-11 items-start justify-between pl-[7.5px] pr-[7px] pt-1.5">
          {folderButton ? withMenu("folder", folders.length > 0, folderButton, folderContent) : <span />}
          {connectButton && withMenu("apps", !!appsMenu && apps.length > 0, connectButton, appsContent)}
        </div>
      )}
      {recordingOn && (
        <p role="status" className="sr-only text-[15.79px]">
          {t.recordingStatus}
        </p>
      )}
    </section>
  );
}
