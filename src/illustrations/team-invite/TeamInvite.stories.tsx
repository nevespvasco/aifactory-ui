import type { Meta, StoryObj } from "@storybook/react-vite";
import { TeamInvite } from "./TeamInvite";

const meta = {
  title: "Illustrations/Team Invite",
  component: TeamInvite,
  tags: ["autodocs"],
  args: {
    // placeholder: not shown in recording (portraits)
    owner: { name: "Team owner", tone: "rose" },
    member: { name: "Teammate", tone: "sand" },
    invitee: { name: "Invitee", tone: "slate" },
    autoPlay: true,
  },
  argTypes: { time: { control: { type: "range", min: 0, max: 5.2, step: 0.1 } } },
} satisfies Meta<typeof TeamInvite>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/team-invite-dark.mp4`). Portraits are neutral placeholders. */
export const Overview: Story = {};
export const Dragging: Story = { args: { time: 1.0 } };
export const Connected: Story = { args: { time: 3.4 } };
