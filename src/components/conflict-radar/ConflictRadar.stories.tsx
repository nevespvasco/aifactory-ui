import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ConflictRadar, type RadarAgent, type RadarChange, type RadarFile } from "./ConflictRadar";

/* Simplified stand-in glyphs for the vendor marks seen in the recording. */
const Burst = () => (
  <svg viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
    {[0, 30, 60, 90, 120, 150].map((r) => (
      <path key={r} d="M6 1.2v9.6" transform={`rotate(${r} 6 6)`} />
    ))}
  </svg>
);
const Knot = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="0.9">
    {[0, 60, 120].map((r) => (
      <ellipse key={r} cx="6" cy="6" rx="4.6" ry="2.4" transform={`rotate(${r} 6 6)`} />
    ))}
  </svg>
);
const Slash = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
    <circle cx="6" cy="6" r="3.4" />
    <path d="M2.4 9.6l7.2-7.2" />
  </svg>
);

const agents: RadarAgent[] = [
  { id: "checkout", name: "Checkout", icon: <span className="text-white/62"><Burst /></span> },
  { id: "stripe", name: "Stripe v2", icon: <span className="text-white"><Knot /></span> },
  { id: "retries", name: "Retries", icon: <span className="text-white"><Slash /></span> },
];

const files: RadarFile[] = [
  { id: "payment", path: "src/checkout/payment.ts" },
  { id: "receipt", path: "src/checkout/receipt.tsx" },
  { id: "spec", path: "tests/checkout.spec.ts" },
  { id: "stripe", path: "src/lib/stripe.ts" },
  { id: "retry", path: "src/lib/retry.ts" },
  { id: "package", path: "package.json" },
];

const changes: RadarChange[] = [
  { file: "stripe", agent: "stripe", at: 400 },
  { file: "receipt", agent: "checkout", at: 800 },
  { file: "retry", agent: "retries", at: 1200 },
  { file: "package", agent: "stripe", at: 1800 },
  { file: "payment", agent: "checkout", at: 2900 },
  { file: "payment", agent: "stripe", at: 5100 },
];

const meta = {
  title: "Agents/Conflict Radar",
  component: ConflictRadar,
  tags: ["autodocs"],
  args: {
    title: "Parallel work",
    agents,
    files,
    changes,
    conflicts: {
      payment: {
        detail: "lines 40–80",
        summaries: {
          checkout: "Waits for the charge to settle before the receipt renders",
          stripe: "Moves to PaymentIntents.confirm with an idempotency key",
        },
      },
    },
    autoPlay: true,
    onResolve: fn(),
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof ConflictRadar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/conflict-radar-dark.mp4`). */
export const Overview: Story = {};
export const Conflict: Story = { args: { autoPlay: false } };
export const Watching: Story = { args: { autoPlay: false, changes: changes.slice(0, 5) } };
export const Settled: Story = { args: { autoPlay: false, resolutions: { payment: "checkout" } } };
