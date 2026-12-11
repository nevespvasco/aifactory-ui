import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Laptop, LogOut, Monitor, Smartphone } from "lucide-react";
import { SettingsPrivacy } from "./SettingsPrivacy";

const meta = {
  title: "Screens/Settings Privacy",
  component: SettingsPrivacy,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    userName: "Alex Morgan",
    title: "Privacy",
    description: "Decide what you share and where you're signed in.",
    dataTitle: "Data and cookies",
    dataDescription: "Changes apply on all your devices. Your chats and files are never shared with ad partners.",
    toggles: [
      { id: "ads", label: "Ad measurement", hint: "Shares a hashed email and sign-up events with ad partners, so we can tell which ads work.", checked: false, link: "Privacy policy ↗" },
      { id: "analytics", label: "Product analytics", hint: "Counts which features you use – never what you type. Works without cookies.", checked: true },
      { id: "train", label: "Improve models with my chats", hint: "Lets anonymised chats help train future models. Off by default; workspace chats are never used.", checked: false },
    ],
    cookies: { label: "Cookies on this browser", hint: "Choose which cookies this device may keep", action: "Manage cookies" },
    emailsTitle: "Emails",
    emails: { label: "Product updates", hint: "Occasional emails about new features and tips – never more than one a month.", action: "Subscribe" },
    sessionsTitle: "Active sessions",
    sessionsDescription: "Devices signed in to your account. Sign out any you don't recognise.",
    signOutOthers: { label: "Sign out others", icon: <LogOut /> },
    sessions: [
      { id: "chrome", label: "Chrome on macOS", detail: "Vienna, Austria · Signed in with Google · 82.214.130.34", icon: <Laptop />, current: "This device" },
      { id: "safari", label: "Safari on iPhone", detail: "Vienna, Austria · Active 3 hours ago", icon: <Smartphone /> },
      { id: "desktop", label: "Desktop app on Windows", detail: "Berlin, Germany · Active 6 days ago", icon: <Monitor /> },
    ],
    signOutLabel: "Sign out",
    onSignOut: fn(),
    onSignOutOthers: fn(),
    onCheckedTogglesChange: fn(),
    onToggleChange: fn(),
    onToggleLink: fn(),
    onCookiesAction: fn(),
    onEmailsAction: fn(),
  },
  argTypes: { toggles: { control: false }, sessions: { control: false } },
} satisfies Meta<typeof SettingsPrivacy>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/settings-privacy-dark.mp4`). */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { profile: "Perfil", preferences: "Preferências", notifications: "Notificações", privacy: "Privacidade", general: "Geral", members: "Membros", models: "Modelos", security: "Segurança", billing: "Faturação" },
      sectionLabels: { personal: "Pessoal", workspace: "Espaço de trabalho" },
    },
    onBack: fn(),
  },
};

/** The app owns which toggles are on. */
export const Controlled: Story = {
  render: (args) => {
    const [on, setOn] = useState(["analytics", "train"]);
    return <SettingsPrivacy {...args} checkedToggles={on} onCheckedTogglesChange={setOn} />;
  },
};
