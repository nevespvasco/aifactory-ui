import type { Meta, StoryObj } from "@storybook/react-vite";
import { Mail, Smartphone, Sun } from "lucide-react";
import { SettingsNotifications } from "./SettingsNotifications";

const meta = {
  title: "Screens/Settings Notifications",
  component: SettingsNotifications,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    userName: "Alex Morgan",
    title: "Notifications",
    description: "Choose what you hear about and where. Everything still lands in your inbox.",
    digestTitle: "Digest",
    digestDescription: "One email instead of many – what happened while you were away.",
    daily: { label: "Daily digest", hint: "Approvals waiting, runs that finished or failed, and mentions", checked: true },
    // Time options beyond 08:00 are not visible in the recording; neutral extra choices.
    sendAt: { label: "Send at", hint: "In your time zone, Europe/Vienna", value: "08:00", icon: <Sun />, options: ["07:00", "08:00", "09:00"].map((v) => ({ value: v, label: v })) },
    weekly: { label: "Weekly usage report", hint: "Credits spent, the busiest agents and the models used, every Monday", checked: false },
    typesTitle: "Notification types",
    typesDescription: "Choose where each one is delivered.",
    headerLeft: "Notify me about",
    headerRight: "Notify on",
    channels: [
      { value: "both", label: "Email and mobile", icon: <Mail /> },
      { value: "mobile", label: "Mobile", icon: <Smartphone /> },
      { value: "email", label: "Email", icon: <Mail /> },
    ],
    types: [
      { id: "mentions", label: "Mentions", hint: "Someone mentions you in a chat or a file", channel: "both" },
      { id: "replies", label: "Replies", hint: "Answers to your comments", channel: "both" },
      { id: "approvals", label: "Approvals", hint: "An agent waits for your OK before it acts", channel: "both" },
      { id: "finished", label: "Finished runs", hint: "An agent you started is done", channel: "mobile" },
      { id: "failed", label: "Failed runs", hint: "A run stopped with an error or ran out of budget", channel: "both" },
      { id: "shared", label: "Shared with you", hint: "Chats, folders and agents others share", channel: "email" },
      { id: "access", label: "Access requests", hint: "People asking to join a folder or agent you own", channel: "email" },
    ],
  },
  argTypes: { sendAt: { control: false }, channels: { control: false }, types: { control: false } },
} satisfies Meta<typeof SettingsNotifications>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/settings-notifications-dark.mp4`). */
export const Overview: Story = {};
