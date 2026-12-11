import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import {
  ChartColumn, CircleDollarSign, Code, Database, FileText, LayoutGrid, MessageSquare, Pencil, Star, SquareKanban,
  CalendarDays, Users, Zap,
} from "lucide-react";
import {
  FigmaIcon, GitHubIcon, HubSpotIcon, LinearIcon, NotionIcon, SlackIcon, StripeIcon,
} from "@/components/autonomy-dial/brandIcons";
import { DiscordIcon, ZapierIcon } from "@/illustrations/_parts/logos";
import { AppDirectory, type AppCategory, type AppEntry } from "./AppDirectory";

const categories: AppCategory[] = [
  { id: "essentials", label: "Essentials", icon: <Star />, count: 8 },
  { id: "all", label: "All apps", icon: <LayoutGrid />, count: 22 },
  { id: "analytics", label: "Analytics", icon: <ChartColumn />, count: 2 },
  { id: "automation", label: "Automation", icon: <Zap />, count: 2 },
  { id: "billing", label: "Billing", icon: <CircleDollarSign />, count: 2 },
  { id: "communication", label: "Communication", icon: <MessageSquare />, count: 4 },
  { id: "crm", label: "CRM", icon: <Users />, count: 2 },
  { id: "design", label: "Design", icon: <Pencil />, count: 1 },
  { id: "development", label: "Development", icon: <Code />, count: 2 },
  { id: "docs", label: "Docs", icon: <FileText />, count: 2 },
  { id: "product", label: "Product", icon: <SquareKanban />, count: 3 },
  { id: "scheduling", label: "Scheduling", icon: <CalendarDays />, count: 3 },
  { id: "storage", label: "Storage", icon: <Database />, count: 3 },
];

const app = (id: string, name: string, description: string, icon: React.ReactNode, cats: string[], extra: Partial<AppEntry> = {}): AppEntry => ({
  id, name, by: `By ${name}`, description, icon, verified: true, categories: ["essentials", ...cats], ...extra,
});

const apps: AppEntry[] = [
  app("slack", "Slack", "Get alerts in your channels and act on them without leaving the…", <SlackIcon />, ["communication"], { connected: true }),
  app("notion", "Notion", "Turn records into pages and keep project docs in sync both ways.", <NotionIcon />, ["docs"]),
  app("linear", "Linear", "Create issues from customer feedback and track them to release.", <LinearIcon />, ["product"], { tileClassName: "bg-[#5e6ad2] [&>svg]:size-9" }),
  app("figma", "Figma", "Preview designs inline and link frames to the work they belong to.", <FigmaIcon />, ["design"]),
  app("github", "GitHub", "Link pull requests and see deploy status next to every task.", <GitHubIcon />, ["development"]),
  app("stripe", "Stripe", "Sync customers, invoices and subscriptions in real time.", <StripeIcon />, ["billing"], { tileClassName: "bg-[#635bff] [&>svg]:size-9" }),
  app("zapier", "Zapier", "Connect 6,000 apps with no-code workflows and triggers.", <ZapierIcon />, ["automation"], { tileClassName: "bg-[#ff4a00] [&>svg]:size-9" }),
  app("hubspot", "HubSpot", "Keep contacts, companies and deals matched across both tools.", <HubSpotIcon />, ["crm"]),
];

const meta = {
  title: "Blocks/App Directory",
  component: AppDirectory,
  tags: ["autodocs"],
  args: {
    title: "Integrations",
    description: "Connect the tools your team already works in.",
    learnMore: { label: "Learn more", href: "#" },
    status: "1 connected",
    categories,
    apps,
    discover: { title: "Discover more", caption: "+14 apps", icons: [<DiscordIcon key="d" />, <SlackIcon key="s" />, <NotionIcon key="n" />], action: "View all" },
    onConnectedChange: fn(),
    onCategoryChange: fn(),
    onQueryChange: fn(),
    onConnectedIdsChange: fn(),
    onFilter: fn(),
    onDiscover: fn(),
  },
  argTypes: { categories: { control: false }, apps: { control: false }, discover: { control: false } },
} satisfies Meta<typeof AppDirectory>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/app-directory-dark.mp4`). */
export const Overview: Story = {};

/** All apps category selected. */
export const AllApps: Story = { args: { defaultCategory: "all" } };

/** The app owns the category, the search text and the list of connected apps. */
export const Controlled: Story = {
  render: (args) => {
    const [category, setCategory] = useState("communication");
    const [query, setQuery] = useState("");
    const [connectedIds, setConnectedIds] = useState(["slack", "github"]);
    return (
      <AppDirectory
        {...args}
        category={category}
        onCategoryChange={setCategory}
        query={query}
        onQueryChange={setQuery}
        connectedIds={connectedIds}
        onConnectedIdsChange={setConnectedIds}
        status={`${connectedIds.length} connected`}
      />
    );
  },
};

/** Portuguese text; searching for something that does not exist shows the translated empty state. */
export const Translated: Story = {
  args: {
    title: "Integrações",
    description: "Liga as ferramentas em que a tua equipa já trabalha.",
    learnMore: { label: "Saber mais", href: "#" },
    status: "1 ligada",
    searchPlaceholder: "Pesquisar apps",
    connectLabels: { connect: "Ligar", connected: "Ligada" },
    discover: { title: "Descobre mais", caption: "+14 apps", icons: [<DiscordIcon key="d" />, <SlackIcon key="s" />, <NotionIcon key="n" />], action: "Ver todas" },
    defaultQuery: "xyz",
    labels: { categories: "Categorias", verified: "Verificada", filter: "Filtrar", noResults: (query) => `Nenhuma app corresponde a “${query}”.` },
  },
};
