import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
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
      {
        name: "name",
        label: "Workspace name",
        placeholder: "Acme Inc.",
        required: true,
      },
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
    title: "Invite your teammates",
    description: "They'll get an email with a link to join.",
    fields: [
      {
        name: "invite",
        label: "Email addresses",
        type: "email",
        placeholder: "name@company.com",
        hint: "Press Enter or comma to add",
        optional: true,
        multiple: true,
      },
    ],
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
  {
    id: "review",
    label: "Review",
    title: "Review and create",
    description: "Check the details before you continue.",
  },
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
  decorators: [
    (Story) => (
      <div className="h-[448px] w-[30rem] max-w-full">
        <Story />
      </div>
    ),
  ],
  args: {
    animateIn: true,
    autoType: {
      field: "name",
      text: "Northwind Studio",
      startDelay: 700,
      charDelay: 80,
    },
  },
};

export const Empty: Story = {};
export const PlanStep: Story = {
  args: {
    defaultStep: 2,
    defaultValues: {
      name: "Northwind Studio",
      url: "northwind-studio",
      plan: "team",
    },
  },
};
export const ReviewStep: Story = {
  args: {
    defaultStep: 3,
    defaultValues: {
      name: "Northwind Studio",
      url: "northwind-studio",
      plan: "team",
    },
  },
};

/** The app owns the values and the visible step. */
export const Controlled: Story = {
  render: (args) => {
    const [values, setValues] = useState<Record<string, string>>({
      name: "Northwind Studio",
      url: "northwind-studio",
    });
    const [step, setStep] = useState(0);
    return (
      <StepperForm
        {...args}
        values={values}
        onValuesChange={setValues}
        step={step}
        onStepChange={setStep}
      />
    );
  },
};

/** Every UI text through `labels`; the step and field copy is data. */
export const Translated: Story = {
  args: {
    submitLabel: undefined,
    defaultStep: 3,
    defaultValues: { name: "Northwind Studio", url: "northwind-studio" },
    labels: {
      steps: "Passos",
      notSet: "Por definir",
      continue: "Continuar",
      back: "Voltar",
      finish: "Criar espaço de trabalho",
      current: "(atual)",
      done: "(concluído)",
      optional: "Opcional",
      remove: "Remover",
      stepStatus: "Passo {n} de {total}: {label}",
    },
  },
};
