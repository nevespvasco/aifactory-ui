import type { Meta, StoryObj } from "@storybook/react-vite";
import { Database, Globe, Search, ShieldCheck } from "lucide-react";
import { ClaudeGlyph, FigmaGlyph, GeminiGlyph, GitHubGlyph, NotionGlyph, OpenAIGlyph } from "@/components/trace-waterfall/story-icons";
import { RunInspector, type InspectorSpan } from "./RunInspector";

const search = <Search className="text-[#3fc1b0]" strokeWidth={2} />;

/** The run from the reference recording (same trace as the trace-waterfall story, plus an observer agent). */
const root: InspectorSpan = {
  id: "orchestrator",
  name: "Orchestrator",
  detail: "Opus 5.5",
  kind: "agent",
  icon: <ClaudeGlyph />,
  task: "Launch the new pricing page by Friday",
  start: 0,
  duration: 39.4,
  children: [
    { id: "plan", name: "Plan the launch", kind: "llm", icon: <ClaudeGlyph />, start: 0.9, duration: 6.9, cost: 0.12, tokens: 4100 },
    {
      id: "inspector",
      name: "Inspector",
      detail: "Haiku 5.5",
      kind: "agent",
      observer: true,
      icon: <ClaudeGlyph />,
      task: "Watches cost, errors and what reaches main",
      start: 0,
      duration: 39.4,
      // durations are printed in the recording (e.g. 2.4s); start offsets (e.g. Check budget at 7) are estimated from bar positions, not readable.
      // copied from trace-waterfall story where not readable: start times of Check budget / Researcher / Writer / Coder
      children: [{ id: "budget", name: "Check budget", kind: "tool", icon: <ShieldCheck className="text-[#a678e8]" strokeWidth={2} />, start: 7, duration: 2.4 }],
    },
    {
      id: "researcher",
      name: "Researcher",
      detail: "Sonnet 5.5",
      kind: "agent",
      icon: <ClaudeGlyph />,
      task: "Compare the pricing of five competitors",
      start: 8.4,
      duration: 30,
      children: [
        { id: "ws-linear", name: "Search", detail: "Linear pricing", kind: "tool", icon: search, start: 9.3, duration: 5.4, cost: 0.005 },
        { id: "ws-notion", name: "Search", detail: "Notion pricing", kind: "tool", icon: search, start: 9.6, duration: 7.2, cost: 0.005 },
        { id: "plan-usage", name: "Query plan usage", kind: "tool", icon: <Database className="text-[#4a90e2]" strokeWidth={2} />, start: 10, duration: 3.5 },
        { id: "g2", name: "Read G2 reviews", kind: "tool", icon: <Globe className="text-[#5aa7f5]" strokeWidth={2} />, start: 15, duration: 13.2, cost: 0.02, tokens: 42000 },
        { id: "summarize", name: "Summarize findings", kind: "llm", icon: <GeminiGlyph />, start: 28, duration: 10, cost: 0.022, tokens: 1500 },
      ],
    },
    {
      id: "writer",
      name: "Writer",
      detail: "Sonnet 5.5",
      kind: "agent",
      icon: <ClaudeGlyph />,
      task: "Write the copy for the three plans",
      start: 12,
      duration: 25.8,
      children: [
        { id: "brand", name: "Read brand voice", kind: "tool", icon: <NotionGlyph />, start: 12.3, duration: 3.6 },
        { id: "frames", name: "Read pricing frames", kind: "tool", icon: <FigmaGlyph />, start: 12.6, duration: 5.1 },
        { id: "draft", name: "Draft plan copy", kind: "llm", icon: <ClaudeGlyph />, start: 17.8, duration: 19.6, cost: 0.08, tokens: 30000 },
      ],
    },
    {
      id: "coder",
      name: "Coder",
      detail: "GPT-6 Sol",
      kind: "agent",
      icon: <OpenAIGlyph />,
      task: "Build the page and wire up checkout",
      start: 15.8,
      duration: 22.8,
      children: [
        { id: "branch", name: "Create branch", kind: "tool", icon: <GitHubGlyph />, start: 16.1, duration: 2.1 },
        { id: "page", name: "Write pricing page", kind: "llm", icon: <OpenAIGlyph />, start: 18.2, duration: 20, cost: 0.16, tokens: 6000 },
      ],
    },
  ],
};

const meta = {
  title: "Blocks/Run Inspector",
  component: RunInspector,
  tags: ["autodocs"],
  args: { title: "Launch the new pricing page by Friday", root, initialTime: 3.2, autoPlay: true, speed: 5.7 },
  argTypes: {
    root: { control: false },
    time: { control: { type: "range", min: 0, max: 40, step: 0.1 } },
    speed: { control: { type: "range", min: 1, max: 20, step: 1 } },
  },
} satisfies Meta<typeof RunInspector>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/run-inspector-dark.mp4`): the run plays from 3 s to 36 s. */
export const Overview: Story = {};

/** The finished picture, frozen at 36 s. */
export const Frozen: Story = { args: { autoPlay: false, time: 36 } };

/** Portuguese texts and euro costs. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    time: 36,
    locale: "pt-PT",
    currency: "EUR",
    statLabels: ["Duração", "Custo", "Tokens", "Chamadas ao modelo", "Chamadas a ferramentas", "Erros"],
    labels: { runInspector: "Inspetor de execução", agents: (n) => `${n} agentes`, running: (n) => `${n} a correr` },
  },
};

/** Custom cost format. */
export const CustomCost: Story = { args: { autoPlay: false, time: 36, formatCost: (n) => `${(n * 100).toFixed(0)} credits` } };
