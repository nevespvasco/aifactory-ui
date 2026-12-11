import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Calendar, Globe } from "lucide-react";
import { SettingsProfile } from "./SettingsProfile";

const meta = {
  title: "Screens/Settings Profile",
  component: SettingsProfile,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    userName: "Alex Morgan",
    title: "Profile",
    description: (
      <>
        Manage your personal details. <a className="text-fg-soft underline underline-offset-2" href="#learn-more">Learn more</a>
      </>
    ),
    notice: "Changes to your profile apply to all of your workspaces.",
    picture: { label: "Profile picture", hint: "PNG, JPEG or GIF, under 10 MB", initials: "AM", action: "Upload" },
    firstName: { label: "First name", value: "Alex" },
    lastName: { label: "Last name", value: "Morgan" },
    // Role options are not visible in the recording (only the placeholder); generic placeholder options.
    // placeholder: unreadable in recording
    role: { label: "Role", hint: "Helps tailor suggestions to your work", placeholder: "Choose your role", options: [{ value: "1", label: "Option 1" }, { value: "2", label: "Option 2" }, { value: "3", label: "Option 3" }] },
    email: { label: "Email", value: "alex@acme.com", action: "Change" },
    timeTitle: "Time preferences",
    timeDescription: "Used for reminders, schedules and reports.",
    timezone: { label: "Timezone", value: "vienna", icon: <Globe />, options: [{ value: "vienna", label: "Europe/Vienna" }] },
    weekStart: { label: "Start week on", value: "monday", icon: <Calendar />, options: [{ value: "monday", label: "Monday" }, { value: "sunday", label: "Sunday" }] },
    context: { title: "Personal context", description: "Describe what you do and how you work, so the assistant can adapt to you.", placeholder: "E.g. I lead product at a small team, prefer short answers and write in British English.", maxLength: 500 },
    onUpload: fn(),
    onChangeEmail: fn(),
  },
  argTypes: { role: { control: false }, timezone: { control: false }, weekStart: { control: false } },
} satisfies Meta<typeof SettingsProfile>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/settings-profile-dark.mp4`). */
export const Overview: Story = {};
