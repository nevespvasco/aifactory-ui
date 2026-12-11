import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Sparkles } from "lucide-react";
import { AutonomyDial, type AutonomyAction } from "./AutonomyDial";
import { DriveIcon, GmailIcon, HubSpotIcon, NotionIcon, StripeIcon } from "./brandIcons";

const actions: AutonomyAction[] = [
  { id: "read", label: "Read files and docs", icon: <NotionIcon />, risk: "safe", lockable: false },
  { id: "draft", label: "Draft emails", icon: <GmailIcon />, risk: "safe", lockable: false },
  { id: "crm", label: "Update CRM records", icon: <HubSpotIcon />, risk: "risky", lockable: false },
  { id: "send", label: "Send emails", icon: <GmailIcon />, risk: "risky", lockable: false },
  { id: "delete", label: "Delete files", icon: <DriveIcon />, risk: "destructive" },
  { id: "spend", label: "Spend money", icon: <StripeIcon />, risk: "destructive" },
];

const meta = {
  title: "Agents/Autonomy Dial",
  component: AutonomyDial,
  tags: ["autodocs"],
  args: {
    title: "Sales agent",
    description: "What it may do without asking you",
    icon: <Sparkles />,
    actions,
    defaultMode: "risky",
    defaultLockedIds: ["spend"],
    onModeChange: fn(),
    onLockedChange: fn(),
  },
  argTypes: {
    icon: { control: false },
    mode: { control: "inline-radio", options: [undefined, "ask", "risky", "auto"] },
    defaultMode: { control: "inline-radio", options: ["ask", "risky", "auto"] },
  },
} satisfies Meta<typeof AutonomyDial>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/components/autonomy-dial-dark.mp4`):
 * choose "Full auto" to move rows up, then lock "Delete files" to send it back.
 */
export const Overview: Story = {};

export const FullAuto: Story = { args: { defaultMode: "auto" } };
export const FullAutoWithLocks: Story = { args: { defaultMode: "auto", defaultLockedIds: ["spend", "delete"] } };
export const AlwaysAsk: Story = { args: { defaultMode: "ask" } };
export const Disabled: Story = { args: { disabled: true } };
