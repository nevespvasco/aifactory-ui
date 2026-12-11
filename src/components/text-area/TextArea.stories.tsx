import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { TextArea } from "./TextArea";

const context =
  "We're Acme, a 40-person B2B company selling scheduling software to clinics in Germany and Austria.\n" +
  "Common terms: MRR, churn, onboarding call, practice (= customer).\n" +
  "Answer in English unless someone writes in German.";

const meta = {
  title: "Forms/Text Area",
  component: TextArea,
  tags: ["autodocs"],
  args: {
    label: "Company context",
    defaultValue: context,
    hint: "Added to every chat in this workspace.",
    maxLength: 2000,
    showCount: true,
    expandable: true,
    minRows: 2,
    onValueChange: fn(),
    onExpandedChange: fn(),
    onSubmit_: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-[404px] rounded-xl border border-line bg-sunken p-5 shadow-card">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextArea>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/text-area-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="flex flex-col gap-4">
      <TextArea {...args} />
      <TextArea
        label="Note for the reviewer"
        optional
        placeholder="What should they look at first?"
        hint="⌘ Enter to send"
        onValueChange={args.onValueChange}
        onSubmit_={args.onSubmit_}
      />
    </div>
  ),
};

export const WithCounter: Story = {};
export const Empty: Story = {
  args: {
    label: "Note for the reviewer",
    optional: true,
    defaultValue: "",
    placeholder: "What should they look at first?",
    hint: "⌘ Enter to send",
    showCount: false,
    expandable: false,
  },
};
export const Invalid: Story = { args: { error: "Keep it under 2,000 characters.", expandable: false } };
export const Disabled: Story = { args: { disabled: true } };

/** `hideLabel` keeps the label in the DOM for screen readers but removes it visually. */
export const HiddenLabel: Story = {
  args: { label: "Test message", hideLabel: true, optional: false, placeholder: "Paste a message to test against the rules", defaultValue: "", showCount: false, expandable: false, minRows: 2 },
};
