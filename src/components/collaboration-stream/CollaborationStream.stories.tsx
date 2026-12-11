import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CollaborationStream, type StreamAgent, type StreamItem } from "./CollaborationStream";

const Notion = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden>
    <path d="M3 2.5h8.2l2 1.6V13.5H4.6L3 12V2.5Z" fill="#fff" />
    <path d="M5.6 5h1.3l3 4.6V5h1v6.4H9.7L6.7 6.8v4.6h-1.1V5Z" fill="#111" />
  </svg>
);

const Figma = () => (
  <svg viewBox="0 0 12 18" aria-hidden>
    <path d="M3 0h3v6H3a3 3 0 0 1 0-6Z" fill="#F24E1E" />
    <path d="M6 0h3a3 3 0 0 1 0 6H6V0Z" fill="#FF7262" />
    <path d="M3 6h3v6H3a3 3 0 0 1 0-6Z" fill="#A259FF" />
    <circle cx="9" cy="9" r="3" fill="#1ABCFE" />
    <path d="M3 12h3v3a3 3 0 1 1-3-3Z" fill="#0ACF83" />
  </svg>
);

const agents: StreamAgent[] = [
  { id: "you", name: "You", color: "#f4f4f6", self: true },
  { id: "orchestrator", name: "Orchestrator", color: "#1f5fd1", pattern: [0, 0, 0, 1, 1, 1, 1, 1, 1] },
  { id: "researcher", name: "Researcher", color: "#9446d6", pattern: [1, 1, 1, 0, 1, 0, 1, 0, 1] },
  { id: "writer", name: "Writer", color: "#1a98cc", pattern: [1, 1, 1, 0, 0, 0, 1, 1, 1] },
  { id: "coder", name: "Coder", color: "#d9a03f", pattern: [1, 0, 1, 0, 1, 0, 1, 0, 1] },
];

const brief = "Draft the copy for Free, Pro and Team – short, one line per plan.";

const items: StreamItem[] = [
  {
    id: "m1",
    type: "message",
    from: "you",
    time: "14:02",
    target: { agent: "orchestrator", to: true },
    body: ["Launch the new pricing page by Friday – per-seat plans, keep a free tier."],
  },
  { id: "s1", type: "system", actor: "orchestrator", action: "started", subject: "researcher" },
  { id: "s2", type: "system", actor: "orchestrator", action: "started", subject: "writer" },
  {
    id: "m2",
    type: "message",
    from: "researcher",
    time: "14:04",
    target: {
      agent: "orchestrator",
      to: true,
      quote: "Find out what Linear, Notion and Figma charge per seat, and what their free tiers allow.",
    },
    body: [
      "Linear $10, ",
      { icon: <Notion />, text: "Notion $12, " },
      { icon: <Figma />, text: "Figma $15 per seat." },
      " All three keep a free tier.",
    ],
    attachments: [
      { kind: "tool", label: "web_search ×6" },
      { kind: "sheet", label: "pricing-table.csv" },
    ],
  },
  {
    id: "m3",
    type: "message",
    from: "writer",
    time: "14:04",
    target: { agent: "orchestrator", quote: brief },
    body: ["Do any of them cap seats on the free tier? I'd like to say ours doesn't."],
    doneAt: 680,
  },
  {
    id: "m4",
    type: "message",
    at: 1570,
    doneAt: 2170,
    from: "researcher",
    time: "14:05",
    target: { agent: "writer", to: true },
    body: ["None cap seats – ", { icon: <Notion />, text: "Notion" }, " limits guests to 10, Linear caps issues at 250."],
  },
  {
    id: "m5",
    type: "message",
    at: 3050,
    doneAt: 3730,
    from: "writer",
    time: "14:06",
    target: { agent: "orchestrator", to: true, quote: brief },
    body: ["Copy for the three plans is ready in ", { icon: <Notion />, text: "Notion" }, " – Free says “no seat limit”."],
    attachments: [{ kind: "file", label: "plans-copy.md" }],
  },
  { id: "s3", type: "system", at: 4480, actor: "orchestrator", action: "started", subject: "coder" },
];

const meta = {
  title: "Agents/Collaboration Stream",
  component: CollaborationStream,
  tags: ["autodocs"],
  args: {
    agents,
    items,
    filters: ["you", "researcher", "writer"],
    placeholder: "Message the agents – @ to name one",
    autoPlay: true,
    loop: true,
    duration: 6000,
    onSend: fn(),
    onFilterChange: fn(),
  },
  argTypes: {
    agents: { control: false },
    items: { control: false },
    duration: { control: { type: "range", min: 3000, max: 15000, step: 500 } },
    time: { control: { type: "range", min: 0, max: 6000, step: 50 } },
    height: { control: { type: "number" } },
  },
  // The recording's stage is taller than 520px; the stream starts 63px below its top.
  decorators: [
    (Story) => (
      <div className="flex w-full flex-col items-center self-start pt-[15px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CollaborationStream>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/collaboration-stream-dark.mp4`): replies stream in, handoffs and a new spawn. */
export const Overview: Story = {};

/** Paused while the Researcher is answering the Writer. */
export const Writing: Story = { args: { autoPlay: false, time: 1800 } };

/** End of the exchange: every reply in, a new agent started. */
export const Finished: Story = { args: { autoPlay: false } };

/** Filtered to one agent's messages and the messages addressed to it. */
export const FilteredByAgent: Story = { args: { autoPlay: false, defaultFilter: "writer" } };

/** Without the live badge, quiet history only. */
export const History: Story = { args: { autoPlay: false, liveLabel: null, time: 600 } };

/** `composer="stacked"`: input on top, "@ to everyone" hint and round send button below. */
export const StackedComposer: Story = { args: { autoPlay: false, time: 600, composer: "stacked" } };

/** The app owns the filter and can reset it from outside. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [filter, setFilter] = useState("researcher");
    return (
      <div className="flex flex-col items-center gap-3">
        <button type="button" className="rounded-md bg-raised px-3 py-1 text-[0.8125rem] text-fg" onClick={() => setFilter("all")}>
          Show everyone
        </button>
        <CollaborationStream {...args} filter={filter} onFilterChange={setFilter} />
      </div>
    );
  },
};

/** Every UI text replaced: tab names, live badge, placeholder and the `labels` object. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    composer: "stacked",
    everyoneLabel: "Todos",
    liveLabel: "Ao vivo",
    writingLabel: "A escrever...",
    placeholder: "Escreva aos agentes",
    audienceLabel: "para todos",
    labels: { filterMessages: "Filtrar mensagens", agentMessages: "Mensagens dos agentes", send: "Enviar", to: "para" },
  },
};
