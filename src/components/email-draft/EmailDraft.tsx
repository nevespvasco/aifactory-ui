import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { ChevronDown, Paperclip, Pencil, X } from "lucide-react";
import { Button } from "@/components/button";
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
}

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
  /** Called when the recipient chip is pressed. */
  onRecipientClick?: () => void;
  /** Override any UI text; wins over the individual `...Label` props. */
  labels?: Partial<EmailDraftLabels>;
}

const tones: Record<EmailDraftTone, string> = {
  warning: "bg-[#3b3321] text-[#dcc874]",
  success: "bg-success-bg text-success",
  info: "bg-info-bg text-info",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-raised text-fg-soft",
};

function Badge({ badge, className }: { badge: EmailDraftBadge; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[1.375rem] items-center whitespace-nowrap rounded-md px-2 text-[0.78125rem] leading-none",
        tones[badge.tone ?? "neutral"],
        className,
      )}
    >
      {badge.label}
    </span>
  );
}

const rise = { initial: { opacity: 0 }, animate: { opacity: 1 } };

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
    editLabel = "Edit draft",
    removeAttachmentLabel = "Remove attachment",
    onDiscard,
    onSend,
    onEdit,
    onRemoveAttachment,
    onRecipientClick,
    onKeyDown,
    labels,
    className,
    ...props
  },
  ref,
) {
  const reduce = useReducedMotion();
  const t: EmailDraftLabels = {
    to: toLabel,
    tone: "Tone",
    edit: editLabel,
    removeAttachment: removeAttachmentLabel,
    discard: discardLabel,
    send: sendLabel,
    ...labels,
  };
  const [current, setCurrent] = useControllableState<string>({
    value,
    defaultValue: defaultValue ?? styles[0]?.value ?? "",
    onChange: onValueChange,
  });
  const fade = (delay: number) =>
    reduce
      ? {}
      : { ...rise, transition: { duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] as const } };

  return (
    <div
      ref={ref}
      className={cn(
        "@container w-[32.5rem] max-w-full overflow-hidden rounded-xl border border-line bg-surface text-[0.9375rem] text-fg",
        className,
      )}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) onSend?.();
      }}
      {...props}
    >
      <div className="flex items-start justify-between gap-4 px-4 pb-[0.5625rem] pt-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-medium leading-6">{title}</h3>
            {badge && <Badge badge={badge} />}
          </div>
          {subtitle && <p className="mt-0.5 text-[0.8125rem] leading-5 text-muted">{subtitle}</p>}
        </div>
        {amount && <span className="pt-0.5 text-base font-medium leading-6">{amount}</span>}
      </div>

      <div className="flex h-[3.4375rem] items-center gap-3 whitespace-nowrap border-t border-line px-4 @max-[30rem]:h-auto @max-[30rem]:flex-wrap @max-[30rem]:gap-y-1 @max-[30rem]:py-2">
        <span className="text-[0.875rem] text-subtle">{t.to}</span>
        <button
          type="button"
          onClick={onRecipientClick}
          className="flex h-[2.125rem] items-center gap-1.5 rounded-lg border border-transparent px-3 text-[0.84375rem] transition-colors duration-150 ease-out-quint hover:bg-raised"
        >
          <span className="font-medium">{recipient.name}</span>
          <span className="text-muted">{recipient.email}</span>
          <ChevronDown className="size-3.5 text-muted" strokeWidth={1.5} />
        </button>
        {attachment && (
          <div className="ml-auto flex items-center gap-1.5 text-[0.84375rem] text-fg-soft @max-[30rem]:ml-0">
            <Paperclip className="size-4 text-muted" strokeWidth={1.5} />
            <span>{attachment.name}</span>
            <button
              type="button"
              aria-label={t.removeAttachment}
              onClick={onRemoveAttachment}
              className="grid size-5 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-fg"
            >
              <X className="size-3.5" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </div>

      <motion.p
        {...fade(0)}
        className="border-t border-line px-4 py-3 text-[0.875rem] leading-[1.375rem] text-fg-soft"
      >
        {body.map((seg, i) =>
          typeof seg === "string" ? (
            <span key={i}>{seg}</span>
          ) : (
            <a
              key={i}
              href={seg.href ?? "#"}
              className="font-medium text-fg underline decoration-fg/40 underline-offset-4 transition-colors hover:decoration-fg"
            >
              {seg.text}
            </a>
          ),
        )}
      </motion.p>

      <motion.div {...fade(0.08)} className="flex items-center gap-2 px-4 pb-[0.6875rem] pt-[0.3125rem] @max-[30rem]:flex-wrap">
        <ToggleGroup.Root
          type="single"
          value={current}
          onValueChange={(v) => {
            if (!v) return;
            setCurrent(v);
          }}
          aria-label={t.tone}
          className="flex items-center gap-2 @max-[30rem]:flex-wrap"
        >
          {styles.map((s) => (
            <ToggleGroup.Item
              key={s.value}
              value={s.value}
              className="h-[1.875rem] rounded-lg border border-transparent px-3 text-[0.875rem] text-muted transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg data-[state=on]:border-line-strong data-[state=on]:bg-[#2b2b2d] data-[state=on]:text-fg"
            >
              {s.label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
        <Button variant="ghost" size="sm" iconOnly aria-label={t.edit} onClick={onEdit} className="size-[1.875rem]">
          <Pencil className="!size-4 text-subtle" />
        </Button>
        {hint && <span className="ml-auto text-[0.8125rem] text-subtle">{hint}</span>}
      </motion.div>

      <div className="flex h-14 items-center justify-between border-t border-line pl-4 pr-[0.625rem] @max-[30rem]:h-auto @max-[30rem]:flex-wrap @max-[30rem]:gap-y-2 @max-[30rem]:py-2">
        <div className="flex items-center gap-2 text-[0.875rem]">
          {agent && <span className="text-fg-soft">{agent}</span>}
          {status && <Badge badge={status} />}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" className="border border-line text-fg" onClick={onDiscard}>
            {t.discard}
          </Button>
          <Button variant="primary" onClick={onSend}>
            {t.send}
          </Button>
        </div>
      </div>
    </div>
  );
});
