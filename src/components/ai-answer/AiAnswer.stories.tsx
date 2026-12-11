import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AiAnswer, type AnswerBlock, type AnswerSource } from "./AiAnswer";
import { AirbnbIcon, FlightsIcon, NotionIcon, SlackIcon, WikipediaIcon } from "../autonomy-dial/brandIcons";

const sources: AnswerSource[] = [
  { id: "notion", name: "Notion", icon: <NotionIcon />, title: "Offsite plan – shortlist and budget" },
  { id: "slack", name: "Slack", icon: <SlackIcon />, title: "#team-offsite – who can make which dates" },
  { id: "wikipedia", name: "Wikipedia", icon: <WikipediaIcon />, title: "Alfama – the oldest district of Lisbon" },
  { id: "airbnb", name: "Airbnb", icon: <AirbnbIcon />, title: "Two linked houses in Alfama" },
  { id: "flights", name: "Google Flights", icon: <FlightsIcon />, title: "Berlin and Munich to Lisbon, 14 May" },
  { id: "notion-2", name: "Notion", icon: <NotionIcon />, title: "Offsite 2025 retro" },
];

const blocks: AnswerBlock[] = [
  {
    type: "paragraph",
    content: [
      "**Alfama** is the best fit for the 12-person offsite: walkable, quiet in the mornings and inside the budget you set ",
      { cite: "Notion +1", sourceIds: ["notion", "notion-2"] },
      ".",
    ],
  },
  {
    type: "list",
    items: [
      ["**Dates:** 14–16 May works for everyone, Jonas joins on day two ", { cite: "Slack", sourceIds: ["slack"] }, "."],
      [
        "**Stay:** two linked houses in Alfama come to €2,880 for three nights, about 20% less than the hotel ",
        { cite: "Airbnb +1", sourceIds: ["airbnb", "notion"] },
        ".",
      ],
      [
        "**Flights:** direct flights from Berlin and Munich land before 10:30, so day one can start after lunch ",
        { cite: "Google Flights", sourceIds: ["flights"] },
        ".",
      ],
    ],
  },
  {
    type: "paragraph",
    content: ["Book the houses this week – only one May weekend is still free ", { cite: "Airbnb", sourceIds: ["airbnb"] }, "."],
  },
];

const meta = {
  title: "AI/AI Answer",
  component: AiAnswer,
  tags: ["autodocs"],
  args: {
    question: "Where should we hold the team offsite in Lisbon?",
    sources,
    maxSources: 3,
    blocks,
    related: ["Compare the houses with the hotel", "Draft a three-day agenda"],
    footnote: "Answered in 3.4s",
    status: "done",
    autoPlay: false,
    onStop: fn(),
    onCopy: fn(),
    onRegenerate: fn(),
    onFeedback: fn(),
    onCitationClick: fn(),
    onSourceClick: fn(),
    onShowAllSources: fn(),
    onRelatedSelect: fn(),
  },
  argTypes: { status: { control: "inline-radio", options: ["reading", "writing", "done"] } },
} satisfies Meta<typeof AiAnswer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/ai-answer-dark.mp4`): reads the sources, streams the answer, then settles. */
export const Overview: Story = {
  args: { autoPlay: true },
  render: (args) => (
    <div className="flex min-h-[518px] max-w-full items-start">
      <AiAnswer {...args} />
    </div>
  ),
};

export const Done: Story = {};
export const Reading: Story = { args: { status: "reading" } };
export const Writing: Story = { args: { status: "writing" } };

/** The app owns the vote and learns about every change through `onFeedback`. */
export const Controlled: Story = {
  render: (args) => {
    const [vote, setVote] = useState<"up" | "down" | null>("up");
    return (
      <AiAnswer
        {...args}
        vote={vote}
        onFeedback={(v) => {
          setVote(v);
          args.onFeedback?.(v);
        }}
      />
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    question: "Onde devemos fazer o offsite da equipa em Lisboa?",
    footnote: "Respondido em 3,4 s",
    related: ["Comparar as casas com o hotel", "Preparar uma agenda de três dias"],
    labels: {
      sources: "Fontes",
      more: "mais",
      reading: (count) => <>A ler {count} fontes</>,
      writing: "A escrever",
      answer: "Resposta",
      related: "Relacionado",
      stop: "Parar",
      copyAnswer: "Copiar resposta",
      copied: "Copiado",
      regenerate: "Gerar de novo",
      goodAnswer: "Boa resposta",
      badAnswer: "Má resposta",
      stopped: "Interrompido",
    },
  },
};
