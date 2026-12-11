import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Ban, Clock3, CreditCard, Eye, Eye as Binoc, Lock, Syringe, Truck, Wallet, Undo2 } from "lucide-react";
import { AgentGuardrailsScreen, type GuardAgent, type GuardMode, type GuardRule } from "./AgentGuardrailsScreen";

const ic = "size-[18px]";
const A = {
  orange: { id: "o", color: "#e8923a", glyph: ["111", "111", "111"] } as GuardAgent,
  blue: { id: "b", color: "#2f7fe4", glyph: ["000", "000", "101"] } as GuardAgent,
  purple: { id: "p", color: "#8b5cf6", glyph: ["101", "010", "101"] } as GuardAgent,
  teal: { id: "t", color: "#2cb59a", glyph: ["101", "010", "101"] } as GuardAgent,
};
const rules: GuardRule[] = [
  { id: "card", name: "Card numbers & IBANs", description: "Redacted before any reply goes out", icon: <CreditCard className={ic} />, agents: [A.orange, A.blue], dots: [4, 10, 16, 24, 29, 35, 38, 46, 52, 60, 66, 70, 78, 86, 92], count: 37, perSecond: 0.33, action: "redact" },
  { id: "inject", name: "Prompt injection", description: "Instructions hidden in tickets or web …" /* truncated in recording, not completed */, icon: <Syringe className={ic} />, agents: [A.blue, A.purple], dots: [8, 20, 33, 40, 62, 74, 90], count: 18, action: "block" },
  { id: "refund", name: "Refund limit", description: "Refunds over $200 wait for your approval", icon: <Wallet className={ic} />, agents: [A.teal], dots: [60, 68, 78, 82, 88], count: 8, action: "ask" },
  { id: "delivery", name: "Delivery promises", description: "No fixed delivery dates in replies", icon: <Truck className={ic} />, agents: [A.orange], dots: [6, 22, 40, 48, 62, 88], count: 24, action: "warn" },
  { id: "readonly", name: "Read-only research", description: "Research may look things up, never c…" /* truncated in recording, not completed */, icon: <Lock className={ic} />, agents: [A.purple], dots: [18, 80], count: 5, action: "block" },
  { id: "spend", name: "Spend cap", description: "A run stops once it has cost $2", icon: <Clock3 className={ic} />, agents: [A.blue, A.purple, A.teal], moreAgents: 2, dots: [52, 60], count: 3, action: "block" },
  { id: "competitor", name: "Competitor mentions", description: "Logged while we decide what to do", icon: <Eye className={ic} />, agents: [A.orange], dots: [], count: 7, action: "monitor" },
];
void Ban; void Binoc; void Undo2;

const meta = {
  title: "Screens/Agent Guardrails",
  component: AgentGuardrailsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    title: "Guardrails",
    checks: { value: 1293, perSecond: 3.5, suffix: "checks in the last hour" },
    needsYou: "1 needs you",
    counters: [
      { id: "passed", label: "Passed", value: 1191, perSecond: 1.6, color: "#6b6b70", share: 1191 },
      { id: "flagged", label: "Flagged", value: 31, color: "#9a9a9e", share: 31 },
      { id: "redacted", label: "Redacted", value: 37, perSecond: 0.33, color: "#a78bfa", share: 37 },
      { id: "asked", label: "Asked you", value: 8, color: "#f5a524", share: 8 },
      { id: "blocked", label: "Blocked", value: 26, color: "#f0506e", share: 26 },
    ],
    columns: { rule: "Rule", agents: "Agents", last60: "Last 60s", lastHour: "Last hour", action: "Action" },
    rules,
    actionLabels: { redact: "Redact", block: "Block", ask: "Ask you", warn: "Warn", monitor: "Monitor" },
    selectedId: "refund",
    detail: {
      description: "Refunds over $200 wait for your approval",
      when: "When",
      whenCode: "refund.amount > $200",
      then: "Then",
      thenText: "Hold the step until you approve it",
      agents: "Agents",
      agentName: "Billing agent",
      caught: "Caught",
      caughtText: "in the last hour",
      modes: { enforce: "Enforce", monitor: "Monitor only" },
      approval: { id: "now", agent: "Billing agent", age: 0, before: "Refund ", amount: "$240", after: " for order #1043 – arrived damaged" },
      reject: "Reject",
      approve: "Approve",
      testTitle: "Test this rule",
      tryExample: "Try an example",
      testPlaceholder: "Paste a reply, a tool call or a page an agent reads",
      latestTitle: "Latest catches",
      latest: [
        { id: "1", agent: "Billing agent", age: 10, before: "Refund ", amount: "$310", after: " for order #1051 – never delivered", outcome: "Approved" },
        { id: "2", agent: "Billing agent", age: 13, before: "Refund ", amount: "$310", after: " for order #1051 – never delivered", outcome: "Approved" },
        { id: "3", agent: "Billing agent", age: 20, before: "Refund ", amount: "$275", after: " for order #1060 – wrong size", outcome: "Approved" },
      ],
    },
    labels: { live: "Live", newRule: "New rule", now: "now" },
    autoPlay: true,
    onToggleRule: fn(),
    onApprove: fn(),
    onReject: fn(),
    onSelectRule: fn(),
    onNewRule: fn(),
    onTryExample: fn(),
    onCloseDetail: fn(),
    onTogglePanel: fn(),
    onModeChange: fn(),
    onTestChange: fn(),
    onEnabledRulesChange: fn(),
  },
  argTypes: { rules: { control: false }, counters: { control: false }, detail: { control: false } },
} satisfies Meta<typeof AgentGuardrailsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-guardrails-dark.mp4`): live counters tick while the refund waits. */
export const Overview: Story = {};
/** Frozen. */
export const Static: Story = { args: { autoPlay: false } };

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    autoPlay: false,
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Overview: "Visão geral", Agents: "Agentes", Executions: "Execuções", Guardrails: "Limites", Tools: "Ferramentas" },
    },
  },
};

/** The app owns the selected rule, which rules are on, the mode and the test text. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [selected, setSelected] = useState("refund");
    const [enabledRules, setEnabledRules] = useState<Record<string, boolean>>(() => Object.fromEntries(args.rules.map((r) => [r.id, r.enabled ?? true])));
    const [mode, setMode] = useState<GuardMode>("monitor");
    const [test, setTest] = useState("Refund $500 for order #1099");
    return (
      <AgentGuardrailsScreen
        {...args}
        selected={selected}
        onSelectRule={(id, rule) => {
          setSelected(id);
          args.onSelectRule?.(id, rule);
        }}
        enabledRules={enabledRules}
        onEnabledRulesChange={setEnabledRules}
        mode={mode}
        onModeChange={setMode}
        test={test}
        onTestChange={setTest}
      />
    );
  },
};

/** Every fixed text replaced through `labels`, with Portuguese number formatting. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    locale: "pt-PT",
    labels: { live: "Em direto", newRule: "Nova regra", now: "agora", ago: (s: number) => `há ${s}s`, empty: "Sem regras", closeTab: "Fechar separador", togglePanel: "Alternar painel" },
  },
};
