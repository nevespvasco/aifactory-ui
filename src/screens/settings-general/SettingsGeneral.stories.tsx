import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SettingsGeneral, settingsGroups } from "./SettingsGeneral";

const meta = {
  title: "Screens/Settings General",
  component: SettingsGeneral,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    groups: settingsGroups,
    activeKey: "general",
    userName: "Alex Morgan",
    title: "General",
    description: "Set up the basics of your workspace.",
    icon: { label: "Workspace icon", hint: "Square, PNG or JPEG, up to 512 KB", initial: "A", uploadLabel: "Upload" },
    name: { label: "Workspace name", hint: "Shown in the sidebar and in invites", value: "Acme" },
    url: { label: "Workspace URL", hint: "Changing it breaks links people have saved", prefix: "app.workspace.ai/", value: "acme" },
    context: {
      title: "Company context",
      description: "Added to every chat in this workspace, so the assistant already knows how your company works. Keep it short – it counts toward every message.",
      placeholder: "E.g. We have three business units – Sales, Operations and Finance. Common terms: CRM (customer relationship management), SLA (service level agreement). Regional leads escalate to the COO.",
      hint: "Two or three short paragraphs work best: what the company does, how it's organised and the terms people use. Leave out slogans and history.",
      maxLength: 2000,
    },
    danger: { title: "Danger zone", label: "Delete workspace", hint: "All chats, files and agents of Acme go for good, for every member.", action: "Delete workspace" },
    onUpload: fn(),
    onDelete: fn(),
  },
  argTypes: { groups: { control: false } },
} satisfies Meta<typeof SettingsGeneral>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/settings-general-dark.mp4`). */
export const Overview: Story = {};
