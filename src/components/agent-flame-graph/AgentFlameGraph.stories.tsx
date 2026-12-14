import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentFlameGraph, type FlameMetric, type FlameSpan, type FlameSpanKind } from "./AgentFlameGraph";
import { ClaudeMark, GeminiMark, OpenAIMark, TerminalMark } from "../agent-findings/story-icons";

let n = 0;
/** Compact span builder for the story data. */
const s = (kind: FlameSpanKind, start: number, end: number | undefined, extra: Partial<FlameSpan> = {}, children?: FlameSpan[]): FlameSpan => ({
  id: `${kind}-${n++}`,
  kind,
  start,
  end,
  children,
  ...extra,
});
const opus = { label: "claude-opus-4.5", icon: <ClaudeMark /> };
const sonnet = { label: "claude-sonnet-4.5", icon: <ClaudeMark /> };
const haiku = { label: "claude-haiku-4.5", icon: <ClaudeMark /> };
const gpt = { label: "gpt-5", icon: <OpenAIMark /> };
const gptMini = { label: "gpt-5-mini", icon: <OpenAIMark /> };
const gemini = { label: "gemini-2.5-pro", icon: <GeminiMark /> };
const tool = (label: string) => ({ label });
const shell = { label: "shell.run", icon: <TerminalMark /> };
const cost = (tokens: number, cost: number) => ({ tokens, cost });

/** The reference run, 92 s in (seconds from run start; tokens and cost per model call). */
const root: FlameSpan = s("agent", 0, undefined, { id: "orchestrator", label: "Orchestrator", glyph: ["000", "111", "101"], model: "claude-opus-4.5" }, [
  s("model", 0.3, 4.2, { ...opus, ...cost(6200, 0.61) }, [s("tool", 1.4, 2.6, tool("linear.list_issues"))]),
  s("agent", 4.5, 21, { label: "Planner", glyph: ["000", "111", "111"] }, [
    s("model", 4.8, 11.2, { ...sonnet, ...cost(14_800, 0.21) }, [s("tool", 7, 8.6, tool("notion.fetch_page")), s("tool", 8.9, 10.3, tool("linear.list_issues"))]),
    s("model", 11.6, 20.6, { ...sonnet, ...cost(11_600, 0.17) }, [s("tool", 17.6, 19.2, tool("linear.update_issue"))]),
  ]),
  s("agent", 21.5, 52, { label: "Researcher", glyph: ["111", "111", "101"] }, [
    s("tool", 22, 25.5, tool("github.search_code")),
    s("model", 25.8, 33, { ...gpt, ...cost(18_400, 0.294) }, [s("tool", 29.5, 30.6, tool("github.get_file")), s("tool", 30.9, 32.2, tool("github.get_file"))]),
    s("agent", 33.3, 45, { label: "Docs Scout", glyph: ["010", "111", "111"] }, [
      s("tool", 33.6, 35.4, tool("notion.search")),
      s("model", 35.7, 41.8, { ...gemini, ...cost(40_100, 0.577) }, [s("tool", 37.2, 38.6, tool("notion.fetch_page")), s("tool", 38.9, 40.3, tool("notion.fetch_page"))]),
      s("agent", 42, 44.8, { label: "Link Checker", glyph: ["111", "010", "111"] }, [
        s("model", 42.2, 44.6, { ...gptMini, ...cost(1800, 0.005) }, [s("tool", 43, 44.2, tool("github.get_file"))]),
      ]),
    ]),
    s("tool", 45.3, 47.2, tool("github.get_file")),
    s("model", 47.5, 51.6, { ...gptMini, ...cost(6100, 0.024) }),
  ]),
  s("agent", 52.5, undefined, { label: "Coder", glyph: ["101", "101", "010"] }, [
    s("model", 53, 64, { ...sonnet, ...cost(30_900, 0.58) }, [
      s("tool", 55, 56.4, tool("github.get_file")),
      s("tool", 57, 59, tool("github.search_code")),
      s("tool", 61, 63, tool("github.update_file")),
    ]),
    s("tool", 64.2, 65.4, tool("github.create_branch")),
    s("tool", 65.6, 72, shell),
    s("agent", 72.5, undefined, { label: "Test Runner", glyph: ["101", "111", "010"] }, [
      s("error", 73, 80, shell),
      s("agent", 80.3, undefined, { label: "Fixer", glyph: ["010", "101", "111"] }, [
        s("agent", 80.5, 95, { label: "Repro", glyph: ["000", "111", "111"] }, [
          s("model", 80.7, 84.5, { ...haiku, ...cost(2600, 0.01) }, [s("tool", 81.4, 84.2, shell)]),
          s("agent", 84.8, 94.8, { label: "Bisect", glyph: ["101", "101", "111"] }, [
            s("model", 85, 88, { ...haiku, ...cost(2100, 0.01) }, [s("tool", 85.9, 87.7, shell)]),
            s("agent", 88.3, 91.4, { label: "Shard 1", glyph: ["000", "101", "111"] }, [
              s("model", 88.4, 91.2, { ...haiku, ...cost(1400, 0.005) }, [s("tool", 89, 91, shell)]),
            ]),
            s("agent", 91.6, 94.6, { label: "Shard 2", glyph: ["000", "101", "111"] }, [
              s("model", 91.7, 94.4, { ...haiku, ...cost(1400, 0.005) }, [s("tool", 92.3, 94.2, shell)]),
            ]),
          ]),
        ]),
        s("model", 95.4, undefined, { ...sonnet, tokens: 0, cost: 0, tokensPerSecond: 1370, costPerSecond: 0.0215 }),
      ]),
    ]),
  ]),
]);

