import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Database } from "lucide-react";
import { ThreatModel, ThreatModelPixels, type ThreatModelColumn, type ThreatModelEdge } from "./ThreatModel";

const Avatar = () => (
  <svg viewBox="0 0 24 24" style={{ width: 23, height: 23 }}>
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
      { id: "customer", title: "Customer", subtitle: "Web chat", icon: <Avatar />, kind: "Person", personalData: "Its own", tags: [{ label: "Signed in" }] },
    ],
  },
  {
    id: "cloud",
    label: "Your cloud",
    nodes: [
      { id: "docs", title: "Help docs", subtitle: "Vector index", icon: <Database />, kind: "Data store", personalData: "None", tags: [{ label: "Public" }] },
      {
        id: "agent",
        title: "Support agent",
        subtitle: "Your agent",
        icon: <ThreatModelPixels />,
        tags: [{ label: "PII", tone: "pii" }, { label: "eu-west-1" }],
        kind: "Agent",
        personalData: "Receives it",
      },
      {
        id: "db",
        title: "Customers",
        subtitle: "Postgres",
        icon: <Database />,
        kind: "Data store",
        personalData: "Receives it",
        tags: [{ label: "PII", tone: "pii" }, { label: "Encrypted" }],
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
        kind: "Service",
        personalData: "Receives it",
        tags: [{ label: "PII", tone: "pii" }, { label: "30-day retention" }],
        findings: { count: 1, tone: "danger" },
      },
      { id: "stripe", title: "Stripe", subtitle: "Payments", icon: <StripeMark />, kind: "Service", personalData: "None", tags: [{ label: "PCI DSS" }] },
      {
        id: "slack",
        title: "Slack",
        subtitle: "#support",
        icon: <SlackMark />,
        kind: "Service",
        personalData: "Receives it",
        tags: [{ label: "PII", tone: "pii" }, { label: "Shared channel" }],
        findings: { count: 1, tone: "warning" },
      },
    ],
  },
];

const edges: ThreatModelEdge[] = [
  { id: "chat", from: "customer", to: "agent", guard: "lock", name: "Chat message", label: "TLS, signed session", dataClass: "Personal data", crossing: ["Outside", "Your cloud"], protection: "In transit", handling: "Sent as is" },
  { id: "retrieve", from: "agent", to: "docs", guard: "lock", name: "Search query", label: "Read-only service account", dataClass: "Internal", crossing: "Stays inside", protection: "In transit" },
  { id: "lookup", from: "agent", to: "db", guard: "lock", name: "Order lookup", label: "Encrypted at rest and in transit", dataClass: "Personal data", crossing: "Stays inside", protection: "In transit", handling: "Sent as is" },
  { id: "model", from: "agent", to: "claude", guard: "danger", name: "Prompt + order", label: "PII sent to model provider", dataClass: "Personal data", crossing: ["Your cloud", "Third parties"], protection: "In transit", handling: "Sent as is" },
  { id: "pay", from: "agent", to: "stripe", guard: "lock", name: "Refund request", label: "Tokenised card data", dataClass: "Payment data", crossing: ["Your cloud", "Third parties"], protection: "In transit" },
  { id: "notify", from: "agent", to: "slack", guard: "warning", name: "Full transcript", label: "PII in a shared channel", dataClass: "Personal data", crossing: ["Your cloud", "Third parties"], protection: "In transit", handling: "Sent as is" },
];

const meta = {
  title: "Charts/Threat Model",
  component: ThreatModel,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="flex min-h-[640px] w-full justify-center pt-[52px]">
        <Story />
      </div>
    ),
  ],
  args: {
    columns,
    edges,
    flow: ["chat", "retrieve", "lookup", "model", "pay", "notify"],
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
