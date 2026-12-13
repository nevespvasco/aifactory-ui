import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CreditCard, Database, DollarSign, SquareTerminal, Tag } from "lucide-react";
import { RootCauseTree, type RootCauseFailure, type RootCauseStep } from "./RootCauseTree";

const StripeMark = () => <CreditCard className="text-white/62" strokeWidth={2} />;
const CouponMark = () => <Tag className="text-white/62" strokeWidth={2} />;
const AmountMark = () => <DollarSign className="text-white/62" strokeWidth={2} />;
const GithubMark = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" className="text-white">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
  </svg>
);
const DbMark = () => <Database className="text-[#13b3a0]" strokeWidth={2} />;
const TerminalMark = () => <SquareTerminal className="text-white" strokeWidth={2} />;

const failure: RootCauseFailure = {
  title: "Checkout tests failing",
  icon: <TerminalMark />,
  files: ["tests/checkout.test.ts"],
  summary: "4 of 12",
  gate: "or",
  children: [
    {
      id: "coupon",
      title: "Coupon ignored",
      icon: <CouponMark />,
      files: ["src/coupon.ts", "src/cart.ts"],
      gate: "and",
      children: [
        { id: "amount", title: "Sent as amount", icon: <AmountMark />, files: ["src/coupon.ts"] },
        { id: "cart", title: "Cart drops it", icon: <GithubMark />, files: ["src/total.ts", "src/cart.ts"] },
      ],
    },
    { id: "stripe", title: "Stripe errors", icon: <StripeMark />, files: ["logs/stripe.log"] },
    { id: "fixtures", title: "Stale fixtures", icon: <DbMark />, files: ["fixtures/prices.json"] },
  ],
};

const steps: RootCauseStep[] = [
  { id: "stripe", outcome: "ruled-out", time: "2:57" },
  { id: "fixtures", outcome: "ruled-out", time: "1:48" },
  { id: "amount", outcome: "confirmed", time: "0:41" },
  { id: "cart", outcome: "confirmed", time: "1:05" },
];

const meta = {
  title: "Agents/Root Cause Tree",
  component: RootCauseTree,
  tags: ["autodocs"],
  args: {
    title: "Root cause",
    failure,
    steps,
    autoPlay: true,
    loop: true,
    onSelectHypothesis: fn(),
    onStepComplete: fn(),
  },
  argTypes: {
    failure: { control: false },
    steps: { control: false },
    labels: { control: false },
    activeId: { control: "inline-radio", options: [undefined, "coupon", "amount", "cart", "stripe", "fixtures"] },
  },
} satisfies Meta<typeof RootCauseTree>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/root-cause-tree-dark.mp4`). */
export const Overview: Story = {};

/** Before any check runs. */
export const Idle: Story = { args: { autoPlay: false } };

/** A hypothesis mid-check (controlled with `activeId`). */
export const Checking: Story = { args: { autoPlay: false, activeId: "stripe" } };

/** Stripe ruled out, stale fixtures being checked. */
export const RuledOut: Story = {
  args: {
    autoPlay: false,
    activeId: "fixtures",
    failure: {
      ...failure,
      children: failure.children.map((c) => (c.id === "stripe" ? { ...c, status: "ruled-out", time: "2:57" } : c)),
    },
  },
};

/** Both halves of the AND confirmed: the path up to the failure lights up. */
export const CauseFound: Story = {
  args: {
    autoPlay: false,
    failure: {
      ...failure,
      children: failure.children.map((c) =>
        c.id === "coupon"
          ? {
              ...c,
              children: c.children!.map((k) => ({ ...k, status: "confirmed" as const, time: k.id === "amount" ? "0:41" : "1:05" })),
            }
          : { ...c, status: "ruled-out" as const, time: c.id === "stripe" ? "2:57" : "1:48" },
      ),
    },
  },
};
