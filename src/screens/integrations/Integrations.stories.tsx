import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FolderClosed, FolderOpen, LayoutGrid, SquarePen } from "lucide-react";
import { DriveIcon, FigmaIcon, GitHubIcon, HubSpotIcon, LinearIcon, NotionIcon, SlackIcon, StripeIcon, CalendarIcon } from "@/components/autonomy-dial/brandIcons";
import { DiscordIcon, DropboxIcon, IntercomIcon, ZapierIcon } from "@/illustrations/_parts";
import { defaultFooter } from "../_shared/product-app";
import { IntegrationsScreen } from "./IntegrationsScreen";

// Simple stand-ins for marks that don't exist in the repo yet (Zoom, Calendly, Google Analytics).
const Zoom = () => <span className="text-[8px] font-bold lowercase tracking-tight">zoom</span>;
const Calendly = () => <span className="text-[15px] font-bold">C</span>;
const Analytics = () => (
  <svg viewBox="0 0 16 16" className="size-[18px]" aria-hidden>
    <rect x="10" y="2" width="4" height="12" rx="2" fill="#f9ab00" />
    <rect x="6" y="6" width="4" height="8" rx="2" fill="#e37400" />
    <circle cx="3.5" cy="12" r="2" fill="#e37400" />
  </svg>
);

const meta = {
  title: "Screens/Integrations",
  component: IntegrationsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    active: "Integrations",
    footer: defaultFooter("Acme"),
    nav: [
      { items: [{ label: "New chat", icon: SquarePen }, { label: "Folders", icon: FolderClosed }, { label: "Integrations", icon: LayoutGrid }] },
      { label: "Projects", items: ["Q3 Campaign", "Brand assets", "Hiring", "Research"].map((label) => ({ label, icon: FolderOpen })) },
    ],
    title: "Integrations",
    description: "Connect the tools your team already uses and work with them right in the chat.",
    filters: ["All", "Connected", "Available"],
    searchPlaceholder: "Search integrations",
    request: "Request",
    groups: [
      {
        id: "popular",
        title: "Popular",
        items: [
          { id: "slack", name: "Slack", verified: true, connected: true, icon: <SlackIcon />, description: "Get alerts in your channels and act on them without leaving …" },
          { id: "notion", name: "Notion", verified: true, icon: <NotionIcon />, description: "Turn records into pages and keep project docs in sync both …" },
          { id: "linear", name: "Linear", verified: true, icon: <LinearIcon />, tile: "#5e6ad2", description: "Create issues from customer feedback and track them to re…" },
          { id: "figma", name: "Figma", verified: true, icon: <FigmaIcon />, description: "Preview designs inline and link frames to the work they belo…" },
          { id: "github", name: "GitHub", verified: true, icon: <GitHubIcon />, description: "Link pull requests and see deploy status next to every task." },
          { id: "hubspot", name: "HubSpot", verified: true, icon: <HubSpotIcon />, description: "Keep contacts, companies and deals matched across both t…" },
        ],
        more: { label: "Stripe, Zapier and 2 more", icons: [<StripeIcon key="s" />, <ZapierIcon key="z" />, <IntercomIcon key="i" />] },
      },
      {
        id: "google",
        title: "Google",
        items: [
          { id: "drive", name: "Google Drive", icon: <DriveIcon />, description: "Pick files from Drive and preview them without downloading." },
          { id: "gcal", name: "Google Calendar", icon: <CalendarIcon />, description: "See upcoming meetings with every contact in one timeline." },
          { id: "ga", name: "Google Analytics", icon: <Analytics />, description: "Attribute signups to the campaigns and pages that brought …" },
        ],
      },
      {
        id: "communication",
        title: "Communication",
        items: [
          { id: "zoom", name: "Zoom", icon: <Zoom />, tile: "#2d8cff", description: "Start meetings from any record and save the recording link." },
          { id: "discord", name: "Discord", icon: <DiscordIcon />, tile: "#5865f2", description: "Post updates to community channels when something ships." },
          { id: "intercom", name: "Intercom", icon: <IntercomIcon />, tile: "#1f8ded", description: "See conversations next to the customer and reply from one …" },
          { id: "calendly", name: "Calendly", icon: <Calendly />, tile: "#0a6cf5", description: "Log booked meetings and the answers people gave when b…" },
          { id: "typeform", name: "Typeform", icon: <span className="text-[8px]">Tf</span> },
          { id: "dropbox", name: "Dropbox", icon: <DropboxIcon /> },
        ],
      },
    ],
    onFilterChange: fn(),
    onConnectedChange: fn(),
    onSearchChange: fn(),
    onRequest: fn(),
    onShowMore: fn(),
  },
  argTypes: { nav: { control: false }, groups: { control: false }, footer: { control: false }, onToggle: { action: "toggle" } },
} satisfies Meta<typeof IntegrationsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/integrations-dark.mp4`). Typeform / Dropbox descriptions are cut off in the recording and left empty. */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { "New chat": "Nova conversa", Folders: "Pastas", Integrations: "Integrações" },
      sectionLabels: { g1: "Projetos" },
    },
    labels: { verified: "Verificada", filter: "Filtro", connect: (name) => `Ligar ${name}`, disconnect: (name) => `Desligar ${name}` },
  },
};

/** The app owns the filter, the search text and which integrations are connected. */
export const Controlled: Story = {
  render: (args) => {
    const [filter, setFilter] = useState("Connected");
    const [search, setSearch] = useState("");
    const [connected, setConnected] = useState<Record<string, boolean>>(() => Object.fromEntries(args.groups.flatMap((g) => g.items.map((i) => [i.id, !!i.connected]))));
    return (
      <IntegrationsScreen
        {...args}
        filter={filter}
        onFilterChange={setFilter}
        search={search}
        onSearchChange={setSearch}
        connected={connected}
        onConnectedChange={setConnected}
      />
    );
  },
};
