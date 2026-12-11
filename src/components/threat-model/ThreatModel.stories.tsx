import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Database } from "lucide-react";
import { ThreatModel, type ThreatModelColumn, type ThreatModelEdge } from "./ThreatModel";

const Avatar = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" style={{ width: 24, height: 24 }}>
    <defs>
      <linearGradient id="tm-av" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#a6b4e8" />
        <stop offset="1" stopColor="#6c7cc4" />
      </linearGradient>
    </defs>
    <rect width="24" height="24" fill="url(#tm-av)" />
    <circle cx="12" cy="10" r="4.2" fill="#e8c4a8" />
    <path d="M8 9.2c0-3 1.8-4.6 4-4.6s4 1.6 4 4.6c-.8-1.4-2-2-4-2s-3.2.6-4 2z" fill="#2a2420" />
    <path d="M4 24c.6-4.6 3.8-7 8-7s7.4 2.4 8 7z" fill="#1e2a4a" />
  </svg>
);
const AgentDots = () => (
  <svg viewBox="0 0 14 14" fill="#5b9be6" stroke="none">
    {[3, 7, 11].map((x) => [5, 9].map((y) => <rect key={`${x}${y}`} x={x - 1.2} y={y - 1.2} width="2.4" height="2.4" rx=".6" />))}
  </svg>
);
const ClaudeMark = () => (
  <svg viewBox="0 0 14 14" stroke="#d97757" strokeWidth="1.5" strokeLinecap="round">
    {Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return <line key={i} x1={7 + Math.cos(a) * 1.2} y1={7 + Math.sin(a) * 1.2} x2={7 + Math.cos(a) * 5.6} y2={7 + Math.sin(a) * 5.6} />;
    })}
  </svg>
);
const StripeMark = () => (
  <svg viewBox="0 0 14 14" fill="none" stroke="#7a73ff" strokeWidth="2.4" strokeLinecap="round">
    <path d="M10 3.6C9 2.9 8 2.6 6.9 2.6 5.1 2.6 4 3.5 4 4.8c0 3 6 1.9 6 5 0 1.4-1.2 2.4-3.2 2.4-1.2 0-2.4-.4-3.4-1.1" />
  </svg>
);
const SlackMark = () => (
  <svg viewBox="0 0 14 14" strokeLinecap="round" strokeWidth="2.2" fill="none">
    <path d="M5.2 1.8v4.6" stroke="#36c5f0" />
    <path d="M12.2 5.2H7.6" stroke="#2eb67d" />
    <path d="M8.8 12.2V7.6" stroke="#ecb22e" />
    <path d="M1.8 8.8h4.6" stroke="#e01e5a" />
  </svg>
);

const columns: ThreatModelColumn[] = [
  {
    id: "users",
    nodes: [
      null,
      { id: "customer", title: "Customer", subtitle: "Web chat", icon: <Avatar />, tags: [{ label: "Signed in" }], flows: 1 },
    ],
  },
  {
    id: "cloud",
    label: "Your cloud",
    nodes: [
      { id: "docs", title: "Help docs", subtitle: "Vector index", icon: <Database />, tags: [{ label: "Public" }], flows: 1 },
      {
        id: "agent",
        title: "Support agent",
        subtitle: "Your agent",
        icon: <AgentDots />,
        tags: [{ label: "PII", tone: "pii" }, { label: "eu-west-1" }],
        flows: 6,
      },
      {
        id: "db",
        title: "Customers",
        subtitle: "Postgres",
        icon: <Database />,
        tags: [{ label: "PII", tone: "pii" }, { label: "Encrypted" }],
        flows: 1,
      },
    ],
  },
  {
    id: "third",
    label: "Third parties",
    nodes: [
      {
        id: "claude",
        title: "Claude",
        subtitle: "Model provider",
        icon: <ClaudeMark />,
        tags: [{ label: "PII", tone: "pii" }, { label: "30-day retention" }],
        findings: { count: 1, tone: "danger" },
      },
      { id: "stripe", title: "Stripe", subtitle: "Payments", icon: <StripeMark />, tags: [{ label: "PCI DSS" }], flows: 1 },
      {
        id: "slack",
        title: "Slack",
        subtitle: "#support",
        icon: <SlackMark />,
        tags: [{ label: "PII", tone: "pii" }, { label: "Shared channel" }],
        findings: { count: 1, tone: "warning" },
      },
    ],
  },
];

const edges: ThreatModelEdge[] = [
  { id: "chat", from: "customer", to: "agent", guard: "lock", label: "TLS, signed session" },
  { id: "retrieve", from: "agent", to: "docs", guard: "lock", label: "Read-only service account" },
  { id: "lookup", from: "agent", to: "db", guard: "lock", label: "Encrypted at rest and in transit" },
  { id: "model", from: "agent", to: "claude", guard: "danger", label: "PII sent to model provider" },
  { id: "pay", from: "agent", to: "stripe", guard: "lock", label: "Tokenised card data" },
  { id: "notify", from: "agent", to: "slack", guard: "warning", label: "PII in a shared channel" },
];

const meta = {
  title: "Charts/Threat Model",
  component: ThreatModel,
  tags: ["autodocs"],
  args: {
    columns,
    edges,
    flow: ["chat", "retrieve", "lookup", "model"],
    autoPlay: true,
    stepMs: 1500,
    onNodeClick: fn(),
    onEdgeClick: fn(),
  },
  argTypes: {
    columns: { control: false },
    edges: { control: false },
    stepMs: { control: { type: "number", min: 400, step: 100 } },
  },
} satisfies Meta<typeof ThreatModel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/threat-model-dark.mp4`). */
export const Overview: Story = {};

export const Static: Story = { args: { autoPlay: false } };
