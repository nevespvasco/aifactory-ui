import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
import { fn } from "storybook/test";
import { WritingAssistant, type WritingAssistantMessage } from "./WritingAssistant";

const Sparkles = () => (
  <svg viewBox="0 0 16 16" fill="none">
    <path d="M7 2.5c.4 2.6 1.4 3.6 4 4-2.6.4-3.6 1.4-4 4-.4-2.6-1.4-3.6-4-4 2.6-.4 3.6-1.4 4-4Z" fill="#c58af0" />
    <path d="M12.3 10.2c.2 1.2.7 1.7 1.9 1.9-1.2.2-1.7.7-1.9 1.9-.2-1.2-.7-1.7-1.9-1.9 1.2-.2 1.7-.7 1.9-1.9Z" fill="#6d8ff0" />
  </svg>
);

const meta = {
  title: "AI/Writing Assistant",
  component: WritingAssistant,
  tags: ["autodocs"],
  args: {
    name: "Quill",
    tagline: "Your writing companion.",
    icon: <Sparkles />,
    prompt: "What should we write?",
    suggestions: ["Polish my email", "Make it shorter", "Fix the tone", "Draft a reply"],
    placeholder: "Ask anything...",
    animated: true,
    onSubmit: fn(),
    onValueChange: fn(),
    onVoice: fn(),
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof WritingAssistant>;

export default meta;
type Story = StoryObj<typeof meta>;

const replies: Record<string, string[]> = {
  "Polish my email": ["I fixed two typos, split the long second paragraph and moved your main ask to", "the top."],
  "Make it shorter": ["Here's a tighter version: “Thanks for the quick turnaround – the new draft", "reads much better.”"],
  "Fix the tone": ["I softened the opening and swapped the direct ask for a question, so it sounds", "friendlier."],
  "Draft a reply": ["Hi Sam, thanks for the update! Thursday works for me – I'll bring the", "revised numbers."],
};

/** Mirrors the reference recording (`videos/components/writing-assistant-dark.mp4`): a chip sends a prompt and a canned answer follows. */
export const Overview: Story = {
  render: (args) => {
    const [messages, setMessages] = useState<WritingAssistantMessage[]>([]);
    const [busy, setBusy] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const ask = (text: string) => {
      const [head, tail] = replies[text] ?? ["Here's a first pass – tell me what to change.", ""];
      setMessages((m) => [...m, { id: `u${m.length}`, role: "user", content: text }]);
      setBusy(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setMessages((m) => [...m, { id: `a${m.length}`, role: "assistant", content: tail ? <>{head} <span>{tail}</span></> : head }]);
        timer.current = setTimeout(() => setBusy(false), 1500);
      }, 700);
    };
    return (
      <WritingAssistant
        {...args}
        messages={messages}
        busy={busy}
        onSubmit={(text) => {
          args.onSubmit?.(text);
          ask(text);
        }}
        onNewChat={() => {
          clearTimeout(timer.current);
          setBusy(false);
          setMessages([]);
        }}
      />
    );
  },
};

export const Conversation: Story = {
  args: {
    messages: [
      { id: "1", role: "user", content: "Make it shorter" },
      { id: "2", role: "assistant", content: "Here's a tighter version – two sentences, same ask, friendlier close." },
    ],
  },
};

export const Typing: Story = { args: { defaultValue: "Polish my email to the billing team" } };
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the input value. */
export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState("Make it shorter");
    return <WritingAssistant {...args} value={value} onValueChange={setValue} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    name: "Quill",
    tagline: "O seu companheiro de escrita.",
    prompt: "O que vamos escrever?",
    placeholder: "Pergunte o que quiser...",
    suggestions: ["Melhorar o meu email", "Encurtar", "Corrigir o tom"],
    defaultValue: "Encurtar",
    labels: { send: "Enviar", dictate: "Ditar", you: "Você: ", assistant: "Assistente: " },
  },
};
