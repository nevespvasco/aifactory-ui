import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ChartColumn, Code, FlaskConical, Search } from "lucide-react";
import { ModelUsage } from "./ModelUsage";

/* Simplified stand-in glyphs for vendor marks. */
const Burst = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <g stroke="#d97757" strokeWidth="1.5" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <path key={a} d="M8 1.5v13" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </svg>
);
const Knot = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2">
    {[0, 60, 120].map((a) => (
      <rect key={a} x="4.4" y="1.6" width="7.2" height="12.8" rx="3.6" transform={`rotate(${a} 8 8)`} />
    ))}
  </svg>
);
const Spark = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M8 1c.5 3.6 3.4 6.5 7 7-3.6.5-6.5 3.4-7 7-.5-3.6-3.4-6.5-7-7 3.6-.5 6.5-3.4 7-7Z" fill="#3b7bff" />
  </svg>
);
const Slash = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="8" cy="8" r="4.6" />
    <path d="M3 13 13 3" />
  </svg>
);

const tiers = ["Flagship", "Balanced", "Fast"];

const meta = {
  title: "Charts/Model Usage",
  component: ModelUsage,
  tags: ["autodocs"],
  args: {
    period: "This week",
    vendors: [
      { id: "anthropic", name: "Anthropic", icon: <Burst />, color: "#f04438" },
      { id: "openai", name: "OpenAI", icon: <Knot />, color: "#e8b100" },
      { id: "google", name: "Google", icon: <Spark />, color: "#5fca8c" },
      { id: "xai", name: "xAI", icon: <Slash />, color: "#0a8fff" },
    ],
    views: [
      {
        id: "tokens",
        label: "Tokens",
        total: "9.76M",
        delta: "+38% since last week",
        max: 5,
        ticks: [
          { value: 0, label: "0" },
          { value: 2.5, label: "2.5M" },
          { value: 5, label: "5M" },
        ],
        series: {
          anthropic: { label: "4.06M", segments: [2.13, 1.3, 0.63], segmentLabels: tiers },
          openai: { label: "2.76M", segments: [1.46, 0.99, 0.31], segmentLabels: tiers },
          google: { label: "1.98M", segments: [1.13, 0.85], segmentLabels: tiers },
          xai: { label: "960k", segments: [0.5, 0.46], segmentLabels: tiers },
        },
      },
      {
        id: "cost",
        label: "Cost",
        total: "$184",
        delta: "+21% since last week",
        max: 100,
        ticks: [
          { value: 0, label: "0" },
          { value: 50, label: "$50" },
          { value: 100, label: "$100" },
        ],
        series: {
          anthropic: { label: "$92", segments: [61, 24, 7], segmentLabels: tiers },
          openai: { label: "$58", segments: [36, 17, 5], segmentLabels: tiers },
          google: { label: "$21", segments: [14, 7], segmentLabels: tiers },
          xai: { label: "$13", segments: [8, 5], segmentLabels: tiers },
        },
      },
      {
        id: "requests",
        label: "Requests",
        total: "48.2k",
        delta: "+12% since last week",
        max: 20,
        ticks: [
          { value: 0, label: "0" },
          { value: 10, label: "10k" },
          { value: 20, label: "20k" },
        ],
        series: {
          anthropic: { label: "16.4k", segments: [7.2, 5.9, 3.3], segmentLabels: tiers },
          openai: { label: "14.1k", segments: [6.8, 4.9, 2.4], segmentLabels: tiers },
          google: { label: "11.5k", segments: [5.1, 6.4], segmentLabels: tiers },
          xai: { label: "6.2k", segments: [2.9, 3.3], segmentLabels: tiers },
        },
      },
    ],
    defaultView: "tokens",
    tasks: [
      { id: "search", label: "Search", icon: <Search />, color: "#f04438", share: 40 },
      { id: "analyze", label: "Analyze", icon: <ChartColumn />, color: "#e8b100", share: 24 },
      { id: "code", label: "Code", icon: <Code />, color: "#5fca8c", share: 23 },
      { id: "test", label: "Test", icon: <FlaskConical />, color: "#0a8fff", share: 13 },
    ],
    onViewChange: fn(),
  },
  argTypes: { vendors: { control: false }, tasks: { control: false } },
} satisfies Meta<typeof ModelUsage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: bars stack up tier by tier on load. */
export const Overview: Story = {};

export const Cost: Story = { args: { defaultView: "cost" } };

export const WithoutTasks: Story = { args: { tasks: [] } };

/** The app owns the selected measure. */
export const Controlled: Story = {
  render: (args) => {
    const [view, setView] = useState("requests");
    return <ModelUsage {...args} view={view} onViewChange={setView} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    tasksTitle: "Tarefas em todos os modelos",
    labels: {
      usage: (period) => `Utilização ${period}`,
      measure: "Medida",
      vendor: (name, value) => `${name}: ${value}`,
      empty: "Sem dados de utilização",
    },
  },
};
