import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentOrgChart, type OrgNode } from "./AgentOrgChart";
import { ClaudeGlyph, FigmaGlyph, GeminiGlyph, GitHubGlyph, LinearGlyph, OpenAIGlyph, SlackGlyph, StripeGlyph } from "@/components/agent-lanes/story-icons";

/** Illustrated stand-ins for the portrait photos in the recording. */
const Face = ({ skin, hair, bg }: { skin: string; hair: string; bg: string }) => (
  <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden>
    <rect width="30" height="30" fill={bg} />
    <path d="M4 30c1-6 5-9 11-9s10 3 11 9Z" fill="#2b2b30" />
    <circle cx="15" cy="13" r="6.500" fill={skin} />
    <path d="M8 13c-.500-6 3-9 7-9s7.500 3 7 9c-1.500-3-4-4.500-7-4.500S9.500 10 8 13Z" fill={hair} />
  </svg>
);
const Dots = ({ color, cells }: { color: string; cells: [number, number][] }) => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
    {cells.map(([x, y], i) => (
      <rect key={i} x={1.500 + x * 4} y={1.500 + y * 4} width="2.800" height="2.800" rx="0.700" fill={color} />
    ))}
  </svg>
);
const Vercel = () => (
  <svg width="10" height="10" viewBox="0 0 16 16" aria-hidden><path d="M8 2 15 14H1L8 2Z" fill="#111" /></svg>
);
const NotionDark = () => (
  <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden fill="none">
    <rect x="2" y="2" width="12" height="12" rx="2" stroke="#111" strokeWidth="1.500" />
    <path d="M5.800 11V5.400L10.200 11V5.400" stroke="#111" strokeWidth="1.400" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);
const gh = <GitHubGlyph size={11} color="#111" />;

const nodes: OrgNode[] = [
  { id: "lena", kind: "person", name: "Lena Hoffmann", subtitle: "Operations lead", avatar: <Face skin="#e8b89a" hair="#8a4b2a" bg="#9db8c9" /> },
  { id: "noah", parentId: "lena", kind: "person", name: "Noah Bennett", subtitle: "Support lead", avatar: <Face skin="#b98360" hair="#1d1d1f" bg="#c9c9cc" /> },
  { id: "mara", parentId: "lena", kind: "person", name: "Mara Lindqvist", subtitle: "Engineering lead", avatar: <Face skin="#eac3ae" hair="#2a1d1a" bg="#b24a55" /> },
  {
    id: "triage", parentId: "noah", kind: "agent", name: "Triage", subtitle: "Haiku 4.5", color: "#3f8fe8", status: "working",
    avatar: <Dots color="#4d9bf0" cells={[[0, 2], [1, 2], [2, 2], [0, 1], [2, 1]]} />, modelIcon: <ClaudeGlyph size={11} />,
    tools: [<LinearGlyph size={11} />, <SlackGlyph size={11} />, <NotionDark />],
  },
  {
    id: "refunds", parentId: "noah", kind: "agent", name: "Refunds", subtitle: "Sonnet 4.5", color: "#9a62e8", status: "working",
    avatar: <Dots color="#b98af5" cells={[[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]} />, modelIcon: <ClaudeGlyph size={11} />,
    tools: [<StripeGlyph size={12} />, <SlackGlyph size={11} />],
  },
  {
    id: "review", parentId: "mara", kind: "agent", name: "Code review", subtitle: "GPT-5", color: "#2fae9a", status: "working",
    avatar: <Dots color="#3cc5ae" cells={[[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]]} />, modelIcon: <OpenAIGlyph size={12} />,
    tools: [gh, <LinearGlyph size={11} />, <Vercel />], moreTools: 1,
  },
  {
    id: "tests", parentId: "review", kind: "agent", name: "Test runner", subtitle: "Gemini 2.5", color: "#d0458f", status: "working",
    avatar: <Dots color="#e45aa2" cells={[[0, 0], [2, 0], [0, 1], [1, 1], [1, 2]]} />, modelIcon: <GeminiGlyph size={11} />,
    tools: [gh, <Vercel />],
  },
  {
    id: "docs", parentId: "review", kind: "agent", name: "Docs writer", subtitle: "Sonnet 4.5", color: "#4fae6c", status: "idle",
    avatar: <Dots color="#5cc47c" cells={[[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]} />, modelIcon: <ClaudeGlyph size={11} />,
    tools: [<NotionDark />, <FigmaGlyph size={11} />, gh],
  },
];

const meta = {
  title: "Agents/Agent Org Chart",
  component: AgentOrgChart,
  tags: ["autodocs"],
  args: {
    title: "Operations",
    nodes,
    autoPlay: true,
    escalationDelay: 1.6,
    events: [
      { at: 1.2, nodeId: "refunds", status: "waiting" },
      { at: 4.4, nodeId: "docs", status: "working" },
    ],
    onNodeSelect: fn(),
    onEscalationOpen: fn(),
  },
} satisfies Meta<typeof AgentOrgChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-org-chart-dark.mp4`): Refunds starts waiting and asks its owner. */
export const Overview: Story = {};

/** Static: everyone working or idle, nothing escalated. */
export const AllClear: Story = { args: { autoPlay: false, events: [] } };

/** Static: Refunds is waiting and Noah has been asked (recording at ~3.75s). */
export const Escalated: Story = {
  args: { autoPlay: false, events: [], nodes: nodes.map((n) => (n.id === "refunds" ? { ...n, status: "waiting" as const } : n)) },
};

/** Static: Noah's card open (reference screenshot): his open question with Reply / Approve, who he reports to and the agents he owns; the rest recedes. */
export const DetailOpen: Story = {
  args: {
    autoPlay: false,
    events: [],
    openNode: "noah",
    onOpenNodeChange: fn(),
    onApprove: fn(),
    onReply: fn(),
    nodes: nodes.map((n) =>
      n.id === "refunds"
        ? { ...n, status: "waiting" as const }
        : n.id === "noah"
          ? { ...n, ask: { agentId: "refunds", question: "Refund €640 for order #48213?" } }
          : n,
    ),
  },
  // Room above the chart: the card sits above Noah and would otherwise flip below him.
  decorators: [
    (Story) => (
      <div style={{ paddingTop: 120, width: "100%", display: "flex", justifyContent: "center" }}>
        <Story />
      </div>
    ),
  ],
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    ...Escalated.args,
    title: "Operações",
    labels: {
      waiting: (n) => <>{n} à espera</>,
      summary: (people, working, agents) => (
        <>
          {people} pessoas · {working}/{agents} a trabalhar
        </>
      ),
      asks: (name) => <>{name} pede</>,
      leads: (n) => `Lidera ${n} pessoas`,
      owns: (n) => `Tem ${n} ${n === 1 ? "agente" : "agentes"}`,
      statuses: { working: "A trabalhar", waiting: "À espera", idle: "Inativo" },
      statusDescriptions: { working: "a trabalhar", waiting: "à espera", idle: "inativo" },
      reportsTo: "Reporta a",
      reply: "Responder",
      approve: "Aprovar",
      close: "Fechar",
    },
  },
};
