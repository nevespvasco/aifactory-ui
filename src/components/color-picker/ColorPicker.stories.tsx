import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ColorPicker, type ColorPreset } from "./ColorPicker";

const PRESETS: ColorPreset[] = [
  { value: "#0190FE", label: "Blue" },
  { value: "#14B3F0", label: "Cyan" },
  { value: "#13B3A0", label: "Teal" },
  { value: "#5FC88A", label: "Green" },
  { value: "#E8B000", label: "Amber" },
  { value: "#F28A2E", label: "Orange" },
  { value: "#EE3E9E", label: "Pink" },
  { value: "#A651F0", label: "Purple" },
];

const meta = {
  title: "Forms/Color Picker",
  component: ColorPicker,
  tags: ["autodocs"],
  args: { defaultValue: "#A651F0", presets: PRESETS, onValueChange: fn(), onOpenChange: fn() },
  argTypes: { align: { control: "inline-radio", options: ["start", "center", "end"] } },
} satisfies Meta<typeof ColorPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

const DOT_AT = ["left-0.5 top-0.5", "left-[6.5px] top-0.5", "left-[11px] top-0.5", "left-[6.5px] top-[6.5px]", "left-0.5 top-[11px]", "left-[11px] top-[11px]"];

const Dots = ({ color }: { color: string }) => (
  <span aria-hidden className="relative block size-4">
    {DOT_AT.map((at) => (
      <i key={at} className={`absolute size-[3px] rounded-[1px] transition-colors duration-200 ${at}`} style={{ background: color }} />
    ))}
  </span>
);

/** Mirrors the reference recording (`videos/components/color-picker-dark.mp4`). */
export const Overview: Story = {
  args: { defaultOpen: true, defaultValue: undefined },
  render: (args) => {
    const [color, setColor] = useState("#A651F0");
    return (
      <section
        aria-label="Research agent"
        className="mb-[218px] w-[420px] max-w-full rounded-[10px] bg-[#141416] ring-card"
      >
        <div className="flex h-16 items-center gap-3 pl-4 pr-3.5">
          <span
            className="grid size-7 shrink-0 place-items-center rounded-[7px] transition-colors duration-200"
            style={{ background: `color-mix(in srgb, ${color} 16%, transparent)` }}
          >
            <Dots color={color} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-[13px] font-medium leading-4 text-white">Research agent</p>
            <p className="m-0 mt-0.5 text-xs leading-[15px] text-muted">Its color on runs, mentions and the board</p>
          </div>
          <ColorPicker {...args} value={color} onValueChange={setColor} />
        </div>
        <div className="flex h-10 items-center gap-2 px-4 text-xs text-muted shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)]">
          <Dots color={color} />
          <span>
            <b className="font-medium transition-colors duration-200" style={{ color }}>Research agent</b> finished “Competitor pricing”
          </span>
          <span className="ml-auto text-faint">2m</span>
        </div>
      </section>
    );
  },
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
      chooseColour: "Cor do agente",
      saturationBrightness: "Saturação e brilho",
      saturationBrightnessValue: (s, v) => `Saturação ${s}%, brilho ${v}%`,
      hue: "Matiz",
      hexColour: "Cor hexadecimal",
      presetColours: "Cores predefinidas",
    },
  },
  render: (args) => <div className="mb-72"><ColorPicker {...args} /></div>,
};
