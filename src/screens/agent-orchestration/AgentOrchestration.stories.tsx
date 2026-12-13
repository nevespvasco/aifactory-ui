import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AlertTriangle, AppWindow, BookOpen, ChartColumn, Code, Database, FileSpreadsheet, FileText, Globe, Link2, MessageCircle, MessageSquare, Pencil, Quote, Search, ShieldCheck, Workflow } from "lucide-react";
import { ClaudeIcon, GeminiIcon, OpenAIIcon } from "@/components/autonomy-dial/brandIcons";
import {
  AgentOrchestrationScreen,
  type OrchContext,
  type OrchDetailTab,
  type OrchEvent,
  type OrchNode,
  type OrchTask,
  type OrchTool,
  type OrchUsage,
  type TraceCall,
  type TraceRow,
} from "./AgentOrchestrationScreen";

const cl = <ClaudeIcon />;
const oa = <OpenAIIcon style={{ color: "#ececee" }} />;
const gm = <GeminiIcon />;
const T = (...i: ReactNode[]) => i;

// Tool glyphs (small, for cards, tool lists and events).
const ico = {
  handoff: <Workflow />,
  docs: <FileText />,
  slack: <MessageSquare />,
  web: <Globe />,
  browser: <AppWindow />,
  python: <Code />,
  filings: <FileSpreadsheet />,
  cite: <Quote />,
  db: <Database />,
};
const tool = (id: string, name: string, icon: ReactNode, calls: number): OrchTool => ({ id, name, icon, calls });
const usage = (input: number, output: number, cached: number, cost: number, seconds?: number, perSecond?: OrchUsage["perSecond"]): OrchUsage => ({ input, output, cached, cost, seconds, perSecond });
const task = (id: string, title: string, status: OrchTask["status"], t?: { name: string; icon: ReactNode }, result?: string, tokens?: number, seconds?: number): OrchTask => ({ id, title, status, tool: t, result, tokens, seconds });

/** Context window of an agent: the recorded one for the retry, a generic split of its tokens for the rest. */
const retryContext: OrchContext = {
  model: "GPT-6 Mini",
  modelIcon: oa,
  window: 128000,
  segments: [
    { id: "sys", label: "System prompt", kind: "System prompt", tokens: 2400, tone: "gray", description: "Role, rules and output format" },
    {
      id: "tools",
      label: "Tools",
      kind: "Tools",
      tokens: 2800,
      tone: "teal",
      chips: [
        { id: "web", label: "Web search", icon: ico.web },
        { id: "fil", label: "Filings API", icon: ico.filings },
        { id: "cit", label: "Citations", icon: ico.cite },
      ],
    },
    { id: "brief", label: "Handoff brief", kind: "Memory", tokens: 1900, tone: "violet", description: "Check the 17 claims that are left, with backoff" },
    { id: "res", label: "9 confirmed", kind: "Tool result", tokens: 3000, tone: "amber", description: "Check claims 42–50" },
    { id: "work", label: "Working on it", kind: "Tool result", tokens: 1000, tone: "violet", description: "Check claims 51–58" }, // placeholder: not shown in recording
  ],
};
// synthetic: not in recording. Every other agent gets the same four blocks, sized from its own tokens.
const genericContext = (model: string, icon: ReactNode, brief: string, tokens: number, window = 200000): OrchContext => ({
  model,
  modelIcon: icon,
  window,
  segments: [
    { id: "sys", label: "System prompt", kind: "System prompt", tokens: 2400, tone: "gray", description: "Role, rules and output format" },
    { id: "tools", label: "Tools", kind: "Tools", tokens: 2800, tone: "teal" },
    { id: "brief", label: "Handoff brief", kind: "Memory", tokens: 1900, tone: "violet", description: brief },
    { id: "res", label: "Tool results", kind: "Tool result", tokens: Math.max(1000, tokens - 7100), tone: "amber" },
  ],
});

