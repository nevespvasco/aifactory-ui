import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { OnboardingTone } from "./OnboardingTone";

const meta = {
  title: "Screens/Onboarding Tone",
  component: OnboardingTone,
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
    title: "How should your assistant sound?",
    subtitle: "Give it a name, a voice and someone to ask.",
    name: { label: "Name", value: "Northwind Assistant" },
    tone: { label: "Tone", value: "neutral", options: [{ value: "friendly", label: "Friendly" }, { value: "neutral", label: "Neutral" }, { value: "formal", label: "Formal" }] },
    length: { label: "Reply length", value: "balanced", options: [{ value: "short", label: "Short" }, { value: "balanced", label: "Balanced" }, { value: "detailed", label: "Detailed" }] },
    handover: { label: "Hand over to a person", hint: "When it can't answer for sure", checked: true, email: "support@northwind.com" },
    continueLabel: "Continue",
    preview: {
      testChatTitle: "Test chat",
      question: "Can I change my plan mid-month?",
      assistantName: "Northwind Assistant",
      answer: "Yes. You can change your plan at any time; the difference is prorated.",
      note: "Not sure? It hands over to",
      noteLink: "support@northwind.com",
    },
    onContinue: fn(),
    onBack: fn(),
    onLogOut: fn(),
  },
  argTypes: { tone: { control: false }, length: { control: false }, preview: { control: false } },
} satisfies Meta<typeof OnboardingTone>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/onboarding-tone-dark.mp4`). */
export const Overview: Story = {};
