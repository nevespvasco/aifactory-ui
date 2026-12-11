import type { Meta, StoryObj } from "@storybook/react-vite";
import { AssistantOverview } from "./AssistantOverview";
import { assistantProgress, assistantPromo, assistantSidebar, homeComposerText } from "../assistant-home/AssistantHome.stories";

/** Intensity 0-3 per cell, column-major (40 columns x 7 rows), sampled from the full-res last frame of the recording (cell colours classified into 4 levels). */
const cells = `0201100011000001211001212200212210012211001212100111110022221001112200222320021122103222201122221132213103222300332220032331012313200323131022223001223101231231023222113322201233222133222013233221232332132332212233310323332233233123333321333331133233123233311333321233333123333322`.split("").map(Number);

const meta = {
  title: "Screens/Assistant Overview",
  component: AssistantOverview,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    userName: "Alex Morgan",
    sidebar: assistantSidebar,
    promo: assistantPromo,
    progress: assistantProgress,
    brandName: "affectUI",
    composer: homeComposerText,
    activity: { title: "Activity", cells, summary: "872 chats · 214 files · 38 automations", range: "Feb – Nov" },
    recent: {
      title: "Recent chats",
      more: "6 more",
      rows: [
        { id: "1", label: "Q3 launch messaging", meta: "2 hours ago" },
        { id: "2", label: "Ad hooks for the linen overshirt", meta: "Yesterday" },
        { id: "3", label: "Logo usage on partner sites", meta: "3 days ago" },
      ],
    },
    usage: { title: "Usage", value: "1,284", of: "/ 2,000 credits", percent: 64, resets: "Resets Dec 1" },
    files: {
      title: "Files made for you",
      more: "11 more",
      rows: [
        { id: "1", kind: "doc", label: "q3-launch-plan.md", meta: "1 hour ago" },
        { id: "2", kind: "sheet", label: "budget-by-channel.csv", meta: "Yesterday" },
        { id: "3", kind: "sheet", label: "competitor-pricing.csv", meta: "Tue" },
      ],
    },
    month: {
      title: "This month",
      stats: [
        { label: "Chats", value: "36", delta: "+12", tone: "up" },
        { label: "Files made", value: "14", delta: "−3", tone: "down" },
      ],
    },
  },
  argTypes: { sidebar: { control: false }, activity: { control: false } },
} satisfies Meta<typeof AssistantOverview>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/assistant-overview-dark.mp4`). */
export const Overview: Story = {};
