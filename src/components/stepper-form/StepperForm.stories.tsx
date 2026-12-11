import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { StepperForm, type StepperStep } from "./StepperForm";

/** Step 1 is the recording's copy; the recording never leaves it, so steps 2 to 4 are illustrative. */
const steps: StepperStep[] = [
  {
    id: "workspace",
    label: "Workspace",
    title: "Name your workspace",
    description: "This is where your team's projects live.",
    fields: [
      { name: "name", label: "Workspace name", placeholder: "Acme Inc.", required: true },
      {
        name: "url",
        label: "Workspace URL",
        prefix: "affect.app/",
        placeholder: "acme",
        hint: "Lowercase letters, numbers and dashes",
        slugOf: "name",
        required: true,
      },
    ],
  },
  {
    id: "team",
    label: "Team",
    title: "Invite your team",
    description: "You can add more people later.",
    fields: [{ name: "invite", label: "Email address", type: "email", placeholder: "maya@northwind.example" }],
  },
  {
    id: "plan",
    label: "Plan",
    title: "Pick a plan",
    description: "Change or cancel any time.",
    fields: [
      {
        name: "plan",
        label: "Plan",
        required: true,
        options: [
          { value: "free", label: "Free", description: "3 projects" },
          { value: "team", label: "Team", description: "Unlimited projects" },
        ],
      },
    ],
  },
  { id: "review", label: "Review", title: "Review and create", description: "Check the details before you continue." },
];

const meta = {
  title: "Forms/Stepper Form",
  component: StepperForm,
  tags: ["autodocs"],
  args: {
    steps,
    submitLabel: "Create workspace",
    onStepChange: fn(),
    onValuesChange: fn(),
    onSubmit: fn(),
  },
  argTypes: { steps: { control: false } },
} satisfies Meta<typeof StepperForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/stepper-form-dark.mp4`): the name is typed in, the URL follows. */
export const Overview: Story = {
  args: { autoType: { field: "name", text: "Northwind Studio", startDelay: 700, charDelay: 80 } },
};

export const Empty: Story = {};
export const PlanStep: Story = {
  args: { defaultStep: 2, defaultValues: { name: "Northwind Studio", url: "northwind-studio", plan: "team" } },
};
export const ReviewStep: Story = {
  args: { defaultStep: 3, defaultValues: { name: "Northwind Studio", url: "northwind-studio", plan: "team" } },
};
