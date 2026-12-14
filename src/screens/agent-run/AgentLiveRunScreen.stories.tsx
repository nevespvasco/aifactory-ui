import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileText } from "lucide-react";
import { CalendarIcon, DriveIcon, GmailIcon, StripeIcon } from "@/components/autonomy-dial/brandIcons";
import { AgentLiveRunScreen } from "./AgentLiveRunScreen";

const docs = <FileText className="text-[#4c8df0]" />;
const meta = {
  title: "Screens/Agent Run",
  component: AgentLiveRunScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    nav: [
      { items: ["Home", "Chat", { label: "Runs", count: 3 }, "Analytics", "Deliverables"] },
      { label: "Agents", items: ["Board prep", "Revenue ops", "Inbox triage", "Workflows"] },
    ],
    activeNav: "Runs",
    promo: { tab: "New in Acme", eyebrow: "New in Acme", title: "Shared folders", link: "Full changelog" },
    progress: { title: "Getting started", percent: 13, status: "13% done · ", cta: "Great start!" },
    crumbs: { runs: "Runs", title: "Prepare the Q3 board update", status: "Running" },
    stopRun: "Stop run",
    source: { agent: "Board prep", startedBy: "started by Alex Morgan at 1:00 AM" },
    title: "Prepare the Q3 board update",
    usesLabel: "Uses",
    uses: [<StripeIcon key="s" />, <DriveIcon key="d" />, docs, <GmailIcon key="g" />, <CalendarIcon key="c" />],
    statLabels: { steps: "Steps", calls: "Tool calls", time: "Time", cost: "Cost" },
    cost: "$0.14",
    planTitle: "Plan",
    stepsWord: "steps",
    running: "Running",
    activityTitle: "Activity",
    usedTools: "Used {n} tools",
    usingTools: "Using tools…",
    steps: [
      { id: "1", title: "Pull Q3 revenue and churn", hint: "From Stripe, July to September", tool: "stripe.query", seconds: 1.9, toolSeconds: 1.2, used: [<StripeIcon key="a" />, <StripeIcon key="b" />] },
      { id: "2", title: "Read last quarter's board memo", hint: "Keeps the structure the board knows", tool: "search", seconds: 2.3, used: [<DriveIcon key="a" />, docs], call: { name: "search", query: "Drive: “board memo Q2”" } },
      { id: "3", title: "Update the memo draft", hint: "Revenue, churn and the Q4 outlook", tool: "docs.write", seconds: 2.1, used: [docs] },
      { id: "4", title: "Send the draft to Maya", hint: "Needs your approval first", tool: "gmail.send", seconds: 2, used: [<GmailIcon key="a" />] },
      { id: "5", title: "Book a review with Maya", hint: "30 minutes before the board meeting", tool: "calendar.create", seconds: 2, used: [<CalendarIcon key="a" />] },
    ],
    aside: {
      tab: "Needs your input",
      emptyTitle: "Nothing needs you yet",
      emptyText: "The agent asks here before it sends or books anything.",
      draftTitle: "Draft",
      draftMeta: "Board memo – Q3 · Revenue",
      draft: [
        { kind: "keep", text: "Revenue grew " }, { kind: "del", text: "18" }, { kind: "ins", text: "21" }, { kind: "keep", text: "% in Q3 to $4." },
        { kind: "del", text: "2M" }, { kind: "ins", text: "3M" }, { kind: "keep", text: "," }, { kind: "del", text: "mostly" }, { kind: "keep", text: " driven by " },
        { kind: "ins", text: "six" }, { kind: "keep", text: " new enterprise customers. Churn " }, { kind: "del", text: "stayed flat at 2." }, { kind: "ins", text: "fell to" },
        { kind: "keep", text: "1" }, { kind: "ins", text: ".8" }, { kind: "keep", text: "%, and " }, { kind: "del", text: "we expect" }, { kind: "keep", text: " the pipeline " },
        { kind: "del", text: "to carry into" }, { kind: "ins", text: "supports raising the" }, { kind: "keep", text: " Q4 " }, { kind: "del", text: "without changes to the plan" },
        { kind: "ins", text: "target by 5%" }, { kind: "keep", text: "." },
      ],
      changes: 9,
      rejectAll: "Reject all",
      acceptAll: "Accept all",
      filesTitle: "Files",
      files: ["board-memo-q3.md", "q3-revenue.csv", "churn-chart.png"],
    },
    autoPlay: true,
    onStop: fn(),
    onAcceptAll: fn(),
    onRejectAll: fn(),
  },
  argTypes: { nav: { control: false }, steps: { control: false }, aside: { control: false }, uses: { control: false } },
} satisfies Meta<typeof AgentLiveRunScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors `videos/screens/agent-run-dark.mp4`: the run starts and the first steps complete. */
export const Overview: Story = {};
/** Frozen at the start. */
export const Starting: Story = { args: { autoPlay: false, time: 0 } };
/** Frozen once every step has finished. */
export const Finished: Story = { args: { autoPlay: false, time: 12 } };

/** The sidebar and the panel wired to the app: navigation, search, user, translated labels, breadcrumb and panel buttons. */
export const WiredShell: Story = {
  args: {
    autoPlay: false,
    time: 12,
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Home: "Início", Chat: "Conversa", Runs: "Execuções", Analytics: "Análises", Deliverables: "Entregas" },
      sectionLabels: { g1: "Agentes" },
    },
    calls: 11,
    onCrumbSelect: fn(),
    onMore: fn(),
    onNewTab: fn(),
    onTogglePanel: fn(),
    onCloseTab: fn(),
    labels: { done: "Concluída", of: "de", seconds: " s", more: "Mais", newTab: "Novo separador", togglePanel: "Mostrar ou ocultar painel", closeTab: "Fechar separador" },
  },
};
