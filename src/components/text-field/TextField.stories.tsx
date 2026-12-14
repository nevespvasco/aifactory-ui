import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { TextField } from "./TextField";

const meta = {
  title: "Forms/Text Field",
  component: TextField,
  tags: ["autodocs"],
  args: {
    label: "Workspace name",
    defaultValue: "Maya Labs",
    onValueChange: fn(),
    onCopy_: fn(),
  },
  argTypes: {
    type: { control: "inline-radio", options: ["text", "email", "password"] },
  },
  decorators: [
    (Story) => (
      <div className="w-[360px] rounded-[10px] bg-sunken p-5 pt-[22px] ring-card">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/text-field-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="flex flex-col gap-[18px]">
      <TextField
        animateIn
        label="Workspace name"
        defaultValue="Maya Labs"
        clearable
        maxLength={32}
        showCount
        onValueChange={args.onValueChange}
      />
      <TextField
        animateIn
        label="Workspace URL"
        prefix="acme.app/"
        defaultValue="maya-labs"
        hint="Lowercase letters, numbers and dashes."
        onValueChange={args.onValueChange}
      />
      <TextField
        animateIn
        label="Billing email"
        optional
        type="email"
        defaultValue="maya@acme"
        error="Enter a full email, like maya@acme.com"
        onValueChange={args.onValueChange}
      />
      <TextField
        animateIn
        label="Password"
        type="password"
        revealable
        defaultValue="correct-horse-42"
        onValueChange={args.onValueChange}
      />
      <TextField
        animateIn
        label="API key"
        mono
        readOnly
        copyable
        defaultValue="aui_demo_4f9a2c71e8b3"
        onCopy_={args.onCopy_}
      />
    </div>
  ),
};

export const Clearable: Story = {
  args: { clearable: true, maxLength: 32, showCount: true },
};
export const WithPrefix: Story = {
  args: {
    label: "Workspace URL",
    prefix: "acme.app/",
    defaultValue: "maya-labs",
    hint: "Lowercase letters, numbers and dashes.",
  },
};
export const Invalid: Story = {
  args: {
    label: "Billing email",
    optional: true,
    defaultValue: "maya@acme",
    error: "Enter a full email, like maya@acme.com",
  },
};
export const Password: Story = {
  args: {
    label: "Password",
    type: "password",
    revealable: true,
    defaultValue: "correct-horse-42",
  },
};
export const Copyable: Story = {
  args: {
    label: "API key",
    mono: true,
    readOnly: true,
    copyable: true,
    defaultValue: "aui_demo_4f9a2c71e8b3",
  },
};
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the value. */
export const Controlled: Story = {
  args: { clearable: true },
  render: function Render(args) {
    const [value, setValue] = useState("Maya Labs");
    return (
      <div className="flex flex-col gap-3">
        <TextField
          {...args}
          value={value}
          onValueChange={(v) => {
            setValue(v);
            args.onValueChange?.(v);
          }}
        />
        <button
          type="button"
          className="self-start rounded-md bg-[#2a2a2c] px-3 py-1 text-[13px] text-fg"
          onClick={() => setValue("Maya Labs")}
        >
          Reset
        </button>
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    label: "Palavra-passe",
    optional: true,
    type: "password",
    revealable: true,
    clearable: true,
    copyable: true,
    defaultValue: "correct-horse-42",
    labels: {
      optional: "Opcional",
      clear: "Limpar",
      hidePassword: "Ocultar palavra-passe",
      showPassword: "Mostrar palavra-passe",
      copy: "Copiar",
      copied: "Copiado",
    },
  },
};
