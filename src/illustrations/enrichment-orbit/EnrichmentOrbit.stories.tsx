import type { Meta, StoryObj } from "@storybook/react-vite";
import { EnrichmentOrbit } from "./EnrichmentOrbit";
import { GmailIcon, NotionIcon, SlackIcon } from "../_parts";

const meta = {
  title: "Illustrations/Enrichment Orbit",
  component: EnrichmentOrbit,
  tags: ["autodocs"],
  args: { period: 24 },
  argTypes: { period: { control: { type: "range", min: 0, max: 60, step: 1 } } },
} satisfies Meta<typeof EnrichmentOrbit>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const BrandNodes: Story = {
  args: { nodes: [<SlackIcon key="s" />, <NotionIcon key="n" />, <GmailIcon key="g" />] },
};
export const Frozen: Story = { args: { period: 0 } };
