import { useRef, type FormEvent, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { ArrowUp, Mic, SquarePen } from "lucide-react";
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
  /** Accessible name of the message field. */
  message: string;
  /** Accessible name of the mic button while dictating. */
  stopDictation: string;
  /** Name of the button that clears the conversation. */
  newChat: string;
  /** Status line shown while the assistant is answering (`busy`). */
  writing: string;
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
  /** Controlled dictation state: the mic button shows a live waveform while true. */
  listening?: boolean;
  /** Initial dictation state. */
  defaultListening?: boolean;
  /** Called when the mic button switches dictation on or off. */
  onListeningChange?: (listening: boolean) => void;
  /** Called when the user starts a new chat; the header button shows once there are messages and is absent when omitted. */
  onNewChat?: () => void;
  /** The assistant is answering: shows the status line after the last message and dims the mic button. */
  busy?: boolean;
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
  message: "Message",
  stopDictation: "Stop dictation",
  newChat: "New chat",
  writing: "Writing",
  you: "You: ",
  assistant: "Assistant: ",
};

const css = `
@keyframes wa-wave{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
@keyframes wa-ring{0%{opacity:0;box-shadow:0 0 0 0 rgb(77 141 255/.3)}1%{opacity:1}100%{opacity:1;box-shadow:0 0 0 7px rgb(77 141 255/0)}}
@keyframes wa-a{0%,100%{transform:none}40%{transform:translate(128px,-11px) scale(1.22)}75%{transform:translate(-60px,20px) scale(.9)}}
@keyframes wa-b{0%,100%{transform:none}35%{transform:translate(-92px,10px) scale(.89)}70%{transform:translate(60px,-20px) scale(1.1)}}
@keyframes wa-c{0%,100%{transform:none}45%{transform:translate(-76px,-19px) scale(1.185)}80%{transform:translate(50px,20px) scale(.92)}}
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
  listening: listeningProp,
  defaultListening = false,
  onListeningChange,
  onNewChat,
  busy,
  animated = true,
  disabled,
  labels,
  className,
  ...rest
}: WritingAssistantProps) {
  const t = { ...defaultLabels, ...labels };
  const [value, setValue] = useControllableState({ value: valueProp, defaultValue, onChange: onValueChange });
  const [listening, setListening] = useControllableState({ value: listeningProp, defaultValue: defaultListening, onChange: onListeningChange });
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const send = () => {
    const text = value.trim();
    if (!text || disabled) return;
    onSubmit?.(text);
    setValue("");
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };
  const empty = messages.length === 0;
  const blob = "absolute rounded-[50%] opacity-[0.14] blur-[2.375rem] will-change-transform";
  const drift = (name: string, s: number) => (animated ? { animation: `${name} ${s}s ease-in-out infinite` } : undefined);

  return (
    <section {...rest} className={cn("relative flex h-[25.0625rem] w-full max-w-[23.75rem] flex-col overflow-hidden rounded-[10px] bg-surface ring-card", className)}>
      <style>{css}</style>
      <div aria-hidden className={cn("pointer-events-none absolute inset-x-0 bottom-0 top-[3.8125rem] overflow-hidden transition-opacity duration-600", !empty && "opacity-40")}>
        <span className={cn(blob, "bg-[#f06db5]")} style={{ left: -68.5, bottom: 20.5, width: 220.5, height: 136, ...drift("wa-a", 6) }} />
        <span className={cn(blob, "bg-[#b98af0]")} style={{ right: -60.5, bottom: 40.5, width: 205, height: 143, ...drift("wa-b", 7) }} />
        <span className={cn(blob, "bg-[#4fb0fe]")} style={{ left: 83.5, bottom: -75, width: 235.5, height: 136, ...drift("wa-c", 5.5) }} />
      </div>

      <header className="relative shrink-0 border-b border-line px-4 py-3">
        <h3 className="flex h-5 items-center gap-1.5 text-[0.8125rem] font-medium text-white">
          {icon != null && <span aria-hidden className="flex size-4 items-center justify-center [&_svg]:size-4">{icon}</span>}
          {name}
        </h3>
        {tagline != null && <p className="text-[0.75rem] leading-4 text-fg-soft">{tagline}</p>}
        {onNewChat && (
          <button
            type="button"
            aria-label={t.newChat}
            inert={empty}
            disabled={disabled}
            onClick={onNewChat}
            className={cn(
              "absolute top-4 right-3 grid size-7 place-items-center rounded-md text-white/50 transition-colors [transition:opacity_0.22s_ease,transform_0.32s_var(--ease-out-quint),color_0.16s_ease,background-color_0.2s_ease] hover:bg-white/4 hover:text-white/90 [&_svg]:size-4 [&_svg]:stroke-[1.5]",
              empty && "[transform:scale(0.8)] opacity-0",
            )}
          >
            <SquarePen />
          </button>
        )}
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col justify-end pb-7">
        {empty ? (
          <div className="animate-[ui-in_0.38s_var(--ease-out-quint)_both] px-4 pb-8 [--in-y:6px]">
            {prompt != null && <p className="text-[0.9375rem] leading-6 font-medium text-white">{prompt}</p>}
            {suggestions.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1.5">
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
                      className="h-7 rounded-[6px] bg-surface/70 px-2.5 text-[0.8125rem] font-medium text-fg-soft ring-inset-soft transition-colors duration-160 hover:text-white/90 disabled:pointer-events-none disabled:opacity-45"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <ol className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-[1.875rem] [scrollbar-width:none]" aria-live="polite">
            {messages.map((m) => (
              <li key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <span className="sr-only">{m.role === "user" ? t.you : t.assistant}</span>
                <p
                  className={cn(
                    "animate-[ui-in_0.32s_var(--ease-out-quint)_both] text-[0.8125rem] leading-5 [--in-y:6px]",
                    m.role === "user" ? "rounded-lg bg-white/8 px-2.5 py-1.5 text-white/90" : "max-w-[94%] text-white/90",
                  )}
                >
                  {m.content}
                </p>
              </li>
            ))}
            {busy && messages[messages.length - 1]?.role === "user" && (
              <li className="flex">
                <p className="animate-[ui-in_0.32s_var(--ease-out-quint)_both] text-[0.8125rem] leading-5 text-muted [--in-y:6px]">
                  {t.writing}
                </p>
              </li>
            )}
          </ol>
        )}
      </div>

      <form onSubmit={submit} className="absolute inset-x-0 bottom-2.5 flex items-center gap-2 pr-2.5 pl-4">
        <textarea
          ref={inputRef}
          rows={1}
          value={value}
          disabled={disabled}
          aria-label={t.message}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={cn("h-7 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[0.8125rem] leading-4 outline-none placeholder:text-white/28 disabled:opacity-45", listening ? "text-white/62" : "text-white/90")}
        />
        {value.trim() ? (
          <button type="submit" disabled={disabled} aria-label={t.send} className="grid size-7 place-items-center rounded-full bg-solid text-solid-fg transition-transform hover:bg-solid-hover active:scale-95 disabled:opacity-45">
            <ArrowUp className="size-4 stroke-2" />
          </button>
        ) : (
          onVoice && (
            <button
              type="button"
              onClick={() => {
                setListening(!listening);
                onVoice();
              }}
              disabled={disabled || busy}
              aria-label={listening ? t.stopDictation : t.dictate}
              className={cn(
                "size-7 rounded-md [transition:color_0.16s_ease,background-color_0.2s_ease] disabled:pointer-events-none disabled:opacity-50",
                listening ? "bg-[#4d8dff]/14 text-[#4fb0fe]" : "text-white/50 light:text-black/60 hover:bg-white/4 hover:text-white/90",
              )}
            >
              <span key={String(listening)} className={cn("relative grid size-7 place-items-center rounded-md transition-colors duration-160", listening && "animate-[wa-ring_1.6s_ease-out_infinite]")}>
                {listening ? (
                  <span aria-hidden className="flex h-3 items-center gap-0.5">
                    {[0, -0.35, -0.7].map((d, i) => (
                      <i key={i} className="h-3 w-0.5 rounded-full bg-current" style={{ animation: `wa-wave 1.1s ease-in-out ${d}s infinite` }} />
                    ))}
                  </span>
                ) : (
                  <Mic className="size-4 stroke-[1.5]" />
                )}
              </span>
            </button>
          )
        )}
      </form>
    </section>
  );
}
