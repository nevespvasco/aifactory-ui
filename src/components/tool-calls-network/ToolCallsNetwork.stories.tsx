import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ToolCallsNetwork, type NetworkToolCall, type ToolCallAgent, type ToolCallFilter, type ToolCallSort } from "./ToolCallsNetwork";
import { ClaudeMark, GeminiMark, GitHubMark, GlobeMark, NotionMark, OpenAIMark, ShellMark } from "./story-icons";

const agents: Record<string, ToolCallAgent> = {
  planner: { name: "Planner", color: "#4d8dff", glyph: [0, 0, 0, 1, 1, 1, 1, 1, 1] },
  researcher: { name: "Researcher", color: "#a651f0", glyph: [1, 1, 1, 1, 1, 1, 1, 0, 1] },
  coder: { name: "Coder", color: "#14a078", glyph: [1, 0, 1, 1, 0, 1, 0, 1, 0] },
  tester: { name: "Test Runner", color: "#f28a2e", glyph: [1, 1, 1, 1, 1, 1, 1, 1, 1] },
};

const claude = <ClaudeMark />;
const github = <GitHubMark />;
const notion = <NotionMark />;
const gemini = <GeminiMark />;
const openai = <OpenAIMark />;
const shell = <ShellMark />;
const globe = <GlobeMark />;

/** Call timings measured from the reference's overview strip (session seconds). */
const calls: NetworkToolCall[] = [
  { id: "c1", name: "claude-opus-5.5", detail: "plan the release", icon: claude, kind: "llm", agent: "planner", start: 0, duration: 7.38, tokens: 6100, ttft: 0.8 },
  { id: "c2", name: "notion.fetch_page", detail: "Release checklist", icon: notion, kind: "tool", agent: "planner", start: 7.62, duration: 1.11, size: 24800 },
  { id: "c3", name: "claude-opus-5.5", detail: "split into tasks", icon: claude, kind: "llm", agent: "planner", start: 8.91, duration: 5.23, tokens: 7400, ttft: 0.6 },
  { id: "c4", name: "gemini-3-pro", detail: "find the rounding bug", icon: gemini, kind: "llm", agent: "researcher", start: 14.31, duration: 4.61, tokens: 4400, ttft: 0.6 },
  { id: "c5", name: "github.search_code", detail: "round( in billing/", icon: github, kind: "tool", agent: "researcher", start: 19.06, duration: 1.29, size: 18400 },
  { id: "c6", name: "github.search_code", detail: "toFixed( in billing/", icon: github, kind: "tool", agent: "researcher", start: 19.12, duration: 1.11, size: 9600 },
  { id: "c7", name: "github.search_code", detail: "taxRate in billing/", icon: github, kind: "tool", agent: "researcher", start: 19.24, duration: 1.6, size: 31200 },
  { id: "c8", name: "notion.fetch_page", detail: "Billing rules", icon: notion, kind: "tool", agent: "researcher", start: 21.03, duration: 1.78, size: 142000 },
  { id: "c9", name: "browser.open", detail: "stripe.com/docs/currencies", icon: globe, kind: "tool", agent: "researcher", start: 21.21, duration: 3.38, size: 486000 },
  { id: "c10", name: "gemini-3-pro", detail: "summarize the findings", icon: gemini, kind: "llm", agent: "researcher", start: 25.02, duration: 6.09, tokens: 13900, ttft: 0.7 },
  { id: "c11", name: "gpt-5.5-codex", detail: "read billing/totals.ts", icon: openai, kind: "llm", agent: "coder", start: 31.6, duration: 5.41, wait: 0.3, tokens: 10000, ttft: 0.7 },
  { id: "c12", name: "shell.run", detail: "git checkout -b fix/rounding", icon: shell, kind: "tool", agent: "coder", start: 37.19, duration: 0.61, size: 312 },
  { id: "c13", name: "github.search_code", detail: "callers of lineTotal", icon: github, kind: "tool", agent: "coder", start: 37.93, duration: 1.23, size: 12100 },
  { id: "c14", name: "gpt-5.5-codex", detail: "write the fix", icon: openai, kind: "llm", agent: "coder", start: 39.41, duration: 11.8, tokens: 16300, ttft: 1.2 },
  { id: "c15", name: "shell.run", detail: "apply patch – 5 files", icon: shell, kind: "tool", agent: "coder", start: 51.4, duration: 0.92, size: 1800 },
  { id: "c16", name: "shell.run", detail: "npm test -- billing", icon: shell, kind: "tool", agent: "tester", start: 52.62, duration: 9.8, size: 64200, status: "error", errorLabel: "exit 1" },
  { id: "c17", name: "gpt-5.5-mini", detail: "read the failure", icon: openai, kind: "llm", agent: "tester", start: 62.6, duration: 3.1, startTokens: 7800, tokens: 8200, ttft: 0.5 },
  { id: "c18", name: "gpt-5.5-codex", detail: "fix half-to-even rounding", icon: openai, kind: "llm", agent: "coder", start: 65.85, duration: 4.4, startTokens: 9100, tokens: 9250, ttft: 0.6 },
].map((c) => (c.status === "error" ? c : { ...c, code: 200 })) as NetworkToolCall[];

const meta = {
  title: "Agents/Tool Calls Network",
  component: ToolCallsNetwork,
  tags: ["autodocs"],
  args: {
    calls,
    agents,
    defaultTime: 57.9,
    autoPlay: true,
    speed: 1.56,
    tickMs: 100,
    animateIn: true,
    overviewDuration: 90,
    windowDuration: 36,
    windowLead: 2.7,
    labels: { table: "Ship v2.4 – tool calls" },
    onFilterChange: fn(),
    onQueryChange: fn(),
    onSortChange: fn(),
    onSortByChange: fn(),
    onRangeChange: fn(),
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
      filterCallsLabel: "Filtrar chamadas por nome ou agente",
      overview: () => "Linha temporal – arraste para escolher um intervalo, ou use as setas",
      table: "Chamadas de ferramentas",
      columnStatus: "Estado",
      columnName: "Nome",
      columnAgent: "Agente",
      columnSize: "Tamanho",
      columnTime: "Tempo",
      columnWaterfall: "Cascata",
      status: { running: "A correr", failed: "Falhou", done: "Concluída" },
      kinds: { llm: "Chamada LLM", tool: "Chamada de ferramenta" },
      row: (c, status, { agent, kind, duration }) => `${c.name}${c.detail ? ` ${c.detail}` : ""}, ${kind} de ${agent}, ${status}, ${duration}`,
      tokensShort: (tokens) => `${tokens} tok.`,
      calls: (n, total) => <>{total != null ? `${n}/${total}` : n} chamadas</>,
      failed: (n) => <>{n} falhadas</>,
      tokens: (tokens) => <>{tokens} tokens</>,
      live: "Em direto",
      noMatches: "Nenhuma chamada corresponde",
      clearFilters: "Limpar filtros",
    },
  },
};
