import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { OnboardingWebsite } from "./OnboardingWebsite";

const meta = {
  title: "Screens/Onboarding Website",
  component: OnboardingWebsite,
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
    title: "What's your company's website?",
    subtitle: "Your assistant learns from it. Add your docs or help center, too.",
    placeholder: "Website or docs domain",
    addLabel: "Add domain",
    continueLabel: "Continue",
    domains: ["northwind.com"],
    preview: {
      knowledgeTitle: "Knowledge",
      knowledgeStatus: "Queued",
      testChatTitle: "Test chat",
      question: "Can I change my plan mid-month?",
      assistantName: "Northwind Assistant",
      answer: "Yes. You can change your plan at any time; the difference is prorated.",
      note: "It answers everything itself",
    },
    onChange: fn(),
    onContinue: fn(),
    onBack: fn(),
    onLogOut: fn(),
  },
  argTypes: { domains: { control: false }, preview: { control: false } },
} satisfies Meta<typeof OnboardingWebsite>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/onboarding-website-dark.mp4`). */
export const Overview: Story = {};
