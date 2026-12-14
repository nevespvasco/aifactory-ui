import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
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
  SparkGlyph,
  StripeGlyph,
} from "./story-icons";

const lanes: AgentLane[] = [
  {
    id: "researcher",
    name: "Researcher",
    model: "Opus 5.5",
    icon: <ClaudeGlyph size={15} />,
    tasks: [
      { id: "pricing", label: "Competitor pricing", start: 27.13, end: 16.13, status: "done", icons: [<GoogleGlyph />, <NotionGlyph />], steps: ["Checked 6 competitors", "Collected plans and prices", "Handed the table to the Writer"] },
      { id: "interviews", label: "Customer interviews", start: 9.16, status: "running", icons: [<NotionGlyph />, <SlackGlyph />], steps: ["Read 14 interview notes", "Grouping quotes by theme"] },
    ],
  },
  {
    id: "writer",
    name: "Writer",
    model: "Sonnet 5.5",
    icon: <ClaudeGlyph size={15} />,
    tasks: [
      { id: "draft", label: "Draft pricing page", start: 15.13, status: "running", icons: [<FigmaGlyph />, <NotionGlyph />], dependsOn: "pricing", steps: ["Outlined the page", "Wrote plan copy and FAQ"] },
    ],
  },
  {
    id: "reviewer",
    name: "Reviewer",
    model: "GPT-6 Sol",
    status: "idle",
    icon: <OpenAIGlyph size={15} />,
    tasks: [
      { id: "pr", label: "PR #482 billing", start: 29.13, end: 19.13, status: "done", icons: [<GitHubGlyph color="#9b9ba0" />, <LinearGlyph />], steps: ["Read 12 changed files", "214 tests passed", "Left 3 comments"] },
    ],
  },
  {
    id: "ops",
    name: "Ops",
    model: "Gemini 3.8 Flash",
    status: "needs-you",
    icon: <GeminiGlyph size={15} />,
    tasks: [
      { id: "crm", label: "Sync CRM", start: 27.13, end: 20.63, status: "failed", icons: [<HubSpotGlyph color="#ef6b5e" />], steps: ["Loaded 18,240 contacts", "Stopped at the API rate limit"] },
      { id: "keys", label: "Rotate API keys", start: 12.13, status: "waiting", icons: [<StripeGlyph />, <GitHubGlyph />], question: "Rotate the production Stripe and OpenAI keys? Jobs reconnect in ~30 s." },
    ],
  },
];

const meta = {
  title: "Agents/Agent Lanes",
  component: AgentLanes,
  tags: ["autodocs"],
  args: {
    title: "Agents",
    icon: <SparkGlyph className="text-[#0060e2]/77" />,
    lanes,
    windowMinutes: 30,
    tickMinutes: 5,
    autoPlay: true,
    minutesPerSecond: 0.517,
    onTaskSelect: fn(),
    onRangeClick: fn(),
    onOpenTaskIdChange: fn(),
    onTaskDecision: fn(),
  },
  argTypes: { icon: { control: false }, lanes: { control: "object" } },
} satisfies Meta<typeof AgentLanes>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-lanes-dark.mp4`). */
export const Overview: Story = {};

/** Clock frozen: a static snapshot of the window. */
export const Paused: Story = { args: { autoPlay: false } };

/** A click on a bar opens its detail popover; the waiting task asks for Reject / Approve. */
export const TaskDetail: Story = { args: { autoPlay: false, defaultOpenTaskId: "keys" } };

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
      taskMeta: (status, m) => `· ${{ done: "Concluída", running: "Em execução", failed: "Falhou", waiting: "Precisa de si" }[status]} · ${Math.round(m)}m`,
      pending: (n) => `${n} ${n === 1 ? "tarefa precisa" : "tarefas precisam"} de si`,
      approve: "Aprovar",
      reject: "Rejeitar",
    },
  },
};