const nodes: OrchNode[] = [
  {
    id: "orch", tag: "ORCHESTRATOR", name: "Orchestrator", icon: cl, status: "running", task: "Write the Q4 market report on Eur…", taskFull: "Write the Q4 market report on European e-bike makers", role: "Orchestrator",
    tools: T(<Link2 key="a" />, <BookOpen key="b" />, <Pencil key="c" />), model: "Opus 5.5", liveSeconds: 184, x: 516, y: 87,
    usage: usage(45000, 8100, 22100, 0.72, undefined, { tokens: 90, cost: 0.0011 }),
    toolUsage: [tool("h", "Handoff", ico.handoff, 4), tool("d", "Docs", ico.docs, 1), tool("s", "Slack", ico.slack, 1)],
    // placeholder: not shown in recording (the tab only shows its count, 6)
    tasks: [
      task("t1", "Split the brief into five parts", "done", { name: "Docs", icon: ico.docs }, "5 parts", 4100, 18),
      task("t2", "Start the Researcher", "done", { name: "Handoff", icon: ico.handoff }, "started", 1200, 10),
      task("t3", "Start the Data analyst", "done", { name: "Handoff", icon: ico.handoff }, "started", 1100, 9.8),
      task("t4", "Start the Writer with the findings", "done", { name: "Handoff", icon: ico.handoff }, "started", 6800, 25),
      task("t5", "Start the Fact-checker", "done", { name: "Handoff", icon: ico.handoff }, "started", 3900, 17),
      task("t6", "Post progress to #market-research", "running", { name: "Slack", icon: ico.slack }, "Working on it…", 600),
    ],
    context: genericContext("Opus 5.5", cl, "Write the Q4 market report on European e-bike makers", 55000),
  },
  {
    id: "res", tag: "RESEARCH", name: "Researcher", icon: cl, status: "done", task: "Find what each maker sold, at wha…", taskFull: "Find what each maker sold, at what price, and why", role: "Research",
    tools: T(<FileText key="a" />, <Globe key="b" />), model: "Sonnet 5.5", time: "41s", x: 78, y: 222, parent: "orch",
    usage: usage(52300, 7900, 18400, 0.27, 41),
    toolUsage: [tool("d", "Docs", ico.docs, 2), tool("w", "Web search", ico.web, 0)],
    tasks: [task("t1", "Plan three research tracks", "done", { name: "Docs", icon: ico.docs }, "3 tracks", 2600, 6.9), task("t2", "Run the trackers", "done", { name: "Handoff", icon: ico.handoff }, "2 sub-agents", 14200, 23), task("t3", "Merge what the trackers found", "done", { name: "Docs", icon: ico.docs }, "1 table", 5800, 11)],
    context: genericContext("Sonnet 5.5", cl, "Find what each maker sold, at what price, and why", 60200),
  },
  {
    id: "ana", tag: "ANALYSIS", name: "Data analyst", icon: oa, status: "done", task: "Size the market and model its gro…", taskFull: "Size the market and model its growth", role: "Analysis",
    tools: T(<Database key="a" />, <Code key="b" />), model: "GPT-6 Sol", time: "59s", x: 313, y: 222, parent: "orch",
    usage: usage(38000, 6200, 11000, 0.31, 59), // placeholder: tokens not shown in recording
    toolUsage: [tool("d", "Database", ico.db, 3), tool("p", "Python", ico.python, 2)],
    tasks: [task("t1", "Pull revenue and margins", "done", undefined, undefined, 9000, 20), task("t2", "Size the market", "done", undefined, undefined, 12000, 25), task("t3", "Draw the charts", "done", undefined, undefined, 8000, 11)],
    context: genericContext("GPT-6 Sol", oa, "Size the market and model its growth", 44200, 400000),
  },
  {
    id: "wri", tag: "WRITING", name: "Writer", icon: cl, status: "needs", task: "Draft the report from the findings a…", taskFull: "Draft the report from the findings and the charts", role: "Writing",
    tools: T(<FileText key="a" />, <Pencil key="b" />, <Link2 key="c" />), model: "Opus 5.5", liveSeconds: 140, x: 527, y: 222, parent: "orch",
    usage: usage(44000, 7000, 15000, 0.34),
    toolUsage: [tool("d", "Docs", ico.docs, 3), tool("c", "Citations", ico.cite, 2)],
    tasks: [task("t1", "Outline six sections", "done", { name: "Docs", icon: ico.docs }, "6 sections", 5200, 7.7), task("t2", "Write sections 1–6", "queued")],
    context: genericContext("Opus 5.5", cl, "Draft the report from the findings and the charts", 51000),
  },
  {
    id: "fact", tag: "REVIEW", name: "Fact-checker", icon: cl, status: "running", task: "Check every number and quote in …", taskFull: "Check every number and quote in the draft against its source", role: "Review",
    tools: T(<FileText key="a" />, <Link2 key="b" />), model: "Sonnet 5.5", liveSeconds: 112, x: 740, y: 222, parent: "orch",
    usage: usage(30000, 4400, 9000, 0.12, undefined, { tokens: 40, cost: 0.0004 }),
    toolUsage: [tool("f", "Filings API", ico.filings, 3), tool("c", "Citations", ico.cite, 1)],
    tasks: [task("t1", "Check 58 claims", "done", { name: "Filings API", icon: ico.filings }, "41 confirmed, 17 left", 6000, 8.5), task("t2", "Retry the 17 claims that are left", "running", { name: "Handoff", icon: ico.handoff }, "Working on it…")],
    context: genericContext("Sonnet 5.5", cl, "Check every number and quote in the draft against its source", 34400),
  },
  {
    id: "rev", tag: "OUTPUT", name: "Reviewer", icon: cl, status: "queued", task: "Read the draft end to end and sig…", taskFull: "Read the draft end to end and sign it off", role: "Output",
    tools: T(<FileText key="a" />), model: "Opus 5.5", cost: "–", x: 955, y: 222, parent: "orch",
    toolUsage: [tool("d", "Docs", ico.docs, 0)],
  },
  {
    id: "web", tag: "RESEARCH", name: "Web search", icon: gm, status: "done", task: "Find 2025 sales figures for the twe…", taskFull: "Find 2025 sales figures for the twelve largest makers", role: "Research",
    tools: T(<Globe key="a" />), model: "Gemini 3.8 Flash", time: "12s", x: 99, y: 334, parent: "res",
    usage: usage(21800, 2100, 4000, 0.02, 12), toolUsage: [tool("w", "Web search", ico.web, 2)],
    tasks: [task("t1", "Search the twelve largest makers", "done", { name: "Web search", icon: ico.web }, "12 makers", 9000, 5), task("t2", "Collect 2025 sales figures", "done", { name: "Web search", icon: ico.web }, "12 figures", 11000, 6), task("t3", "Hand the best sources on", "done", undefined, "18 sources", 3900, 1)],
    context: genericContext("Gemini 3.8 Flash", gm, "Find 2025 sales figures for the twelve largest makers", 23900, 1000000),
  },
  {
    id: "page", tag: "RESEARCH", name: "Page reader", icon: gm, status: "done", task: "Read the 18 best sources in full an…", taskFull: "Read the 18 best sources in full and pull the numbers", role: "Research",
    tools: T(<Link2 key="a" />), model: "Gemini 3.8 Flash", time: "7.1s", x: 120, y: 444, parent: "web",
    usage: usage(64200, 3300, 0, 0.04, 7.1), toolUsage: [tool("b", "Browser", ico.browser, 2)],
    tasks: [task("t1", "Open the 18 sources", "done", { name: "Browser", icon: ico.browser }, "18 pages", 60000, 5), task("t2", "Pull the numbers", "done", { name: "Browser", icon: ico.browser }, "64 figures", 7500, 2.1)],
    context: genericContext("Gemini 3.8 Flash", gm, "Read the 18 best sources in full and pull the numbers", 67500, 1000000),
  },
  {
    id: "comp", tag: "RESEARCH", name: "Competitor scan", icon: oa, status: "done", task: "Compare price, range and channel…", taskFull: "Compare price, range and channels across nine makers", role: "Research",
    tools: T(<Globe key="a" />), model: "GPT-6 Mini", time: "36s", x: 99, y: 555, parent: "res",
    usage: usage(33600, 5400, 9200, 0.05, 36), toolUsage: [tool("w", "Web search", ico.web, 1), tool("b", "Browser", ico.browser, 1)],
    tasks: [
      task("t1", "List the nine makers' ranges", "done", { name: "Web search", icon: ico.web }, "9 ranges, 112 models", 6200, 2.1),
      task("t2", "Compare sales channels", "done", { name: "Browser", icon: ico.browser }, "D2C 41%, dealers 59%", 8800, 3.4),
      task("t3", "Build the comparison table", "done", undefined, "9 × 6 table", 5100),
    ],
    context: genericContext("GPT-6 Mini", oa, "Compare price, range and channels across nine makers", 39000, 128000),
  },
  {
    id: "pric", tag: "RESEARCH", name: "Pricing scraper", icon: gm, status: "done", task: "Collect list prices from the maker sites", taskFull: "Collect list prices for 64 models from the makers' shops", role: "Research",
    tools: T(<Globe key="a" />), model: "Gemini 3.8 Flash", time: "17s", x: 120, y: 666, parent: "comp",
    usage: usage(41900, 2600, 0, 0.03, 17), toolUsage: [tool("b", "Browser", ico.browser, 2), tool("p", "Python", ico.python, 1)],
    tasks: [task("t1", "Open the makers' shops", "done", { name: "Browser", icon: ico.browser }, "9 shops", 30000, 9), task("t2", "Collect the list prices", "done", { name: "Browser", icon: ico.browser }, "64 models", 9000, 5), task("t3", "Clean the table", "done", { name: "Python", icon: ico.python }, "64 rows", 5500, 3)],
    context: genericContext("Gemini 3.8 Flash", gm, "Collect list prices for 64 models from the makers' shops", 44500, 1000000),
  },
  {
    id: "fil", tag: "ANALYSIS", name: "Filings reader", icon: cl, status: "done", task: "Pull revenue and margins from se…", taskFull: "Pull revenue and margins from several filings", role: "Analysis",
    tools: T(<Search key="a" />, <Code key="b" />), model: "Sonnet 5.5", time: "20s", x: 334, y: 334, parent: "ana",
    usage: usage(30000, 4800, 0, 0.19, 20), toolUsage: [tool("f", "Filings API", ico.filings, 2), tool("p", "Python", ico.python, 1)], // placeholder: not shown in recording
    tasks: [task("t1", "Find the filings", "done", { name: "Filings API", icon: ico.filings }, "6 filings", 18000, 12), task("t2", "Pull revenue and margins", "done", { name: "Python", icon: ico.python }, "12 rows", 16800, 8)],
    context: genericContext("Sonnet 5.5", cl, "Pull revenue and margins from several filings", 34800),
  },
  {
    id: "mkt", tag: "ANALYSIS", name: "Market sizing", icon: oa, status: "done", task: "Estimate the 2025 market size for …", taskFull: "Estimate the 2025 market size for the whole segment", role: "Analysis",
    tools: T(<Database key="a" />, <Code key="b" />), model: "GPT-6 Mini", time: "25s", x: 334, y: 444, parent: "ana",
    usage: usage(12000, 2200, 0, 0.04, 25), toolUsage: [tool("d", "Database", ico.db, 1), tool("p", "Python", ico.python, 2)], // placeholder: not shown in recording
    tasks: [task("t1", "Build the model", "done", { name: "Python", icon: ico.python }, "1 model", 9000, 17), task("t2", "Estimate the market size", "done", undefined, "€ 7.4 bn", 5200, 8)],
    context: genericContext("GPT-6 Mini", oa, "Estimate the 2025 market size for the whole segment", 14200, 128000),
  },
  {
    id: "chart", tag: "ANALYSIS", name: "Chart builder", icon: cl, status: "done", task: "Draw the six charts for the report", taskFull: "Draw the six charts for the report", role: "Analysis",
    tools: T(<ChartColumn key="a" />), model: "Sonnet 5.5", time: "11s", x: 334, y: 555, parent: "ana",
    usage: usage(18000, 3000, 0, 0.08, 11), toolUsage: [tool("p", "Python", ico.python, 6)], // placeholder: not shown in recording
    tasks: [task("t1", "Draw the six charts", "done", { name: "Python", icon: ico.python }, "6 charts", 21000, 11)],
    context: genericContext("Sonnet 5.5", cl, "Draw the six charts for the report", 21000),
  },
  {
    id: "out", tag: "WRITING", name: "Outline", icon: cl, status: "done", task: "Outline six sections and the execu…", taskFull: "Outline six sections and the executive summary", role: "Writing",
    tools: T(<FileText key="a" />), model: "Sonnet 5.5", time: "7.7s", x: 548, y: 334, parent: "wri",
    usage: usage(9000, 1500, 0, 0.05, 7.7), toolUsage: [tool("d", "Docs", ico.docs, 1)], // placeholder: not shown in recording
    tasks: [task("t1", "Outline six sections", "done", { name: "Docs", icon: ico.docs }, "6 sections", 10500, 7.7)],
    context: genericContext("Sonnet 5.5", cl, "Outline six sections and the executive summary", 10500),
  },
  {
    id: "sec", tag: "WRITING", name: "Section drafter", icon: cl, status: "queued", task: "Write sections 1–6 with a citation f…", taskFull: "Write sections 1–6 with a citation for every figure", role: "Writing",
    tools: T(<FileText key="a" />, <Pencil key="b" />), model: "Sonnet 5.5", cost: "–", x: 548, y: 444, parent: "wri",
    toolUsage: [tool("d", "Docs", ico.docs, 0)],
  },
  {
    id: "cl1", tag: "REVIEW", name: "Claim check", icon: oa, status: "failed", task: "Check 58 claims against their sour…", taskFull: "Check 58 claims against their sources", role: "Review",
    tools: T(<Globe key="a" />, <ShieldCheck key="b" />), model: "GPT-6 Mini", time: "8.5s", x: 761, y: 334, parent: "fact",
    usage: usage(6000, 800, 0, 0.03, 8.5), toolUsage: [tool("f", "Filings API", ico.filings, 2)], // placeholder: not shown in recording
    tasks: [task("t1", "Check claims 1–41", "done", { name: "Filings API", icon: ico.filings }, "41 confirmed", 4200, 6.2), task("t2", "Check claims 42–58", "running", { name: "Filings API", icon: ico.filings }, "HTTP 429 – rate limited")],
    context: genericContext("GPT-6 Mini", oa, "Check 58 claims against their sources", 6800, 128000),
  },
  {
    id: "cl2", tag: "REVIEW · RETRY", name: "Claim check · retry", icon: oa, status: "running", task: "Check the 17 claims that are left, w…", taskFull: "Check the 17 claims that are left, with backoff", role: "Review", retryOf: "cl1",
    tools: T(<Globe key="a" />, <ShieldCheck key="b" />), model: "GPT-6 Mini", liveSeconds: 102, x: 761, y: 444, parent: "fact",
    usage: usage(19500, 2100, 4100, 0.03, undefined, { tokens: 25, cost: 0.0002 }),
    toolUsage: [tool("f", "Filings API", ico.filings, 2), tool("w", "Web search", ico.web, 0), tool("c", "Citations", ico.cite, 0)],
    tasks: [
      task("t1", "Check claims 42–50", "done", { name: "Filings API", icon: ico.filings }, "9 confirmed", 3900, 3.2),
      task("t2", "Check claims 51–58", "running", { name: "Filings API", icon: ico.filings }, "Working on it…", 1800),
    ],
    context: retryContext,
  },
];

