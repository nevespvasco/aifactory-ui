import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RerankList, type RerankChunk } from "./RerankList";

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
    snippet: "Create the new key first, deploy it, then revoke the old one – both work side by side.",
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
    snippet: "The live key was revoked before the new one was out, 9 minutes of failed calls.",
    tone: "red",
    kind: "doc",
    source: "PDF",
    similarity: 0.68,
    relevance: 0.61,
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
export const Overview: Story = {};

/** First-stage results, ordered by embedding similarity. */
export const Retrieved: Story = { args: { autoPlay: false, phase: "retrieved" } };

/** Mid-rerank: three chunks scored by the cross-encoder. */
export const Reranking: Story = { args: { autoPlay: false, phase: "reranking", progress: 3 } };

/** Final ranking with the cut-off into the prompt. */
export const Ranked: Story = { args: { autoPlay: false, phase: "done" } };
