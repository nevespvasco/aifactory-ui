import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { BarChart3, BookOpen, FileText, ImagePlus, Presentation, Search, Table2 } from "lucide-react";
import { AssistantHome } from "./AssistantHome";

export const assistantSidebar = {
  newChat: "New chat",
  folders: "Folders",
  integrations: "Integrations",
  pinnedLabel: "Pinned",
  pinned: ["Q3 launch messaging"],
  projectsLabel: "Projects",
  projects: ["Q3 Campaign", "Brand assets", "Hiring", "Research"],
  projectChats: [
    { id: "hooks", label: "Ad hooks for the linen overshirt", unread: true },
    { id: "budget", label: "Q3 budget split by channel" },
  ],
  chatsLabel: "Chats",
  chats: ["Onboarding email draft", "August content calendar"],
};
export const assistantPromo = { tab: "New in Acme", eyebrow: "New in Acme", title: "Shared folders", link: "Full changelog" };
export const assistantProgress = { title: "Getting started", percent: 13, status: "13% done", cta: "Great start!" };
export const homeComposerText = { placeholder: "Help me brainstorm ideas for...", approvalLabel: "Request approval", workspaceLabel: "Work in a folder", connectLabel: "Connect apps" };
const i = "size-4";
export const homeActions = [
  { id: "knowledge", label: "Company knowledge", icon: <BookOpen className={i} /> },
  { id: "doc", label: "Create document", icon: <FileText className={i} /> },
  { id: "deck", label: "Create presentation", icon: <Presentation className={i} /> },
  { id: "table", label: "Create table", icon: <Table2 className={i} /> },
  { id: "image", label: "Generate image", icon: <ImagePlus className={i} /> },
  { id: "research", label: "Deep research", icon: <Search className={i} /> },
  { id: "viz", label: "Visualize data", icon: <BarChart3 className={i} /> },
];

const meta = {
  title: "Screens/Assistant Home",
  component: AssistantHome,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    userName: "Alex Morgan",
    sidebar: assistantSidebar,
    promo: assistantPromo,
    progress: assistantProgress,
    greeting: "Good afternoon! What's next on your list?",
    composer: homeComposerText,
    actions: homeActions,
    onAction: fn(),
  },
  argTypes: { actions: { control: false }, sidebar: { control: false } },
} satisfies Meta<typeof AssistantHome>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/assistant-home-dark.mp4`). */
export const Overview: Story = {};
