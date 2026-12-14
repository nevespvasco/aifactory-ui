import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ThinkingState, type ThinkingSource, type ThinkingStep } from "./ThinkingState";

const SlackIcon = () => (
  <svg viewBox="0 0 14 14" className="size-full" aria-hidden>
    <rect width="14" height="14" fill="#fff" />
    <rect x="5.5" y="2" width="2" height="5" rx="1" fill="#36c5f0" />
    <rect x="2" y="6" width="5" height="2" rx="1" fill="#2eb67d" />
    <rect x="6.5" y="7" width="2" height="5" rx="1" fill="#ecb22e" />
    <rect x="7" y="5.5" width="5" height="2" rx="1" fill="#e01e5a" />
    <circle cx="4" cy="4" r="1" fill="#36c5f0" />
    <circle cx="10" cy="10" r="1" fill="#ecb22e" />
  </svg>
);
const XIcon = () => (
  <svg viewBox="0 0 14 14" className="size-full" aria-hidden>
    <rect width="14" height="14" fill="#000" />
    <path d="M10.1 3h1.2L8 6.8 11.9 11H9.3L7.2 8.5 5 11H3.8l3.5-4L3.5 3h2.6l1.9 2.4L10.1 3Z" fill="#fff" />
    <path d="M9.7 10.2h.7L5.3 3.7h-.8l5.2 6.5Z" fill="#000" />
  </svg>
);
const NotionIcon = () => (
  <svg viewBox="0 0 14 14" className="size-full" aria-hidden>
    <rect width="14" height="14" fill="#fff" />
    <rect x="3" y="3" width="8" height="8" rx="1.5" fill="none" stroke="#000" strokeWidth="1" />
    <path d="M5.2 9.2V4.8l3.6 4.4V4.8" fill="none" stroke="#000" strokeWidth="1" />
  </svg>
);
const WikipediaIcon = () => (
  <svg viewBox="0 0 14 14" className="size-full" aria-hidden>
    <rect width="14" height="14" fill="#fff" />
    <path d="M2 4h3M9 4h3M3.5 4l2.5 6 1-2.5L8.5 10 11 4" fill="none" stroke="#000" strokeWidth="0.9" />
  </svg>
);

const GoogleIcon = () => (
  <svg viewBox="0 0 14 14" className="size-full" aria-hidden>
    <rect width="14" height="14" fill="#fff" />
    <path d="M10.6 7.2H7.1V8.6h2.1c-.3 1-1.1 1.5-2.1 1.5a2.6 2.6 0 1 1 1.7-4.5l1-1A4 4 0 1 0 7.1 11c2.3 0 3.6-1.6 3.6-3.4 0-.2 0-.3-.1-.4Z" fill="#4285f4" />
  </svg>
);
const BookingIcon = () => (
  <svg viewBox="0 0 14 14" className="size-full" aria-hidden>
    <rect width="14" height="14" fill="#003580" />
    <path d="M5 3.5h2.4a1.6 1.6 0 0 1 .9 2.9 1.8 1.8 0 0 1-.8 3.4H5V3.5Z" fill="#fff" />
  </svg>
);
const AirbnbIcon = () => (
  <svg viewBox="0 0 14 14" className="size-full" aria-hidden>
    <rect width="14" height="14" fill="#ff385c" />
    <path d="M7 3.2c.6 0 1 .5 1.4 1.3l1.6 3.2c.4.9-.1 2-1.1 2.1-.7.1-1.2-.2-1.9-.9-.7.7-1.2 1-1.9.9-1-.1-1.5-1.2-1.1-2.1l1.6-3.2C6 3.700 6.400 3.200 7 3.200Z" fill="none" stroke="#fff" strokeWidth="1" />
  </svg>
);

const sources: ThinkingSource[] = [
  { id: "slack", label: "Slack – #team-offsite", icon: <SlackIcon />, href: "https://slack.com", domain: "slack.com" },
  { id: "x", label: "X – @lisbonguide", icon: <XIcon />, href: "https://x.com", domain: "x.com" },
  { id: "notion", label: "Notion – Offsite plan", icon: <NotionIcon />, href: "https://www.notion.so", domain: "www.notion.so" },
  { id: "wiki", label: "Wikipedia – Lisbon", icon: <WikipediaIcon />, href: "https://en.wikipedia.org/wiki/Lisbon", domain: "en.wikipedia.org/wiki/Lisbon" },
  { id: "flights", label: "Google Flights – LIS", icon: <GoogleIcon />, href: "https://www.google.com/travel/flights", domain: "www.google.com/travel/flights" },
  { id: "hotels", label: "Booking.com – Lisbon", icon: <BookingIcon />, href: "https://www.booking.com", domain: "www.booking.com" },
  { id: "airbnb", label: "Airbnb – Alfama", icon: <AirbnbIcon />, href: "https://www.airbnb.com", domain: "www.airbnb.com" },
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
      less: "Mostrar menos",
      seconds: (n) => `${n} s`,
    },
    steps: [
      { id: "read", label: "A ler 7 fontes sobre a viagem" },
      { id: "compare", label: "A comparar voos e hotéis" },
      { id: "dates", label: "A verificar as datas no calendário da equipa" },
    ],
  },
};
