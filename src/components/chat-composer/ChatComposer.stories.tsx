import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { fn } from "storybook/test";
import { CircleCheck, CircleDot, FolderClosed, Hand, ListTodo, Paperclip, PenLine, Blocks, Puzzle, ShieldAlert, Target } from "lucide-react";
import { ChatComposer, type ChatComposerProps } from "./ChatComposer";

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

const ClaudeGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path
      d="M8 1.2v13.6M1.2 8h13.6M3.200 3.200l9.600 9.600M12.800 3.200l-9.600 9.600M5.400 1.700l5.200 12.600M10.600 1.700L5.400 14.300M1.700 5.400l12.600 5.200M1.700 10.600l12.600-5.200"
      stroke="#d97757"
      strokeWidth="1.300"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);
const OpenAiGlyph = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.100" aria-hidden>
    <path d="M6.300 2.300a3 3 0 015 2.200 3 3 0 011.900 4.700 3 3 0 01-3 4.400 3 3 0 01-5-2.200 3 3 0 01-1.900-4.700 3 3 0 013-4.400zM6.300 2.300v6.400l3.400 2M11.300 4.500L5.700 7.700v3.900M13.200 9.200L7.600 6V3.700M9.700 13.600V7.300L6.300 5.300M4.700 11.500l5.600-3.200v-4M2.800 6.800l5.600 3.200v2.300" />
  </svg>
);
const AutoGlyph = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.200" strokeLinejoin="round" aria-hidden>
    <path d="M9.500 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
    <path d="M4.500 9l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
  </svg>
);

/** Every texture of the reference's demo: models, approval levels, "+" items, folders and the dictation bar. */
const referenceArgs = {
  modes: [
    { value: "auto", label: "Auto", icon: <AutoGlyph /> },
    { value: "fable-5.1", label: "Claude Fable 5.1", icon: <ClaudeGlyph /> },
    { value: "opus-5.5", label: "Claude Opus 5.5", icon: <ClaudeGlyph /> },
    { value: "sonnet-5.5", label: "Claude Sonnet 5.5", icon: <ClaudeGlyph /> },
    { value: "haiku-5.5", label: "Claude Haiku 5.5", icon: <ClaudeGlyph /> },
    { value: "gpt-5", label: "GPT-5", icon: <OpenAiGlyph /> },
    { value: "gpt-5-mini", label: "GPT-5 mini", icon: <OpenAiGlyph /> },
  ],
  approvalOptions: [
    { value: "ask", label: "Request approval", description: "Always ask before editing outside files or using the internet", icon: <Hand /> },
    { value: "auto", label: "Approve for me", description: "Only ask for potentially unsafe actions", icon: <CircleCheck /> },
    { value: "full", label: "Full access", description: "Unrestricted access to the internet and all files on your computer", icon: <ShieldAlert />, tone: "danger" },
  ],
  addMenu: [
    { id: "files", label: "Files and folders", icon: <Paperclip /> },
    { id: "claude", label: "Attach Claude", icon: <ClaudeGlyph /> },
    { id: "folder", label: "Work in a folder", description: "Choose a folder for this chat", icon: <FolderClosed /> },
    { id: "goal", label: "Goal", description: "Set a goal to keep working toward", icon: <Target /> },
    { id: "plan", label: "Plan mode", description: "Turn on plan mode", icon: <ListTodo /> },
    { id: "skill", label: "Record a skill", icon: <CircleDot /> },
    { id: "draw", label: "Draw", icon: <PenLine /> },
    { id: "apps", label: "Connect apps", description: "1 connected", icon: <Blocks />, group: "Plugins" },
    { id: "plugins", label: "Browse plugins", icon: <Puzzle />, group: "Plugins" },
  ],
  folders: [
    { id: "q3", label: "Q3 Campaign", icon: <FolderClosed /> },
    { id: "brand", label: "Brand assets", icon: <FolderClosed /> },
    { id: "hiring", label: "Hiring", icon: <FolderClosed /> },
    { id: "research", label: "Research", icon: <FolderClosed /> },
  ],
  appsMenu: true,
  recordable: true,
  onAddSelect: fn(),
  onApprovalModeChange: fn(),
  onLearnMore: fn(),
  onFolderChange: fn(),
  onAppSelect: fn(),
  onRecordingUse: fn(),
  onRecordingDiscard: fn(),
} satisfies Partial<ChatComposerProps>;

const WORDS = ["Draft", "a", "short", "update"];
const WORD_AT = [314, 744, 968, 1300];
const LEVELS = [0.89, 0.34, 0.38, 0.65, 0.27, 0.65, 0.62, 0.24, 0.99, 0.38, 0.55, 0.3, 0.8, 0.45];

/** Feeds the composer a simulated transcript and input levels while it records (an app feeds its speech-to-text). */
function DictationDemo(args: ChatComposerProps) {
  const [recording, setRecording] = useState(false);
  const [levels, setLevels] = useState<number[]>([]);
  const [transcript, setTranscript] = useState("");
  useEffect(() => {
    setLevels([]);
    setTranscript("");
    if (!recording) return;
    let n = 0;
    let tick = 0;
    const push = () => setLevels((l) => [...l.slice(-15), LEVELS[n++ % LEVELS.length]]);
    const timers = WORDS.map((_, i) => window.setTimeout(() => setTranscript(WORDS.slice(0, i + 1).join(" ")), WORD_AT[i]));
    timers.push(
      window.setTimeout(() => {
        push();
        tick = window.setInterval(push, 120);
      }, 265),
    );
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(tick);
    };
  }, [recording]);
  return (
    <ChatComposer
      {...args}
      recording={recording}
      onRecordingChange={(r) => {
        setRecording(r);
        args.onRecordingChange?.(r);
      }}
      transcript={transcript}
      levels={levels}
    />
  );
}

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
      { id: "gmail", label: "Gmail", icon: <MailGlyph /> },
      { id: "slack", label: "Slack", icon: <ChatGlyph /> },
      { id: "clickup", label: "ClickUp", icon: <TasksGlyph /> },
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

/** Mirrors the reference: every control opens what it opens there (models, approval levels, "+" menu, folders, apps, dictation). */
export const Overview: Story = {
  args: { ...referenceArgs, onAttach: undefined, onWorkspace: undefined, onRecordingChange: fn() },
  render: (args) => <DictationDemo {...args} />,
};

/** `size="small"`: the whole composer at 82% (13px text, 28px buttons), for cards and narrow panels. */
export const Small: Story = {
  args: { size: "small", workspaceLabel: undefined, connectLabel: undefined, apps: [], placeholder: "Ask for anything..." },
  render: (args) => (
    <div className="w-[600px] max-w-full">
      <ChatComposer {...args} />
    </div>
  ),
};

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
