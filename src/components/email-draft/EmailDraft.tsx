import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { DropdownMenu } from "radix-ui";
import { Check, ChevronDown, LoaderCircle, Paperclip, Pencil, Trash2, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type EmailDraftTone = "warning" | "success" | "info" | "danger" | "neutral";

export interface EmailDraftBadge {
  /** Badge text. */
  label: string;
  /** Colour of the badge. */
  tone?: EmailDraftTone;
}

export interface EmailDraftRecipient {
  /** Display name. */
  name: string;
  /** Email address, shown muted next to the name. */
  email: string;
}

export interface EmailDraftAttachment {
  /** File name. */
  name: string;
}

/** A piece of the draft body: plain text, or a link rendered underlined and emphasised. */
export type EmailDraftSegment = string | { text: string; href?: string };

export interface EmailDraftStyle {
  /** Stable value. */
  value: string;
  /** Visible label. */
  label: string;
  /** Body shown while this tone is selected. Falls back to the draft's `body`. */
  body?: EmailDraftSegment[];
}

/** Every fixed UI text. Entries left out fall back to `toLabel`, `discardLabel`, `sendLabel`, `editLabel`, `removeAttachmentLabel` and then English. */
export interface EmailDraftLabels {
  /** Label before the recipient. */
  to: string;
  /** Accessible name of the tone picker. */
  tone: string;
  /** Accessible name of the edit button. */
  edit: string;
  /** Accessible name of the remove-attachment button. */
  removeAttachment: string;
  /** Discard button. */
  discard: string;
  /** Send button. */
  send: string;
  /** Verb of the button that puts a removed attachment back ("Attach <file>"). */
  attach?: string;
  /** Accessible name of the recipient menu. */
  recipient?: string;
  /** Notice after discarding. */
  discarded?: string;
  /** Notice before the recipient name after sending. */
  sentTo?: string;
  /** Word between the recipient and the attachment name in the sent notice. */
  withFile?: string;
  /** Undo button in the notices. */
  undo?: string;
  /** Status shown after discarding. */
  discardedStatus?: string;
  /** Status shown after sending. */
  sentStatus?: string;
}

export type EmailDraftState = "draft" | "discarded" | "sent";

export interface EmailDraftProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Record identifier shown as the title. */
  title: string;
  /** Badge next to the title. */
  badge?: EmailDraftBadge;
  /** Secondary line under the title. */
  subtitle?: string;
  /** Amount aligned right in the header. */
  amount?: string;
  /** Label before the recipient. */
  toLabel?: string;
  /** Recipient chip. */
  recipient: EmailDraftRecipient;
  /** Attached file. */
  attachment?: EmailDraftAttachment;
  /** Draft body. */
  body: EmailDraftSegment[];
  /** Tone presets. */
  styles?: EmailDraftStyle[];
  /** Selected tone (controlled). */
  value?: string;
  /** Initially selected tone (uncontrolled). */
  defaultValue?: string;
  /** Called when another tone is picked. */
  onValueChange?: (value: string) => void;
  /** Hint shown at the right of the tone row. */
  hint?: ReactNode;
  /** Name of the agent that wrote the draft. */
  agent?: string;
  /** Status next to the agent name. */
  status?: EmailDraftBadge;
  /** Discard button label. */
  discardLabel?: string;
  /** Send button label. */
  sendLabel?: string;
  /** Accessible label for the edit button. */
  editLabel?: string;
  /** Accessible label for the remove-attachment button. */
  removeAttachmentLabel?: string;
  /** Called when Discard is pressed. */
  onDiscard?: () => void;
  /** Called when Send is pressed. */
  onSend?: () => void;
  /** Called when the edit button is pressed. */
  onEdit?: () => void;
  /** Called when the attachment is removed. */
  onRemoveAttachment?: () => void;
  /** Called when a removed attachment is put back. */
  onRestoreAttachment?: () => void;
  /** Called when the recipient chip is pressed. */
  onRecipientClick?: () => void;
  /** Other people the draft can go to. Providing it turns the recipient chip into a menu. */
  recipients?: EmailDraftRecipient[];
  /** Called with the person picked from the menu. */
  onRecipientChange?: (recipient: EmailDraftRecipient) => void;
  /** Where the draft is: `draft`, `discarded` or `sent` (controlled). */
  state?: EmailDraftState;
  /** Initial state when uncontrolled. */
  defaultState?: EmailDraftState;
  /** Called when the state changes. */
  onStateChange?: (state: EmailDraftState) => void;
  /** Called when a discard or send is undone. */
  onUndo?: () => void;
  /** Override any UI text; wins over the individual `...Label` props. */
  labels?: Partial<EmailDraftLabels>;
}

