import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { OnboardingBrand } from "./OnboardingBrand";

const meta = {
  title: "Screens/Onboarding Brand",
  component: OnboardingBrand,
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
    title: "What's your company called?",
    subtitle: "Your assistant introduces itself with it. Add short forms, too.",
    placeholder: "Add a short form",
    addLabel: "Add",
    names: ["Northwind", "Northwind Co."],
    hint: "The first name is the one your assistant uses",
    preview: {
      assistantTitle: "Your assistant",
      assistantName: "Northwind Assistant",
      draft: "Draft",
      greeting: "Hi, I'm the Northwind assistant – ask me anything about our products, plans or your account.",
      answersToLabel: "Also answers to",
      conversationsTitle: "Conversations",
      knowledgeTitle: "Knowledge",
      knowledgeSource: "northwind.com",
      knowledgeStatus: "Learning",
    },
    onChange: fn(),
    onBack: fn(),
    onLogOut: fn(),
  },
  argTypes: { names: { control: false }, preview: { control: false } },
} satisfies Meta<typeof OnboardingBrand>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/onboarding-brand-dark.mp4`). */
export const Overview: Story = {};
