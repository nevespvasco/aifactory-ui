import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ColorPicker } from "./ColorPicker";

const PRESETS = ["#0A8CF5", "#1FB2EB", "#14B8A6", "#5CC48A", "#E6B00A", "#F58A33", "#EC4899", "#A651F0"];

const meta = {
  title: "Forms/Color Picker",
  component: ColorPicker,
  tags: ["autodocs"],
  args: { defaultValue: "#A651F0", presets: PRESETS, onValueChange: fn(), onOpenChange: fn() },
  argTypes: { align: { control: "inline-radio", options: ["start", "center", "end"] } },
} satisfies Meta<typeof ColorPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

const Dots = () => (
  <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
    <rect x="2" y="2" width="3" height="3" rx=".6" /><rect x="6.5" y="2" width="3" height="3" rx=".6" />
    <rect x="11" y="2" width="3" height="3" rx=".6" /><rect x="6.5" y="6.5" width="3" height="3" rx=".6" />
    <rect x="2" y="11" width="3" height="3" rx=".6" /><rect x="11" y="11" width="3" height="3" rx=".6" />
  </svg>
);

/** Mirrors the reference recording (`videos/components/color-picker-dark.mp4`). */
export const Overview: Story = {
  args: { defaultOpen: true },
  render: (args) => (
    <div className="mb-[308px] w-[420px] max-w-full overflow-hidden rounded-xl border border-line bg-sunken">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid size-7 place-items-center rounded-lg bg-[#2a1b38] text-[#a651f0]"><Dots /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-5 text-fg">Research agent</p>
          <p className="text-xs leading-5 text-subtle">Its color on runs, mentions and the board</p>
        </div>
        <ColorPicker {...args} />
      </div>
      <div className="flex items-center gap-2 border-t border-line px-4 py-2.5 text-xs text-subtle">
        <span className="text-[#a651f0]"><Dots /></span>
        <span><span className="text-[#a651f0]">Research agent</span> finished “Competitor pricing”</span>
        <span className="ml-auto">2m</span>
      </div>
    </div>
  ),
};

export const Closed: Story = { render: (args) => <ColorPicker {...args} /> };
export const NoPresets: Story = { args: { presets: [], defaultOpen: true }, render: (args) => <div className="mb-48"><ColorPicker {...args} /></div> };
export const Disabled: Story = { args: { disabled: true }, render: (args) => <ColorPicker {...args} /> };

/** The app owns the colour and the open state. */
export const Controlled: Story = {
  args: { defaultValue: undefined },
  render: (args) => {
    const [value, setValue] = useState("#0A8CF5");
    const [open, setOpen] = useState(true);
    return (
      <div className="mb-72 flex items-center gap-3">
        <ColorPicker {...args} value={value} onValueChange={setValue} open={open} onOpenChange={setOpen} />
        <button type="button" className="text-xs text-muted" onClick={() => setValue("#EC4899")}>Set pink from outside</button>
      </div>
    );
  },
};

/** Every UI text through `labels`. */
export const Translated: Story = {
  args: {
    defaultOpen: true,
    labels: {
      chooseColour: "Escolher cor",
      saturationBrightness: "Saturação e brilho",
      saturationBrightnessValue: (s, v) => `Saturação ${s}%, brilho ${v}%`,
      hue: "Matiz",
      hexColour: "Cor hexadecimal",
      presetColours: "Cores predefinidas",
    },
  },
  render: (args) => <div className="mb-72"><ColorPicker {...args} /></div>,
};