const tones: Record<EmailDraftTone, string> = {
  warning: "bg-[#e6c24d]/14 text-[#e6c24d]",
  success: "bg-[#7dcf9f]/14 text-[#5fc88a]",
  info: "bg-info-bg text-info",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-fill text-fg-soft",
};

function Badge({ badge, className }: { badge: EmailDraftBadge; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[21.5px] items-center whitespace-nowrap rounded-[5.5px] px-[6.5px] text-[13px] font-medium leading-4",
        tones[badge.tone ?? "neutral"],
        className,
      )}
    >
      {badge.label}
    </span>
  );
}

const chipClass =
  "group/chip flex h-[30.5px] items-center gap-[7px] rounded-[6.5px] pl-[10.5px] pr-[6.5px] text-[14.08px] leading-[21.5px] ring-inset-soft transition-[background-color] duration-[160ms] hover:bg-white/4 data-[state=open]:bg-white/4";

function RecipientLabel({ who, open }: { who: EmailDraftRecipient; open?: boolean }) {
  return (
    <>
      <span className="font-medium text-fg">{who.name}</span>
      <span className="text-muted">{who.email}</span>
      <ChevronDown
        className={cn(
          "-ml-[0.5px] size-[17.5px] p-[2px] text-white/50 transition-[transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
          open && "group-data-[state=open]/chip:[transform:rotate(180deg)]",
        )}
        strokeWidth={1.5}
      />
    </>
  );
}

const ghost =
  "rounded-[6.5px] text-white/50 light:text-black/60 transition-[color,background-color] duration-[160ms] hover:bg-white/4 hover:text-fg";

