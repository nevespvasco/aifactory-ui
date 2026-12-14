import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ProjectCard } from "./ProjectCard";

const meta = {
  title: "Data/Project Card",
  component: ProjectCard,
  tags: ["autodocs"],
  args: {
    title: "Onboarding flow",
    defaultStatus: "In progress",
    due: "Oct 24",
    dueLabel: "Due",
    members: [
      { name: "Mara", color: "#315432", textColor: "#b6edb7", lightColor: "#def7df", lightTextColor: "#37813a" },
      { name: "Jonas", color: "#333154", textColor: "#b9b6ed", lightColor: "#e0def7", lightTextColor: "#3c3781" },
      { name: "Priya", color: "#313a54", textColor: "#b6c4ed", lightColor: "#dee5f7", lightTextColor: "#374b81" },
    ],
    tasks: [
      { id: "welcome", label: "Welcome screen", done: true, assignee: "Mara" },
      { id: "workspace", label: "Workspace setup", done: true, assignee: "Jonas" },
      { id: "invite", label: "Invite teammates", done: true, assignee: "Mara" },
      { id: "checklist", label: "First-run checklist", assignee: "Priya" },
      { id: "emails", label: "Lifecycle emails", assignee: "Jonas" },
    ],
    actionLabel: "Open",
    expandOn: "click",
    onAction: fn(),
    onTaskChange: fn(),
    onExpandedChange: fn(),
  },
  argTypes: {
    statusIcon: { control: false },
    statuses: { control: false },
    statusTone: { control: "inline-radio", options: ["warning", "success", "info", "danger", "neutral"] },
    expandOn: { control: "inline-radio", options: ["click", "hover"] },
  },
  decorators: [
    (Story) => (
      <div className="flex h-[300px] items-start">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ProjectCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the expanded state of the reference recording (`videos/components/project-card-dark.mp4`). */
export const Overview: Story = { args: { defaultExpanded: true, intro: true } };

export const Collapsed: Story = {};

export const ExpandOnHover: Story = { args: { expandOn: "hover" } };

export const Done: Story = {
  args: {
    defaultStatus: "Done",
    defaultExpanded: true,
    tasks: [
      { id: "a", label: "Welcome screen", done: true, assignee: "Mara" },
      { id: "b", label: "Workspace setup", done: true, assignee: "Jonas" },
    ],
  },
};
