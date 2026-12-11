import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileText, LayoutGrid, LogOut, Settings } from "lucide-react";
import { ProfileMenu } from "./ProfileMenu";

const AppsIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="4" width="6" height="6" rx="1" />
    <rect x="4" y="14" width="6" height="6" rx="1" />
    <rect x="14" y="14" width="6" height="6" rx="1" />
    <path d="M14 7h6M17 4v6" />
  </svg>
);

const meta = {
  title: "Navigation/Profile Menu",
  component: ProfileMenu,
  tags: ["autodocs"],
  args: {
    name: "Lena Hartmann",
    email: "lena.hartmann@fastmail.com",
    items: [
      { id: "settings", label: "Settings", icon: <Settings /> },
      { id: "docs", label: "Docs", icon: <FileText /> },
      { id: "apps", label: "Apps", icon: <AppsIcon />, badge: "New" },
      { id: "logout", label: "Logout", icon: <LogOut /> },
    ],
    setup: { label: "Profile setup", completed: 3, total: 5, nextPrefix: "Next:", nextLabel: "Add a profile photo" },
    onSelect: fn(),
    onNextStep: fn(),
  },
  argTypes: { avatar: { control: false } },
} satisfies Meta<typeof ProfileMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/profile-menu-dark.mp4`). */
export const Overview: Story = {};

export const WithoutSetup: Story = { args: { setup: undefined } };

export const DisabledItem: Story = {
  args: {
    items: [
      { id: "settings", label: "Settings", icon: <Settings /> },
      { id: "apps", label: "Apps", icon: <LayoutGrid />, disabled: true },
      { id: "logout", label: "Logout", icon: <LogOut /> },
    ],
  },
};
