import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { LayoutGrid } from "lucide-react";
import { OnboardingReady } from "./OnboardingReady";

const meta = {
  title: "Screens/Onboarding Ready",
  component: OnboardingReady,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    backLabel: "Back",
    loggedInAs: "Logged in as",
    email: "alex@northwind.com",
    logOutLabel: "Log out",
    copyright: "© 2026 Lumen",
    footerLinks: ["Terms", "Privacy"],
    steps: 4,
    title: "Your assistant is ready",
    subtitle: "Here's what it knows. You can change all of it later.",
    summary: [
      { id: "source", label: "Learns from", value: "northwind.com" },
      { id: "name", label: "Name", value: "Northwind Assistant", icon: <LayoutGrid className="size-3.5 text-info" /> },
      { id: "voice", label: "Voice", value: "Neutral, balanced replies" },
      { id: "handover", label: "Hands over to", value: "support@northwind.com" },
    ],
    editLabel: "Edit",
    openLabel: "Open dashboard",
    preview: {
      workspace: "Northwind",
      header: "Overview",
      tabs: ["Overview", "Conversations", "Knowledge", "Settings"],
      stats: [{ label: "Knowledge", value: "1 source" }, { label: "Conversations", value: "0" }],
      assistantTitle: "Your assistant",
      assistantName: "Northwind Assistant",
      live: "Live",
      greeting: "Hi, I'm Northwind Assistant – ask me anything about our products, plans or your account.",
      answersToLabel: "Also answers to",
      answersTo: "Northwind Co.",
      conversationsTitle: "Conversations",
    },
    onEdit: fn(),
    onOpen: fn(),
    onBack: fn(),
    onLogOut: fn(),
  },
  argTypes: { summary: { control: false }, preview: { control: false } },
} satisfies Meta<typeof OnboardingReady>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/onboarding-ready-dark.mp4`). */
export const Overview: Story = {};
