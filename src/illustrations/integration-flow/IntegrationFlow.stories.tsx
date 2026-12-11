import type { Meta, StoryObj } from "@storybook/react-vite";
import { IntegrationFlow } from "./IntegrationFlow";
import { ClickUpIcon, OktaIcon, PinwheelIcon, SlackIcon, SnowflakeIcon } from "../_parts";

const meta = {
  title: "Illustrations/Integration Flow",
  component: IntegrationFlow,
  tags: ["autodocs"],
  args: {
    items: [
      { name: "Okta", icon: <OktaIcon /> },
      { name: "Snowflake", icon: <SnowflakeIcon /> },
      { name: "Slack", icon: <SlackIcon /> },
      { name: "ClickUp", icon: <ClickUpIcon /> },
    ],
    itemTitle: "API Integration",
    sourceTitle: "Data Analysis",
    sourceSubtitle: "Centralized Data Processing",
    sourceIcon: <PinwheelIcon />,
    initialIndex: 2,
    autoPlay: true,
    interval: 4000,
  },
  argTypes: { interval: { control: { type: "range", min: 1000, max: 8000, step: 250 } } },
} satisfies Meta<typeof IntegrationFlow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Paused: Story = { args: { autoPlay: false, initialIndex: 1 } };
export const Controlled: Story = { args: { active: 3 } };
