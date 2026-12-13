import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { AgentTrail, type TrailStep } from "./AgentTrail";
import { ClaudeIcon, GitHubIcon, LinearIcon, NotionIcon, VercelIcon } from "../autonomy-dial/brandIcons";

const editing: TrailStep[] = [
  { id: "read", label: "Read the bug report", tool: "Linear", icon: <LinearIcon />, status: "done", duration: "8s" },
  { id: "repro", label: "Reproduce the crash", tool: "Vercel", icon: <VercelIcon />, status: "done", duration: "34s" },
  {
    id: "patch",
    label: "Patch the checkout form", tool: "GitHub",
    icon: <GitHubIcon />,
    status: "running",
    activity: "Editing",
    elapsedSeconds: 21,
    substeps: [
      { id: "found", label: "Found the empty-cart case", meta: "cart.ts:142" },
      { id: "guard", label: "Added a guard and 2 tests", meta: "+18 −3" },
    ],
  },
  { id: "note", label: "Write the release note", tool: "Notion", icon: <NotionIcon />, status: "pending" },
  { id: "pr", label: "Open a pull request", tool: "GitHub", icon: <GitHubIcon />, status: "approval", badge: "Approval" },
];

const testing: TrailStep[] = editing.map((s) =>
  s.id === "patch"
    ? {
        ...s,
        activity: "Testing",
        substeps: [...(s.substeps ?? []), { id: "tests", label: "Running the test suite", meta: "182/214" }],
      }
    : s,
);

const meta = {
  title: "Agents/Agent Trail",
  component: AgentTrail,
  tags: ["autodocs"],
  args: { title: "Fix the checkout crash", agentName: "Claude Code", agentIcon: <ClaudeIcon />, steps: editing, tick: true },
  argTypes: { agentIcon: { control: false } },
} satisfies Meta<typeof AgentTrail>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/components/agent-trail-dark.mp4`): the run is live,
 * and after five seconds new progress arrives through `steps` (Editing → Testing, one more sub-step).
 */
export const Overview: Story = {
  render: function Render(args) {
    const [steps, setSteps] = useState(args.steps);
    useEffect(() => {
      setSteps(args.steps);
      const t = setTimeout(() => setSteps(testing), 5000);
      return () => clearTimeout(t);
    }, [args.steps]);
    return (
      <div className="flex h-[286px] items-start">
        <AgentTrail {...args} steps={steps} />
      </div>
    );
  },
};

export const Testing: Story = { args: { steps: testing, tick: false } };
export const AllDone: Story = {
  args: {
    tick: false,
    steps: editing.map((s, i) => ({ ...s, status: "done" as const, duration: ["8s", "34s", "41s", "12s", "5s"][i], substeps: undefined })),
  },
};
export const NotStarted: Story = {
  args: { tick: false, steps: editing.map((s) => ({ ...s, status: s.status === "approval" ? s.status : ("pending" as const), substeps: undefined })) },
};
