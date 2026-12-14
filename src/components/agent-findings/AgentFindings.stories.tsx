import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentFindings, type AgentFinding, type FindingsAgent, type FindingsEvent } from "./AgentFindings";
import { ClaudeMark, GeminiMark, OpenAIMark } from "./story-icons";

const agents: FindingsAgent[] = [
  { id: "auditor", name: "Auditor", activity: "Tracing calls in Vault.withdraw", icon: <ClaudeMark />, done: 0, total: 24 },
  { id: "fuzzer", name: "Fuzzer", activity: "Fuzzing transfer with 10k inputs", icon: <OpenAIMark />, done: 0, total: 18 },
  { id: "prover", name: "Prover", activity: "Proving totalSupply invariant", icon: <GeminiMark />, done: 0, total: 12 },
  { id: "gas", name: "Gas review", activity: "Profiling storage reads", icon: <ClaudeMark />, done: 0, total: 10 },
];

const findings: AgentFinding[] = [
  { id: "immutable", title: "Constant could be immutable", severity: "info", agentId: "gas", location: "Pool.sol:12", age: 40.75 },
];

const reentrancy = { id: "reentrancy", title: "Reentrancy in withdraw()", severity: "critical", location: "Vault.sol:142" } as const;
const unchecked = { id: "unchecked", title: "Return value of transfer not checked", severity: "warning", location: "Token.sol:88" } as const;

/** Timeline read off the recording (6s). */
const events: FindingsEvent[] = [
  { at: 750, agentId: "auditor", checks: 1 },
  { at: 1250, agentId: "fuzzer", checks: 1 },
  { at: 1500, agentId: "prover", checks: 1 },
  { at: 1750, agentId: "gas", checks: 1 },
  { at: 2000, agentId: "auditor", finding: reentrancy },
  { at: 2250, agentId: "auditor", checks: 1 },
  { at: 2500, agentId: "fuzzer", checks: 1 },
  { at: 3000, agentId: "auditor", checks: 1 },
  { at: 3200, agentId: "gas", checks: 1 },
  { at: 3800, agentId: "prover", checks: 1 },
  { at: 3900, agentId: "fuzzer", checks: 1 },
  { at: 4000, agentId: "auditor", checks: 1 },
  { at: 4900, agentId: "gas", checks: 1 },
  { at: 4950, agentId: "fuzzer", finding: unchecked },
  { at: 5500, agentId: "fuzzer", checks: 1 },
  { at: 5600, agentId: "auditor", checks: 1 },
  { at: 5650, agentId: "gas", activity: "Packing struct slots" },
];

const meta = {
  title: "Agents/Agent Findings",
  component: AgentFindings,
  tags: ["autodocs"],
  args: { title: "Verification", agents, findings, events, autoPlay: true, loopAfter: 0 },
  argTypes: { icon: { control: false }, agents: { control: false }, findings: { control: false }, events: { control: false } },
  // The card grows downwards as findings arrive: keep its top edge fixed.
  decorators: [(Story) => <div className="flex h-[424px] w-full flex-col items-center pt-[14px]"><Story /></div>],
} satisfies Meta<typeof AgentFindings>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-findings-dark.mp4`). */
export const Overview: Story = {};

/** Static snapshot of the end of the run: no playback. */
export const Snapshot: Story = {
  args: {
    autoPlay: false,
    events: undefined,
    agents: [
      { ...agents[0], done: 5, critical: 1 },
      { ...agents[1], done: 4, warnings: 1 },
      { ...agents[2], done: 2 },
      { ...agents[3], done: 3, activity: "Packing struct slots" },
    ],
    findings: [
      { ...unchecked, agentId: "fuzzer", age: 1 },
      { ...reentrancy, agentId: "auditor", age: 4 },
      { ...findings[0], age: 46 },
    ],
  },
};

/** Nothing found yet. */
export const Clean: Story = { args: { autoPlay: false, events: undefined, findings: [] } };

/** Finding rows become buttons when `onFindingSelect` is set. */
export const Selectable: Story = { args: { ...Snapshot.args, onFindingSelect: fn() } };

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    ...Snapshot.args,
    title: "Verificação",
    labels: {
      agents: "Agentes",
      latestFindings: "Últimas descobertas",
      checks: (done, total) => `${done} de ${total} verificações`,
      summary: (critical, warnings) => `${critical} críticos, ${warnings} avisos`,
      critical: "críticos",
      warnings: () => "avisos",
      agentChecks: (name) => `Verificações de ${name}`,
      agentCritical: (count) => `${count} críticos`,
      agentWarnings: (count) => `${count} avisos`,
      now: "agora",
    },
  },
};
