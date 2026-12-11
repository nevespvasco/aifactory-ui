import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ChatComposer } from "./ChatComposer";

/** Simplified third-party glyphs (brand marks are passed in as `icon`). */
const FolderGlyph = () => (
  <svg viewBox="0 0 18 18" aria-hidden>
    <path d="M1.500 4.500a2 2 0 012-2h3.200l1.800 1.800h4a2 2 0 012 2V7h-13z" fill="#1d8fe6" />
    <rect x="1.500" y="5.800" width="15" height="9.700" rx="2.200" fill="#3fb4ff" />
  </svg>
);
const MailGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M1.500 12.500v-8l2.500 1.900v6.100z" fill="#4285f4" />
    <path d="M14.500 12.500v-8L12 6.400v6.100z" fill="#34a853" />
    <path d="M1.500 4.500L8 9.300l6.500-4.800V3.700c0-1-1.200-1.600-2-1L8 6 3.500 2.700c-.8-.6-2 0-2 1z" fill="#ea4335" />
  </svg>
);
const ChatGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect x="6.200" y="1" width="2.600" height="6" rx="1.300" fill="#36c5f0" />
    <rect x="1" y="7.200" width="6" height="2.600" rx="1.300" fill="#2eb67d" transform="translate(0 -.6)" />
    <rect x="7.200" y="9" width="2.600" height="6" rx="1.300" fill="#e01e5a" />
    <rect x="9" y="6.200" width="6" height="2.600" rx="1.300" fill="#ecb22e" />
  </svg>
);
const TasksGlyph = () => (
  <svg viewBox="0 0 16 16" fill="none" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 6.500L8 2.500l5 4" stroke="#fa5fa0" />
    <path d="M3 11c1.300 1.600 3 2.500 5 2.500s3.700-.9 5-2.500" stroke="#7b68ee" />
  </svg>
);

const meta = {
  title: "AI/Chat Composer",
  component: ChatComposer,
  tags: ["autodocs"],
  args: {
    placeholder: "Start by typing...",
    approvalLabel: "Request approval",
    modes: [
      { value: "auto", label: "Auto", description: "Picks the best model" },
      { value: "fast", label: "Fast", description: "Quick answers" },
      { value: "deep", label: "Deep", description: "Longer reasoning" },
    ],
    defaultMode: "auto",
    workspaceLabel: "Work in a folder",
    workspaceIcon: <FolderGlyph />,
    connectLabel: "Connect apps",
    apps: [
      { id: "mail", label: "Mail", icon: <MailGlyph /> },
      { id: "chat", label: "Chat", icon: <ChatGlyph /> },
      { id: "tasks", label: "Tasks", icon: <TasksGlyph /> },
    ],
    onValueChange: fn(),
    onSubmit: fn(),
    onAttach: fn(),
    onApprovalChange: fn(),
    onModeChange: fn(),
    onVoice: fn(),
    onWorkspace: fn(),
    onConnect: fn(),
  },
  argTypes: { workspaceIcon: { control: false }, apps: { control: false } },
} satisfies Meta<typeof ChatComposer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/chat-composer-dark.mp4`). */
export const Overview: Story = {};

export const WithText: Story = { args: { defaultValue: "Summarise yesterday's support tickets", defaultApproval: true } };
export const Sending: Story = { args: { defaultValue: "Summarise yesterday's support tickets", sending: true } };
export const Disabled: Story = { args: { disabled: true } };
export const Minimal: Story = {
  args: { approvalLabel: undefined, modes: [], onVoice: undefined, workspaceLabel: undefined, connectLabel: undefined, apps: [] },
};

/** Icon-only approval toggle (`approvalIconOnly`): the label stays as aria-label/tooltip. */
export const IconOnlyApproval: Story = { args: { approvalIconOnly: true } };

/** `size="compact"` (64px field) and `minHeight` for denser chat panes. */
export const Compact: Story = { args: { size: "compact", approvalIconOnly: true } };

/** `header` slot above the textarea. */
export const WithHeader: Story = {
  args: {
    size: "compact",
    header: <div className="px-[17px] pt-3 text-[13px] text-muted">Replying in #support</div>,
  },
};

/** The app owns the text, the approval toggle and the mode, and learns about every change. */
export const Controlled: Story = {
  render: (args) => {
    const [text, setText] = useState("Summarise yesterday's support tickets");
    const [approval, setApproval] = useState(true);
    const [mode, setMode] = useState("fast");
    return (
      <ChatComposer
        {...args}
        value={text}
        onValueChange={setText}
        onSubmit={(v) => {
          args.onSubmit?.(v);
          setText("");
        }}
        approval={approval}
        onApprovalChange={setApproval}
        mode={mode}
        onModeChange={setMode}
      />
    );
  },
};

/** Every UI text replaced through `labels` (and the texts that are props). */
export const Translated: Story = {
  args: {
    placeholder: undefined,
    approvalLabel: "Pedir aprovação",
    workspaceLabel: "Trabalhar numa pasta",
    connectLabel: "Ligar apps",
    modes: [
      { value: "auto", label: "Automático", description: "Escolhe o melhor modelo" },
      { value: "fast", label: "Rápido", description: "Respostas curtas" },
      { value: "deep", label: "Profundo", description: "Raciocínio mais longo" },
    ],
    labels: {
      placeholder: "Comece por escrever...",
      addAttachment: "Adicionar anexo",
      dictate: "Ditar",
      sendMessage: "Enviar mensagem",
    },
  },
};