const meta = {
  title: "Agents/Agent Flame Graph",
  component: AgentFlameGraph,
  tags: ["autodocs"],
  args: {
    title: "Ship v2.4",
    root,
    elapsed: 92,
    live: true,
    autoPlay: true,
    playbackRate: 1.27,
    onMetricChange: fn(),
    onZoomIdChange: fn(),
    onQueryChange: fn(),
    onSpanSelect: fn(),
    onSelectedIdChange: fn(),
  },
  argTypes: {
    root: { control: false },
    metric: { control: "inline-radio", options: ["time", "tokens", "cost"] },
    defaultMetric: { control: "inline-radio", options: ["time", "tokens", "cost"] },
  },
} satisfies Meta<typeof AgentFlameGraph>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-flame-graph-dark.mp4`). */
export const Overview: Story = {};

/** A finished run: no Live badge, no playhead. */
export const Finished: Story = { args: { live: false, elapsed: 99 } };

/** Block sizes labelled by tokens instead of time. */
export const Tokens: Story = { args: { live: false, elapsed: 99, defaultMetric: "tokens" } };

/** Block sizes labelled by cost. */
export const Cost: Story = { args: { live: false, elapsed: 99, defaultMetric: "cost" } };

/** The app owns the metric, the zoomed span and the search text. */
export const Controlled: Story = {
  args: { live: false, elapsed: 99 },
  render: (args) => {
    const [metric, setMetric] = useState<FlameMetric>("tokens");
    const [zoomId, setZoomId] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    return (
      <AgentFlameGraph
        {...args}
        metric={metric}
        onMetricChange={setMetric}
        zoomId={zoomId}
        onZoomIdChange={setZoomId}
        query={query}
        onQueryChange={setQuery}
      />
    );
  },
};

/** Every UI text replaced through `labels`, with Portuguese number formats. */
export const Translated: Story = {
  args: {
    live: true,
    elapsed: 92,
    locale: "pt-PT",
    currency: "EUR",
    labels: {
      live: "Em direto",
      metric: "Dimensionar blocos por",
      metrics: { time: "Tempo", tokens: "Tokens", cost: "Custo" },
      zoom: "Zoom",
      run: "Execução",
      hint: "Clique num bloco para ampliar",
      searchPlaceholder: "Pesquisar",
      search: "Pesquisar blocos",
      tokens: "tokens",
      plot: (title, crumb) => `${title} – ${crumb ?? "Execução"}`,
      kinds: { agent: "Agente", model: "Chamada ao modelo", tool: "Chamada de ferramenta", error: "Chamada de ferramenta", other: "Intervalo" },
      running: "em execução",
      failed: "falhou",
      statusRunning: "Em execução",
      statusFailed: "Falhou",
      statusDone: "Concluído",
      total: "Total",
      self: "Próprio",
      details: (name) => `Detalhes de ${name}`,
    },
  },
};
