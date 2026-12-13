import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Checkbox, CheckboxGroup } from "./Checkbox";

const meta = {
  title: "Forms/Checkbox",
  component: Checkbox,
  tags: ["autodocs"],
  args: { label: "Weekly summary", onCheckedChange: fn() },
  argTypes: { variant: { control: "inline-radio", options: ["default", "card"] } },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

const Terms = () => {
  const [agreed, setAgreed] = useState(false);
  return (
    <Checkbox
      label="I agree to the terms of service"
      required
      checked={agreed}
      onCheckedChange={setAgreed}
      error={agreed ? undefined : "Agree to the terms to continue."}
    />
  );
};

/** Mirrors the reference recording (`videos/components/checkbox-dark.mp4`). */
export const Overview: Story = {
  render: () => (
    <form
      onSubmit={(e) => e.preventDefault()}
      className="flex w-[360px] max-w-full flex-col gap-[18px] rounded-lg bg-sunken p-5 pb-[19.5px] pt-[19px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)]"
    >
      <CheckboxGroup
        legend="Email me about"
        allLabel="Everything"
        defaultValue={["mentions"]}
        onValueChange={fn()}
        items={[
          { value: "mentions", label: "Mentions", description: "Someone mentions you in a chat or a file" },
          { value: "approvals", label: "Approvals", description: "An agent waits for your OK before it acts" },
          { value: "weekly", label: "Weekly summary" },
        ]}
      />
      <Checkbox
        variant="card"
        defaultChecked
        label="Keep a copy of every run"
        description="Inputs and outputs stay for 30 days, so you can replay a run."
      />
      <Terms />
    </form>
  ),
};

export const Playground: Story = {};
export const Checked: Story = { args: { defaultChecked: true } };
export const Indeterminate: Story = { args: { checked: "indeterminate", label: "Everything" } };
export const WithDescription: Story = { args: { label: "Mentions", description: "Someone mentions you in a chat or a file" } };
export const Card: Story = {
  args: { variant: "card", defaultChecked: true, label: "Keep a copy of every run", description: "Inputs and outputs stay for 30 days, so you can replay a run." },
  decorators: [(S) => <div className="w-[320px]"><S /></div>],
};
export const Invalid: Story = { args: { label: "I agree to the terms of service", error: "Agree to the terms to continue." } };
export const Disabled: Story = { args: { disabled: true, defaultChecked: true } };
