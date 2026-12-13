import { useState } from "react";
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
    minRows: 7,
    onValueChange: fn(),
    onExpandedChange: fn(),
    onSubmit_: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-[400px] max-w-full rounded-[10px] bg-[#141416] px-5 pb-[21px] pt-[22px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)]">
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
    <div className="flex flex-col gap-[21px]">
      <TextArea {...args} animateIn />
      <TextArea
        label="Note for the reviewer"
        optional
        placeholder="What should they look at first?"
        hint="⌘ Enter to send"
        animateIn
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

/** The app owns the text and the expanded state. */
export const Controlled: Story = {
  render: function Render(args) {
    const [text, setText] = useState("Draft kept by the app.");
    const [expanded, setExpanded] = useState(false);
    return (
      <div className="flex flex-col gap-3">
        <TextArea
          {...args}
          value={text}
          onValueChange={(v) => { setText(v); args.onValueChange?.(v); }}
          expanded={expanded}
          onExpandedChange={(v) => { setExpanded(v); args.onExpandedChange?.(v); }}
        />
        <button type="button" className="self-start rounded-md bg-[#2a2a2c] px-3 py-1 text-[13px] text-fg" onClick={() => setText("")}>
          Reset
        </button>
      </div>
    );
  },
};

/** Every UI text replaced through `labels`, and the counter formatted for another locale. */
export const Translated: Story = {
  args: {
    label: "Contexto da empresa",
    optional: true,
    hint: "Adicionado a todas as conversas.",
    maxLength: 5000,
    locale: "pt-PT",
    labels: { optional: "Opcional", expand: "Expandir", collapse: "Recolher" },
  },
};
