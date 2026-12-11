import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FolderClosed, FolderOpen, House, LayoutGrid, MessageSquare, BarChart3 } from "lucide-react";
import { CalendarIcon, DriveIcon, HubSpotIcon, LinearIcon, NotionIcon, SlackIcon } from "@/components/autonomy-dial/brandIcons";
import { OnboardingScreen } from "./Onboarding";

void FolderClosed;
const ic = "size-[18px] stroke-[1.5]";

const meta = {
  title: "Screens/Onboarding",
  component: OnboardingScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    userName: "Alex Morgan",
    activeNavId: "home",
    nav: [
      {
        id: "main",
        items: [
          { id: "home", label: "Home", icon: <House className={ic} /> },
          { id: "chat", label: "Chat", icon: <MessageSquare className={ic} /> },
          { id: "analytics", label: "Analytics", icon: <BarChart3 className={ic} /> },
          { id: "integrations", label: "Integrations", icon: <LayoutGrid className={ic} /> },
        ],
      },
      {
        id: "projects",
        label: "Projects",
        items: ["Q3 Campaign", "Brand assets", "Hiring", "Research"].map((l) => ({ id: l, label: l, icon: <FolderOpen className={ic} /> })),
      },
    ],
    promo: { tab: "New in Acme", eyebrow: "New in Acme", title: "Shared folders", link: "Full changelog" },
    progress: { title: "Getting started", percent: 13, status: "13% done", cta: "Great start!" },
    breadcrumb: ["Home", "Getting started"],
    eyebrow: "Getting started",
    heading: "Welcome to Acme, Alex",
    description: "A few quick steps – about two minutes.",
    steps: [
      { id: "workspace", title: "Workspace", meta: "Acme · 2–10 people", status: "done" },
      { id: "tools", title: "Connect your tools", meta: "In progress", status: "current" },
      { id: "team", title: "Invite your team", meta: "Under a minute", status: "todo" },
      { id: "agent", title: "Your first agent", meta: "About 1 min", status: "todo" },
    ],
    stepIndex: 1,
    progressLabel: "1 of 4 done",
    help: { title: "Need a hand?", description: "Book a free 15-minute setup call" },
    title: "Connect your tools",
    subtitle: "Your agents can read from and act in the apps you connect. Change this anytime.",
    connectedLabel: "Connected",
    tools: [
      { id: "slack", name: "Slack", description: "Ask your agents from any channel and get their reports there.", icon: <SlackIcon />, connected: true },
      { id: "notion", name: "Notion", description: "Search pages while you chat and save answers as docs.", icon: <NotionIcon /> },
      { id: "drive", name: "Google Drive", description: "Pick files from Drive and let agents read them for context.", icon: <DriveIcon /> },
      { id: "hubspot", name: "HubSpot", description: "Look up contacts and deals, and log what agents find.", icon: <HubSpotIcon /> },
      { id: "linear", name: "Linear", description: "Turn requests from chat into issues and follow them to release.", icon: <LinearIcon /> },
      { id: "calendar", name: "Google Calendar", description: "Schedule agent runs and prepare briefs before meetings.", icon: <CalendarIcon /> },
    ],
    skipLabel: "Skip for now",
    backLabel: "Back",
    continueLabel: "Continue",
    onSkip: fn(),
    onBack: fn(),
    onContinue: fn(),
    onToolChange: fn(),
  },
  argTypes: { nav: { control: false }, steps: { control: false }, tools: { control: false } },
} satisfies Meta<typeof OnboardingScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/onboarding-dark.mp4`). */
export const Overview: Story = {};