/** Calls of an agent between `start` and `start + dur`: a model call, a tool call, a model call. */
const gen = (id: string, model: string, start: number, dur: number, tokens: string, toolName: string): TraceCall[] => [
  { id: `${id}-m1`, kind: "model", name: model, detail: tokens, start, duration: dur * 0.55 },
  { id: `${id}-t1`, kind: "tool", name: toolName, start: start + dur * 0.55, duration: Math.max(0.4, dur * 0.06) },
  { id: `${id}-m2`, kind: "model", name: model, detail: "1.1K tokens", start: start + dur * 0.62, duration: dur * 0.38 },
];

const row = (id: string, depth: number, start: number, duration: number, calls?: TraceCall[], extra: Partial<TraceRow> = {}): TraceRow => {
  const n = nodes.find((x) => x.id === id)!;
  return { id, name: n.name, icon: n.icon, depth, start, duration, calls, ...extra };
};

const traceRows: TraceRow[] = [
  row("orch", 0, 0, 94, [
    { id: "o1", kind: "model", name: "Opus 5.5", detail: "4.1K tokens", start: 0.5, duration: 18 },
    { id: "o2", kind: "tool", name: "Docs", detail: "Split the brief into five parts", start: 18.5, duration: 0.9 },
    { id: "o3", kind: "model", name: "Opus 5.5", detail: "1.2K tokens", start: 19.4, duration: 10 },
    { id: "o4", kind: "tool", name: "Handoff", detail: "Start the Researcher", start: 29.4, duration: 0.14 },
    { id: "o5", kind: "model", name: "Opus 5.5", detail: "1.1K tokens", start: 29.6, duration: 9.8 },
    { id: "o6", kind: "tool", name: "Handoff", detail: "Start the Data analyst", start: 39.4, duration: 0.16 },
    { id: "o7", kind: "model", name: "Opus 5.5", detail: "6.8K tokens", start: 39.6, duration: 25 },
    { id: "o8", kind: "tool", name: "Handoff", detail: "Start the Writer with the fin…", start: 64.6, duration: 0.18 },
    { id: "o9", kind: "model", name: "Opus 5.5", detail: "3.9K tokens", start: 64.8, duration: 17 },
    { id: "o10", kind: "tool", name: "Handoff", detail: "Start the Fact-checker", start: 81.8, duration: 0.15 },
    { id: "o11", kind: "model", name: "Opus 5.5", detail: "600 tokens", start: 82, duration: 8.3 },
    { id: "o12", kind: "tool", name: "Slack", detail: "Post progress to #market-res…", start: 90.3, duration: 93.7, running: true },
  ], { duration: 184, running: true, expanded: false }),
  row("res", 1, 3, 41, [
    { id: "r1", kind: "model", name: "Sonnet 5.5", detail: "2.6K tokens", start: 3.4, duration: 6.9 },
    { id: "r2", kind: "tool", name: "Docs", detail: "Plan three research tracks", start: 10.3, duration: 0.6 },
    { id: "r3", kind: "model", name: "Sonnet 5.5", detail: "14.2K tokens", start: 11, duration: 23 },
    { id: "r4", kind: "tool", name: "Docs", detail: "Merge what the trackers fo…", start: 34, duration: 1.8 },
    { id: "r5", kind: "model", name: "Sonnet 5.5", detail: "5.8K tokens", start: 35.8, duration: 8 },
  ], { expanded: false }),
  row("web", 2, 5, 12, gen("web", "Gemini 3.8 Flash", 5, 12, "9.0K tokens", "Web search"), { expanded: false }),
  row("page", 3, 17, 7.1, gen("page", "Gemini 3.8 Flash", 17, 7.1, "60K tokens", "Browser")),
  row("comp", 2, 8, 36, [
    { id: "c1", kind: "model", name: "GPT-6 Mini", detail: "6.2K tokens", start: 8.2, duration: 9.2 },
    { id: "c2", kind: "tool", name: "Web search", detail: "List the nine makers' ranges", start: 17.4, duration: 2.1 },
    { id: "c3", kind: "model", name: "GPT-6 Mini", detail: "8.8K tokens", start: 19.6, duration: 13 },
    { id: "c4", kind: "tool", name: "Browser", detail: "Compare sales channels", start: 32.6, duration: 3.4 },
    { id: "c5", kind: "model", name: "GPT-6 Mini", detail: "5.1K tokens", start: 36, duration: 8 },
  ], { expanded: false }),
  row("pric", 3, 24, 17, gen("pric", "Gemini 3.8 Flash", 24, 17, "30K tokens", "Browser")),
  row("ana", 1, 4, 59, gen("ana", "GPT-6 Sol", 4, 59, "9.0K tokens", "Database"), { expanded: false }),
  row("fil", 2, 30, 20, gen("fil", "Sonnet 5.5", 30, 20, "18K tokens", "Filings API")),
  row("mkt", 2, 38, 25, gen("mkt", "GPT-6 Mini", 38, 25, "9.0K tokens", "Python")),
  row("chart", 2, 52, 11, gen("chart", "Sonnet 5.5", 52, 11, "21K tokens", "Python")),
  row("wri", 1, 64.6, 119.4, gen("wri", "Opus 5.5", 64.6, 40, "5.2K tokens", "Docs"), { running: true }),
  row("out", 2, 66, 7.7, gen("out", "Sonnet 5.5", 66, 7.7, "10.5K tokens", "Docs")),
  row("sec", 2, 0, 0),
  row("fact", 1, 82, 102, gen("fact", "Sonnet 5.5", 82, 60, "6.0K tokens", "Filings API"), { running: true }),
  row("cl1", 2, 84, 8.5, gen("cl1", "GPT-6 Mini", 84, 8.5, "4.2K tokens", "Filings API")),
  row("cl2", 2, 92, 92, [
    { id: "k1", kind: "model", name: "GPT-6 Mini", detail: "3.2K tokens", start: 92, duration: 8 },
    { id: "k2", kind: "tool", name: "Filings API", detail: "Claims 42–50", start: 100, duration: 3.2 },
    { id: "k3", kind: "model", name: "GPT-6 Mini", detail: "2.1K tokens", start: 103.2, duration: 6 },
    { id: "k4", kind: "tool", name: "Filings API", detail: "Claims 51–58", start: 109.2, duration: 74.8, running: true },
  ], { running: true }),
  row("rev", 1, 0, 0),
];

