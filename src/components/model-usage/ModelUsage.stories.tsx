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

const meta = {
  title: "Charts/Model Usage",
  component: ModelUsage,
  tags: ["autodocs"],
  args: {
    period: "This week",
    vendors: [
      { id: "anthropic", name: "Anthropic", icon: <Burst />, color: "#f04438" },
      { id: "openai", name: "OpenAI", icon: <Knot />, color: "#e8b000" },
      { id: "google", name: "Google", icon: <Spark />, color: "#5fc88a" },
      { id: "xai", name: "xAI", icon: <Slash />, color: "#0190fe" },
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
          anthropic: {
            label: "4.06M",
            segments: [2.125, 1.2625, 0.675],
            breakdown: [
              { label: "Claude Sonnet 5.5", share: 54, value: "2.18M" },
              { label: "Claude Opus 5.5", share: 31, value: "1.24M" },
              { label: "Claude Haiku 5.5", share: 16, value: "640k" },
            ],
          },
          openai: {
            label: "2.76M",
            segments: [1.4625, 0.95, 0.35],
            breakdown: [
              { label: "GPT-5.5", share: 55, value: "1.52M" },
              { label: "GPT-5.5 mini", share: 34, value: "930k" },
              { label: "GPT-5.5 Pro", share: 11, value: "310k" },
            ],
          },
          google: {
            label: "1.98M",
            segments: [1.125, 0.855],
            breakdown: [
              { label: "Gemini 3 Flash", share: 59, value: "1.16M" },
              { label: "Gemini 3 Pro", share: 41, value: "820k" },
            ],
          },
          xai: {
            label: "960k",
            segments: [0.5125, 0.45],
            breakdown: [
              { label: "Grok 5", share: 56, value: "540k" },
              { label: "Grok 5 Fast", share: 44, value: "420k" },
            ],
          },
        },
      },
      {
        id: "cost",
        label: "Cost",
        total: "$60.36",
        delta: "-1% since last week",
        deltaTone: "negative",
        max: 30,
        ticks: [
          { value: 0, label: "$0" },
          { value: 15, label: "$15" },
          { value: 30, label: "$30" },
        ],
        series: {
          anthropic: { label: "$26", segments: [6.375, 18.45, 0.825] },
          openai: { label: "$25", segments: [14.85, 0.825, 9.375] },
          google: { label: "$6.2", segments: [0.45, 5.775] },
          xai: { label: "$3.5", segments: [2.7, 0.75] },
        },
      },
      {
        id: "requests",
        label: "Requests",
        total: "3,754",
        delta: "+34% since last week",
        max: 1600,
        ticks: [
          { value: 0, label: "0" },
          { value: 800, label: "800" },
          { value: 1600, label: "1.6k" },
        ],
        series: {
          anthropic: { label: "1.6k", segments: [820, 484, 256] },
          openai: { label: "1.1k", segments: [568, 364, 132] },
          google: { label: "761", segments: [436, 324] },
          xai: { label: "370", segments: [200, 172] },
        },
      },
    ],
    defaultView: "tokens",
    tasks: [
      {
        id: "search",
        label: "Search",
        icon: <Search />,
        color: "#f04438",
        share: 40,
        shares: { cost: 23, anthropic: 25, openai: 40, google: 63, xai: 54 },
        values: { tokens: "3.89M", cost: "$13.77", requests: "1,497", "tokens:anthropic": "1.01M", "tokens:openai": "1.11M", "tokens:google": "1.26M", "tokens:xai": "522k" },
      },
      {
        id: "analyze",
        label: "Analyze",
        icon: <ChartColumn />,
        color: "#e8b000",
        share: 24,
        shares: { cost: 39, anthropic: 21, openai: 27, google: 25, xai: 28 },
        values: { tokens: "2.36M", cost: "$23.33", requests: "906", "tokens:anthropic": "846k", "tokens:openai": "749k", "tokens:google": "492k", "tokens:xai": "269k" },
      },
      {
        id: "code",
        label: "Code",
        icon: <Code />,
        color: "#5fc88a",
        share: 23,
        shares: { cost: 31, anthropic: 39, openai: 23, google: 0, xai: 0 },
        values: { tokens: "2.21M", cost: "$18.82", requests: "851", "tokens:anthropic": "1.59M", "tokens:openai": "625k", "tokens:google": "0", "tokens:xai": "0" },
      },
      {
        id: "test",
        label: "Test",
        icon: <FlaskConical />,
        color: "#0190fe",
        share: 13,
        shares: { cost: 7, anthropic: 15, openai: 10, google: 12, xai: 18 },
        values: { tokens: "1.3M", cost: "$4.44", requests: "501", "tokens:anthropic": "622k", "tokens:openai": "279k", "tokens:google": "232k", "tokens:xai": "173k" },
      },
    ],
    onViewChange: fn(),
    onVendorChange: fn(),
  },
  argTypes: { vendors: { control: false }, tasks: { control: false } },
} satisfies Meta<typeof ModelUsage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: the bars rise on load; hover or click a bar for its models and task mix. */
export const Overview: Story = {};

export const Cost: Story = { args: { defaultView: "cost" } };

/** A vendor kept highlighted by the app: its tooltip and task mix stay open. */
export const VendorSelected: Story = { args: { defaultVendor: "openai" } };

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
      chart: (view) => `${view} por empresa`,
      vendor: (name, value) => `${name}: ${value}`,
      total: "Total",
      tasks: "Tarefas",
      empty: "Sem dados de utilização",
    },
  },
};