/** Email draft written by an agent: record header, recipient chip, optional attachment and body, a tone picker, and Discard / Send actions. */
export const EmailDraft = forwardRef<HTMLDivElement, EmailDraftProps>(function EmailDraft(
  {
    title,
    badge,
    subtitle,
    amount,
    toLabel = "To",
    recipient,
    attachment,
    body,
    styles = [],
    value,
    defaultValue,
    onValueChange,
    hint,
    agent,
    status,
    discardLabel = "Discard",
    sendLabel = "Send email",
    editLabel = "Edit text",
    removeAttachmentLabel,
    onDiscard,
    onSend,
    onEdit,
    onRemoveAttachment,
    onRestoreAttachment,
    onRecipientClick,
    recipients,
    onRecipientChange,
    state: stateProp,
    defaultState = "draft",
    onStateChange,
    onUndo,
    onKeyDown,
    labels,
    className,
    ...props
  },
  ref,
) {
  const t: EmailDraftLabels = {
    to: toLabel,
    tone: "Tone",
    edit: editLabel,
    removeAttachment: removeAttachmentLabel ?? `Remove ${attachment?.name ?? "attachment"}`,
    discard: discardLabel,
    send: sendLabel,
    recipient: "Recipient",
    discarded: "Draft discarded",
    sentTo: "Sent to",
    withFile: "with",
    undo: "Undo",
    discardedStatus: "Discarded",
    sentStatus: "Sent",
    ...labels,
  };
  const [current, setCurrent] = useControllableState<string>({
    value,
    defaultValue: defaultValue ?? styles[0]?.value ?? "",
    onChange: onValueChange,
  });
  const [removed, setRemoved] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pickedEmail, setPickedEmail] = useState<string | null>(null);
  const [state, setState] = useControllableState<EmailDraftState>({ value: stateProp, defaultValue: defaultState, onChange: onStateChange });
  const [sending, setSending] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const send = () => {
    if (sending) return;
    onSend?.();
    setSending(true);
    timer.current = setTimeout(() => {
      setSending(false);
      setState("sent");
    }, 900);
  };
  const undo = () => {
    clearTimeout(timer.current);
    setSending(false);
    setState("draft");
    onUndo?.();
  };
  const open = state === "draft";
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (open) {
      setSettled(false);
      return;
    }
    const id = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(id);
  }, [open]);
  const who = recipients?.find((r) => r.email === pickedEmail) ?? recipient;
  const segments = styles.find((s) => s.value === current)?.body ?? body;

  return (
    <div
      ref={ref}
      className={cn(
        "@container w-[32.5rem] max-w-full overflow-hidden rounded-[11px] bg-surface text-[0.9375rem] text-fg ring-card",
        className,
      )}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
      }}
      {...props}
    >
      <div className="px-[17.5px] pb-[13.5px] pt-[13px]">
        <div className="flex h-[26px] items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-[8.5px]">
            <h3 className="text-[16.25px] font-medium leading-5 text-white">{title}</h3>
            {badge && <Badge badge={badge} className="relative -top-[0.5px] pb-[1px]" />}
          </div>
          {amount && <span className="text-[16.25px] font-medium leading-5 tabular-nums text-white">{amount}</span>}
        </div>
        {subtitle && <p className="text-[13px] leading-[17.5px] text-fg-soft">{subtitle}</p>}
      </div>

      <div className="grid [transition:grid-template-rows_360ms_cubic-bezier(0.22,1,0.36,1)] data-[open=false]:grid-rows-[0fr] data-[open=true]:grid-rows-[1fr]" data-open={open}>
      <div className="overflow-hidden" inert={!open}>
      <div className="animate-[ui-in_0.32s_cubic-bezier(0.22,1,0.36,1)_both]">
        <div className="flex items-center gap-[8.5px] whitespace-nowrap px-[17.5px] pb-[11px] pt-[11px] relative before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-fill @max-[30rem]:flex-wrap @max-[30rem]:gap-y-1">
          <span className="text-[14.08px] leading-[21.5px] text-muted">{t.to}</span>
          {recipients ? (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button type="button" className={chipClass}>
                  <RecipientLabel who={who} open />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="start"
                  alignOffset={3}
                  sideOffset={6.5}
                  aria-label={t.recipient}
                  className="z-50 flex w-[282px] flex-col gap-[2px] rounded-[11px] bg-surface p-[4.5px] text-[14.08px] animate-[ui-in_0.2s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:-4px] [--in-scale:0.97] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]"
                >
                  {recipients.map((r) => (
                    <DropdownMenu.Item
                      key={r.email}
                      onSelect={() => {
                        setPickedEmail(r.email);
                        onRecipientChange?.(r);
                      }}
                      className="flex h-[52px] cursor-default items-center gap-[13.5px] rounded-[9px] px-[10px] outline-none transition-[background-color] duration-[160ms] data-[highlighted]:bg-white/4"
                    >
                      <span aria-hidden className="grid size-[26px] shrink-0 place-items-center rounded-[6.5px] bg-fill text-[10.83px] font-medium tracking-[0.542px] text-fg-soft">
                        {r.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                      </span>
                      <span className="flex min-w-0 flex-col gap-[2px]">
                        <span className="truncate text-[14.08px] leading-[21.5px] text-fg">{r.name}</span>
                        <span className="truncate text-[13px] leading-4 text-muted">{r.email}</span>
                      </span>
                      {r.email === who.email && <Check aria-hidden className="ml-auto size-[17.5px] shrink-0 text-white/50" strokeWidth={1.5} />}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : (
            <button type="button" onClick={onRecipientClick} className={chipClass}>
              <RecipientLabel who={who} />
            </button>
          )}
          {attachment && !removed && (
            <div className="ml-auto flex items-center @max-[30rem]:ml-0">
              <Paperclip className="size-[17.5px] text-white/50" strokeWidth={1.5} />
              <span className="ml-[6.5px] text-[14.08px] leading-[21.5px] text-fg-soft">{attachment.name}</span>
              <button
                type="button"
                aria-label={t.removeAttachment}
                onClick={() => {
                  setRemoved(true);
                  onRemoveAttachment?.();
                }}
                className={cn("-mr-[4.5px] ml-[4.5px] grid size-[26px] place-items-center", ghost)}
              >
                <X className="size-[15px]" strokeWidth={1.5} />
              </button>
            </div>
          )}
          {attachment && removed && (
            <button
              type="button"
              onClick={() => {
                setRemoved(false);
                onRestoreAttachment?.();
              }}
              className={cn(
                "ml-auto flex h-[30.5px] animate-[ui-fade_0.22s_ease_both] items-center gap-[6.5px] px-[11px] text-[14.08px] font-medium leading-[21.5px] text-fg-soft @max-[30rem]:ml-0",
                ghost,
              )}
            >
              <Paperclip className="size-[17.5px] text-white/50" strokeWidth={1.5} />
              <span>{`${t.attach ?? "Attach"} ${attachment.name}`}</span>
            </button>
          )}
        </div>

        <div className="pl-[11px] pr-[10.5px] pt-[11.5px] relative before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-fill">
          <p
            key={current}
            className="animate-[ui-fade_0.28s_ease_both] rounded-[6.5px] px-[6.5px] py-[4.5px] text-[14.08px] leading-[21.5px] text-fg transition-[background-color] duration-[160ms] hover:bg-white/4"
          >
            {segments.map((seg, i) =>
              typeof seg === "string" ? (
                <span key={i}>{seg}</span>
              ) : (
                <a key={i} href={seg.href ?? "#"} className="font-medium text-white underline decoration-white/40 underline-offset-4">
                  {seg.text}
                </a>
              ),
            )}
          </p>
        </div>

        <div className="flex items-center px-[17.5px] pb-[15px] pt-[13px] @max-[30rem]:flex-wrap @max-[30rem]:gap-y-2">
          <ToggleGroup.Root
            type="single"
            value={editing ? "" : current}
            onValueChange={(v) => {
              if (!v) return;
              setEditing(false);
              setCurrent(v);
            }}
            aria-label={t.tone}
            className="flex items-center gap-1 @max-[30rem]:flex-wrap"
          >
            {styles.map((s) => (
              <ToggleGroup.Item
                key={s.value}
                value={s.value}
                className="h-[30.5px] rounded-[6.5px] px-[10.92px] text-[14.08px] font-medium leading-[21.5px] text-fg-soft ring-inset-soft transition-[color,background-color] duration-[160ms] hover:bg-white/4 hover:text-fg data-[state=on]:bg-fill data-[state=on]:text-fg data-[state=on]:hover:bg-fill"
              >
                {s.label}
              </ToggleGroup.Item>
            ))}
            <button type="button" aria-label={t.edit} onClick={() => {
              setEditing(true);
              onEdit?.();
            }} className={cn("ml-[5px] grid size-[30.5px] place-items-center", ghost)}>
              <Pencil className="size-[17.5px] p-[2px]" strokeWidth={1.5} />
            </button>
          </ToggleGroup.Root>
          {hint && <span className="-mr-[4.5px] ml-auto text-[13px] leading-[17.5px] text-subtle">{hint}</span>}
        </div>
      </div>
      </div>
      </div>

      <div
        aria-hidden={open}
        inert={open}
        className="grid [transition:grid-template-rows_360ms_cubic-bezier(0.22,1,0.36,1)] data-[open=false]:grid-rows-[1fr] data-[open=true]:grid-rows-[0fr]"
        data-open={open}
      >
        <div className={cn("overflow-hidden", sending && "opacity-60")}>
          {!open && (
            <div role="status" className={cn("flex h-[56.5px] items-center gap-[10.5px] px-[17.5px] text-[14.08px] leading-[21.5px]", settled ? "text-fg-soft" : "text-fg")}>
              <span aria-hidden className={cn("grid size-[26px] shrink-0 place-items-center rounded-[6.5px]", state === "sent" ? "bg-[#7dcf9f]/14 text-[#5fc88a]" : "bg-fill text-fg-soft")}>
                {state === "sent" ? <Check className="size-[15px]" strokeWidth={2} /> : <Trash2 className="size-[15px]" strokeWidth={1.5} />}
              </span>
              <span className="min-w-0 flex-1 text-fg-soft">
                {state === "sent" ? (
                  <>
                    {t.sentTo} <strong className="font-medium text-white">{who.name}</strong>
                    {attachment && !removed ? ` ${t.withFile} ${attachment.name}` : ""}
                  </>
                ) : (
                  t.discarded
                )}
              </span>
              <button type="button" onClick={undo} className={cn(ghost, "h-[30.5px] px-[6.5px] font-medium text-fg")}>
                {t.undo}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={cn("flex items-center justify-between border-t border-fill py-[10.75px] pl-[17.5px] pr-[10.5px] @max-[30rem]:flex-wrap @max-[30rem]:gap-y-2", !open && "min-h-[52px]")}>
        <div className="flex items-center gap-[8.5px]">
          {agent && <span className="text-[14.08px] leading-[21.5px] text-fg">{agent}</span>}
          {state === "draft" ? (
            status && <Badge badge={status} className="pb-[1px] animate-[ui-fade_0.26s_ease_both]" />
          ) : (
            <Badge key={state} badge={{ label: state === "sent" ? t.sentStatus! : t.discardedStatus!, tone: state === "sent" ? "success" : "neutral" }} className="animate-[ui-fade_0.26s_ease_both]" />
          )}
        </div>
        {open && (
        <div className="flex items-center gap-[9px]">
          <button
            type="button"
            disabled={sending}
            onClick={() => {
              setState("discarded");
              onDiscard?.();
            }}
            className="h-[30.5px] disabled:pointer-events-none rounded-[6.5px] bg-surface px-[10.75px] text-[14.08px] font-medium leading-[21.5px] text-white ring-card"
          >
            {t.discard}
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={send}
            className="flex h-[30.5px] items-center gap-[6.5px] rounded-[6.5px] bg-white/92 px-[11px] disabled:pointer-events-none text-[14.08px] font-medium leading-[21.5px] text-[#161618] transition-[background-color] duration-[160ms] hover:bg-white"
          >
            {sending && <LoaderCircle aria-hidden className="size-3.5 animate-[spin_0.7s_linear_infinite]" strokeWidth={2} />}
            {t.send}
          </button>
        </div>
        )}
      </div>
    </div>
  );
});
