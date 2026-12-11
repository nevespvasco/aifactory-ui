import type { Meta, StoryObj } from "@storybook/react-vite";
import { GitHubIcon, NotionIcon, OpenAIIcon, SlackIcon, StripeIcon } from "../_parts/logos";
import { InspectAgentCard } from "./InspectAgentCard";

const mark = (node: React.ReactNode) => <span className="text-[14px]">{node}</span>;

const meta = {
  title: "Illustrations/Inspect Agent Card",
  component: InspectAgentCard,
  tags: ["autodocs"],
  args: {
    name: "Coder",
    model: "GPT-6 Sol",
    icon: <OpenAIIcon />,
    status: "Running",
    task: { text: "Build the page and wire up checkout", apps: [mark(<GitHubIcon />), mark(<StripeIcon />)], meta: "$0.42 · 48s" },
    previous: { text: "Compare the pricing of five competitors", apps: [mark(<NotionIcon />), mark(<SlackIcon />)], meta: "$0.18 · 55s" },
    autoPlay: true,
  },
  argTypes: { highlight: { control: "inline-radio", options: [undefined, "header", "task", null] } },
} satisfies Meta<typeof InspectAgentCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/inspect-agent-card-dark.mp4`). */
export const Overview: Story = {};
export const HeaderSelected: Story = { args: { highlight: "header" } };
export const TaskSelected: Story = { args: { highlight: "task" } };
