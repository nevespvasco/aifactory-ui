import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ThinkingState, type ThinkingSource, type ThinkingStep } from "./ThinkingState";

const SlackIcon = () => (
  <span className="flex size-full items-center justify-center bg-white">
    <svg viewBox="0 0 24 24" className="size-[10px]">
      <rect x="9.5" y="2" width="3.5" height="9" rx="1.75" fill="#36c5f0" />
      <rect x="2" y="11" width="9" height="3.5" rx="1.75" fill="#2eb67d" transform="translate(0 -1.5)" />
      <rect x="11" y="13" width="3.5" height="9" rx="1.75" fill="#ecb22e" />
      <rect x="13" y="9.5" width="9" height="3.5" rx="1.75" fill="#e01e5a" />
    </svg>
  </span>
);
const XIcon = () => (
  <span className="flex size-full items-center justify-center bg-black">
    <svg viewBox="0 0 24 24" className="size-[9px]" fill="#fff">
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.09 14.43Z" />
    </svg>
  </span>
);
const NotionIcon = () => (
  <span className="flex size-full items-center justify-center bg-white">
    <span className="flex size-[10px] items-center justify-center rounded-[1.5px] border border-black text-[7.5px] font-bold leading-none text-black">
      N
    </span>
  </span>
);
const WikipediaIcon = () => (
  <span className="flex size-full items-center justify-center bg-white font-serif text-[10px] leading-none text-black">W</span>
);

const sources: ThinkingSource[] = [
  { id: "slack", label: "Slack – #team-offsite", icon: <SlackIcon /> },
  { id: "x", label: "X – @lisbonguide", icon: <XIcon /> },
  { id: "notion", label: "Notion – Offsite plan", icon: <NotionIcon /> },
  { id: "wiki", label: "Wikipedia – Lisbon", icon: <WikipediaIcon /> },
  { id: "flights", label: "Google Flights – LIS" },
  { id: "hotels", label: "Booking.com – Alfama" },
  { id: "calendar", label: "Calendar – Team" },
];

const steps: ThinkingStep[] = [
  { id: "read", label: "Reading 7 sources about the trip" },
  { id: "compare", label: "Comparing flights and hotels" },
  { id: "dates", label: "Checking dates against the team calendar" },
];

const meta = {
  title: "AI/Thinking State",
  component: ThinkingState,
  tags: ["autodocs"],
  args: {
    label: "Thinking",
    searchingLabel: "Searching",
    searchedLabel: "Searched",
    sources,
    steps,
    maxSources: 4,
    autoPlay: true,
    onActiveStepChange: fn(),
  },
  argTypes: {
    activeStep: { control: { type: "number", min: -1, max: 3 } },
    elapsed: { control: { type: "number", min: 0 } },
    sources: { control: false },
    steps: { control: false },
    formatMore: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="h-[303px] w-full max-w-[424px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ThinkingState>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/thinking-state-dark.mp4`). */
export const Overview: Story = {};

export const Searching: Story = { args: { autoPlay: false, activeStep: -1, elapsed: 1 } };

export const Reading: Story = { args: { autoPlay: false, activeStep: 0, elapsed: 3 } };

export const CheckingDates: Story = { args: { autoPlay: false, activeStep: 2, elapsed: 5 } };

export const Complete: Story = { args: { autoPlay: false, activeStep: 3, elapsed: 7 } };

/** The app owns the progress: the slider moves the active step and the timer. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [step, setStep] = useState(1);
    return (
      <div className="flex flex-col gap-4">
        <input type="range" min={-1} max={3} value={step} onChange={(e) => setStep(Number(e.target.value))} aria-label="Active step" />
        <ThinkingState {...args} activeStep={step} elapsed={step + 3} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels` (the English `label` props from the shared args are cleared). */
export const Translated: Story = {
  args: {
    autoPlay: false,
    activeStep: 3,
    elapsed: 7,
    maxSources: 3,
    label: undefined,
    searchingLabel: undefined,
    searchedLabel: undefined,
    labels: {
      thinking: "A pensar",
      searching: "A pesquisar",
      searched: "Pesquisou",
      sources: "Fontes",
      more: (n) => `+${n} mais`,
      seconds: (n) => `${n} s`,
    },
    steps: [
      { id: "read", label: "A ler 7 fontes sobre a viagem" },
      { id: "compare", label: "A comparar voos e hotéis" },
      { id: "dates", label: "A verificar as datas no calendário da equipa" },
    ],
  },
};
