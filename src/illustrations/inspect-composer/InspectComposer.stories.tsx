import type { Meta, StoryObj } from "@storybook/react-vite";
import { GmailIcon, SlackIcon, ClickUpIcon } from "../_parts/logos";
import { InspectComposer } from "./InspectComposer";

const meta = {
  title: "Illustrations/Inspect Composer",
  component: InspectComposer,
  tags: ["autodocs"],
  args: {
    message: "Ask the agents to ship the new pricing page",
    mode: "Auto",
    folder: "Work in a folder",
    connect: "Connect apps",
    apps: [<GmailIcon key="g" />, <SlackIcon key="s" />, <span key="c" className="text-[#ff5a8f]"><ClickUpIcon /></span>],
    autoPlay: true,
  },
  argTypes: { highlight: { control: "inline-radio", options: [undefined, "message", "toolbar", "footer", null] } },
} satisfies Meta<typeof InspectComposer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/inspect-composer-dark.mp4`). */
export const Overview: Story = {};
export const MessageSelected: Story = { args: { highlight: "message" } };
export const ToolbarSelected: Story = { args: { highlight: "toolbar" } };
export const FooterSelected: Story = { args: { highlight: "footer" } };
