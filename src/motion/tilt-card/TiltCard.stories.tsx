import type { Meta, StoryObj } from "@storybook/react-vite";
import { TiltCard } from "./TiltCard";

const meta = {
  title: "Motion/Tilt Card",
  component: TiltCard,
  tags: ["autodocs"],
  args: { maxTilt: 10, perspective: 900, scale: 1.02, glare: true, children: null },
  argTypes: {
    maxTilt: { control: { type: "range", min: 0, max: 30, step: 1 } },
    perspective: { control: { type: "range", min: 300, max: 2000, step: 50 } },
    scale: { control: { type: "range", min: 1, max: 1.15, step: 0.01 } },
    children: { control: false },
  },
} satisfies Meta<typeof TiltCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const Contactless = () => (
  <svg width="14" height="16" viewBox="0 0 14 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
    <path d="M2 4.5c1.6 2 1.6 5 0 7" />
    <path d="M5.3 3c2.4 2.8 2.4 7.2 0 10" />
    <path d="M8.6 1.5c3.2 3.6 3.2 9.4 0 13" />
  </svg>
);

const Chip = () => (
  <div className="relative h-[30px] w-10 overflow-hidden rounded-md bg-gradient-to-br from-[#f1d98f] to-[#c9a24f] shadow-[inset_0_0_0_1px_rgb(120,90,20,0.45)]">
    <svg viewBox="0 0 40 30" className="absolute inset-0 size-full" fill="none" stroke="rgb(120 90 20 / 0.5)" strokeWidth="1" aria-hidden>
      <path d="M0 10h40M0 20h40M14 0v30M26 0v30" />
    </svg>
  </div>
);

const Face = () => (
  <div className="flex h-full flex-col p-6 text-white">
    <div className="flex items-center justify-between">
      <span className="text-[15px] font-medium tracking-[-0.01em]">
        affectUI <span className="text-white/70">Pro</span>
      </span>
      <span className="text-white/80"><Contactless /></span>
    </div>
    <div className="mt-[22px]"><Chip /></div>
    <p className="m-0 mt-[19px] text-[17px] leading-6 tracking-[0.1em]">
      <span className="tracking-[0.2em]">•••• •••• ••••</span> 4821
    </p>
    <div className="mt-3.5 flex gap-7">
      <div>
        <p className="m-0 text-[10px] uppercase leading-3 tracking-[0.08em] text-white/60">Member</p>
        <p className="m-0 mt-1 text-[13px] leading-4">Alex Morgan</p>
      </div>
      <div>
        <p className="m-0 text-[10px] uppercase leading-3 tracking-[0.08em] text-white/60">Since</p>
        <p className="m-0 mt-1 text-[13px] leading-4">10/26</p>
      </div>
    </div>
  </div>
);

const cardClass =
  "h-[214px] w-[340px] rounded-[20px] border border-white/15 bg-[linear-gradient(135deg,#2f6bff_0%,#6a5bff_55%,#7c4dff_100%)] shadow-[0_16px_32px_-12px_rgb(0_0_0/0.6)]";

/** Mirrors the reference recording (`videos/motion/tilt-card-dark.mp4`). Move the pointer over the card. */
export const Overview: Story = {
  render: (args) => (
    <div className="flex flex-col items-center">
      <TiltCard {...args} className={cardClass}>
        <Face />
      </TiltCard>
      <p className="m-0 mt-[30px] text-[13px] text-subtle">Move your pointer over the card</p>
    </div>
  ),
};

export const Strong: Story = { args: { maxTilt: 22, scale: 1.06 }, render: Overview.render };

export const NoGlare: Story = { args: { glare: false }, render: Overview.render };
