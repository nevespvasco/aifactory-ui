import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { cn } from "@/lib/cn";
import { BeliefTrail, type BeliefStep } from "./BeliefTrail";
import { DriveIcon, GitHubIcon, JiraIcon, NotionIcon, SlackIcon } from "../autonomy-dial/brandIcons";

const aiAct: BeliefStep[] = [
  { id: "overview", title: "AI Act overview", icon: <NotionIcon />, delta: 18, summary: "Chatbots must tell people they talk to an AI" },
  { id: "legal", title: "#legal – are support bots minimal risk?", icon: <SlackIcon />, delta: -13, summary: "Legal reads support bots as limited risk" },
  { id: "qa", title: "Commission Q&A on the AI Act.pdf", icon: <DriveIcon />, delta: 16, summary: "Transparency duties apply to customer-facing bots" },
  { id: "repo", title: "support-bot · model setup", icon: <GitHubIcon />, delta: -7, summary: "The bot only answers from the help centre" },
  { id: "memo", title: "Law firm memo on customer-facing bots", icon: <DriveIcon />, delta: 18, summary: "Disclosure is required from August" },
  { id: "ticket", title: "LEGAL-112 · Chatbot risk review", icon: <JiraIcon />, delta: 6, summary: "Risk review is still open" },
];

/** Only the first source of each tab is in the recording; the rest is illustrative data for the tab switch. */
const trails = [
  { id: "ai-act", tab: "AI Act", question: "Does the AI Act apply to our support chatbot?", steps: aiAct },
  {
    id: "soc2",
    tab: "SOC 2 claim",
    question: "Can our pricing page say we are SOC 2 certified?",
    steps: [
      { id: "sales", title: "#sales – “we're SOC 2, right?”", icon: <SlackIcon />, delta: 9, summary: "Sales already says it on calls" },
      { id: "report", title: "SOC 2 Type I report.pdf", icon: <DriveIcon />, delta: 14, summary: "A Type I report exists" },
      { id: "sec", title: "#security – Type II window ends in March", icon: <SlackIcon />, delta: -22, summary: "Type II is not finished yet" },
      { id: "policy", title: "Marketing claims policy", icon: <NotionIcon />, delta: -11, summary: "Claims need a finished audit" },
      { id: "sec-88", title: "SEC-88 · Auditor wording guidance", icon: <JiraIcon />, delta: -9, summary: "Auditors ask for exact wording" },
      { id: "pr", title: "web · pricing page copy", icon: <GitHubIcon />, delta: -4, summary: "The copy says compliant, not in progress" },
    ] satisfies BeliefStep[],
  },
  {
    id: "launch",
    tab: "Launch date",
    question: "Should we move the launch to March?",
    steps: [
      { id: "plan", title: "Launch plan Q1", icon: <NotionIcon />, delta: 12, summary: "The plan has two weeks of buffer" },
      { id: "prs", title: "web · 3 open pull requests", icon: <GitHubIcon />, delta: 8, summary: "Three changes are still in review" },
      { id: "standup", title: "#launch – checkout is blocked", icon: <SlackIcon />, delta: 15, summary: "Checkout waits on payments" },
      { id: "qa", title: "QA sign-off.pdf", icon: <DriveIcon />, delta: 6, summary: "QA needs another week" },
      { id: "launch-9", title: "LAUNCH-9 · Press embargo", icon: <JiraIcon />, delta: -10, summary: "Press is booked for February" },
      { id: "retro", title: "Retro notes", icon: <NotionIcon />, delta: -5, summary: "Past launches slipped when rushed" },
    ] satisfies BeliefStep[],
  },
];

const meta = {
  title: "Agents/Belief Trail",
  component: BeliefTrail,
  tags: ["autodocs"],
  args: { question: trails[0]!.question, steps: aiAct, agent: "Researcher", start: 50, autoPlay: false, onConclude: fn() },
} satisfies Meta<typeof BeliefTrail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/belief-trail-dark.mp4`): the trail replays source by source; tabs switch the question. */
export const Overview: Story = {
  args: { autoPlay: true },
  render: function Render(args) {
    const [active, setActive] = useState(trails[0]!.id);
    const [run, setRun] = useState({ n: 0, sameTab: false });
    const trail = trails.find((t) => t.id === active)!;
    return (
      <div className="flex max-w-full flex-col items-center gap-5">
        <div role="group" aria-label="Research" className="flex h-7 items-center gap-0.5 rounded-[8px] bg-white/6 p-0.5">
          {trails.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === active}
              onClick={() => {
                if (t.id === active) return;
                setActive(t.id);
                setRun((r) => ({ n: r.n + 1, sameTab: false }));
              }}
              className={cn(
                "h-6 rounded-[6px] px-3 text-[12px] font-medium",
                t.id === active ? "bg-white/12 text-fg light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.08)]" : "text-white/50 light:text-black/60 hover:text-fg",
              )}
            >
              {t.tab}
            </button>
          ))}
        </div>
        <BeliefTrail
          key={`${trail.id}-${run.n}`}
          {...args}
          entrance={run.n === 0}
          startConcluded
          timing={{ waitMs: run.n === 0 ? 812 : 0, readMs: 806, settleMs: 806 }}
          question={trail.question}
          steps={trail.steps}
        />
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
      after: (percent, side, summary) => `, agora ${percent}% ${side}.${summary ? ` ${summary}` : ""}`,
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
