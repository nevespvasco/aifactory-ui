import type { Meta, StoryObj } from "@storybook/react-vite";
import { File } from "lucide-react";
import { ActivityMention, AgentActivityLog, type ActivityAgent, type ActivityEvent } from "./AgentActivityLog";
import { FigmaIcon, GitHubIcon, NotionIcon, SlackIcon, StripeIcon } from "./story-icons";

const agents: ActivityAgent[] = [
  { id: "builder", name: "Builder", color: "#467cdd", pattern: ["111", "010", "101"], lane: 0 },
  { id: "checkout", name: "Checkout agent", color: "#8b5cf6", pattern: ["101", "111"], lane: 1 },
  { id: "copy", name: "Copy agent", color: "#e5488e", pattern: ["101", "101", "111"], lane: 2 },
];

const FileIcon = () => <File strokeWidth={1.75} />;

const events: ActivityEvent[] = [
  { id: "e1", agentId: "builder", group: "Plan", action: "read the brief in", target: { icon: <SlackIcon />, label: "#pricing-launch", kind: "Read:", href: "#pricing-launch" }, time: "9:12 AM" },
  { id: "e2", agentId: "builder", group: "Plan", action: "pulled the frames from", target: { icon: <FigmaIcon />, label: "Pricing / Desktop", kind: "Tool:", href: "#pricing-desktop" }, time: "9:13 AM" },
  { id: "e3", agentId: "builder", group: "Plan", action: "handed checkout and copy to two sub-agents", kind: "Tool:", time: "9:14 AM", spawns: ["checkout", "copy"] },
  { id: "e4", agentId: "checkout", group: "Build", action: "set up the plans in", target: { icon: <StripeIcon />, label: "Pro · Team", kind: "Tool:" }, time: "9:15 AM" },
  { id: "e5", agentId: "copy", group: "Build", action: "drafted the plan copy in", target: { icon: <NotionIcon />, label: "Pricing copy", kind: "Edit:", href: "#pricing-copy" }, time: "9:15 AM" },
  { id: "e6", agentId: "builder", group: "Build", action: "created", target: { icon: <FileIcon />, label: "PricingTable.tsx", kind: "Edit:" }, detail: "+184", time: "9:17 AM" },
  { id: "e7", agentId: "checkout", group: "Build", action: "added Stripe checkout to", target: { icon: <FileIcon />, label: "checkout.ts", kind: "Edit:" }, detail: "+62 −8", time: "9:18 AM" },
  {
    id: "e8",
    agentId: "copy",
    group: "Build",
    action: "left a note",
    time: "9:19 AM",
    note: (
      <>
        Kept the annual toggle – <ActivityMention>@maya</ActivityMention> asked for it last week – and put the savings right next to it.
      </>
    ),
  },
  { id: "e9", agentId: "builder", group: "Build", action: "merged both into", target: { icon: <GitHubIcon />, label: "PR #482" }, time: "9:20 AM", merges: ["checkout", "copy"] },
];

const meta = {
  title: "Agents/Agent Activity Log",
  component: AgentActivityLog,
  tags: ["autodocs"],
  args: {
    title: "Activity",
    subtitle: "Ship the pricing page",
    agents,
    events,
    autoPlay: false,
    initialCount: 4,
    interval: 1400,
    firstDelay: 700,
    workingLabel: "Working",
    maxHeight: 433,
  },
  argTypes: {
    agents: { control: "object" },
    events: { control: false },
    interval: { control: { type: "number", min: 200, step: 50 } },
  },
} satisfies Meta<typeof AgentActivityLog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-activity-log-dark.mp4`): events stream in from the fourth on. */
export const Overview: Story = {
  args: { autoPlay: true },
  // The recording keeps the card's top edge fixed while it grows.
  render: (args) => (
    <div style={{ height: 334, maxWidth: "100%" }}>
      <AgentActivityLog {...args} />
    </div>
  ),
};

/** Finished run: every event, both sub-agent lanes merged back. */
export const Complete: Story = {
  render: (args) => (
    <div style={{ height: 334, maxWidth: "100%" }}>
      <AgentActivityLog {...args} />
    </div>
  ),
};

/** Only the lead agent has acted: a single lane. */
export const SingleLane: Story = { args: { events: events.slice(0, 3) } };

/** Sub-agents at work, not merged yet. */
export const Forked: Story = { args: { events: events.slice(0, 6) } };