const events: OrchEvent[] = [
  { id: "e1", at: 114, nodeId: "cl2", kind: "tool", icon: ico.filings, text: "Filings API · claims 55–58 confirmed" },
  { id: "e2", at: 106, nodeId: "orch", kind: "tool", icon: ico.slack, text: "Slack · posted progress to #market-research" },
  { id: "e3", at: 99, nodeId: "cl2", kind: "tool", icon: ico.filings, text: "Filings API · claims 51–54 confirmed" },
  { id: "e4", at: 90, nodeId: "cl2", kind: "tool", icon: ico.filings, text: "Filings API · claims 42–50 confirmed" },
  { id: "e5", at: 83, nodeId: "fact", kind: "retry", icon: <MessageCircle />, text: "Retrying the 17 claims that are left, with backoff" },
  { id: "e6", at: 81, nodeId: "cl1", kind: "error", icon: <AlertTriangle />, text: "HTTP 429 – rate limited after 41 of 58 claims" },
  { id: "e7", at: 78, nodeId: "cl1", kind: "tool", icon: ico.filings, text: "Filings API · 2 claims are off by more than 5%" },
  { id: "e8", at: 70, nodeId: "cl1", kind: "tool", icon: ico.filings, text: "Filings API · claims 1–20 confirmed" }, // placeholder: not shown in recording
  { id: "e9", at: 66, nodeId: "wri", kind: "info", icon: <Pencil />, text: "Needs you · choose the tone of the executive summary" }, // placeholder: not shown in recording
];

