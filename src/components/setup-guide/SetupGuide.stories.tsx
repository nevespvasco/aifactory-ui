import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { SetupGuide, type SetupGuideSection } from "./SetupGuide";

const sections: SetupGuideSection[] = [
  {
    id: "workspace",
    title: "Set up your workspace",
    items: [
      { id: "name", label: "Choose a workspace name" },
      { id: "invite", label: "Invite your teammates to collaborate" },
      { id: "calendar", label: "Connect your calendar" },
    ],
  },
  {
    id: "billing",
    title: "Set up billing",
    items: [
      { id: "card", label: "Add a payment method" },
      { id: "plan", label: "Choose a plan" },
    ],
  },
  { id: "verify", title: "Verify your account", items: [{ id: "email", label: "Confirm your email address", done: true }] },
];

const meta = {
  title: "Navigation/Setup Guide",
  component: SetupGuide,
  tags: ["autodocs"],
  args: {
    title: "Setup guide",
    sections,
    editLabel: "Edit",
    onEdit: fn(),
    onMinimize: fn(),
    onClose: fn(),
    onOpenSectionsChange: fn(),
    sequential: true,
  },
  argTypes: { openSections: { control: false }, defaultOpenSections: { control: false } },
} satisfies Meta<typeof SetupGuide>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/setup-guide-dark.mp4`). */
export const Overview: Story = {
  decorators: [
    (Story) => (
      <div className="flex h-[430px] w-[804px] max-w-full items-start justify-center pt-9">
        <Story />
      </div>
    ),
  ],
  render: (args) => {
    const [run, setRun] = useState(0);
    return (
      <SetupGuide
        key={run}
        {...args}
        onClose={() => {
          args.onClose?.();
          setRun((n) => n + 1);
        }}
      />
    );
  },
};

export const AllCollapsed: Story = { args: { defaultOpenSections: [] } };

export const InProgress: Story = {
  args: {
    sections: sections.map((s) =>
      s.id === "workspace" ? { ...s, items: s.items.map((it, i) => ({ ...it, done: i < 2 })) } : s,
    ),
  },
};

export const Complete: Story = {
  args: {
    sections: sections.map((s) => ({ ...s, items: s.items.map((it) => ({ ...it, done: true })) })),
    defaultOpenSections: ["workspace"],
  },
};

/** The app owns the open sections and the step completion. */
export const Controlled: Story = {
  render: (args) => {
    const [open, setOpen] = useState<string[]>(["billing"]);
    const [done, setDone] = useState<Record<string, boolean>>({});
    return (
      <SetupGuide
        {...args}
        openSections={open}
        onOpenSectionsChange={setOpen}
        sections={sections.map((s) => ({ ...s, items: s.items.map((it) => ({ ...it, done: done[`${s.id}/${it.id}`] ?? it.done })) }))}
        onItemToggle={(sectionId, itemId, next) => setDone((d) => ({ ...d, [`${sectionId}/${itemId}`]: next }))}
      />
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    title: "Guia de configuração",
    editLabel: undefined,
    labels: { edit: "Editar", minimize: "Minimizar", expand: "Expandir", close: "Fechar", setupProgress: "Progresso da configuração" },
  },
};
