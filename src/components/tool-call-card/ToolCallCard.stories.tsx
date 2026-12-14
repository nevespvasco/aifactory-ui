import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Database } from "lucide-react";
import { ToolCallCard, ToolCallGroup, type ToolCall, type ToolCallStep } from "./ToolCallCard";

const SearchIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="7" cy="7" r="4.5" />
    <path d="m10.5 10.5 3 3" />
  </svg>
);
const FileIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 3.5a1 1 0 0 1 1-1h3.5L12 6v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM8.5 2.5V5a1 1 0 0 0 1 1H12" />
    <path d="M5.75 8.75h3.75M5.75 10.75h3.75" />
  </svg>
);

const searchResult = {
  results: [
    { title: "HubSpot Sales Hub pricing", url: "https://www.hubspot.com/pricing/sales", price: "$20 per seat a month" },
    { title: "Pipedrive pricing and plans", url: "https://www.pipedrive.com/en/pricing", price: "$14 to $99 per seat" },
    { title: "Salesforce Starter Suite", url: "https://salesforce.com/crm", price: "$25 per user a month" },
    { title: "Zoho CRM editions", url: "https://www.zoho.com/crm/pricing.html", price: "$14 to $52 per user" },
    { title: "Close CRM pricing", url: "https://www.close.com/pricing", price: "From $49 per seat" },
  ],
  total: 5,
  took_ms: 1480,
};

const search: ToolCall = {
  id: "search",
  name: "search_web",
  icon: <SearchIcon />,
  status: "running",
  runningLabel: "Searching the web for 'CRM pricing 2026'",
  label: "Searched the web for 'CRM pricing 2026'",
  args: { query: "CRM pricing 2026 small sales team", max_results: 5 },
};
const fetchArgs = { url: "https://www.hubspot.com/pricing/sales", timeout_ms: 8000 };
const fetchFailed: ToolCall = {
  id: "fetch",
  name: "fetch_page",
  icon: <FileIcon />,
  status: "error",
  runningLabel: "Reading hubspot.com/pricing",
  error: "Request timed out after 8s – hubspot.com didn't respond.",
  args: fetchArgs,
};

/** The recorded run: search finishes, fetch fails and is retried, then the CRM lookup starts. */
const steps: ToolCallStep[] = [
  { at: 1500, id: "search", patch: { status: "success", durationMs: 1500, result: searchResult } },
  { at: 1500, id: "fetch", patch: { name: "fetch_page", icon: <FileIcon />, status: "running", runningLabel: "Reading hubspot.com/pricing", args: fetchArgs } },
  { at: 2700, id: "fetch", patch: { status: "error", error: fetchFailed.error } },
  { at: 3700, id: "fetch", patch: { status: "running", error: undefined } },
  { at: 4700, id: "fetch", patch: { status: "success", durationMs: 1000, label: "Read hubspot.com/pricing" } },
  { at: 4700, id: "crm", patch: { name: "crm.list_deals", icon: <Database />, status: "running", runningLabel: "Looking up open deals", args: { stage: "open" } } },
];

const UserBubble = () => (
  <p className="mb-[18px] ml-auto w-full max-w-[405px] rounded-[18px] bg-raised px-[14px] py-[10px] text-sm leading-[20.25px] text-[#ededed] light:text-[#171717]">
    Compare CRM pricing for our 10-person team and check open deals.
  </p>
);

const meta = {
  title: "AI/Tool Call Card",
  component: ToolCallGroup,
  tags: ["autodocs"],
  args: { calls: [search], onRetry: fn(), onOpenChange: fn(), onCodeCopy: fn(), onCallOpenChange: fn(), onElapsedChange: fn() },
  argTypes: { calls: { control: false }, steps: { control: false } },
  decorators: [
    (Story) => (
      <div className="h-[479px] w-full max-w-[460px] overflow-y-clip">
        <UserBubble />
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ToolCallGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/tool-call-card-dark.mp4`); the run is replayed through `steps`. */
export const Overview: Story = { args: { steps, autoPlay: true, elapsedMs: 100 } };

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

/** The app owns the list's open state and the elapsed total; the group never counts by itself. */
export const Controlled: Story = {
  args: { calls: [{ ...search, status: "success", durationMs: 1500 }, fetchFailed] },
  render: (args) => {
    const [open, setOpen] = useState(true);
    const [elapsed, setElapsed] = useState(2700);
    return (
      <div className="flex flex-col gap-4">
        <input type="range" min={0} max={10000} step={100} value={elapsed} onChange={(e) => setElapsed(Number(e.target.value))} aria-label="Elapsed" />
        <ToolCallGroup {...args} open={open} onOpenChange={setOpen} elapsed={elapsed} onElapsedChange={setElapsed} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`, durations through `formatDuration`. */
export const Translated: Story = {
  args: {
    elapsedMs: 2700,
    calls: [{ ...search, status: "success", durationMs: 1500, result: { count: 5 } }, fetchFailed],
    formatDuration: (ms) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`,
    labels: {
      running: "em execução",
      done: "concluído",
      failed: "Falhou",
      retry: "Tentar de novo",
      arguments: "Argumentos",
      result: "Resultado",
      copied: "Copiado",
      copy: (heading) => `Copiar ${heading.toLowerCase()}`,
      used: (n) => `Usou ${n} ${n === 1 ? "ferramenta" : "ferramentas"}`,
      failedCount: (n) => `· ${n} com falha`,
    },
  },
};
