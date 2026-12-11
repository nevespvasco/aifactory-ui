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
const claude = { label: "claude-sonnet-5.5", icon: <ClaudeMark /> };
const gpt = { label: "gpt-6-sol", icon: <OpenAIMark /> };
const gemini = { label: "gemini-3.8-pro", icon: <GeminiMark /> };
const shell = { label: "shell", icon: <TerminalMark /> };

/** Span positions measured from the recording (seconds from run start). */
const root: FlameSpan = s("agent", 0, undefined, { id: "orchestrator", label: "Orchestrator", glyph: ["111", ".1."] }, [
  s("model", 0.1, 3.9, claude, [s("tool", 1.2, 2.3)]),
  s("agent", 4.4, 20.8, { label: "Planner", glyph: ["111", "111"] }, [
    s("model", 4.7, 11, claude, [s("tool", 6.9, 8.2), s("tool", 8.8, 10.1)]),
    s("model", 11.5, 20.5, claude, [s("tool", 17.6, 19)]),
  ]),
  s("agent", 21.5, 52, { label: "Researcher", glyph: ["111", "111", "100"] }, [
    s("tool", 22, 25.3),
    s("model", 25.8, 32.8, gpt, [s("tool", 29.5, 30.4), s("tool", 31, 32.1)]),
    s("agent", 33.4, 44.9, { label: "Docs Search", glyph: ["010", "111", "111"] }, [
      s("tool", 33.7, 35.2),
      s("model", 35.8, 41.700, gemini, [s("tool", 37.3, 38.5), s("tool", 39, 40.2)]),
      s("other", 42.1, 44.700, {}, [s("model", 42.3, 44.5, {}, [s("tool", 43.1, 44.1)])]),
    ]),
    s("tool", 45.4, 47.1),
    s("model", 47.700, 51.6),
  ]),
  s("agent", 52.700, undefined, { label: "Coder", glyph: ["101", "1.0", "0.0"] }, [
    s("model", 53.2, 64, claude, [s("tool", 55.2, 56.5), s("tool", 57.2, 59), s("tool", 61.2, 63)]),
    s("tool", 64.4, 65.5),
    s("tool", 65.900, 72.100, shell),
    s("agent", 72.800, undefined, { label: "Test Runner", glyph: ["111", "011", "010"] }, [
      s("error", 73.3, 80.1, shell),
      s("agent", 80.6, undefined, { label: "Fixer", glyph: ["010", "101", "111"] }, [
        s("agent", 80.900, 94.6, { label: "Repro", glyph: ["111", "111"] }, [
          s("model", 81, 84.6, {}, [s("tool", 81.3, 83.800)]),
          s("agent", 85.2, 94.4, { label: "Bisect", glyph: ["101", "101", "111"] }, [
            s("model", 85.4, 87.5, {}, [s("tool", 85.700, 87.2)]),
            s("other", 88.2, 91, {}, [s("model", 88.4, 90.700, {}, [s("tool", 88.900, 90.5)])]),
            s("other", 91.6, 94.3, {}, [s("model", 91.600, 94, {}, [s("tool", 92.2, 93.800)])]),
          ]),
        ]),
        s("model", 95.2, undefined, claude, [s("tool", 96.3, 97.2)]),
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
    tokens: 136_200,
    cost: 2.5,
    live: true,
    autoPlay: true,
    tokensPerSecond: 860,
    costPerSecond: 0.009,
    onMetricChange: fn(),
    onZoomIdChange: fn(),
    onQueryChange: fn(),
    onSpanSelect: fn(),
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
export const Finished: Story = { args: { live: false, elapsed: 99, tokens: 142_200, cost: 2.56 } };

/** Block sizes labelled by tokens instead of time. */
export const Tokens: Story = { args: { live: false, elapsed: 99, tokens: 142_200, cost: 2.56, defaultMetric: "tokens" } };

/** Block sizes labelled by cost. */
export const Cost: Story = { args: { live: false, elapsed: 99, tokens: 142_200, cost: 2.56, defaultMetric: "cost" } };

/** The app owns the metric, the zoomed span and the search text. */
export const Controlled: Story = {
  args: { live: false, elapsed: 99, tokens: 142_200, cost: 2.56 },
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
      metric: "Métrica",
      metrics: { time: "tempo", tokens: "tokens", cost: "custo" },
      zoom: "Zoom",
      run: "Execução",
      hint: "Clique num bloco para ampliar",
      searchPlaceholder: "Pesquisar",
      tokens: "tokens",
      plot: (title) => `Gráfico de chamas de ${title}`,
      kinds: { agent: "agente", model: "modelo", tool: "ferramenta", error: "erro", other: "outro" },
      running: "em execução",
    },
  },
};
