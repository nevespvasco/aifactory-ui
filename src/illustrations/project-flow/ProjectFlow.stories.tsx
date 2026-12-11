import type { Meta, StoryObj } from "@storybook/react-vite";
import { ProjectFlow, type ProjectFlowData } from "./ProjectFlow";

// Copy as read from the recording. The "Updated…" note on the right is cut off by a fade, so only its first word is real.
// placeholder: not shown in recording (stand-in avatars/marks, and the "Updated…" note beyond its first word).
const data: ProjectFlowData = {
  client: { label: "Client:", name: "Unify", meta: "Onboarded: 25 Jun" },
  task: { title: "Task: Web Design", assignedLabel: "Assigned to", assignees: ["gold", "indigo"], badge: "Tech-Stack", stack: ["slack", "gmail", "figma", "framer", "clickup"] },
  notes: { title: "Client Notes", meta: "Updated" },
  rolesLabel: "Assigned Roles",
  people: [
    { name: "Project Manager", role: "Managing Project Progress", tone: "gold", badge: "Tech-Stack", stack: ["slack", "gmail", "clickup"] },
    { name: "UX Designer", role: "Designing UX Elements", tone: "indigo", badge: "Tech-Stack", stack: ["slack", "gmail", "clickup"], faded: true },
  ],
  subtasks: {
    title: "Subtasks: List Below",
    assignedLabel: "Assigned to",
    assignees: ["gold", "indigo", "plum"],
    child: { title: "Subtask 1: Create Wireframe", assignees: ["indigo"], badge: "Tech-Stack", stack: ["slack", "gmail", "figma", "framer"] },
  },
};

const meta = {
  title: "Illustrations/Project Flow",
  component: ProjectFlow,
  tags: ["autodocs"],
  args: { data, animated: true },
  argTypes: { data: { control: false }, lineColor: { control: "color" } },
} satisfies Meta<typeof ProjectFlow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/project-flow-dark.mp4`). */
export const Overview: Story = {};

export const Finished: Story = { args: { animated: false } };
