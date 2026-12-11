import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Globe } from "lucide-react";
import { ToolCallsNetwork, type NetworkToolCall, type ToolCallAgent, type ToolCallFilter, type ToolCallSort } from "./ToolCallsNetwork";
import { GeminiMark, GitHubMark, NotionMark, OpenAIMark, TerminalMark } from "../agent-findings/story-icons";

const agents: Record<string, ToolCallAgent> = {
  researcher: { name: "Researcher", color: "#9b5de5", glyph: [1, 1, 1, 1, 1, 1, 1, 0, 1] },
  coder: { name: "Coder", color: "#2fb37f", glyph: [0.2, 0.25, 0.4, 0.3, 0.45, 0.7, 0.5, 0.75, 1] },
  tester: { name: "Test Runner", color: "#f0973a", glyph: [1, 0, 1, 1, 1, 1, 0, 1, 0] },
};

const github = <GitHubMark />;
const notion = <NotionMark />;
const gemini = <GeminiMark />;
const openai = <OpenAIMark />;
const shell = <TerminalMark />;
const globe = <Globe color="#4a8bf0" strokeWidth={2} />;

/** Call timings measured from the recording's overview strip (session seconds). */
const calls: NetworkToolCall[] = [
  { id: "c1", name: "gemini-3-pro", detail: "plan the research", icon: gemini, kind: "llm", agent: "researcher", start: 0, duration: 7.3, tokens: 6200, ttft: 0.8 },
  { id: "c2", name: "github.search_code", detail: "rounding billing", icon: github, kind: "tool", agent: "researcher", start: 7.6, duration: 1.1, size: 7400 },
  { id: "c3", name: "gemini-3-pro", detail: "rank the matches", icon: gemini, kind: "llm", agent: "researcher", start: 8.9, duration: 5.1, tokens: 5400, ttft: 0.6 },
  { id: "c4", name: "gemini-3-pro", detail: "draft search plan", icon: gemini, kind: "llm", agent: "researcher", start: 14.3, duration: 4.5, tokens: 6300, ttft: 0.6 },
  { id: "c5", name: "github.search_code", detail: "roundToCents usages", icon: github, kind: "tool", agent: "researcher", start: 19.1, duration: 1.3, size: 18400 },
  { id: "c6", name: "github.search_code", detail: "toFixed(2) in billing", icon: github, kind: "tool", agent: "researcher", start: 19.2, duration: 1.1, size: 9600 },
  { id: "c7", name: "github.search_code", detail: "taxRate rounding", icon: github, kind: "tool", agent: "researcher", start: 19.3, duration: 1.6, size: 31200 },
  { id: "c8", name: "notion.fetch_page", detail: "Billing spec", icon: notion, kind: "tool", agent: "researcher", start: 21.0, duration: 1.8, size: 142000 },
  { id: "c9", name: "browser.open", detail: "stripe.com/docs/currencies", icon: globe, kind: "tool", agent: "researcher", start: 21.1, duration: 3.4, size: 486000 },
  { id: "c10", name: "gemini-3-pro", detail: "summarize the findings", icon: gemini, kind: "llm", agent: "researcher", start: 25.0, duration: 6.1, tokens: 13900, ttft: 0.7 },
  { id: "c11", name: "gpt-5.5-codex", detail: "read billing module", icon: openai, kind: "llm", agent: "coder", start: 31.6, duration: 5.4, tokens: 10000, ttft: 0.7 },
  { id: "c12", name: "shell.run", detail: "git checkout -b fix/rounding", icon: shell, kind: "tool", agent: "coder", start: 37.2, duration: 0.6, size: 312 },
  { id: "c13", name: "github.search_code", detail: "callers of roundToCents", icon: github, kind: "tool", agent: "coder", start: 37.9, duration: 1.2, size: 12100 },
  { id: "c14", name: "gpt-5.5-codex", detail: "write the fix", icon: openai, kind: "llm", agent: "coder", start: 39.4, duration: 11.8, tokens: 16300, ttft: 1.2 },
  { id: "c15", name: "shell.run", detail: "apply patch – 5 files", icon: shell, kind: "tool", agent: "coder", start: 51.4, duration: 0.9, size: 1800 },
  { id: "c16", name: "shell.run", detail: "npm test -- billing", icon: shell, kind: "tool", agent: "tester", start: 52.5, duration: 9.8, size: 64200, status: "error", errorLabel: "exit 1" },
  { id: "c17", name: "gpt-5.5-mini", detail: "read the failure", icon: openai, kind: "llm", agent: "tester", start: 62.4, duration: 3.1, startTokens: 7800, tokens: 8200, ttft: 0.5 },
  { id: "c18", name: "gpt-5.5-codex", detail: "fix half-to-even rounding", icon: openai, kind: "llm", agent: "coder", start: 65.65, duration: 4.4, startTokens: 9100, tokens: 9250, ttft: 0.6 },
];

