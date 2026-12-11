import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Bell, Database, Key, Search } from "lucide-react";
import { AgentIssueStack, type AgentIssue, type IssueStackMode } from "./AgentIssueStack";

const CardIcon = () => (
  <svg viewBox="0 0 14 14" aria-hidden>
    <rect x="1.5" y="3" width="11" height="8" rx="1.75" fill="currentColor" />
    <rect x="1.5" y="5.1" width="11" height="1.2" fill="#fff" opacity="0.9" />
    <rect x="3.3" y="8" width="2.4" height="1.1" rx="0.5" fill="#fff" opacity="0.9" />
  </svg>
);

const PeopleIcon = () => (
  <svg viewBox="0 0 14 14" aria-hidden fill="currentColor">
    <circle cx="7" cy="4.6" r="2.1" />
    <path d="M3.2 11.4c0-2.1 1.7-3.6 3.8-3.6s3.8 1.5 3.8 3.6z" />
    <circle cx="2.6" cy="5.8" r="1.3" opacity="0.7" />
    <circle cx="11.4" cy="5.8" r="1.3" opacity="0.7" />
    <path d="M0.6 10.6c0-1.4 0.9-2.5 2.2-2.6-0.6 0.7-0.9 1.6-0.9 2.6zM13.4 10.6c0-1.4-0.9-2.5-2.2-2.6 0.6 0.7 0.9 1.6 0.9 2.6z" opacity="0.7" />
  </svg>
);

const users = (count: number) => ({ icon: <PeopleIcon />, label: count, title: `${count} affected users` });

// Cards 1 and 2 carry the recording's exact copy; the recording never reaches cards 3-6.
const issues: AgentIssue[] = [
  {
    id: "auth-key",
    icon: <Key />,
    color: "#ec4899",
    refKind: "pull-request",
    refLabel: "#412",
    time: "4 min ago",
    title: "Fix sign-up after the auth key rotation",
    description:
      "New accounts failed to create sessions once the signing key rotated. Triage found the cause and is preparing a patch for the session service.",
    priority: "high",
    stats: [users(78)],
    agent: { name: "Triage", color: "#4f7fe8", pattern: ["000", "101", "111"] },
  },
  {
    id: "csv-export",
    icon: <CardIcon />,
    color: "#f59331",
    refKind: "branch",
    refLabel: "feat/csv-export",
    time: "18 min ago",
    title: "Add CSV export to the billing page",
    description:
      "Customers asked to download their invoices in bulk. Coder is adding an export with date range and currency filters to the billing page.",
    priority: "medium",
    stats: [{ label: "+214", title: "214 lines added" }, { label: "−12", title: "12 lines removed" }],
    agent: { name: "Coder", color: "#8b5cf6", pattern: ["101", "010", "110"] },
  },
  {
    id: "search-latency",
    icon: <Search />,
    color: "#14a89a",
    refKind: "issue",
    refLabel: "#398",
    time: "32 min ago",
    title: "Search results take seconds on large workspaces",
    description:
      "P95 latency tripled after the index rebuild. Profiler is tracing the slow query path and comparing it with last week's plan.",
    priority: "high",
    stats: [users(240)],
    agent: { name: "Profiler", color: "#14a89a", pattern: ["010", "111", "010"] },
  },
  {
    id: "webhook-retries",
    icon: <Bell />,
    color: "#e2b46c",
    refKind: "pull-request",
    refLabel: "#405",
    time: "1 h ago",
    title: "Retry failed webhook deliveries with backoff",
    description:
      "Deliveries were dropped after a single timeout. Reviewer is checking the new retry queue and its idempotency keys.",
    priority: "medium",
    stats: [{ label: "+96", title: "96 lines added" }, { label: "−31", title: "31 lines removed" }],
    agent: { name: "Reviewer", color: "#f0883a", pattern: ["111", "101", "111"], status: "is reviewing" },
  },
  {
    id: "orders-index",
    icon: <Database />,
    color: "#5b8def",
    refKind: "branch",
    refLabel: "chore/orders-index",
    time: "2 h ago",
    title: "Add a composite index to the orders table",
    description:
      "The dashboard query scans the whole table. Migrator is building the index concurrently and watching replication lag.",
    priority: "low",
    stats: [{ label: "+18", title: "18 lines added" }, { label: "−0", title: "0 lines removed" }],
    agent: { name: "Migrator", color: "#5b8def", pattern: ["110", "011", "110"] },
  },
  {
    id: "invite-emails",
    icon: <Bell />,
    color: "#e6918a",
    refKind: "issue",
    refLabel: "#377",
    time: "3 h ago",
    title: "Invite emails land in spam for Outlook users",
    description:
      "DKIM alignment fails for the new sending domain. Triage reproduced it and is drafting the DNS change for review.",
    priority: "urgent",
    stats: [users(31)],
    agent: { name: "Triage", color: "#4f7fe8", pattern: ["000", "101", "111"] },
  },
];

const meta = {
  title: "Agents/Agent Issue Stack",
  component: AgentIssueStack,
  tags: ["autodocs"],
  args: {
    issues,
    defaultMode: "stack",
    autoPlay: false,
    intervalMs: 3400,
    agentStatusLabel: "is on it",
    hideModeSwitch: false,
    disabled: false,
    onIndexChange: fn(),
    onModeChange: fn(),
    onIssueSelect: fn(),
  },
  argTypes: {
    mode: { control: "inline-radio", options: ["stack", "cycle"] },
    defaultMode: { control: "inline-radio", options: ["stack", "cycle"] },
    intervalMs: { control: { type: "range", min: 800, max: 8000, step: 100 } },
    index: { control: { type: "number", min: 0, max: issues.length - 1 } },
  },
} satisfies Meta<typeof AgentIssueStack>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-issue-stack-dark.mp4`): card 1 is dealt off after 3.4s. */
export const Overview: Story = { args: { autoPlay: true } };

/** Cycle mode: the front card tucks in at the back of the pile instead of being dealt off. */
export const Cycle: Story = { args: { defaultMode: "cycle" } };

/** Starting on another card. */
export const StartAtThird: Story = { args: { defaultIndex: 2 } };

/** Without the Stack / Cycle switch. */
export const WithoutSwitch: Story = { args: { hideModeSwitch: true } };

/** Disabled. */
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the front card and the mode; the pager, the switch and the keys report through the callbacks. */
export const Controlled: Story = {
  render: (args) => {
    const [index, setIndex] = useState(1);
    const [mode, setMode] = useState<IssueStackMode>("cycle");
    return (
      <AgentIssueStack
        {...args}
        index={index}
        mode={mode}
        onIndexChange={(i) => {
          args.onIndexChange?.(i);
          setIndex(i);
        }}
        onModeChange={(m) => {
          args.onModeChange?.(m);
          setMode(m);
        }}
      />
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    agentStatusLabel: "está a tratar disto",
    labels: {
      modeSwitch: "Comportamento da pilha",
      stack: "pilha",
      cycle: "ciclo",
      issues: "Problemas",
      slide: (i, n, title) => `${i} de ${n}: ${title}`,
      priorityPrefix: "Prioridade: ",
      priorities: { low: "Baixa", medium: "Média", high: "Alta", urgent: "Urgente" },
      previous: "Problema anterior",
      next: "Problema seguinte",
      issuePrefix: "Problema ",
    },
  },
};
