import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Sparkles } from "lucide-react";
import { AgentLanes, type AgentLane } from "./AgentLanes";
import {
  ClaudeGlyph,
  FigmaGlyph,
  GeminiGlyph,
  GitHubGlyph,
  GoogleGlyph,
  HubSpotGlyph,
  LinearGlyph,
  NotionGlyph,
  OpenAIGlyph,
  SlackGlyph,
  StripeGlyph,
} from "./story-icons";

const lanes: AgentLane[] = [
  {
    id: "researcher",
    name: "Researcher",
    model: "Opus 5.5",
    icon: <ClaudeGlyph size={15} />,
    tasks: [
      { id: "pricing", label: "Competitor pricing", start: 27.2, end: 16.2, status: "done", icons: [<GoogleGlyph />, <NotionGlyph />] },
      { id: "interviews", label: "Customer interviews", start: 9.2, status: "running", icons: [<NotionGlyph />, <SlackGlyph />] },
    ],
  },
  {
    id: "writer",
    name: "Writer",
    model: "Sonnet 5.5",
    icon: <ClaudeGlyph size={15} />,
    tasks: [
      { id: "draft", label: "Draft pricing page", start: 15.2, status: "running", icons: [<FigmaGlyph />, <NotionGlyph />], dependsOn: "pricing" },
    ],
  },
  {
    id: "reviewer",
    name: "Reviewer",
    model: "GPT-6 Sol",
    status: "idle",
    icon: <OpenAIGlyph size={15} />,
    tasks: [
      { id: "pr", label: "PR #482 billing", start: 29.2, end: 19.2, status: "done", icons: [<GitHubGlyph color="#9b9ba0" />, <LinearGlyph />] },
    ],
  },
  {
    id: "ops",
    name: "Ops",
    model: "Gemini 3.8 Flash",
    status: "needs-you",
    icon: <GeminiGlyph size={15} />,
    tasks: [
      { id: "crm", label: "Sync CRM", start: 27.2, end: 20.7, status: "failed", icons: [<HubSpotGlyph color="#ef6b5e" />] },
      { id: "keys", label: "Rotate API keys", start: 12.2, status: "waiting", icons: [<StripeGlyph />, <GitHubGlyph />] },
    ],
  },
];

const meta = {
  title: "Agents/Agent Lanes",
  component: AgentLanes,
  tags: ["autodocs"],
  args: {
    title: "Agents",
    icon: <Sparkles className="fill-[#0060e2]/77 text-[#0060e2]/77" strokeWidth={1.5} />,
    lanes,
    windowMinutes: 30,
    tickMinutes: 5,
    autoPlay: true,
    minutesPerSecond: 0.485,
    onTaskSelect: fn(),
    onRangeClick: fn(),
  },
  argTypes: { icon: { control: false }, lanes: { control: "object" } },
} satisfies Meta<typeof AgentLanes>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-lanes-dark.mp4`). */
export const Overview: Story = {};

/** Clock frozen: a static snapshot of the window. */
export const Paused: Story = { args: { autoPlay: false } };

export const AllIdle: Story = {
  args: {
    autoPlay: false,
    lanes: lanes.map((l) => ({ ...l, status: "idle" as const, tasks: l.tasks.filter((t) => t.end !== undefined) })),
  },
};

/** `labelWidth` widens the label column; `needsLabel` changes the header chip wording. */
export const WideLabelsPlural: Story = { args: { autoPlay: false, labelWidth: 194, needsLabel: "need you" } };

/** Every UI text replaced, through the existing label props and `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    title: "Agentes",
    needsLabel: "precisa de si",
    needsYouLabel: "Precisa de si",
    idleLabel: "Inativo",
    labels: {
      running: (n) => `${n} em execução`,
      range: (m) => `Últimos ${m}m`,
      tick: (m) => `−${m}m`,
      now: "agora",
      taskStatuses: { done: "concluída", running: "em execução", failed: "falhou", waiting: "à espera" },
      taskDescription: (lane, status) => `${lane}, ${status}`,
    },
  },
};
