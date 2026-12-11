import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SecretField } from "./SecretField";

const meta = {
  title: "Forms/Secret Field",
  component: SecretField,
  tags: ["autodocs"],
  args: { "aria-label": "API key", placeholder: "sk-…", defaultValue: "sk-test-1234567890", onChange: fn() },
  decorators: [(Story) => <div className="w-72"><Story /></div>],
} satisfies Meta<typeof SecretField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Translated: Story = { args: { labels: { show: "Mostrar chave", hide: "Ocultar chave" } } };
export const Disabled: Story = { args: { disabled: true } };
