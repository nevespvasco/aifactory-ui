import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { PromptHistory, type PromptHistoryDemoStep, type PromptHistoryItem } from "./PromptHistory";

/** 3x3 dot-matrix glyph; `mask` picks which of the nine cells are lit. */
const Dots = ({ color, mask }: { color: string; mask: string }) => (
  <svg viewBox="0 0 12 12" fill={color}>
    {mask.split("").map((cell, i) =>
      cell === "1" ? <rect key={i} x={(i % 3) * 4.5} y={Math.floor(i / 3) * 4.5} width="3" height="3" rx="0.5" /> : null,
    )}
  </svg>
);

/* Simplified stand-ins for third-party file-type marks. */
const Folder = () => (
  <svg viewBox="0 0 16 16">
    <path d="M1.5 4a1.5 1.5 0 0 1 1.5-1.5h3l1.5 1.5H13A1.5 1.5 0 0 1 14.5 5.5v6A1.5 1.5 0 0 1 13 13H3a1.5 1.5 0 0 1-1.5-1.5Z" fill="#59b4f5" />
  </svg>
);
const Doc = ({ color, letter }: { color: string; letter: string }) => (
  <svg viewBox="0 0 16 16">
    <rect x="4" y="1.5" width="10.5" height="12" rx="2" fill={color} opacity="0.75" />
    <rect x="1" y="6.5" width="7.5" height="7.5" rx="1.5" fill={color} />
    <text x="4.75" y="12.4" textAnchor="middle" fontSize="5.5" fontWeight="700" fill="#fff" fontFamily="Inter, sans-serif">
      {letter}
    </text>
  </svg>
);
const Word = () => <Doc color="#2f7de1" letter="W" />;
const Sheet = () => <Doc color="#2fa35a" letter="X" />;
const Design = () => (
  <svg viewBox="0 0 16 16">
    <circle cx="6" cy="4" r="2.5" fill="#f2613f" />
    <circle cx="10" cy="4" r="2.5" fill="#ff7b6b" />
    <circle cx="6" cy="8.5" r="2.5" fill="#a55cf6" />
    <circle cx="10" cy="8.5" r="2.5" fill="#3fb6f5" />
    <circle cx="6" cy="13" r="2.5" fill="#35c47c" />
  </svg>
);

const items: PromptHistoryItem[] = [
  {
    id: "draft",
    text: "Draft a launch email for our new pricing",
    glyph: <Dots color="#5b8def" mask="101111000" />,
    attachment: { icons: [<Folder />, <Word />, <Sheet />], label: "Pricing launch", extra: 2 },
    cost: 0.04,
  },
  {
    id: "shorter",
    text: "Make it shorter",
    glyph: <Dots color="#a55cf6" mask="010111010" />,
    attachment: { icons: [<Word />], label: "launch-email.docx" },
    cost: 0.02,
  },
  {
    id: "free-tier",
    text: "Add a line about the free tier",
    glyph: <Dots color="#2fb5a0" mask="111111000" />,
    attachment: { icons: [<Word />, <Sheet />], label: "launch-email.docx", extra: 1 },
    cost: 0.02,
  },
];

const playful = {
  id: "playful",
  glyph: <Dots color="#f08a3c" mask="000101111" />,
  attachment: { icons: [<Word />, <Design />], label: "launch-email.docx", extra: 1 },
  cost: 0.03,
};

const demo: PromptHistoryDemoStep[] = [
  { at: 150, type: "edit", id: "shorter", text: "Make it more playful", result: playful },
  {
    at: 3050,
    type: "append",
    item: {
      id: "words",
      text: "Keep it under 80 words",
      glyph: <Dots color="#d6408f" mask="000111111" />,
      attachment: { icons: [<Word />], label: "launch-email.docx" },
      cost: 0.02,
      version: 2,
    },
    pendingFor: 1100,
  },
  { at: 4500, type: "edit", id: "words", text: "Add a P.S. about annual plans", submit: false },
];

const BranchIcon = () => (
  <svg viewBox="0 0 14 14" fill="currentColor">
    <rect x="1.5" y="1" width="4" height="4" rx="1.2" />
    <rect x="1.5" y="9" width="3" height="3.5" rx="1" opacity="0.7" />
    <rect x="8" y="8.5" width="4.5" height="4.5" rx="1.4" />
    <path d="M3 5v2.5a3 3 0 0 0 3 3h2" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.7" />
  </svg>
);

const meta = {
  title: "AI/Prompt History",
  component: PromptHistory,
  tags: ["autodocs"],
  args: {
    title: "Prompt history",
    subtitle: "Launch email",
    icon: <BranchIcon />,
    items,
    typingInterval: 42,
    onEditSubmit: fn(),
  },
  argTypes: { icon: { control: false }, items: { control: false }, demo: { control: false } },
  decorators: [
    (Story) => (
      <div className="flex h-[342px] max-w-full items-start">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PromptHistory>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/prompt-history-dark.mp4`): an edit forks v2, a prompt is added, a second edit starts. */
export const Overview: Story = { args: { demo } };

export const Linear: Story = {};

export const Forked: Story = {
  args: {
    items: [
      items[0]!,
      { ...items[1]!, superseded: true },
      { ...items[2]!, superseded: true },
      { ...playful, text: "Make it more playful", version: 2 },
      {
        id: "words",
        text: "Keep it under 80 words",
        glyph: <Dots color="#d6408f" mask="000111111" />,
        attachment: { icons: [<Word />], label: "launch-email.docx" },
        cost: 0.02,
        version: 2,
      },
    ],
  },
};

/** The app owns the list: an edit calls `onItemsChange` with the forked list. (No `fn()` for it in the shared args: passing it makes `items` controlled.) */
export const Controlled: Story = {
  render: (args) => {
    const [list, setList] = useState<PromptHistoryItem[]>(items);
    return <PromptHistory {...args} items={list} onItemsChange={setList} />;
  },
};

/** Every UI text and the cost format replaced. */
export const Translated: Story = {
  args: {
    title: "Histórico de prompts",
    subtitle: "E-mail de lançamento",
    submitLabel: "Enviar edição",
    locale: "pt-PT",
    formatCost: (cost, locale) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(cost),
    labels: {
      editPrompt: "Editar prompt",
      editField: (text) => `Editar prompt: ${text}`,
      promptCount: (n) => `${n} ${n === 1 ? "prompt" : "prompts"}`,
      versionCount: (n) => `${n} versões`,
    },
  },
};
