import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Sparkles } from "lucide-react";
import type { AgentLane } from "@/components/agent-lanes";
import {
  ClaudeGlyph,
  FigmaGlyph,
  GeminiGlyph,
  GitHubGlyph,
  HubSpotGlyph,
  NotionGlyph,
  OpenAIGlyph,
  SlackGlyph,
  StripeGlyph,
} from "@/components/agent-lanes/story-icons";
import { MissionTimeline } from "./MissionTimeline";
import { events, filters, needsYou, windowMinutes, windowStart } from "../mission-control/missionData";

const lanes: AgentLane[] = [
  {
    id: "launch",
    name: "Launch lead",
    model: "Opus 5.5",
    icon: <ClaudeGlyph size={15} />,
    tasks: [
      { id: "plan", label: "Plan the launch", start: 26.3, end: 19.3, status: "done", icons: [<NotionGlyph />] },
      { id: "team", label: "Coordinate the team", start: 18.3, status: "running", icons: [<SlackGlyph />] },
    ],
  },
  {
    id: "researcher",
    name: "Researcher",
    model: "Sonnet 5.5",
    status: "idle",
    icon: <ClaudeGlyph size={15} />,
    tasks: [{ id: "pricing", label: "Competitor pricing", start: 24.3, end: 9.3, status: "done", icons: [<NotionGlyph />] }],
  },
  {
    id: "writer",
    name: "Writer",
    model: "Sonnet 5.5",
    icon: <ClaudeGlyph size={15} />,
    tasks: [{ id: "copy", label: "Draft plan copy", start: 18.3, status: "running", icons: [<FigmaGlyph />, <NotionGlyph />] }],
  },
  {
    id: "release",
    name: "Release",
    model: "GPT-6 Sol",
    status: "needs-you",
    icon: <OpenAIGlyph size={16} />,
    tasks: [{ id: "merge", label: "Merge the checkout fix", start: 14.3, status: "waiting", icons: [<GitHubGlyph color="#9b9ba0" />] }],
  },
  {
    id: "support",
    name: "Support lead",
    model: "Sonnet 5.5",
    icon: <ClaudeGlyph size={15} />,
    tasks: [{ id: "tickets", label: "Answer 38 tickets", start: 29.3, status: "running", icons: [<HubSpotGlyph />] }],
  },
  {
    id: "billing",
    name: "Billing",
    model: "Sonnet 5.5",
    status: "idle",
    icon: <ClaudeGlyph size={15} />,
    tasks: [{ id: "refund", label: "Refund…" /* clipped in recording ("Refun…"): only "Refund" readable, not completed */, start: 21.3, end: 17.3, status: "failed", icons: [<StripeGlyph />] }],
  },
  {
    id: "ops",
    name: "Ops",
    model: "Gemini 3.8 Flash",
    status: "needs-you",
    icon: <GeminiGlyph size={15} />,
    tasks: [
      { id: "crm", label: "Sync CRM", start: 28.3, end: 23.3, status: "done", icons: [<HubSpotGlyph />] },
      { id: "keys", label: "Rotate API keys", start: 11.3, status: "waiting", icons: [<StripeGlyph />, <GitHubGlyph />] },
    ],
  },
];

const meta = {
  title: "Blocks/Mission Timeline",
  component: MissionTimeline,
  tags: ["autodocs"],
  args: {
    title: "Mission timeline",
    filters,
    windowStart,
    windowMinutes,
    events,
    lanes,
    lanesIcon: <Sparkles className="size-3 fill-[#2f6fed] text-[#2f6fed]" strokeWidth={1.5} />,
    needsYou,
    speed: 9.6,
    minutesPerSecond: 0.16,
    onFilterChange: fn(),
    onTaskSelect: fn(),
    onOpenItem: fn(),
  },
  argTypes: { lanesIcon: { control: false }, lanes: { control: "object" } },
} satisfies Meta<typeof MissionTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/mission-timeline-dark.mp4`). */
export const Overview: Story = {};

/** Everything frozen. */
export const Paused: Story = { args: { speed: 0, minutesPerSecond: 0 } };

/** The filter is owned by the app. */
export const Controlled: Story = {
  args: { speed: 0, minutesPerSecond: 0 },
  render: (args) => {
    const [filter, setFilter] = useState(filters[1]?.value ?? "all");
    return <MissionTimeline {...args} filter={filter} onFilterChange={(v) => { setFilter(v); args.onFilterChange?.(v); }} />;
  },
};

/** Portuguese texts. */
export const Translated: Story = {
  args: {
    speed: 0,
    minutesPerSecond: 0,
    title: "Linha do tempo",
    labels: { sinceYouLooked: "Desde a última vez", needsYou: "Precisam de ti", lanesNeedYou: "precisam de ti" },
    lanesLabels: { running: (n) => `${n} a correr`, range: (m) => `Últimos ${m}m`, now: "agora" },
  },
};
