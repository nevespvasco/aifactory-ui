import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Sparkles } from "lucide-react";
import { StageStrip, type Stage } from "./StageStrip";

const models = (m: string) => [{ id: m, label: m, icon: <Sparkles /> }];
const stages: Stage[] = [
  { id: "plan", title: "Plan architecture", status: "succeeded", statusText: "Succeeded · 16m 28s", chips: models("opus") },
  { id: "scaffold", title: "Scaffold project", status: "succeeded", statusText: "Succeeded · 9m 41s", chips: models("sonnet") },
  { id: "integrate", title: "Implement integrations", status: "running", statusText: "Running", detail: "40s", chips: models("sonnet") },
  { id: "review", title: "Review", status: "waiting", chips: models("opus") },
  { id: "fix", title: "Fix findings", status: "pending", chips: [{ id: "x", label: "sonnet", muted: true, title: "Expected" }] },
  { id: "docs", title: "Changelog", status: "skipped", detail: "condition not met" },
];

const meta = {
  title: "Agents/Stage Strip",
  component: StageStrip,
  tags: ["autodocs"],
  args: { stages, currentId: "integrate", "aria-label": "Run stages", onStageSelect: fn() },
  decorators: [(Story) => <div className="w-full max-w-[52rem]"><Story /></div>],
} satisfies Meta<typeof StageStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Failed: Story = { args: { stages: stages.map((s) => (s.id === "integrate" ? { ...s, status: "failed", statusText: "Failed · 40s" } : s)) } };
