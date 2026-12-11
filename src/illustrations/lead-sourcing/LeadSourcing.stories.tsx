import type { Meta, StoryObj } from "@storybook/react-vite";
import { LeadSourcing } from "./LeadSourcing";
import { GmailIcon, OpenAIIcon, SlackIcon, SlashMark } from "../_parts";

const meta = {
  title: "Illustrations/Lead Sourcing",
  component: LeadSourcing,
  tags: ["autodocs"],
  args: {
    center: <OpenAIIcon style={{ color: "#fff" }} />,
    left: <GmailIcon />,
    right: <SlashMark style={{ color: "#fff" }} />,
    glow: ["#f4a46c", "#8b7cff"],
    pulse: true,
  },
} satisfies Meta<typeof LeadSourcing>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const FilledSlots: Story = { args: { corners: [<SlackIcon key="s" />, undefined, undefined, <GmailIcon key="g" />] } };