const meta = {
  title: "Screens/Agent Orchestration",
  component: AgentOrchestrationScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workflow: "Market research",
    runId: "run_8f3a2c",
    liveLabel: "LIVE",
    rootId: "orch",
    nodes,
    statusLabels: { done: "Done", running: "Running", failed: "Failed", needs: "Needs you", queued: "Queued" },
    trace: {
      tabs: [{ id: "trace", label: "Trace" }, { id: "cost", label: "Tokens & cost" }, { id: "events", label: "Events", badge: 1 }],
      header: "Agent · Call",
      rows: traceRows,
      events,
      stats: { progress: "10/17", tokens: 605000, tokensPerSec: 260, cost: 2.32, costPerSec: 0.0017 },
      runSeconds: 184,
    },
    labels: { pause: "Pause run", stop: "Stop", zoomIn: "Zoom in", zoomOut: "Zoom out", fit: "Fit to screen", center: "Center" },
    autoPlay: true,
    onPause: fn(),
    onResume: fn(),
    onStop: fn(),
    onCenter: fn(),
    onTabChange: fn(),
    onZoomChange: fn(),
    onPanChange: fn(),
    onSelectedIdChange: fn(),
    onDetailTabChange: fn(),
    onTraceOpenChange: fn(),
    onExpandedRowsChange: fn(),
    onPausedChange: fn(),
    defaultZoom: 70,
  },
  argTypes: { nodes: { control: false }, trace: { control: false }, labels: { control: false }, statusLabels: { control: false } },
} satisfies Meta<typeof AgentOrchestrationScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/screens/agent-orchestration-inspect-dark.mov`): a live run at 3:04, the writer
 * needs you. Press any agent (card, trace row, table row, event) to open its panel; pinch the canvas to zoom (or hold
 * Ctrl / ⌘ and scroll), scroll or drag it to move.
 */
export const Overview: Story = {};
/** Frozen. */
export const Static: Story = { args: { autoPlay: false } };

/** The orchestrator selected: its panel lists the tools it used and its five sub-agents; nothing is dimmed. */
export const OrchestratorSelected: Story = { args: { autoPlay: false, defaultSelectedId: "orch" } };
/** The researcher selected: its branch stays lit, the rest fades, and its calls open in the trace. */
export const TraceExpanded: Story = { args: { autoPlay: false, defaultSelectedId: "res", defaultExpandedRows: ["res"] } };
/** A retry selected with the Events tab: its tools, the failed attempt it replaces, and the log of what it did. */
export const RetryEvents: Story = { args: { autoPlay: false, defaultSelectedId: "cl2", defaultTab: "events" } };
/** The Tokens & cost table with an agent selected. */
export const TokensAndCost: Story = { args: { autoPlay: false, defaultSelectedId: "web", defaultTab: "cost" } };
/** The Tasks tab of the panel. */
export const TasksTab: Story = { args: { autoPlay: false, defaultSelectedId: "comp", defaultDetailTab: "tasks", defaultTab: "cost" } };
/** The Context tab: what fills the agent's context window. Hover a block for its details. */
export const ContextTab: Story = { args: { autoPlay: false, defaultSelectedId: "cl2", defaultDetailTab: "context", defaultTab: "events" } };
/** The run details collapsed: the canvas takes the whole height. */
export const TraceCollapsed: Story = { args: { autoPlay: false, defaultTraceOpen: false } };

/** The sidebar wired to the app, with translated sidebar and screen text (partial `labels` merge over English). */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Orchestrations: "Orquestrações", Runs: "Execuções", Agents: "Agentes", Traces: "Rastos", Datasets: "Conjuntos de dados", Knowledge: "Conhecimento", Settings: "Definições" },
      sectionLabels: { w: "Espaço de trabalho" },
      labels: { sidebar: "Barra lateral", toggleSidebar: "Mostrar ou ocultar a barra lateral" },
    },
    labels: {
      pause: "Pausar execução",
      resume: "Retomar execução",
      stop: "Parar",
      zoomIn: "Aumentar",
      zoomOut: "Diminuir",
      fit: "Ajustar ao ecrã",
      center: "Centrar",
      canvas: "Tela de agentes",
      overview: "Resumo",
      tasks: "Tarefas",
      context: "Contexto",
      time: "Tempo",
      tokens: "Tokens",
      cost: "Custo",
      branch: "Ramo",
      cached: "Em cache",
      tools: "Ferramentas",
      subAgents: "Subagentes",
      startedBy: "Iniciado por",
      closePanel: "Fechar",
      calls: (n: number) => (n === 1 ? "1 chamada" : `${n} chamadas`),
      notUsed: "Não usada",
    },
    formatCost: (n: number) => `${n.toFixed(2).replace(".", ",")} €`,
    defaultSelectedId: "res",
    autoPlay: false,
  },
};

/** Everything the app can drive: trace tab, canvas zoom and pan, selection, panel tab, open rows, collapsed details, pause. */
export const Controlled: Story = {
  args: { autoPlay: true },
  render: (args) => {
    const [tab, setTab] = useState("cost");
    const [zoom, setZoom] = useState(90);
    const [selectedId, setSelectedId] = useState<string | null>("ana");
    const [detailTab, setDetailTab] = useState<OrchDetailTab>("overview");
    const [open, setOpen] = useState(true);
    const [expanded, setExpanded] = useState<string[]>([]);
    const [paused, setPaused] = useState(false);
    return (
      <AgentOrchestrationScreen
        {...args}
        tab={tab}
        onTabChange={setTab}
        zoom={zoom}
        onZoomChange={setZoom}
        selectedId={selectedId}
        onSelectedIdChange={setSelectedId}
        detailTab={detailTab}
        onDetailTabChange={setDetailTab}
        traceOpen={open}
        onTraceOpenChange={setOpen}
        expandedRows={expanded}
        onExpandedRowsChange={setExpanded}
        paused={paused}
        onPausedChange={setPaused}
      />
    );
  },
};
