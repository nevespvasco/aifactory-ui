import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentWorkbench, type WorkbenchStep } from "./AgentWorkbench";
import { CalendarIcon, DriveIcon, ExcelIcon, FolderIcon, GmailIcon, PdfIcon, WordIcon } from "../autonomy-dial/brandIcons";

/** Flat illustrated portrait standing in for the photo used in the recording. */
const Portrait = () => (
  <svg viewBox="0 0 64 64" className="size-full">
    <rect width="64" height="64" fill="#a9c0dc" />
    <ellipse cx="32" cy="27" rx="15" ry="17" fill="#1d1a1b" />
    <path d="M8 64c2-14 12-19 24-19s22 5 24 19z" fill="#2c3e5a" />
    <rect x="27" y="36" width="10" height="11" rx="4" fill="#dcae90" />
    <ellipse cx="32" cy="29" rx="10.500" ry="12.500" fill="#dcae90" />
    <path d="M21 26c1-9 7-12 12-12s10 3 10 11c-5 0-11-2-14-6-2 4-5 6-8 7z" fill="#1d1a1b" />
  </svg>
);

const AssistantGlyph = () => (
  <svg viewBox="0 0 13 13" className="size-[13px]">
    {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={1 + c * 4} y={1 + r * 4} width="3" height="3" rx=".7" fill="#4a74d4" opacity={r === 0 || c === 1 ? 1 : 0.45} />))}
  </svg>
);

const steps: WorkbenchStep[] = [
  { id: "request", label: "Reading Ryan's request", target: { type: "user" } },
  { id: "budget", label: "Reading budget-q4.xlsx", target: { type: "file", id: "budget" } },
  { id: "calendar", label: "Checking Marc's calendar next week", target: { type: "tool", id: "calendar" } },
];

const meta = {
  title: "Agents/Agent Workbench",
  component: AgentWorkbench,
  tags: ["autodocs"],
  args: {
    user: { name: "Ryan Brooks", avatar: <Portrait />, message: "Find 30 minutes with Marc next week and send him the Q4 budget before we meet." },
    assistant: { name: "Assistant", description: "Works in your Google account", icon: <AssistantGlyph /> },
    files: {
      title: "Uploaded files",
      icon: <FolderIcon />,
      items: [
        { id: "budget", name: "budget-q4.xlsx", icon: <ExcelIcon />, meta: "48 KB" },
        { id: "brief", name: "kickoff-brief.docx", icon: <WordIcon />, meta: "6 pages" },
        { id: "contract", name: "vendor-contract.pdf", icon: <PdfIcon />, meta: "12 pages" },
      ],
    },
    tools: [
      { id: "gmail", name: "Gmail", icon: <GmailIcon />, description: "Read & send · ryan@lumen.app", lastAction: "Sent the weekly digest", lastTime: "2h ago" },
      { id: "calendar", name: "Google Calendar", icon: <CalendarIcon />, description: "Read & book · Work", lastAction: "Moved the design review", lastTime: "Yesterday" },
      { id: "drive", name: "Google Drive", icon: <DriveIcon />, description: "Read & share · Finance", lastAction: "Found the Q3 report", lastTime: "Mon" },
    ],
    steps,
    autoPlay: false,
    stepMs: 2000,
    onStepChange: fn(),
  },
  argTypes: { activeStep: { control: { type: "number", min: 0, max: steps.length } } },
} satisfies Meta<typeof AgentWorkbench>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-workbench-dark.mp4`): a new step every two seconds. */
export const Overview: Story = {
  args: { autoPlay: true },
  render: (args) => (
    <div className="min-h-[424px] max-w-full">
      <AgentWorkbench {...args} />
    </div>
  ),
};

export const ReadingRequest: Story = { args: { activeStep: 0 } };
export const ReadingFile: Story = { args: { activeStep: 1 } };
export const CallingTool: Story = { args: { activeStep: 2 } };
export const Done: Story = {};

/** The app owns the active step and moves it with a slider. */
export const Controlled: Story = {
  render: (args) => {
    const [active, setActive] = useState(1);
    return (
      <div className="flex flex-col gap-4">
        <input type="range" min={0} max={steps.length} value={active} onChange={(e) => setActive(Number(e.target.value))} aria-label="Active step" />
        <AgentWorkbench {...args} activeStep={active} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    activeStep: 2,
    labels: {
      workbench: (name) => `Bancada de ${name}`,
      request: (name) => `Pedido de ${name}`,
      done: "Concluído",
      working: "A trabalhar",
      activity: "Atividade",
      fileCount: (n) => `${n} ${n === 1 ? "ficheiro" : "ficheiros"}`,
      tools: "Ferramentas",
      calling: "A chamar",
      ready: "Pronta",
    },
  },
};
