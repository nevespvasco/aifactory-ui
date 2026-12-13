import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FieldInput, FieldSelect, FieldTextarea, FormCard, FormField } from "./FormField";

const meta = {
  title: "Forms/Form Field",
  component: FormField,
  tags: ["autodocs"],
  args: { label: "Agent name", children: <FieldInput defaultValue="Release notes writer" /> },
  argTypes: { children: { control: false } },
  decorators: [(Story, ctx) => (ctx.name === "Overview" ? <Story /> : <div className="w-[320px]"><Story /></div>)],
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

function OverviewForm() {
  const [name, setName] = useState("Release notes writer");
  const [budget, setBudget] = useState("140");
  const [brief, setBrief] = useState("Summarise merged pull requests for the changelog.");
  const limit = 100;
  return (
    <FormCard>
      <FormField animateIn label="Agent name" required count={name.length} maxCount={40}>
        <FieldInput value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </FormField>
      <FormField animateIn label="Model" hint="Opus thinks longer and costs more.">
        <FieldSelect defaultValue="sonnet">
          <option value="haiku">Claude Haiku</option>
          <option value="sonnet">Claude Sonnet</option>
          <option value="opus">Claude Opus</option>
        </FieldSelect>
      </FormField>
      <FormField
        animateIn
        label="Budget per run"
        hint="In US dollars."
        error={Number(budget) > limit ? `Your plan allows up to $${limit} per run.` : undefined}
      >
        <FieldInput inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} />
      </FormField>
      <FormField animateIn label="Brief" optionalLabel="Optional" count={brief.length} maxCount={280}>
        <FieldTextarea value={brief} maxLength={280} onChange={(e) => setBrief(e.target.value)} />
      </FormField>
    </FormCard>
  );
}

/** Mirrors the reference recording (`videos/components/form-field-dark.mp4`). */
export const Overview: Story = { render: () => <OverviewForm /> };

export const Required: Story = { args: { required: true, count: 20, maxCount: 40 } };
export const WithHint: Story = {
  args: {
    label: "Model",
    hint: "Opus thinks longer and costs more.",
    children: (
      <FieldSelect defaultValue="sonnet">
        <option value="sonnet">Claude Sonnet</option>
        <option value="opus">Claude Opus</option>
      </FieldSelect>
    ),
  },
};
export const WithError: Story = {
  args: { label: "Budget per run", error: "Your plan allows up to $100 per run.", children: <FieldInput defaultValue="140" /> },
};
export const Optional: Story = {
  args: {
    label: "Brief",
    optionalLabel: "Optional",
    count: 49,
    maxCount: 280,
    children: <FieldTextarea defaultValue="Summarise merged pull requests for the changelog." />,
  },
};
export const Disabled: Story = { args: { disabled: true } };
