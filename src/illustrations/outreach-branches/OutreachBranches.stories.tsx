import type { Meta, StoryObj } from "@storybook/react-vite";
import { GmailIcon } from "../_parts/logos";
import { OutreachBranches } from "./OutreachBranches";

const Slack = () => (
  <svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden>
    {[["#36c5f0", 0], ["#2eb67d", 90], ["#ecb22e", 180], ["#e01e5a", 270]].map(([c, r]) => (
      <g key={c as string} transform={`rotate(${r} 8 8)`} fill={c as string}>
        <rect x="5.9" y="1.1" width="2.3" height="5.3" rx="1.15" />
        <circle cx="3.9" cy="7" r="1.15" />
      </g>
    ))}
  </svg>
);

/** Notion's cube mark: a white box with a dark face holding an "N". */
const Notion = () => (
  <svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden>
    <rect x="1.8" y="1.6" width="12.400" height="12.800" rx="2" fill="#fff" />
    <rect x="3.200" y="2.900" width="9.600" height="9.600" rx="1" fill="#1b1b1e" />
    <path d="M5.300 4.700h1.600l2.800 4.200V4.700h1.200v6.600H9.300L6.500 7.100v4.200H5.300z" fill="#fff" />
  </svg>
);

const meta = {
  title: "Illustrations/Outreach Branches",
  component: OutreachBranches,
  tags: ["autodocs"],
  args: {
    branches: [
      { label: "Email", icon: <GmailIcon /> },
      { label: "Slack", icon: <Slack /> },
      { label: "Notion", icon: <Notion /> },
    ],
    autoPlay: true,
  },
} satisfies Meta<typeof OutreachBranches>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/outreach-branches-dark.mp4`). */
export const Overview: Story = {};
export const Still: Story = { args: { autoPlay: false } };

/** With `label` the illustration is exposed as one image; without it it stays decorative. */
export const Labelled: Story = { args: { label: "Outreach channels: email, Slack and Notion" } };
/** Translated accessible name and channel names. */
export const Translated: Story = {
  args: {
    label: "Canais de contacto: email, Slack e Notion",
    branches: [
      { label: "Correio eletrónico", icon: <GmailIcon /> },
      { label: "Slack", icon: <Slack /> },
      { label: "Notion", icon: <Notion /> },
    ],
  },
};
