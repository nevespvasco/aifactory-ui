import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { TokenForecast, type TokenForecastPoint } from "./TokenForecast";

const M = 1_000_000;

const rot = (cx: number, cy: number, x: number, y: number, deg: number) => {
  const r = (deg * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  return `${+(cx + dx * Math.cos(r) - dy * Math.sin(r)).toFixed(2)},${+(cy + dx * Math.sin(r) + dy * Math.cos(r)).toFixed(2)}`;
};

const starPath = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  const r = i % 2 ? 5.2 : 6.2;
  return `M${+(6.5 + Math.cos(a) * 1.2).toFixed(2)},${+(6.5 + Math.sin(a) * 1.2).toFixed(2)}L${+(6.5 + Math.cos(a) * r).toFixed(2)},${+(6.5 + Math.sin(a) * r).toFixed(2)}`;
}).join("");

const knotPath = Array.from({ length: 6 }, (_, i) => {
  const deg = i * 60;
  const pts = [[5.1, 1], [7.9, 1], [7.9, 7.6], [5.1, 7.6]].map(([x, y]) => rot(6.5, 6.5, x, y, deg));
  return `M${pts.join("L")}Z`;
}).join("");

/** Claude-style starburst (orange), one path. */
const ClaudeMark = () => (
  <svg viewBox="0 0 13 13" fill="none" stroke="#e8825f" strokeWidth={1.2} strokeLinecap="round" aria-hidden>
    <path d={starPath} />
  </svg>
);

/** OpenAI-style knot (white outline), one path. */
const OpenAIMark = () => (
  <svg viewBox="0 0 13 13" fill="none" stroke="#ececee" strokeWidth={0.9} strokeLinejoin="round" aria-hidden>
    <path d={knotPath} />
  </svg>
);

const DAY = 86_400_000;
const weekText = (start: number, every: number) => (i: number) => {
  const day = new Date(start + Math.round(i * every) * DAY);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return `Week of ${day.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
};
const pointLabel = weekText(Date.UTC(2026, 6, 6), 7);

const actual = [2.46, 2.52, 2.58, 2.66, 2.74, 2.83, 2.95, 3.0, 3.14, 3.48, 3.82, 4.11, 4.4, 5.15, 6.08, 7.4].map((v) => v * M);

const forecast: TokenForecastPoint[] = [
  { value: 7.89, inner: [7.7, 8.1], outer: [7.55, 8.3] },
  { value: 8.34, inner: [7.95, 8.55], outer: [7.4, 8.9] },
  { value: 8.48, inner: [8.05, 8.95], outer: [7.3, 9.5] },
  { value: 8.96, inner: [8.3, 9.4], outer: [7.2, 10.2] },
  { value: 9.05, inner: [8.35, 9.8], outer: [7.1, 10.9] },
  { value: 9.33, inner: [8.5, 10.15], outer: [7.0, 11.3] },
  { value: 9.45, inner: [8.55, 10.45], outer: [6.9, 12.0] },
  { value: 9.67, inner: [8.5, 10.7], outer: [6.8, 12.4] },
  { value: 9.64, inner: [8.6, 10.75], outer: [6.8, 12.5] },
  { value: 9.8, inner: [8.7, 10.8], outer: [6.8, 12.6] },
].map((p) => ({
  value: p.value * M,
  inner: [p.inner[0] * M, p.inner[1] * M] as [number, number],
  outer: [p.outer[0] * M, p.outer[1] * M] as [number, number],
}));

const actual12 = [0.9, 1.0, 1.05, 1.2, 1.3, 1.45, 1.5, 1.7, 1.8, 1.95, 2.1, 2.2, 2.35, 2.46, 2.7, 2.9, 2.98, 3.4, 3.93, 5.3, 7.4].map((v) => v * M);
const forecast12: TokenForecastPoint[] = [7.8, 8.3, 8.9, 9.3, 9.8].map((v, i) => ({
  value: v * M,
  inner: [(v - 0.3 - i * 0.12) * M, (v + 0.3 + i * 0.16) * M] as [number, number],
  outer: [(v - 0.7 - i * 0.2) * M, (v + 0.7 + i * 0.35) * M] as [number, number],
}));
const monthTick = [0, 1.97, 4.04, 6.36, 8.22, 10.34, 12.73, 14.7, 17.15, 19.1, 21.08, 23.5];
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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
      { index: 6, icon: <ClaudeMark />, label: "Claude added" },
      { index: 11, icon: <OpenAIMark />, label: "Codex added" },
    ],
    nowLabel: "Today",
    stats: [
      { label: "Used this week", value: "7.4M", unit: "tokens" },
      { label: "Forecast by year end", value: "9.8M", unit: "tokens", badge: "+32%" },
      { label: "Since Codex added", value: "+80%", tone: "highlight" },
    ],
    pointLabel,
    ranges: [
      { value: "6m", label: "6 months" },
      {
        value: "12m",
        label: "12 months",
        data: {
          actual: actual12,
          forecast: forecast12,
          highlightFrom: 18,
          yMax: 14 * M,
          yStep: 2 * M,
          ticks: months.map((label, i) => ({ index: monthTick[i], label })),
          markers: [
            { index: 228 / 14.6, icon: <ClaudeMark />, label: "Claude added" },
            { index: 18.13, icon: <OpenAIMark />, label: "Codex added" },
          ],
          pointLabel: weekText(Date.UTC(2026, 0, 1), 14.6),
        },
      },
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
