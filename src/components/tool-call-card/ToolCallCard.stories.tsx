import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Database, FileText, Search } from "lucide-react";
import { ToolCallCard, ToolCallGroup, type ToolCall, type ToolCallStep } from "./ToolCallCard";

const search: ToolCall = {
  id: "search",
  name: "search_web",
  icon: <Search />,
  status: "running",
  runningLabel: "Searching the web for 'CRM pricing for small teams'",
  label: "Searched the web for 'CRM pricing for small teams'",
  args: { query: "CRM pricing for small teams", max_results: 5 },
};
const fetchArgs = { url: "https://www.hubspot.com/pricing/sales", timeout_ms: 8000 };
const fetchFailed: ToolCall = {
  id: "fetch",
  name: "fetch_page",
  icon: <FileText />,
  status: "error",
  runningLabel: "Reading hubspot.com/pricing",
  error: "Request timed out after 8s – hubspot.com didn't respond.",
  args: fetchArgs,
};

/** The recorded run: search finishes, fetch fails and is retried, then the CRM lookup starts. */
const steps: ToolCallStep[] = [
  { at: 1500, id: "search", patch: { status: "success", durationMs: 1500 } },
  { at: 1500, id: "fetch", patch: { name: "fetch_page", icon: <FileText />, status: "running", runningLabel: "Reading hubspot.com/pricing", args: fetchArgs } },
  { at: 2700, id: "fetch", patch: { status: "error", error: fetchFailed.error } },
  { at: 3700, id: "fetch", patch: { status: "running", error: undefined } },
  { at: 4700, id: "fetch", patch: { status: "success", durationMs: 1000, label: "Read hubspot.com/pricing" } },
  { at: 4700, id: "crm", patch: { name: "crm.list_deals", icon: <Database />, status: "running", runningLabel: "Looking up open deals", args: { stage: "open" } } },
];

const UserBubble = () => (
  <p className="mb-[23px] ml-auto w-[404px] rounded-2xl rounded-br-[5px] bg-raised px-[14px] py-[9.5px] text-sm leading-[20.5px] text-fg">
    Compare CRM pricing for our 10-person team and check open deals.
  </p>
);

const meta = {
  title: "AI/Tool Call Card",
  component: ToolCallGroup,
  tags: ["autodocs"],
  args: { calls: [search], onRetry: fn(), onOpenChange: fn() },
  argTypes: { calls: { control: false }, steps: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-[460px]">
        <UserBubble />
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ToolCallGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/tool-call-card-dark.mp4`); the run is replayed through `steps`. */
export const Overview: Story = { args: { steps, autoPlay: true } };

export const Running: Story = {};

/** State at 2.7s in the recording: the failed call is open with its error and arguments. */
export const Failed: Story = {
  args: { elapsedMs: 2700, calls: [{ ...search, status: "success", durationMs: 1500 }, fetchFailed] },
};

export const AllDone: Story = {
  args: {
    elapsedMs: 4500,
    calls: [
      { ...search, status: "success", durationMs: 1500 },
      { ...fetchFailed, status: "success", error: undefined, durationMs: 1000, label: "Read hubspot.com/pricing" },
      { id: "crm", name: "crm.list_deals", icon: <Database />, status: "success", durationMs: 800, label: "Found 12 open deals", args: { stage: "open" }, result: { count: 12, total_value: 184000 } },
    ],
  },
};

export const SingleCard: Story = {
  render: () => <ToolCallCard call={{ ...search, status: "success", durationMs: 1500 }} defaultOpen />,
};
