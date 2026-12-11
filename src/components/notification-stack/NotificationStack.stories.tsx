import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { NotificationStack } from "./NotificationStack";

const meta = {
  title: "Overlays/Notification Stack",
  component: NotificationStack,
  tags: ["autodocs"],
  args: {
    notifications: [
      { id: "dark", badge: "NEW", title: "Dark mode is here", body: "Every screen now follows your system theme – or pick one yourself in settings.", actionLabel: "Try it" },
      { id: "shortcuts", badge: "TIP", title: "Keyboard shortcuts", body: "Press ? anywhere to see every shortcut for the screen you are on.", actionLabel: "Show me" },
      { id: "export", badge: "NEW", title: "Export to CSV", body: "Any table can now be exported with the filters you have applied.", actionLabel: "Open a table" },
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
