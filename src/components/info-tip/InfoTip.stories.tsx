import type { Meta, StoryObj } from "@storybook/react-vite";
import { TooltipProvider } from "@/components/tooltip";
import { InfoTip } from "./InfoTip";

const meta = {
  title: "Overlays/Info Tip",
  component: InfoTip,
  tags: ["autodocs"],
  args: { topic: "retries", text: "A step that fails is tried again up to this many times, with a pause that doubles each time." },
  decorators: [(Story) => <TooltipProvider><p className="flex items-center gap-1.5 text-sm text-fg-soft">Retries <Story /></p></TooltipProvider>],
} satisfies Meta<typeof InfoTip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Left: Story = { args: { side: "left" } };
