import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { MeteringChart } from "./MeteringChart";

const meta = {
  title: "Charts/Metering Chart",
  component: MeteringChart,
  tags: ["autodocs"],
  args: {
    title: "API calls",
    liveLabel: "Real-time",
    range: "Sep 1 – Sep 21",
    volumeLabel: "Total volume",
    volume: 51340,
    stats: [{ label: "Total events", value: "37k" }],
    data: [1875, 2290, 2866, 2866, 3228, 2290, 2545, 2705, 2705, 1875, 1085, 3228, 2987, 1728, 2545, 2545, 1875, 2196, 2638, 3107, 40],
    max: 4500,
    yTicks: [
      { value: 0, label: "0" },
      { value: 1500, label: "1.5k" },
      { value: 3000, label: "3k" },
      { value: 4500, label: "4.5k" },
    ],
    xTicks: [
      { index: 4, label: "Sep 5" },
      { index: 10, label: "Sep 11" },
      { index: 16, label: "Sep 17" },
    ],
    live: true,
    onTick: fn(),
  },
} satisfies Meta<typeof MeteringChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: bars grow in, then the current day fills while the total ticks up. */
export const Overview: Story = {};

export const Static: Story = { args: { live: false, volume: 52287, data: [...meta.args.data.slice(0, 20), 1010] } };

/** Every UI text replaced through `labels`; money and numbers formatted for another locale and currency. */
export const Translated: Story = {
  args: {
    live: false,
    title: "Chamadas à API",
    liveLabel: "Em tempo real",
    range: "1 set – 21 set",
    volumeLabel: "Volume total",
    locale: "pt-PT",
    currency: "EUR",
    stats: [{ label: "Total de eventos", value: "37 mil" }],
    labels: { chart: (title, n) => `${title}: ${n} períodos` },
  },
};
