import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { TooltipProvider } from "@/components/tooltip";
import { CopyButton } from "./CopyButton";

const meta = {
  title: "Primitives/Copy Button",
  component: CopyButton,
  tags: ["autodocs"],
  args: { text: "npm i @nevespvasco/dark-ui-kit", onCopy: fn(), onError: fn() },
  decorators: [(Story) => <TooltipProvider><Story /></TooltipProvider>],
} satisfies Meta<typeof CopyButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Translated: Story = { args: { labels: { copy: "Copiar", copied: "Copiado" } } };
