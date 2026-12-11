import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ListChecks, Pencil, Sparkles } from "lucide-react";
import { RunTimeline, type TimelineStep } from "./RunTimeline";

const edits = { id: "edits", label: "Edits files", icon: <Pencil /> };
const steps: TimelineStep[] = [
  { id: "plan", title: "Plan architecture and scope", status: "succeeded", kind: <><ListChecks /> Plan</>, badges: [edits], meta: <>Claude CLI · opus 293k in · 21k out <b className="font-medium text-fg">$1.19</b> 16m 28s</>, body: <p className="m-0 text-[0.8125rem] text-fg-soft">The plan is in the output.</p> },
  { id: "scaffold", title: "Scaffold project and data layer", status: "succeeded", kind: <><Sparkles /> Generate</>, badges: [edits], meta: <>sonnet · 2.3M in <b className="font-medium text-fg">$1.66</b> 9m 41s</> },
  {
    id: "loop", title: "Review and refine", status: "running", kind: "Loop", meta: "3m 27s", children: [
      { id: "loop/1/review", group: "Iteration 1", title: "Review", status: "succeeded", meta: "28s" },
      { id: "loop/1/refine", group: "Iteration 1", title: "Refine", status: "succeeded", meta: "1m 13s" },
      { id: "loop/2/review", group: "Iteration 2", title: "Review", status: "running", meta: "18s" },
    ],
  },
  { id: "approve", title: "Run tests", status: "waiting", kind: "Command", badges: [{ id: "ask", label: "Asks first", tone: "warning" }] },
  { id: "docs", title: "Changelog", status: "skipped", note: "Condition not met: previous output matches /LGTM/." },
  { id: "bad", title: "Deploy", status: "failed", statusText: "Failed", note: "The command exited with 1." },
];

const meta = {
  title: "Agents/Run Timeline",
  component: RunTimeline,
  tags: ["autodocs"],
  args: { steps, defaultOpenIds: ["plan"], onStepSelect: fn(), onOpenIdsChange: fn() },
  decorators: [(Story) => <div className="w-full max-w-[52rem]"><Story /></div>],
} satisfies Meta<typeof RunTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
