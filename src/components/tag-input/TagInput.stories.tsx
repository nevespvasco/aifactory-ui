import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { TagInput } from "./TagInput";

const isEmail = (tag: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tag) ? undefined : `"${tag}" is not an email address.`);

const meta = {
  title: "Forms/Tag Input",
  component: TagInput,
  tags: ["autodocs"],
  args: {
    label: "Invite people",
    defaultValue: ["maya@acme.com", "jonas@acme.com"],
    hint: "Paste a whole list – commas, spaces or new lines.",
    placeholder: "Add more…",
    max: 10,
    avatars: true,
    splitOnSpace: true,
    validate: isEmail,
    onValueChange: fn(),
  },
  argTypes: { validate: { control: false } },
  decorators: [
    (Story) => (
      <form onSubmit={(e) => e.preventDefault()} className="w-[400px] max-w-full rounded-[10px] bg-sunken p-5 ring-card">
        <Story />
      </form>
    ),
  ],
} satisfies Meta<typeof TagInput>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/tag-input-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="flex flex-col gap-[18px]">
      <TagInput {...args} />
      <TagInput
        label="Labels"
        optional
        defaultValue={["Onboarding", "Q4 launch"]}
        hint="Press Enter or a comma after each one."
        onValueChange={args.onValueChange}
      />
    </div>
  ),
};

export const People: Story = {};
export const Labels: Story = {
  args: {
    label: "Labels",
    optional: true,
    defaultValue: ["Onboarding", "Q4 launch"],
    hint: "Press Enter or a comma after each one.",
    max: undefined,
    avatars: false,
    splitOnSpace: false,
    validate: undefined,
  },
};
export const Empty: Story = { args: { defaultValue: [] } };
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the list: `value` plus `onValueChange`. */
export const Controlled: Story = {
  render: function Render(args) {
    const [tags, setTags] = useState(["maya@acme.com"]);
    return (
      <div className="flex flex-col gap-3">
        <TagInput {...args} value={tags} onValueChange={(next) => { setTags(next); args.onValueChange?.(next); }} />
        <button type="button" className="self-start rounded-md bg-[#2a2a2c] px-3 py-1 text-[13px] text-fg" onClick={() => setTags([])}>
          Clear all ({tags.length})
        </button>
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    label: "Convidar pessoas",
    hint: "Cole uma lista inteira.",
    placeholder: "Adicionar mais...",
    validate: (tag: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tag) ? undefined : `"${tag}" não é um email.`),
    max: 3,
    labels: {
      added: "Adicionados",
      remove: (tag) => `Remover ${tag}`,
      limit: (max) => `Pode adicionar até ${max}.`,
      announceAdded: (tags) => `Adicionado ${tags.join(", ")}`,
      announceRemoved: (tag) => `Removido ${tag}`,
    },
  },
};
