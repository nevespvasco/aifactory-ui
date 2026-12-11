import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileSpreadsheet, FileText, Folder, FolderOpen, ListChecks, MessageCircle, PlayCircle, Plug, SquarePen } from "lucide-react";
import { AgentChatRail } from "./AgentChatRail";

const ic = "size-[18px] stroke-[1.5]";
const spacer = <span className="size-[18px]" />;

const meta = {
  title: "Screens/Agent Chat Rail",
  component: AgentChatRail,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    brand: "F",
    userName: "Alex Morgan",
    railIcons: [
      { id: "chat", label: "Chats", icon: <MessageCircle />, active: true },
      { id: "tasks", label: "Tasks", icon: <ListChecks /> },
      { id: "runs", label: "Runs", icon: <PlayCircle /> },
      { id: "files", label: "Files", icon: <Folder /> },
      { id: "apps", label: "Connectors", icon: <Plug /> },
    ],
    panelTitle: "All projects",
    activeId: "best",
    panel: [
      { id: "a", items: [{ id: "new", label: "New chat", icon: <SquarePen className={ic} /> }] },
      { id: "pin", label: "Pinned", items: [{ id: "tone", label: "Tone of voice, in five rules" }] },
      {
        id: "proj",
        label: "Projects",
        items: [
          { id: "summer", label: "Summer collection", icon: <FolderOpen className={ic} /> },
          { id: "best", label: "Best fabric for a summer overshirt", icon: spacer },
          { id: "names", label: "Colour names for the linen line", icon: spacer },
          { id: "size", label: "Size chart for relaxed fits", icon: spacer },
          ...["Brand", "Hiring", "Research"].map((l) => ({ id: l, label: l, icon: <Folder className={ic} /> })),
        ],
      },
      { id: "chats", label: "Chats", items: [{ id: "lisbon", label: "Packing list for Lisbon" }, { id: "agency", label: "Reply to the agency" }] },
    ],
    messages: [
      { id: "u1", kind: "user", text: "What's the best fabric for a summer overshirt – linen, cotton or a blend?" },
      {
        id: "a1",
        kind: "assistant",
        name: "Assistant",
        time: "11:41 AM",
        tools: "Ran 3 tools · 3.1s",
        paragraphs: [
          "Linen breathes best – it pulls moisture off the skin and dries fast, which is why it feels cool on a hot day. The trade-off is creasing: a pure linen overshirt looks lived-in after an hour.",
          "For an overshirt I'd take a linen-cotton blend around 55/45 at 160–180 gsm: it keeps most of the coolness, creases far less and is soft from the first wear. Pure linen if the relaxed look is the point; seersucker if it has to look sharp all day.",
        ],
        files: [
          { id: "f1", name: "fabric-comparison.csv", icon: <FileSpreadsheet className="text-success" /> },
          { id: "f2", name: "sources.md", icon: <FileText className="text-info" /> },
        ],
      },
      { id: "u2", kind: "user", text: "Which weight for a shirt you can wear open over a T-shirt?" },
      {
        id: "a2",
        kind: "assistant",
        name: "Assistant",
        time: "11:45 AM",
        tools: "Ran 1 tool · 1.2s",
        paragraphs: [
          "Go a little heavier than a shirt: 180–200 gsm. It hangs straight when it's open, doesn't cling to the T-shirt underneath and still breathes – under 160 gsm it starts to look like a shirt you forgot to button.",
        ],
      },
    ],
    composer: {
      placeholder: "Ask anything – it searches the web...",
      approvalLabel: "Request approval",
      modes: [{ value: "auto", label: "Auto" }, { value: "fast", label: "Fast" }],
      defaultMode: "auto",
      onAttach: fn(),
      onVoice: fn(),
    },
    tabs: [
      { id: "csv", label: "fabric-comparison.csv", icon: <FileSpreadsheet />, closable: true },
      { id: "md", label: "sources.md", icon: <FileText /> },
    ],
    activeTab: "csv",
    file: { name: "fabric-comparison.csv", meta: "Just now" },
    cell: { ref: "A2", value: "Linen" },
    columns: ["A", "B", "C", "D"],
    rows: [
      ["Fabric", "Weight (gsm)", "Breathes", "Creases"],
      ["Linen", "150–190", "Best", "A lot"],
      ["Linen-cotton 55/45", "160–180", "Very well", "Some"],
      ["Cotton poplin", "110–130", "Well", "Little"],
      ["Cotton seersucker", "140–160", "Very well", "Hardly"],
    ],
    rowCount: 9,
  },
  argTypes: { panel: { control: false }, messages: { control: false }, railIcons: { control: false } },
} satisfies Meta<typeof AgentChatRail>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-chat-rail-dark.mp4`). Static in the recording. */
export const Overview: Story = {};

/** The rail and project list wired to the app: navigation, search, user, translated labels and every button of the rail. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onBrandClick: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      navLabels: { new: "Nova conversa", summer: "Coleção de verão" },
      sectionLabels: { pin: "Fixadas", proj: "Projetos", chats: "Conversas" },
    },
    onRailSelect: fn(),
    onNotifications: fn(),
    onSettings: fn(),
    onPanelTitleClick: fn(),
    onTabSelect: fn(),
    onTabClose: fn(),
    onAddTab: fn(),
    onTogglePanel: fn(),
    labels: { notifications: "Notificações", settings: "Definições", search: "Pesquisar" },
  },
};
