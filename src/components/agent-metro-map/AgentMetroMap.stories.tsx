import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentMetroMap, type MetroLine, type MetroStation } from "./AgentMetroMap";
import { ClaudeGlyph, GeminiGlyph, OpenAIGlyph } from "@/components/agent-lanes/story-icons";

const stations: MetroStation[] = [
  { id: "question", label: "Question", x: 0, y: 0 },
  { id: "search", label: "Search", x: 1, y: 0 },
  { id: "read-docs", label: "Read docs", x: 2, y: 0 },
  { id: "branch", label: "Branch", x: 2, y: 1 },
  { id: "write-fix", label: "Write fix", x: 3, y: 1, labelPosition: "bottom" },
  { id: "tests", label: "Tests", x: 4, y: 1 },
  { id: "production", label: "Production", x: 9, y: 1 },
  { id: "brief", label: "Brief", x: 0, y: 2, labelPosition: "bottom" },
  { id: "split", label: "Split work", x: 1, y: 2, labelPosition: "top-left" },
  { id: "track", label: "Track", x: 3, y: 2, labelPosition: "bottom" },
  { id: "review", label: "Review", x: 5, y: 2, labelPosition: "top-right" },
  { id: "staging", label: "Staging", x: 6, y: 2, labelPosition: "bottom" },
  { id: "sign-off", label: "Sign-off", x: 8, y: 2, labelPosition: "right" },
  { id: "draft", label: "Draft notes", x: 2, y: 3, labelPosition: "bottom" },
  { id: "screenshots", label: "Screenshots", x: 3, y: 3 },
  { id: "proofread", label: "Proofread", x: 4, y: 3, labelPosition: "right" },
  { id: "e2e", label: "E2E tests", x: 7, y: 3, labelPosition: "bottom" },
  { id: "load", label: "Load test", x: 8, y: 3, labelPosition: "bottom" },
  { id: "help", label: "Help article", x: 5, y: 4, labelPosition: "bottom" },
  { id: "translate", label: "Translate", x: 6, y: 4 },
  { id: "publish", label: "Publish docs", x: 7, y: 4, labelPosition: "bottom" },
];

const lines: MetroLine[] = [
  { id: "planner", name: "Planner", color: "#4d8dffe6", icon: <ClaudeGlyph size={12} />, model: "Claude Opus 5.5", stops: ["brief", "split", "track", "review", "staging", "sign-off", "production"] },
  { id: "coder", name: "Coder", color: "#a651f0", icon: <OpenAIGlyph size={13} />, model: "GPT-5.5 Codex", stops: ["split", "branch", "write-fix", "tests", "review"] },
  { id: "writer", name: "Writer", color: "#14b3a0", icon: <GeminiGlyph size={12} />, model: "Gemini 3 Pro", stops: ["split", "draft", "screenshots", "proofread", "review"] },
  { id: "researcher", name: "Researcher", color: "#f28a2e", icon: <ClaudeGlyph size={12} />, model: "Claude Sonnet 5.5", stops: ["question", "search", "read-docs", "write-fix"] },
  { id: "qa", name: "QA", color: "#ee3e9e", icon: <OpenAIGlyph size={13} />, model: "GPT-5.5", stops: ["review", { x: 6.1, y: 3 }, "e2e", "load", "sign-off"] },
  { id: "support", name: "Support", color: "#5e6ad2", icon: <GeminiGlyph size={12} />, model: "Gemini 3 Flash", stops: ["proofread", "help", "translate", "publish"] },
];

const meta = {
  title: "Agents/Agent Metro Map",
  component: AgentMetroMap,
  tags: ["autodocs"],
  args: { title: "Ship v2.4", lines, stations, autoPlay: true, hopSeconds: 3.5, introSeconds: 1.8, travelSeconds: 1.3, launchLagSeconds: 0, defaultOpenLine: null, loop: false, onStationSelect: fn(), onFocusedLineChange: fn(), onLineSelect: fn() },
} satisfies Meta<typeof AgentMetroMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-metro-map-dark.mp4`). */
export const Overview: Story = {};

/** Static: first hop finished (recording at ~3s). */
export const FirstHop: Story = { args: { autoPlay: false, progress: 1 } };

/** Static: trains fanning out of "Split work" (recording at ~3.75s). */
export const FanOut: Story = { args: { autoPlay: false, progress: 1.45 } };

/** Static: every agent has reached its terminus. */
export const Complete: Story = { args: { autoPlay: false, progress: 99 } };

/** The app owns which line is highlighted and can change it from outside the legend. */
export const Controlled: Story = {
  args: { autoPlay: false, progress: 1.45 },
  render: (args) => {
    const [focused, setFocused] = useState<string | null>("coder");
    return (
      <div className="flex flex-col gap-3">
        <button type="button" className="self-start text-[0.8125rem] text-fg-soft" onClick={() => setFocused(null)}>
          Clear highlight
        </button>
        <AgentMetroMap {...args} focusedLine={focused} onFocusedLineChange={setFocused} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    progress: 1.45,
    title: undefined,
    labels: {
      agentMap: "Mapa de agentes",
      lines: "Linhas",
      map: "Mapa",
      station: (label, reached) => `${label}${reached ? " (alcançada)" : ""}`,
    },
  },
};

/**
 * The Writer legend chip is open (reference screenshot): its detail panel lists the line's stops, the others are dimmed.
 * The app owns `openLine`; × and Esc report `null` through `onOpenLineChange`.
 */
export const DetailOpen: Story = {
  args: { autoPlay: false, progress: 2, openLine: "writer", onOpenLineChange: fn(), onCurrentStationsChange: fn() },
  render: (args) => {
    const [open, setOpen] = useState<string | null>(args.openLine ?? null);
    return (
      <AgentMetroMap
        {...args}
        openLine={open}
        onOpenLineChange={(id) => {
          setOpen(id);
          args.onOpenLineChange?.(id);
        }}
      />
    );
  },
};
