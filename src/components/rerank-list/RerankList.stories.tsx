import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RerankList, type RerankChunk, type RerankQuestion } from "./RerankList";

const chunks: RerankChunk[] = [
  {
    id: "create",
    title: "API keys › Creating a key",
    snippet: "Create a key under Settings → API keys and copy it – it's shown only once.",
    tone: "blue",
    kind: "doc",
    similarity: 0.86,
    relevance: 0.31,
  },
  {
    id: "rotate",
    title: "API keys › Rotating keys",
    snippet: "Create the new key first, deploy it, then revoke the old one – both work for 24 hours.",
    tone: "blue",
    kind: "doc",
    similarity: 0.84,
    relevance: 0.96,
  },
  {
    id: "changelog",
    title: "Changelog 2.14",
    snippet: "Keys can now overlap: an old key stays valid for 24 hours after a new one is made.",
    tone: "orange",
    kind: "changelog",
    similarity: 0.79,
    relevance: 0.88,
  },
  {
    id: "peak",
    title: "Key rotation at peak",
    snippet: "We rotated during peak and got 401s – revoke only once the deploy is done.",
    tone: "purple",
    kind: "chat",
    similarity: 0.77,
    relevance: 0.74,
  },
  {
    id: "security",
    title: "Security overview",
    snippet: "All keys are stored hashed and encrypted at rest.",
    tone: "red",
    kind: "doc",
    source: "PDF",
    similarity: 0.75,
    relevance: 0.12,
  },
  {
    id: "incident",
    title: "Runbook › Incident 412",
    snippet: "The live key was revoked before the new one was out: 9 minutes of failed calls.",
    tone: "red",
    kind: "doc",
    source: "PDF",
    similarity: 0.68,
    relevance: 0.61,
  },
];

const questions: RerankQuestion[] = [
  { id: "rotate", query: "How do I rotate an API key without downtime?", chunks },
  {
    id: "charged",
    query: "Why was my card charged twice?",
    chunks: [
      { id: "payment", title: "Billing › Payment methods", snippet: "Add a card or pay by invoice under Settings → Billing.", tone: "blue", kind: "doc", similarity: 0.84, relevance: 0.22 },
      { id: "holds", title: "Billing › Pending holds", snippet: "A hold of the same amount can show next to the charge for up to 7 days, then drops off.", tone: "blue", kind: "doc", similarity: 0.82, relevance: 0.93 },
      { id: "pricing", title: "Pricing", snippet: "Plans are billed monthly or yearly, in USD or EUR.", tone: "orange", kind: "doc", similarity: 0.79, relevance: 0.05 },
      { id: "twice", title: "Charged twice on the 1st", snippet: "It was a hold plus the charge – the hold went away on the 4th.", tone: "purple", kind: "chat", similarity: 0.77, relevance: 0.85 },
      { id: "refunds", title: "Refunds", snippet: "Refunds go back to the card within 5–10 business days.", tone: "blue", kind: "doc", similarity: 0.74, relevance: 0.58 },
      { id: "prorations", title: "Invoices › Prorations", snippet: "Upgrading mid-month adds a prorated charge for the rest of the cycle.", tone: "blue", kind: "doc", similarity: 0.71, relevance: 0.79 },
    ],
  },
  {
    id: "export",
    query: "Can I export my data to CSV?",
    chunks: [
      { id: "exports", title: "Exports › CSV and JSON", snippet: "Export any table as CSV or JSON from its ••• menu.", tone: "blue", kind: "doc", similarity: 0.88, relevance: 0.97 },
      { id: "sheets", title: "Integrations › Google Sheets", snippet: "Sync a table to a sheet – it updates every 15 minutes.", tone: "blue", kind: "doc", similarity: 0.83, relevance: 0.41 },
      { id: "retention", title: "Data retention", snippet: "Deleted records are kept for 30 days, then removed for good.", tone: "red", kind: "doc", similarity: 0.8, relevance: 0.18 },
      { id: "records", title: "API › List records", snippet: "Page through every record with GET /records – 1,000 per page.", tone: "blue", kind: "doc", similarity: 0.76, relevance: 0.66 },
      { id: "timeout", title: "#1288 Export times out", snippet: "Exports over 50k rows timed out – fixed in 2.16, they now stream.", tone: "orange", kind: "doc", source: "Issues", similarity: 0.72, relevance: 0.83 },
      { id: "plans", title: "Plans", snippet: "Exports are included in every plan, with no row limit.", tone: "blue", kind: "doc", similarity: 0.69, relevance: 0.71 },
    ],
  },
];

const meta = {
  title: "AI/Rerank List",
  component: RerankList,
  tags: ["autodocs"],
  args: {
    title: "Reranker",
    subtitle: "Cross-encoder",
    query: "How do I rotate an API key without downtime?",
    chunks,
    topK: 3,
    autoPlay: true,
    startDelay: 900,
    stepMs: 300,
    onPausedChange: fn(),
    onRanked: fn(),
    onQuestionChange: fn(),
  },
  argTypes: {
    phase: { control: "inline-radio", options: ["retrieved", "reranking", "done"] },
    progress: { control: { type: "range", min: 0, max: 6, step: 1 } },
    topK: { control: { type: "range", min: 1, max: 6, step: 1 } },
    chunks: { control: false },
    labels: { control: false },
  },
} satisfies Meta<typeof RerankList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: retrieve, rerank chunk by chunk, then cut off the top 3. */
export const Overview: Story = { args: { questions } };

/** First-stage results, ordered by embedding similarity. */
export const Retrieved: Story = { args: { autoPlay: false, phase: "retrieved" } };

/** Mid-rerank: three chunks scored by the cross-encoder. */
export const Reranking: Story = { args: { autoPlay: false, phase: "reranking", progress: 3 } };

/** Final ranking with the cut-off into the prompt. */
export const Ranked: Story = { args: { autoPlay: false, phase: "done" } };
