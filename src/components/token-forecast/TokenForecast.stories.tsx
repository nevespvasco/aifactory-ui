import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { TokenForecast, type TokenForecastPoint } from "./TokenForecast";

const M = 1_000_000;

/** Claude-style starburst (orange). */
const ClaudeMark = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="#e8825f" strokeWidth={1.4} strokeLinecap="round" aria-hidden>
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 ? 5.6 : 7;
      return <line key={i} x1={8 + Math.cos(a) * 1.4} y1={8 + Math.sin(a) * 1.4} x2={8 + Math.cos(a) * r} y2={8 + Math.sin(a) * r} />;
    })}
  </svg>
);

/** OpenAI-style knot (white outline). */
const OpenAIMark = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="#ececee" strokeWidth={1.1} aria-hidden>
    {Array.from({ length: 6 }, (_, i) => (
      <rect key={i} x={6} y={1.6} width={4} height={8.2} rx={2} transform={`rotate(${i * 60} 8 8)`} />
    ))}
  </svg>
);

const actual = [2.46, 2.52, 2.58, 2.66, 2.74, 2.83, 2.91, 3.0, 3.14, 3.48, 3.82, 4.04, 4.4, 5.15, 6.08, 7.4].map((v) => v * M);

const forecast: TokenForecastPoint[] = [
  { value: 7.89, inner: [7.7, 8.1], outer: [7.55, 8.3] },
  { value: 8.34, inner: [7.95, 8.55], outer: [7.6, 8.9] },
  { value: 8.48, inner: [8.05, 8.95], outer: [7.6, 9.5] },
  { value: 8.96, inner: [8.3, 9.4], outer: [7.6, 9.95] },
  { value: 9.05, inner: [8.35, 9.8], outer: [7.55, 10.75] },
  { value: 9.33, inner: [8.5, 10.15], outer: [7.5, 10.95] },
  { value: 9.45, inner: [8.55, 10.45], outer: [7.6, 11.4] },
  { value: 9.67, inner: [8.5, 10.7], outer: [7.6, 11.9] },
  { value: 9.64, inner: [8.6, 10.75], outer: [7.7, 11.7] },
  { value: 9.8, inner: [8.7, 10.8], outer: [7.8, 11.8] },
].map((p) => ({
  value: p.value * M,
  inner: [p.inner[0] * M, p.inner[1] * M] as [number, number],
  outer: [p.outer[0] * M, p.outer[1] * M] as [number, number],
}));

const meta = {
  title: "Charts/Token Forecast",
  component: TokenForecast,
  tags: ["autodocs"],
  args: {
    title: "Agent Token Forecast 2026",
    actual,
    forecast,
    highlightFrom: 11,
    yMax: 14 * M,
    yStep: 2 * M,
    ticks: [
      { index: 0, label: "Jul" },
      { index: 4, label: "Aug" },
      { index: 9, label: "Sep" },
      { index: 13, label: "Oct" },
      { index: 17, label: "Nov" },
      { index: 22, label: "Dec" },
    ],
    markers: [
      { index: 6, icon: <ClaudeMark />, label: "Claude Code added" },
      { index: 11, icon: <OpenAIMark />, label: "Codex added" },
    ],
    nowLabel: "Today",
    stats: [
      { label: "Used this week", value: "7.4M", unit: "tokens" },
      { label: "Forecast by year end", value: "9.8M", unit: "tokens", badge: "+32%" },
      { label: "Since Codex added", value: "+80%", tone: "highlight" },
    ],
    ranges: [
      { value: "6m", label: "6 months" },
      { value: "12m", label: "12 months" },
    ],
    defaultRange: "6m",
    autoPlay: true,
    onRangeChange: fn(),
  },
  argTypes: {
    autoPlay: { control: "boolean" },
    highlightFrom: { control: { type: "number", min: 0, max: 15 } },
    markers: { control: false },
    formatValue: { control: false },
  },
} satisfies Meta<typeof TokenForecast>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/token-forecast-dark.mp4`). */
export const Overview: Story = {};

/** Final state without the build-up animation. */
export const Static: Story = { args: { autoPlay: false } };

/** Without event markers or highlight. */
export const Plain: Story = { args: { markers: [], highlightFrom: undefined, stats: [] } };

/** The app owns the selected range. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: function Render(args) {
    const [range, setRange] = useState("12m");
    return <TokenForecast {...args} range={range} onRangeChange={(v) => { setRange(v); args.onRangeChange?.(v); }} />;
  },
};

/** Every UI text replaced through props and `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    title: "Previsão de tokens dos agentes 2026",
    nowLabel: "Hoje",
    ticks: [
      { index: 0, label: "Jul" },
      { index: 4, label: "Ago" },
      { index: 9, label: "Set" },
      { index: 13, label: "Out" },
      { index: 17, label: "Nov" },
      { index: 22, label: "Dez" },
    ],
    stats: [
      { label: "Usados esta semana", value: "7,4M", unit: "tokens" },
      { label: "Previsão até ao fim do ano", value: "9,8M", unit: "tokens", badge: "+32%" },
    ],
    ranges: [
      { value: "6m", label: "6 meses" },
      { value: "12m", label: "12 meses" },
    ],
    labels: {
      range: "Intervalo",
      summary: ({ title, now, forecast }) => `${title}: ${now} agora, previsão ${forecast}`,
    },
  },
};
