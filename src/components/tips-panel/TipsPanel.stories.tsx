import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { fn } from "storybook/test";
import { TipKbd, TipsPanel, type Tip } from "./TipsPanel";

/** The first six tips are the recording's copy. The last row is cut off in the recording: titles are real, body and action are illustrative. */
const tips: Tip[] = [
  { id: "invite", title: "Invite your team", body: "Work on projects together and keep feedback in one place.", action: "Invite", doneLabel: "Invite sent" },
  {
    id: "search",
    title: "Quick search",
    body: (
      <>
        Press <TipKbd>⌘K</TipKbd> to jump to any page, project or setting.
      </>
    ),
    action: "Try it",
    doneLabel: "Got it",
  },
  { id: "digest", title: "Weekly digest", body: "Get a short summary of what changed every Monday morning.", action: "Turn on", doneLabel: "Turned on" },
  { id: "slack", title: "Connect Slack", body: "Post an update to a channel when something needs your attention.", action: "Connect", doneLabel: "Connected" },
  { id: "mobile", title: "Mobile app", body: "Check activity and approve requests while you're on the go.", action: "Get the app", doneLabel: "Link sent" },
  { id: "pro", title: "Ready for Pro?", body: "Unlimited projects, priority support and advanced analytics.", action: "See plans", doneLabel: "Opened", emphasis: true },
  { id: "dark", title: "Dark mode", body: "Follow your system setting or pick a theme yourself.", action: "Switch", doneLabel: "Switched" },
  { id: "keys", title: "API keys", body: "Create a key to use your workspace from scripts.", action: "Create key", doneLabel: "Key created" },
  { id: "export", title: "Export data", body: "Download everything as CSV or JSON at any time.", action: "Export", doneLabel: "Export started" },
];

const meta = {
  title: "Overlays/Tips Panel",
  component: TipsPanel,
  tags: ["autodocs"],
  args: { title: "Tips", tips, animateOnMount: true, closeLabel: "Close", onAction: fn(), onDoneChange: fn(), onClose: fn() },
  argTypes: { tips: { control: false } },
} satisfies Meta<typeof TipsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/tips-panel-dark.mp4`): the footer button closes the panel, which comes back a second later. */
export const Overview: Story = {
  render: (args) => {
    const [open, setOpen] = useState(true);
    const [run, setRun] = useState(0);
    useEffect(() => {
      if (open) return;
      const id = window.setTimeout(() => {
        setRun((n) => n + 1);
        setOpen(true);
      }, 1000);
      return () => window.clearTimeout(id);
    }, [open]);
    return <TipsPanel key={run} {...args} open={open} onOpenChange={setOpen} />;
  },
};

export const SomeDone: Story = { args: { tips: tips.map((t, i) => ({ ...t, done: i < 2 })) } };
export const WithoutFooter: Story = { args: { onClose: undefined, tips: tips.slice(0, 6), bodyHeight: 400 } };

/** The app owns the completed ids, e.g. to persist onboarding progress. */
export const Controlled: Story = {
  render: (args) => {
    const [done, setDone] = useState<string[]>(["invite"]);
    return <TipsPanel {...args} done={done} onDoneChange={(ids) => { setDone(ids); args.onDoneChange?.(ids); }} />;
  },
};

/** Every built-in text replaced through `labels` (the tips themselves come from the app). */
export const Translated: Story = {
  args: {
    title: "Dicas",
    closeLabel: "Fechar",
    labels: { tips: "Dicas", progress: (done, total) => `${done}/${total} concluídas`, done: "Concluída" },
    tips: tips.slice(0, 6).map((t, i) => ({ ...t, done: i === 0 })),
  },
};
