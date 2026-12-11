import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SettingsMembers } from "./SettingsMembers";

const meta = {
  title: "Screens/Settings Members",
  component: SettingsMembers,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    userName: "Alex Morgan",
    title: "Members & teams",
    description: (
      <>
        Invite people, set what they can do and group them into teams. <a className="text-fg-soft underline underline-offset-2 hover:text-fg" href="#learn-more">Learn more</a>
      </>
    ),
    tabs: [{ value: "members", label: "Members" }, { value: "teams", label: "Teams" }],
    stats: [
      { label: "Members", value: "6", hint: "5 active · 1 invited" },
      { label: "Seats", value: "6", suffix: "of 10", progress: 60, hint: "" },
      { label: "Admins", value: "2", hint: "Can invite, remove and bill" },
    ],
    notice: (
      <>
        Extra usage and spending limits are set on <a href="#usage">Usage &amp; limits</a>.
      </>
    ),
    searchPlaceholder: "Search name or email",
    roleFilter: { label: "Role", options: [{ value: "all", label: "Role" }, { value: "admin", label: "Admin" }, { value: "member", label: "Member" }, { value: "viewer", label: "Viewer" }] },
    exportLabel: "Export",
    inviteLabel: "Invite members",
    columns: { name: "Name", role: "Role", plan: "Plan", usage: "Usage" },
    planOptions: [{ value: "business", label: "Business" }, { value: "pro", label: "Pro" }, { value: "free", label: "Free" }],
    rowActionsLabel: "Member actions",
    members: [
      { id: "1", name: "Alex Morgan", email: "alex@acme.com", you: "(You)", role: "admin", roleLabel: "Admin", plan: "business", usage: 68 },
      { id: "2", name: "Jonas Weber", email: "jonas@acme.com", role: "admin", roleLabel: "Admin", plan: "business", usage: 42 },
      { id: "3", name: "Mara Klein", email: "mara@acme.com", role: "member", roleLabel: "Member", plan: "pro", usage: 81 },
      { id: "4", name: "Lea Braun", email: "lea@acme.com", role: "member", roleLabel: "Member", plan: "pro", usage: 23 },
      { id: "5", name: "Tom Fischer", email: "tom@acme.com", role: "viewer", roleLabel: "Viewer", plan: "free", usage: 5 },
      { id: "6", name: "sam@acme.com", email: "sam@acme.com", invited: "Invited", role: "member", roleLabel: "Member", plan: "pro" },
    ],
    onInvite: fn(),
    onExport: fn(),
  },
  argTypes: { tabs: { control: false }, stats: { control: false }, members: { control: false }, roleFilter: { control: false }, planOptions: { control: false } },
} satisfies Meta<typeof SettingsMembers>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/settings-members-dark.mp4`). */
export const Overview: Story = {};
