import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentOrgChart, type OrgNode } from "./AgentOrgChart";
import { ClaudeGlyph, FigmaGlyph, GeminiGlyph, GitHubGlyph, LinearGlyph, OpenAIGlyph, SlackGlyph, StripeGlyph } from "@/components/agent-lanes/story-icons";

/** Illustrated stand-ins for the portrait photos in the recording, as images like the reference's. */
const Face = ({ skin, hair, bg }: { skin: string; hair: string; bg: string }) => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect width="30" height="30" fill="${bg}"/>` +
    `<path d="M4 30c1-6 5-9 11-9s10 3 11 9Z" fill="#2b2b30"/><circle cx="15" cy="13" r="6.5" fill="${skin}"/>` +
    `<path d="M8 13c-.5-6 3-9 7-9s7.5 3 7 9c-1.5-3-4-4.5-7-4.5S9.5 10 8 13Z" fill="${hair}"/></svg>`;
  return <img src={`data:image/svg+xml,${encodeURIComponent(svg)}`} alt="" />;
};
const Vercel = () => (
  <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden><path d="M8 2 15 14H1L8 2Z" fill="#111" /></svg>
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
  {
    id: "noah", parentId: "lena", kind: "person", name: "Noah Bennett", subtitle: "Support lead", avatar: <Face skin="#b98360" hair="#1d1d1f" bg="#c9c9cc" />,
    ask: { agentId: "refunds", question: "Refund €640 for order #48213?" },
  },
  { id: "mara", parentId: "lena", kind: "person", name: "Mara Lindqvist", subtitle: "Engineering lead", avatar: <Face skin="#eac3ae" hair="#2a1d1a" bg="#b24a55" /> },
  {
    id: "triage", parentId: "noah", kind: "agent", name: "Triage", subtitle: "Haiku 4.5", color: "#4fb0fe", colorLight: "#0190fe", status: "working",
    glyph: ["000", "101", "111"], modelIcon: <ClaudeGlyph size={12} />,
    tools: [<LinearGlyph size={11} />, <SlackGlyph size={11} />, <NotionDark />], toolNames: ["Linear", "Slack", "Notion"],
  },
  {
    id: "refunds", parentId: "noah", kind: "agent", name: "Refunds", subtitle: "Sonnet 4.5", color: "#b98af0", colorLight: "#a651f0", status: "working",
    glyph: ["111", "010", "111"], modelIcon: <ClaudeGlyph size={12} />,
    tools: [<StripeGlyph size={11} />, <SlackGlyph size={11} />], toolNames: ["Stripe", "Slack"],
  },
  {
    id: "review", parentId: "mara", kind: "agent", name: "Code review", subtitle: "GPT-5", color: "#4fc3b4", colorLight: "#13b3a0", status: "working",
    glyph: ["010", "111", "101"], modelIcon: <OpenAIGlyph size={12} />,
    tools: [gh, <LinearGlyph size={11} />, <Vercel />], moreTools: 1, toolNames: ["GitHub", "Linear", "Vercel", "Slack"],
  },
  {
    id: "tests", parentId: "review", kind: "agent", name: "Test runner", subtitle: "Gemini 2.5", color: "#f06db5", colorLight: "#ee3e9e", status: "working",
    glyph: ["101", "111", "010"], modelIcon: <GeminiGlyph size={12} />,
    tools: [gh, <Vercel />], toolNames: ["GitHub Actions", "Vercel preview"],
  },
  {
    id: "docs", parentId: "review", kind: "agent", name: "Docs writer", subtitle: "Sonnet 4.5", color: "#7dcf9f", colorLight: "#5fc88a", status: "idle",
    glyph: ["111", "010", "111"], modelIcon: <ClaudeGlyph size={12} />,
    tools: [<NotionDark />, <FigmaGlyph size={11} />, gh], toolNames: ["Notion", "Figma", "GitHub"],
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
    escalationDelay: 0,
    events: [{ at: 1.6, nodeId: "refunds", status: "waiting" }],
    onNodeSelect: fn(),
    onEscalationOpen: fn(),
  },
} satisfies Meta<typeof AgentOrgChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference: at 1.6 s Refunds starts waiting and asks its owner, Noah. Hover, focus or open a card to trace its line up. */
export const Overview: Story = {};

/** Static: everyone working or idle, nothing escalated. */
export const AllClear: Story = { args: { autoPlay: false, events: [] } };

/** Static: Refunds is waiting and Noah has been asked (recording at ~3.75s). */
export const Escalated: Story = {
  args: { autoPlay: false, events: [], nodes: nodes.map((n) => (n.id === "refunds" ? { ...n, status: "waiting" as const } : n)) },
};

/** Static: Noah's card open: his open question with Reply / Approve, who he reports to and the agents he owns; the rest recedes. */
export const DetailOpen: Story = {
  args: {
    autoPlay: false,
    events: [],
    openNode: "noah",
    onOpenNodeChange: fn(),
    onApprove: fn(),
    onReply: fn(),
    nodes: nodes.map((n) => (n.id === "refunds" ? { ...n, status: "waiting" as const } : n)),
  },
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
      details: (name) => `${name} – detalhes`,
      announce: (agent, owner, question) => (
        <>
          {agent} pede a {owner}
          {question ? <>: {question}</> : null}
        </>
      ),
      personLabel: (n, { leads, owns, waiting }) =>
        [n.name, n.subtitle, leads ? `lidera ${leads} pessoas` : owns ? `tem ${owns} ${owns === 1 ? "agente" : "agentes"}` : "", waiting ? `${waiting} pedido(s) à espera` : ""].filter(Boolean).join(", "),
      agentLabel: (n, status) => [n.name, n.subtitle, n.moreTools ? `+${n.moreTools}` : "", status, n.toolNames?.length ? `usa ${n.toolNames.join(", ")}` : ""].filter(Boolean).join(", "),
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
