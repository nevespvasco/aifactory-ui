import type { Meta, StoryObj } from "@storybook/react-vite";
import { IntegrationBeam } from "./IntegrationBeam";
import { DriveIcon, FlowerMark, GmailIcon, HubSpotIcon, LinearIcon, NotionIcon, SlackIcon } from "../_parts";

const meta = {
  title: "Illustrations/Integration Beam",
  component: IntegrationBeam,
  tags: ["autodocs"],
  args: {
    hub: <FlowerMark />,
    left: [
      { label: "Slack", icon: <SlackIcon /> },
      { label: "Notion", icon: <NotionIcon /> },
      { label: "Gmail", icon: <GmailIcon /> },
    ],
    right: [
      { label: "HubSpot", icon: <HubSpotIcon /> },
      { label: "Linear", icon: <LinearIcon /> },
      { label: "Google Drive", icon: <DriveIcon /> },
    ],
    syncingLabel: "Syncing...",
    connectedLabel: "6 connected",
    autoPlay: true,
    accent: "#5b7cff",
  },
  argTypes: { status: { control: "inline-radio", options: [undefined, "syncing", "connected"] }, accent: { control: "color" } },
} satisfies Meta<typeof IntegrationBeam>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Syncing: Story = { args: { status: "syncing" } };
export const Connected: Story = { args: { status: "connected" } };
