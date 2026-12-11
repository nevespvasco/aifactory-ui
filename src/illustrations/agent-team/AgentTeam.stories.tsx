import type { Meta, StoryObj } from "@storybook/react-vite";
import { GmailIcon, HubSpotIcon, SalesforceIcon, SlackIcon } from "../_parts/logos";
import { LinkedInMark } from "../_parts/extra-brand-marks";
import { AgentTeam } from "./AgentTeam";

const meta = {
  title: "Illustrations/Agent Team",
  component: AgentTeam,
  tags: ["autodocs"],
  args: {
    prompt: "Build a team to work my inbound pipeline",
    members: [
      // placeholder: not shown in recording (portraits)
      { role: "Lead Researcher", tone: "rose", apps: [<LinkedInMark key="l" />, <HubSpotIcon key="h" />] },
      { role: "Inbound Qualifier", tone: "olive", apps: [<HubSpotIcon key="h" />, <SlackIcon key="s" />] },
      { role: "Outbound SDR", tone: "ember", apps: [<GmailIcon key="g" />, <SalesforceIcon key="f" />] },
    ],
    autoPlay: true,
    hold: 4.5,
  },
} satisfies Meta<typeof AgentTeam>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/agent-team-dark.mp4`). Portraits are neutral placeholders. */
export const Overview: Story = {};
export const Static: Story = { args: { autoPlay: false } };
