import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Brain, Calendar, Code2, FileSpreadsheet, FileText, Globe, Layers, Pencil, Sheet } from "lucide-react";
import { AgentStepInspectorScreen } from "./AgentStepInspectorScreen";

const meta = {
  title: "Screens/Agent Step Inspector",
  component: AgentStepInspectorScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    nav: [{ items: ["Overview", "Agents", "Executions", "Traces", "Tools"] }],
    activeNav: "Executions",
    title: "Weekly content posts",
    runMeta: "Run #1284 · Mon, Dec 7, 09:00",
    rerunStep: "Re-run step",
    tabs: [
      { id: "every", label: "Every Monday", icon: <Calendar /> },
      { id: "read", label: "Read ideas", icon: <FileText className="text-[#4c8df0]" /> },
      { id: "write", label: "Write post", icon: <Pencil className="text-[#8a6ad6]" />, dot: "accent" },
      { id: "check", label: "Check post", icon: <Code2 />, dot: "warning" },
      { id: "save", label: "Save to sheet", icon: <Sheet className="text-[#3fa66b]" /> },
    ],
    activeTab: "write",
    listTitle: "Posts written",
    items: [
      { id: "2", n: 2, title: "Brewing at home: 3 mistakes", meta: "168 characters" },
      { id: "3", n: 3, title: "Meet the roaster", meta: "178 characters" },
      { id: "4", n: 4, title: "Holiday gift guide", meta: "2,412 characters", flagged: true },
    ],
    selectedId: "4",
    detailN: 4,
    detailTitle: "Holiday gift guide",
    inputTitle: "Input",
    input: { key: "brief", value: "Gift ideas for coffee lovers under $30 – list them all with prices" },
    didTitle: "What the agent did",
    model: "Sonnet 5.5",
    actions: [
      { id: "a1", title: "Looked at 6 past posts", detail: "Instagram · last 30 days – friendly, short lines, 2 hashtags", time: "820ms", kind: "read", icon: <Globe />, at: 0.02, span: 0.12 },
      { id: "a2", title: "Read Brand voice", detail: "Google Docs · “At most 2 hashtags. No emoji in the first line.”", time: "310ms", kind: "read", icon: <FileText />, at: 0.15, span: 0.02 },
      { id: "a3", title: "Read 14 gift ideas", detail: "Content calendar › Gift ideas · all under $30", time: "286ms", kind: "read", icon: <FileSpreadsheet />, at: 0.18, span: 0.02 },
      { id: "a4", title: "Planned the post", link: "Why", time: "1.6s", kind: "think", icon: <Layers />, at: 0.22, span: 0.22 },
      { id: "a5", title: "Wrote the post", time: "3.9s", kind: "write", icon: <Brain />, at: 0.44, span: 0.5, live: true },
    ],
    outputTitle: "Output",
    compare: "Compare with #1283",
    output: [
      { key: "post", value: "Still looking for a gift? Here are 14 ideas under $30 for the coffee lover in your life: 1. Hand grinder – $28. 2. Pour-over kit – $24. 3. Ethiopia Guji, 250 g – $16. 4. Travel mug – $22. 5. Cupping spoon – $12. 6. Milk frother – $19. 7. Coffee scale – $26. 8. …" },
      { key: "chars", value: "2,412" },
    ],
    warning: "Too long – Instagram cuts captions at 2,200 characters",
    askWhy: "Ask why",
    rerun: "Re-run",
    askPlaceholder: "Ask the agent about row 4...",
    autoPlay: true,
    onRerunStep: fn(),
    onTabChange: fn(),
    onSelectedChange: fn(),
    onSelectItem: fn(),
    onCompare: fn(),
    onAskWhy: fn(),
    onRerun: fn(),
    onValueChange: fn(),
    onSubmit: fn(),
  },
  argTypes: { nav: { control: false }, tabs: { control: false }, items: { control: false }, actions: { control: false }, output: { control: false } },
} satisfies Meta<typeof AgentStepInspectorScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors `videos/screens/agent-step-inspector-dark.mp4`: the last row's bar keeps growing. */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar",
      navLabels: { Overview: "Resumo", Agents: "Agentes", Executions: "Execuções", Traces: "Rastreios", Tools: "Ferramentas" },
    },
  },
};

/** Tab, selected row and the question field owned by the app. */
export const Controlled: Story = {
  render: (a) => {
    const [tab, setTab] = useState("check");
    const [selected, setSelected] = useState("3");
    const [value, setValue] = useState("");
    return (
      <AgentStepInspectorScreen {...a} tab={tab} onTabChange={setTab} selected={selected} onSelectedChange={setSelected} value={value} onValueChange={setValue} />
    );
  },
};

/** Portuguese text. */
export const Translated: Story = {
  args: {
    labels: { send: "Enviar", noItems: "Sem itens" },
    rerunStep: "Repetir passo",
    askWhy: "Perguntar porquê",
    rerun: "Repetir",
    askPlaceholder: "Pergunta ao agente sobre a linha 4...",
  },
};
