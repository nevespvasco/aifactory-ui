import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { NotificationStack } from "./NotificationStack";

const meta = {
  title: "Overlays/Notification Stack",
  component: NotificationStack,
  tags: ["autodocs"],
  args: {
    notifications: [
      { id: "dark", badge: "New", title: "Dark mode is here", body: "Every screen now follows your system theme – or pick one yourself in settings.", actionLabel: "Try it" },
      { id: "maintenance", badge: "Notice", title: "Scheduled maintenance", body: "We'll be offline on Sunday from 02:00 to 03:00 UTC. Your data stays safe.", actionLabel: "View status", actionHref: "#status" },
      { id: "invite", badge: "Invite", title: "Mara invited you to Design Ops", body: "Join the workspace to see shared projects, files and comments.", actionLabel: "Accept invite" },
    ],
    peek: 2,
    onAction: fn(),
    onDismiss: fn(),
  },
  argTypes: { decoration: { control: false } },
} satisfies Meta<typeof NotificationStack>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: one announcement in front, two more peeking out behind it. */
export const Overview: Story = {};

export const Single: Story = { args: { notifications: meta.args.notifications.slice(0, 1), peek: 0 } };

export const NoDecoration: Story = { args: { decoration: null } };

/** The app owns which cards are dismissed, e.g. to persist them. */
export const Controlled: Story = {
  render: (args) => {
    const [dismissedIds, setDismissedIds] = useState<string[]>(["dark"]);
    return <NotificationStack {...args} dismissedIds={dismissedIds} onDismissedIdsChange={setDismissedIds} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    labels: { region: "Novidades", dismiss: (title) => `Dispensar ${title}`, allCaughtUp: "Está tudo em dia" },
    notifications: [
      { id: "dark", badge: "NOVO", title: "O modo escuro chegou", body: "Todos os ecrãs seguem o tema do sistema – ou escolha um nas definições.", actionLabel: "Experimentar" },
    ],
    peek: 0,
  },
};