const meta = {
  title: "Agents/Tool Calls Network",
  component: ToolCallsNetwork,
  tags: ["autodocs"],
  args: {
    calls,
    agents,
    defaultTime: 58.4,
    autoPlay: true,
    speed: 1.45,
    overviewDuration: 90,
    windowDuration: 36.5,
    onFilterChange: fn(),
    onQueryChange: fn(),
    onSortChange: fn(),
    onCallSelect: fn(),
    onTimeChange: fn(),
  },
  argTypes: {
    calls: { control: false },
    agents: { control: false },
    time: { control: { type: "range", min: 0, max: 70, step: 0.1 } },
    speed: { control: { type: "range", min: 0.25, max: 4, step: 0.05 } },
    filter: { control: "inline-radio", options: ["all", "llm", "tools", "errors", "retries"] },
    defaultFilter: { control: "inline-radio", options: ["all", "llm", "tools", "errors", "retries"] },
  },
  parameters: { stage: false },
  decorators: [
    (Story) => (
      <div className="ui-stage" style={{ minHeight: 640 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ToolCallsNetwork>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/tool-calls-network-dark.mp4`): the test run fails, a model reads the failure and the coder starts a fix. */
export const Overview: Story = {};

/** Paused after the failing test run. */
export const Failed: Story = { args: { autoPlay: false, defaultTime: 64.4, live: false } };

/** Only failed calls. */
export const ErrorsOnly: Story = { args: { autoPlay: false, defaultTime: 67, defaultFilter: "errors", live: false } };

/** Mid-session, while the researcher fans out searches in parallel. */
export const ParallelSearch: Story = { args: { autoPlay: false, defaultTime: 22.2, live: true } };

/** The app owns the session clock, the filter tab, the search query and the sort direction. */
export const Controlled: Story = {
  args: { autoPlay: false, live: false },
  render: function Render(args) {
    const [time, setTime] = useState(64.4);
    const [filter, setFilter] = useState<ToolCallFilter>("all");
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState<ToolCallSort>("asc");
    return (
      <div className="flex flex-col gap-3">
        <input
          type="range"
          min={0}
          max={70}
          step={0.1}
          value={time}
          aria-label="Session time"
          onChange={(e) => setTime(Number(e.target.value))}
          className="w-[47.3125rem] max-w-full"
        />
        <ToolCallsNetwork
          {...args}
          time={time}
          onTimeChange={setTime}
          filter={filter}
          onFilterChange={setFilter}
          query={query}
          onQueryChange={setQuery}
          sort={sort}
          onSortChange={setSort}
        />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`, with Portuguese number formats. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    defaultTime: 64.4,
    live: true,
    formatDuration: (s) => (s < 1 ? `${Math.round(s * 1000)} ms` : `${s.toFixed(1).replace(".", ",")} s`),
    formatSize: (b) => (b < 1000 ? `${b} B` : `${(b / 1000).toFixed(1).replace(".", ",")} kB`),
    formatClock: (s) => `${Math.round(s)} s`,
    labels: {
      filterByType: "Filtrar chamadas por tipo",
      tabs: { all: "Todas", llm: "LLM", tools: "Ferramentas", errors: "Erros", retries: "Repetições" },
      filterCalls: "Filtrar chamadas",
      overview: (elapsed) => `Resumo da sessão, ${elapsed} decorridos`,
      table: "Chamadas de ferramentas",
      columnName: "Nome",
      columnAgent: "Agente",
      columnSize: "Tamanho",
      columnTime: "Tempo",
      columnWaterfall: "Cascata",
      status: { running: "a correr", failed: "falhou", done: "concluída" },
      row: (c, status) => `${c.name}${c.detail ? ` ${c.detail}` : ""}, ${status}`,
      tokensShort: (tokens) => `${tokens} tok.`,
      calls: (n) => <>{n} chamadas</>,
      failed: (n) => <>{n} falhadas</>,
      tokens: (tokens) => <>{tokens} tokens</>,
      live: "Em direto",
    },
  },
};
