/** Story data shared by the mission-control and mission-timeline stories (copy read from the recordings). */
import type { ReactNode } from "react";
import type { FleetAgent, FleetTool } from "@/components/agent-fleet";
import { ClaudeGlyph, FigmaGlyph, GeminiGlyph, HubSpotGlyph, NotionGlyph, OpenAIGlyph, SlackGlyph, StripeGlyph } from "@/components/agent-lanes/story-icons";
import type { MissionFilter, NeedsYouItem, PulseEvent } from "./MissionParts";

const tool = (id: string, label: string, icon: ReactNode): FleetTool => ({ id, label, icon });
const slack = tool("slack", "Slack", <SlackGlyph />);
const notion = tool("notion", "Notion", <NotionGlyph />);
const hubspot = tool("hubspot", "HubSpot", <HubSpotGlyph />);
const figma = tool("figma", "Figma", <FigmaGlyph />);
const stripe = tool("stripe", "Stripe", <StripeGlyph />);

export const filters: MissionFilter[] = [
  { value: "all", label: "All", count: 7 },
  { value: "running", label: "Running", count: 3 },
  { value: "needs-you", label: "Needs you", count: 3 },
  { value: "failed", label: "Failed", count: 1 },
];

export const windowStart = 654.9; // 10:54 AM
export const windowMinutes = 45;
export const events: PulseEvent[] = [
  { id: "e1", kind: "done", at: 5.5, weight: 0.68 },
  { id: "e2", kind: "done", at: 9.5, weight: 0.45 },
  { id: "e3", kind: "done", at: 22.5, weight: 1 },
  { id: "e4", kind: "failed", at: 28.5, weight: 0.5 },
  { id: "e5", kind: "needs-you", at: 31.5, weight: 0.45 },
  { id: "e6", kind: "needs-you", at: 34.5, weight: 0.5 },
  { id: "e7", kind: "done", at: 36.5, weight: 0.4 },
];

export const agents: FleetAgent[] = [
  {
    id: "launch",
    name: "Launch lead",
    model: "Opus 5.5",
    icon: <ClaudeGlyph />,
    status: "running",
    tools: [slack, notion],
    task: "Launch the new pricing page by Friday",
    cost: 2.15,
    elapsedSeconds: 1565,
    subAgents: [
      { id: "researcher", name: "Researcher", model: "Sonnet 5.5", icon: <ClaudeGlyph />, status: "done", tools: [notion], task: "Compare the pricing of five competitors", cost: 0.18, elapsedSeconds: 900 },
      { id: "writer", name: "Writer", model: "Sonnet 5.5", icon: <ClaudeGlyph />, status: "running", tools: [figma], task: "Write the copy for the three plans", cost: 0.21, elapsedSeconds: 1085 },
      { id: "release", name: "Release", model: "GPT-6 Sol", icon: <OpenAIGlyph />, status: "needs-you", tools: [{ id: "git", label: "GitHub", icon: <span className="size-full rounded-[0.125rem] bg-[#2a2a2d]" /> }], task: "Merge the checkout fix", cost: 0.34, elapsedSeconds: 845 },
    ],
  },
  {
    id: "support",
    name: "Support lead",
    model: "Sonnet 5.5",
    icon: <ClaudeGlyph />,
    status: "running",
    tools: [hubspot, slack],
    task: "Answer the open tickets in the queue",
    cost: 1.02,
    elapsedSeconds: 1745,
    // placeholder: unreadable in recording (only "4 sub-agents" and "1 failed" are visible; name, task, model, cost and time are generic)
    subAgents: [{ id: "bugs", name: "Sub-agent", model: "Model", icon: <OpenAIGlyph />, status: "failed", tools: [hubspot], task: "Task", cost: 0, elapsedSeconds: 0 }],
  },
  { id: "ops", name: "Ops", model: "Gemini 3.8 Flash", icon: <GeminiGlyph />, status: "needs-you", tools: [stripe], task: "Rotate the API keys", cost: 0.05, elapsedSeconds: 665 },
];

export const needsYou: NeedsYouItem[] = [
  { id: "merge", title: "Merge the checkout fix", detail: "All 212 tests are green – merge to main?", state: "waiting", waitingSeconds: 840 },
  { id: "refund", title: "Refund $240 to Acme Corp", detail: "Stripe declined the refund – the card on file expired", state: "failed" },
  { id: "keys", title: "Rotate the API keys", detail: "Rotate the Stripe keys in production now?", state: "waiting", waitingSeconds: 660 },
];
