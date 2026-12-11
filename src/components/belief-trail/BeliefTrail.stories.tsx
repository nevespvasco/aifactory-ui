import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { cn } from "@/lib/cn";
import { BeliefTrail, type BeliefStep } from "./BeliefTrail";
import { DriveIcon, GitHubIcon, JiraIcon, NotionIcon, SlackIcon } from "../autonomy-dial/brandIcons";

const aiAct: BeliefStep[] = [
  { id: "overview", title: "AI Act overview", icon: <NotionIcon />, delta: 18 },
  { id: "legal", title: "#legal – are support bots minimal risk?", icon: <SlackIcon />, delta: -13 },
  { id: "qa", title: "Commission Q&A on the AI Act.pdf", icon: <DriveIcon />, delta: 16 },
  { id: "repo", title: "support-bot · model setup", icon: <GitHubIcon />, delta: -7 },
  { id: "memo", title: "Law firm memo on customer-facing bots", icon: <DriveIcon />, delta: 18 },
  { id: "ticket", title: "LEGAL-112 · Chatbot risk review", icon: <JiraIcon />, delta: 6 },
];

/** Only the first tab is in the recording; the other two are illustrative data for the tab switch. */
const trails = [
  { id: "ai-act", tab: "AI Act", question: "Does the AI Act apply to our support chatbot?", steps: aiAct },
  {
    id: "soc2",
    tab: "SOC 2 claim",
    question: "Can we say we are SOC 2 compliant on the site?",
    steps: [
      { id: "report", title: "SOC 2 Type I report.pdf", icon: <DriveIcon />, delta: 14 },
      { id: "sec", title: "#security – Type II window ends in March", icon: <SlackIcon />, delta: -22 },
      { id: "policy", title: "Marketing claims policy", icon: <NotionIcon />, delta: -11 },
      { id: "sec-88", title: "SEC-88 · Auditor wording guidance", icon: <JiraIcon />, delta: -9 },
    ] satisfies BeliefStep[],
  },
  {
    id: "launch",
    tab: "Launch date",
    question: "Will the pricing page ship by Friday?",
    steps: [
      { id: "plan", title: "Launch plan – pricing page", icon: <NotionIcon />, delta: 12 },
      { id: "prs", title: "web · 3 open pull requests", icon: <GitHubIcon />, delta: -8 },
      { id: "standup", title: "#launch – checkout is unblocked", icon: <SlackIcon />, delta: 15 },
    ] satisfies BeliefStep[],
  },
];

const meta = {
  title: "Agents/Belief Trail",
  component: BeliefTrail,
  tags: ["autodocs"],
  args: { question: trails[0]!.question, steps: aiAct, start: 50, autoPlay: false, onConclude: fn() },
} satisfies Meta<typeof BeliefTrail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/belief-trail-dark.mp4`): the trail replays source by source; tabs switch the question. */
export const Overview: Story = {
  args: { autoPlay: true },
  render: function Render(args) {
    const [active, setActive] = useState(trails[0]!.id);
    const trail = trails.find((t) => t.id === active)!;
    return (
      <div className="flex max-w-full flex-col items-center gap-5">
        <div role="tablist" aria-label="Question" className="flex h-7 items-center rounded-md bg-[#2a2a2c] p-[2px]">
          {trails.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === active}
              onClick={() => setActive(t.id)}
              className={cn(
                "h-6 rounded-[6px] px-[11px] text-[12.5px] font-medium transition-colors duration-150 ease-out-quint",
                t.id === active ? "bg-[#444446] text-fg shadow-card" : "text-[#8f8f91] hover:text-fg",
              )}
            >
              {t.tab}
            </button>
          ))}
        </div>
        <BeliefTrail key={trail.id} {...args} question={trail.question} steps={trail.steps} />
      </div>
    );
  },
};

export const Concluded: Story = {};
export const Reading: Story = { args: { readCount: 2, reading: true } };
export const Waiting: Story = { args: { readCount: 0 } };
export const LeansNo: Story = { args: { question: trails[1]!.question, steps: trails[1]!.steps } };

/** Every UI text replaced through `labels`, `label` and `axis`. */
export const Translated: Story = {
  args: {
    label: "Percurso de convicção",
    question: "O AI Act aplica-se ao nosso chatbot de apoio?",
    axis: ["Não", "Sim"],
    readCount: 2,
    reading: true,
    labels: {
      waiting: "À espera de fontes",
      progress: (current, total) => `A ler ${current}/${total}`,
      isReading: "está a ler",
      read: "leu",
      concluded: "concluiu",
      delta: (d) => `${d >= 0 ? "mais" : "menos"} ${Math.abs(d)} pontos`,
    },
  },
};

/** The app drives how many sources were read and whether the next one is being read. */
export const Controlled: Story = {
  render: function Render(args) {
    const [readCount, setReadCount] = useState(2);
    const [reading, setReading] = useState(true);
    return (
      <div className="flex max-w-full flex-col items-center gap-4">
        <div className="flex gap-2">
          <button type="button" className="rounded-md bg-[#2a2a2c] px-3 py-1 text-[13px] text-fg" onClick={() => setReadCount((c) => Math.max(0, c - 1))}>
            Previous
          </button>
          <button type="button" className="rounded-md bg-[#2a2a2c] px-3 py-1 text-[13px] text-fg" onClick={() => setReadCount((c) => Math.min(aiAct.length, c + 1))}>
            Next
          </button>
          <button type="button" className="rounded-md bg-[#2a2a2c] px-3 py-1 text-[13px] text-fg" aria-pressed={reading} onClick={() => setReading((r) => !r)}>
            Reading
          </button>
        </div>
        <BeliefTrail {...args} readCount={readCount} reading={reading} />
      </div>
    );
  },
};
