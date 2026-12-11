import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileSpreadsheet, FileText, Globe, Paperclip, Plug, Sparkles, Users } from "lucide-react";
import { DriveIcon, NotionIcon, SlackIcon, WordIcon } from "@/components/autonomy-dial/brandIcons";
import { assistantProgress, assistantPromo, assistantSidebar } from "../assistant-home/AssistantHome.stories";
import { AgentChatProgress } from "./AgentChatProgress";

const meta = {
  title: "Screens/Agent Chat Progress",
  component: AgentChatProgress,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    userName: "Alex Morgan",
    sidebar: {
      ...assistantSidebar,
      projectChats: [{ id: "follow", label: "Follow-up after sales calls" }, ...assistantSidebar.projectChats],
    },
    promo: assistantPromo,
    progress: assistantProgress,
    activeId: "follow",
    thread: [
      { id: "u1", kind: "user", text: "Can you automate the follow-up after our sales calls? The notes are in Notion, the team list is in Drive." },
      { id: "t1", kind: "tool", call: { id: "c1", name: "notion.search", icon: <NotionIcon />, status: "success", label: "Searched your call notes in Notion", durationMs: 4200 } },
      { id: "x1", kind: "text", text: "I read your last twelve call notes. Every follow-up has the same three parts: a thank-you, the next step you agreed on and the offer as a link." },
      { id: "t2", kind: "tool", call: { id: "c2", name: "drive.read_file", icon: <DriveIcon />, status: "success", label: "Read Team Directory (Meetings)", durationMs: 1800 } },
      {
        id: "l1",
        kind: "list",
        title: "What happens after each call now:",
        items: [
          "The notes are read as soon as the call ends in Notion",
          "Everyone in the Team Directory counts as your side, the rest as the customer",
          "A follow-up email is drafted from the offer template and waits in Slack for your OK",
        ],
      },
      { id: "u2", kind: "user", text: "Why did the first draft treat Jo from our team as the customer?" },
      { id: "t3", kind: "tool", call: { id: "c3", name: "directory.match_people", icon: <Users />, status: "success", label: "Checked the call's people against the team list", durationMs: 2600 } },
      { id: "x2", kind: "text", text: "Jo joined the call with a personal Gmail address, and only work addresses were in the Team Directory. I added Jo's Gmail there – the next draft counts Jo as your side. If more of you join from personal addresses, add them to the list the same way." },
    ],
    composer: {
      placeholder: "Reply...",
      approvalLabel: "Request approval",
      modes: [{ value: "auto", label: "Auto" }, { value: "fast", label: "Fast" }],
      defaultMode: "auto",
      onAttach: fn(),
      onVoice: fn(),
    },
    stepsPanel: {
      title: "Progress",
      earlier: "3 earlier steps",
      steps: [
        { id: "s1", label: "Draft a test email for Northwind" },
        { id: "s2", label: "Fix how team and customer are told apart", done: true },
      ],
    },
    outputs: {
      title: "Outputs",
      preview: { title: "Northwind: follow-up", body: "Thanks for the demo today – here is what we agreed on and the offer we promised." },
      files: [
        { id: "f1", name: "Northwind – follow-up email", meta: "Google Docs", stacked: true, icon: <FileText className="text-info" /> },
        { id: "f2", name: "Team Directory", meta: "Google Sheets", icon: <FileSpreadsheet className="text-success" /> },
        { id: "f3", name: "Offer template.docx", meta: "Word", icon: <WordIcon /> },
        { id: "f4", name: "call-notes-summary.md", meta: "Markdown", icon: <FileText className="text-fg" /> },
      ],
    },
    used: {
      title: "Used in this session",
      rows: [
        { id: "up", label: "Uploads", icon: <Paperclip />, value: "call-screenshot.png +1" },
        { id: "co", label: "Connectors", icon: <Plug />, icons: [<NotionIcon key="n" />, <DriveIcon key="d" />, <SlackIcon key="s" />] },
        { id: "web", label: "Web search", icon: <Globe />, value: "2 pages" },
        { id: "sk", label: "Skills", icon: <Sparkles />, value: "sales-follow-up" },
      ],
    },
    onClose: fn(),
  },
  argTypes: { sidebar: { control: false }, thread: { control: false } },
} satisfies Meta<typeof AgentChatProgress>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-chat-progress-dark.mp4`). Static in the recording. */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated labels; the close button is translated too. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      sectionLabels: { pinned: "Fixadas", projects: "Projetos", chats: "Conversas" },
      navLabels: { new: "Nova conversa", folders: "Pastas", integrations: "Integrações" },
    },
    labels: { closePanel: "Fechar painel" },
  },
};
