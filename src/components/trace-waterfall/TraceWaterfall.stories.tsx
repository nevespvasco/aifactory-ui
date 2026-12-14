import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Database, Search } from "lucide-react";
import { TraceWaterfall, type TraceSpan } from "./TraceWaterfall";
import { ClaudeGlyph, FigmaGlyph, GeminiGlyph, GitHubGlyph, GlobeMark, NotionMark, OpenAIGlyph } from "./story-icons";

const search = <Search className="text-[#13b3a0]" strokeWidth={2} />;

/** The run from the reference recording (`videos/components/trace-waterfall-dark.mp4`). */
const spans: TraceSpan[] = [
  {
    id: "orchestrator",
    name: "Orchestrator",
    detail: "Opus 5.5",
    kind: "agent",
    icon: <ClaudeGlyph />,
    start: 0,
    duration: 39.4,
    input: "Launch the new pricing page by Friday",
    children: [
      { id: "plan", name: "Plan the launch", detail: "Opus 5.5", kind: "llm", icon: <ClaudeGlyph />, start: 0.9, duration: 6.9, cost: 0.118, tokensIn: 3220, tokensOut: 880 },
      {
        id: "researcher",
        name: "Researcher",
        detail: "Sonnet 5.5",
        kind: "agent",
        icon: <ClaudeGlyph />,
        start: 8.1,
        duration: 30.3,
        children: [
          { id: "ws-linear", name: "web_search", detail: "Linear pricing", kind: "tool", icon: search, start: 9, duration: 5.4, cost: 0.005 },
          { id: "ws-notion", name: "web_search", detail: "Notion pricing", kind: "tool", icon: search, start: 9.3, duration: 7.2, cost: 0.005 },
          { id: "plan-usage", name: "Query plan usage", detail: "Postgres", kind: "tool", icon: <Database className="text-[#0070d6]" strokeWidth={2} />, start: 9.7, duration: 3.5 },
          { id: "g2", name: "Read G2 reviews", detail: "120 pages", kind: "tool", icon: <GlobeMark className="text-[#4fb0fe]" />, start: 15, duration: 13.2, cost: 0.02, tokens: 42000 },
          { id: "summarize", name: "Summarize findings", detail: "Gemini 3", kind: "llm", icon: <GeminiGlyph />, start: 28, duration: 10, cost: 0.022, tokens: 1500 },
        ],
      },
      {
        id: "writer",
        name: "Writer",
        detail: "Sonnet 5.5",
        kind: "agent",
        icon: <ClaudeGlyph />,
        start: 11.4,
        duration: 26.4,
        children: [
          { id: "brand", name: "Read brand voice", detail: "Notion", kind: "tool", icon: <NotionMark className="text-white" />, start: 12, duration: 3.6 },
          { id: "frames", name: "Read pricing frames", detail: "Figma", kind: "tool", icon: <FigmaGlyph />, start: 12.3, duration: 5.1 },
          { id: "draft", name: "Draft plan copy", detail: "Sonnet 5.5", kind: "llm", icon: <ClaudeGlyph />, start: 17.8, duration: 19.6, cost: 0.08, tokens: 30000 },
        ],
      },
      {
        id: "coder",
        name: "Coder",
        detail: "GPT-6 Sol",
        kind: "agent",
        icon: <OpenAIGlyph />,
        start: 15.8,
        duration: 22.8,
        children: [
          { id: "branch", name: "Create branch", detail: "GitHub", kind: "tool", icon: <GitHubGlyph />, start: 16.1, duration: 2.1 },
          { id: "page", name: "Write pricing page", detail: "GPT-6 Sol", kind: "llm", icon: <OpenAIGlyph />, start: 18.2, duration: 20, cost: 0.16, tokens: 6000 },
        ],
      },
    ],
  },
];

const meta = {
  title: "Charts/Trace Waterfall",
  component: TraceWaterfall,
  tags: ["autodocs"],
  args: {
    title: "Trace",
    subtitle: "Launch the new pricing page by Friday",
    spans,
    autoPlay: true,
    speed: 6,
    initialTime: 0.018,
    loop: false,
    onComplete: fn(),
    onToggleSpan: fn(),
    onCollapsedChange: fn(),
  },
  argTypes: {
    spans: { control: false },
    time: { control: { type: "range", min: 0, max: 40, step: 0.1 } },
    speed: { control: { type: "range", min: 1, max: 20, step: 1 } },
  },
} satisfies Meta<typeof TraceWaterfall>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the recording: a live multi-agent run with the waterfall filling in and rescaling. Click a row for its details. */
export const Overview: Story = {
  decorators: [
    (Story) => (
      <div className="flex min-h-[29rem] w-full flex-col items-center">
        <Story />
      </div>
    ),
  ],
};

/** Frozen part-way through, with the slowest finished call marked. */
export const Snapshot: Story = { args: { time: 20, autoPlay: false } };

/** Every span finished: the badge switches to Done and the playhead sits at the end. */
export const Completed: Story = { args: { time: 40, autoPlay: false } };

/** Plays the run on repeat. */
export const Looping: Story = { args: { loop: true, initialTime: 0 } };

/** The app owns the playhead and the collapsed spans (`onTimeChange` is not logged: it fires on every tick). */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: function Render(args) {
    const [time, setTime] = useState(24);
    const [collapsed, setCollapsed] = useState<string[]>(["writer"]);
    return (
      <div className="flex w-full max-w-[47.25rem] flex-col gap-3">
        <TraceWaterfall
          {...args}
          time={time}
          onTimeChange={setTime}
          collapsed={collapsed}
          onCollapsedChange={(ids) => { setCollapsed(ids); args.onCollapsedChange?.(ids); }}
        />
        <input
          type="range"
          aria-label="Playhead"
          min={0}
          max={40}
          step={0.1}
          value={time}
          onChange={(e) => setTime(Number(e.target.value))}
          className="w-[47.25rem] max-w-full"
        />
      </div>
    );
  },
};

/** Every UI text replaced through props and `labels`, money in euros formatted for Portuguese. */
export const Translated: Story = {
  args: {
    time: 20,
    autoPlay: false,
    title: "Rastreio",
    subtitle: "Lançar a nova página de preços até sexta",
    liveLabel: "Em curso",
    doneLabel: "Concluído",
    slowestLabel: "Mais lento",
    spanLabel: "Etapa",
    statLabels: ["Duração", "Custo", "Tokens", "Chamadas LLM", "Chamadas de ferramentas", "Erros"],
    currency: "EUR",
    locale: "pt-PT",
    labels: {
      expand: (name) => `Expandir ${name}`,
      collapse: (name) => `Recolher ${name}`,
      spansOf: (title) => `Etapas de ${title}`,
      spans: "Etapas",
      running: "em curso",
      agentRun: "Execução de agente",
      subAgent: "Subagente",
      llmCall: "Chamada LLM",
      toolCall: "Chamada de ferramenta",
      statusRunning: "Em curso",
      statusDone: "Concluído",
      statusFailed: "Falhou",
      detailsOf: (name) => `Detalhes de ${name}`,
      closeDetails: "Fechar detalhes",
      duration: "Duração",
      started: "Início",
      cost: "Custo",
      tokensIn: "Tokens de entrada",
      tokensOut: "Tokens de saída",
      spanCount: "Etapas",
      input: "Entrada",
      output: "Saída",
    },
  },
};
