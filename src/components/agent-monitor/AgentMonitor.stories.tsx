import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentMonitor, type AgentMonitorStep } from "./AgentMonitor";
import { ClaudeGlyph, GitHubGlyph, LinearGlyph, NotionGlyph, SlackGlyph } from "@/components/agent-lanes/story-icons";

// The recording shows the first three of six steps; the last three are plausible stand-ins.
const steps: AgentMonitorStep[] = [
  { id: "issues", icon: <LinearGlyph size={13} />, label: "Collecting the v3.2 issues", doneLabel: "Collected 14 issues", duration: 1.7 },
  { id: "compare", icon: <GitHubGlyph size={13} color="#fff" />, label: "Comparing v3.1...main", doneLabel: "Compared 38 commits", duration: 2.3 },
  { id: "draft", icon: <NotionGlyph size={13} />, label: "Drafting the release notes", doneLabel: "Drafted the release notes", duration: 3.1 },
  { id: "changelog", icon: <NotionGlyph size={13} />, label: "Updating the changelog page", doneLabel: "Updated the changelog", duration: 1.4 },
  { id: "tag", icon: <GitHubGlyph size={13} color="#fff" />, label: "Tagging v3.2.0", doneLabel: "Tagged v3.2.0", duration: 0.9 },
  { id: "announce", icon: <SlackGlyph size={13} />, label: "Posting to #releases", doneLabel: "Posted to #releases", duration: 1.2 },
];

const meta = {
  title: "Agents/Agent Monitor",
  component: AgentMonitor,
  tags: ["autodocs"],
  args: {
    name: "Claude Opus 5.5",
    subtitle: "Release agent · web-app · v3.2",
    icon: <ClaudeGlyph size={15} />,
    steps,
    autoPlay: true,
    startDelay: 0.6,
    costPerSecond: 0.0058,
    onPause: fn(),
    onResume: fn(),
    onCancel: fn(),
    onOpenLog: fn(),
    onComplete: fn(),
    className: "mb-auto mt-[62px]",
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof AgentMonitor>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-monitor-dark.mp4`). */
export const Overview: Story = {};

export const Idle: Story = { args: { autoPlay: false, initialElapsed: 0 } };

/** Frozen in the second step (recording at ~2.75s). */
export const SecondStep: Story = { args: { autoPlay: false, initialElapsed: 3.1 } };

/** Frozen in the third step, two rows of history. */
export const ThirdStep: Story = { args: { autoPlay: false, initialElapsed: 5.6 } };

export const Done: Story = { args: { autoPlay: false, initialElapsed: 99 } };

export const Collapsed: Story = { args: { autoPlay: false, initialElapsed: 5.6, defaultCollapsed: true } };
