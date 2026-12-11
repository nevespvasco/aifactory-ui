import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CircleDot } from "lucide-react";
import { ProjectCard } from "./ProjectCard";

const HalfCircle = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5a4.5 4.5 0 0 1 0 9Z" fill="currentColor" stroke="none" />
  </svg>
);

const meta = {
  title: "Data/Project Card",
  component: ProjectCard,
  tags: ["autodocs"],
  args: {
    title: "Onboarding flow",
    status: "In progress",
    statusTone: "warning",
    statusIcon: <HalfCircle />,
    due: "Due Oct 24",
    members: [
      { name: "Maya", color: "#2f5a3a", textColor: "#a9e0b4" },
      { name: "Jonas", color: "#35305c", textColor: "#b3aee8" },
      { name: "Priya", color: "#2e3c63", textColor: "#a9bdf0" },
    ],
    tasks: [
      { id: "welcome", label: "Welcome screen", done: true },
      { id: "workspace", label: "Workspace setup", done: true },
      { id: "invite", label: "Invite teammates", done: true },
      { id: "checklist", label: "First-run checklist" },
      { id: "emails", label: "Lifecycle emails" },
    ],
    actionLabel: "Open",
    expandOn: "click",
    onAction: fn(),
    onTaskChange: fn(),
    onExpandedChange: fn(),
  },
  argTypes: {
    statusIcon: { control: false },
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
export const Overview: Story = { args: { defaultExpanded: true } };

export const Collapsed: Story = {};

export const ExpandOnHover: Story = { args: { expandOn: "hover" } };

export const Done: Story = {
  args: {
    status: "Done",
    statusTone: "success",
    statusIcon: <CircleDot />,
    defaultExpanded: true,
    tasks: [
      { id: "a", label: "Welcome screen", done: true },
      { id: "b", label: "Workspace setup", done: true },
    ],
  },
};
