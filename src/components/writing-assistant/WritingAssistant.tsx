import { useId, useRef, type FormEvent, type HTMLAttributes, type ReactNode } from "react";
import { ArrowUp, Mic } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface WritingAssistantMessage {
  /** Unique id. */
  id: string;
  /** Who wrote it. */
  role: "user" | "assistant";
  /** Message body. */
  content: ReactNode;
}

/** Every piece of UI text the panel owns, so it can be translated. */
export interface WritingAssistantLabels {
  /** Accessible name of the send button. */
  send: string;
  /** Accessible name of the mic button. */
  dictate: string;
  /** Screen-reader prefix of a user message (keep the trailing space). */
  you: string;
  /** Screen-reader prefix of an assistant message (keep the trailing space). */
  assistant: string;
}

export interface WritingAssistantProps extends Omit<HTMLAttributes<HTMLElement>, "defaultValue" | "onSubmit" | "children"> {
  /** Assistant name. */
  name: ReactNode;
  /** Tagline under the name. */
  tagline?: ReactNode;
  /** Icon before the name. */
  icon?: ReactNode;
  /** Empty-state prompt above the suggestions. */
  prompt?: ReactNode;
  /** Suggestion chips. */
  suggestions?: string[];
  /** Conversation; the empty state shows while this is empty. */
  messages?: WritingAssistantMessage[];
  /** Input placeholder. */
  placeholder?: string;
  /** Controlled input value. */
  value?: string;
  /** Initial input value. */
  defaultValue?: string;
  /** Called on every input change. */
  onValueChange?: (value: string) => void;
  /** Called with the text when the user submits (Enter or the send button). */
  onSubmit?: (text: string) => void;
  /** Called when a chip is chosen; by default the chip text is also submitted. */
  onSuggestion?: (text: string) => void;
  /** Called when the mic button is pressed; the button is hidden when omitted. */
  onVoice?: () => void;
  /** Animate the background glow. */
  animated?: boolean;
  /** Disables input, chips and buttons. */
  disabled?: boolean;
  /** Override any UI text. */
  labels?: Partial<WritingAssistantLabels>;
  className?: string;
}

const defaultLabels: WritingAssistantLabels = {
  send: "Send",
  dictate: "Dictate",
  you: "You: ",
  assistant: "Assistant: ",
};

const css = `
@keyframes wa-a{0%,100%{transform:translate(0,0) scale(1)}33%{transform:translate(-70px,-30px) scale(1.15)}66%{transform:translate(-20px,40px) scale(.9)}}
@keyframes wa-b{0%,100%{transform:translate(0,0) scale(1)}40%{transform:translate(90px,20px) scale(1.2)}70%{transform:translate(160px,-10px) scale(.95)}}
@keyframes wa-c{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-60px,30px) scale(1.25)}}
`;

/** Compact writing-companion panel: empty state with suggestion chips over a drifting aurora, a message list and a prompt input. */
export function WritingAssistant({
  name,
  tagline,
  icon,
  prompt,
  suggestions = [],
  messages = [],
  placeholder = "Ask anything...",
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onSubmit,
  onSuggestion,
  onVoice,
  animated = true,
  disabled,
  labels,
  className,
  ...rest
}: WritingAssistantProps) {
  const t = { ...defaultLabels, ...labels };
  const [value, setValue] = useControllableState({ value: valueProp, defaultValue, onChange: onValueChange });
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = value.trim();
    if (!text || disabled) return;
    onSubmit?.(text);
    setValue("");
  };
  const empty = messages.length === 0;
  const blob = "absolute rounded-full blur-[2.375rem] will-change-transform";

  return (
    <section {...rest} className={cn("relative flex h-[25.0625rem] w-full max-w-[23.75rem] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card", className)}>
      <style>{css}</style>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 top-[3.75rem] overflow-hidden">
        <span className={blob} style={{ right: 20, bottom: -10, width: 230, height: 190, background: "rgba(150,90,170,.27)", animation: animated ? "wa-a 9s ease-in-out infinite" : undefined }} />
        <span className={blob} style={{ left: -40, bottom: -70, width: 240, height: 150, background: "rgba(60,110,170,.3)", animation: animated ? "wa-b 11s ease-in-out infinite" : undefined }} />
        <span className={blob} style={{ left: 110, bottom: 60, width: 200, height: 130, background: "rgba(170,70,110,.2)", animation: animated ? "wa-c 7s ease-in-out infinite" : undefined }} />
      </div>

      <header className="relative h-[3.75rem] shrink-0 border-b border-line bg-surface px-4 pt-[0.6875rem]">
        <h3 className="flex items-center gap-1 text-sm font-medium leading-5 text-fg">
          {icon != null && <span aria-hidden className="flex size-[1.125rem] items-center justify-center [&_svg]:size-4">{icon}</span>}
          {name}
        </h3>
        {tagline != null && <p className="text-[0.75rem] leading-[1.125rem] text-muted">{tagline}</p>}
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col justify-end px-4">
        {empty ? (
          <div className="pb-2.5">
            {prompt != null && <p className="text-[0.9375rem] font-medium leading-5 text-fg">{prompt}</p>}
            {suggestions.length > 0 && (
              <ul className="mt-[0.875rem] flex flex-wrap gap-[0.4375rem]">
                {suggestions.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (onSuggestion) onSuggestion(s);
                        else onSubmit?.(s);
                        inputRef.current?.focus();
                      }}
                      className="h-[1.6875rem] rounded-sm border border-line bg-[#252528]/90 px-[0.5625rem] text-[0.8125rem] font-medium text-fg-soft transition-[background-color,color,transform] duration-150 hover:bg-hover hover:text-fg active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <ol className="flex min-h-0 flex-col gap-2 overflow-y-auto py-3 [scrollbar-width:none]" aria-live="polite">
            {messages.map((m) => (
              <li
                key={m.id}
                className={cn(
                  "max-w-[85%] animate-slide-up rounded-lg px-2.5 py-1.5 text-[0.84375rem] leading-5",
                  m.role === "user" ? "self-end bg-hover text-fg" : "self-start text-fg-soft",
                )}
              >
                <span className="sr-only">{m.role === "user" ? t.you : t.assistant}</span>
                {m.content}
              </li>
            ))}
          </ol>
        )}
      </div>

      <form onSubmit={submit} className="relative flex h-[3.0625rem] shrink-0 items-center gap-2 px-4">
        <label htmlFor={inputId} className="sr-only">{placeholder}</label>
        <input
          id={inputId}
          ref={inputRef}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-[0.84375rem] text-fg outline-none placeholder:text-subtle disabled:opacity-45"
        />
        {value.trim() ? (
          <button type="submit" disabled={disabled} aria-label={t.send} className="flex size-6 items-center justify-center rounded-full bg-solid text-solid-fg transition-transform duration-150 hover:bg-solid-hover active:scale-95 disabled:opacity-45">
            <ArrowUp className="size-3.5 stroke-2" />
          </button>
        ) : (
          onVoice && (
            <button type="button" onClick={onVoice} disabled={disabled} aria-label={t.dictate} className="-mr-1 flex size-6 items-center justify-center rounded-sm text-muted transition-colors duration-150 hover:bg-hover hover:text-fg disabled:pointer-events-none disabled:opacity-45">
              <Mic className="size-3.5 stroke-[1.75]" />
            </button>
          )
        )}
      </form>
    </section>
  );
}
