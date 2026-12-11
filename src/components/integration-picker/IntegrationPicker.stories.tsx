import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { IntegrationPicker, type Integration } from "./IntegrationPicker";

/** Simplified stand-ins for third-party brand marks. */
const Tile = ({ bg, children }: { bg: string; children: ReactNode }) => (
  <span className="grid place-items-center" style={{ background: bg }}>
    <svg viewBox="0 0 24 24" className="size-[62%]" aria-hidden>
      {children}
    </svg>
  </span>
);
const letter = (ch: string, fill = "#fff") => (
  <text x="12" y="18" textAnchor="middle" fontSize="18" fontWeight="800" fill={fill} fontFamily="Inter, sans-serif">
    {ch}
  </text>
);
const icons = {
  app: (
    <Tile bg="#000">
      <path d="M9 3h12v12h-6V9H9z M3 9h6v6h6v6H3z" fill="#fff" />
    </Tile>
  ),
  linear: (
    <Tile bg="#5e6ad2">
      <circle cx="12" cy="12" r="10" fill="#fff" />
      <path d="M2.5 14.5 9.5 21.5M2.3 10.5 13.5 21.7M3.6 6.6 17.4 20.4" stroke="#5e6ad2" strokeWidth="1.5" />
    </Tile>
  ),
  notion: (
    <Tile bg="#232325">
      <rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="#fff" strokeWidth="2" />
      <path d="M8.5 17V7l7 10V7" fill="none" stroke="#fff" strokeWidth="2.2" />
    </Tile>
  ),
  stripe: <Tile bg="#635bff">{letter("S")}</Tile>,
  figma: (
    <Tile bg="#262628">
      <circle cx="9" cy="5" r="3.4" fill="#f24e1e" />
      <circle cx="15" cy="5" r="3.4" fill="#ff7262" />
      <circle cx="9" cy="12" r="3.4" fill="#a259ff" />
      <circle cx="15" cy="12" r="3.4" fill="#1abcfe" />
      <circle cx="9" cy="19" r="3.4" fill="#0acf83" />
    </Tile>
  ),
  hubspot: (
    <Tile bg="#ff7a59">
      <circle cx="14" cy="14" r="4.2" fill="none" stroke="#fff" strokeWidth="2.4" />
      <path d="M14 9.8V5M10.8 11 5 6.5M11 17l-3.5 3.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </Tile>
  ),
  shopify: (
    <Tile bg="#95bf47">
      <path d="M5 8h14l-1.2 13H6.2z" fill="#fff" />
      <path d="M9 9V6.5a3 3 0 0 1 6 0V9" fill="none" stroke="#fff" strokeWidth="1.8" />
      {letter("s", "#95bf47")}
    </Tile>
  ),
  airtable: (
    <Tile bg="#262628">
      <path d="M12 3 2.5 6.8 12 10.6l9.5-3.8z" fill="#fcb400" />
      <path d="M13 12.4v9l8.5-3.6v-9z" fill="#18bfff" />
      <path d="M11 12.4 2.5 9v8.6L6 15.2z" fill="#f82b60" />
    </Tile>
  ),
  slack: (
    <Tile bg="#4a154b">
      <path d="M9 3v9M3 9h9M15 12v9M12 15h9" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
    </Tile>
  ),
  github: (
    <Tile bg="#24292f">
      <circle cx="12" cy="12" r="9" fill="#fff" />
      <path d="M9 21v-4c-3 1-4-1.5-4-1.5M15 21v-5c0-1 .5-2-1-3" stroke="#24292f" strokeWidth="1.6" fill="none" />
    </Tile>
  ),
  zendesk: <Tile bg="#03363d">{letter("Z")}</Tile>,
};

const mk = (id: keyof typeof icons, name: string, category: string, domain: string, description: string, features: string[], connected = false): Integration => ({
  id, name, category, domain, description, features, connected, icon: icons[id],
});

const integrations: Integration[] = [
  mk("linear", "Linear", "Project management", "linear.app", "Turn requests from chat into issues and keep their status in sync both ways.", ["Create issues from any message", "Two-way status sync", "Link issues to customers"], true),
  mk("notion", "Notion", "Docs & wiki", "notion.so", "Search your workspace and save answers as pages without leaving the conversation.", ["Search pages and databases", "Save replies as docs", "Keep permissions intact"], true),
  mk("stripe", "Stripe", "Payments", "stripe.com", "Look up customers, invoices and refunds while you answer billing questions.", ["Customer and invoice lookup", "Issue refunds with approval", "Revenue alerts"], true),
  mk("figma", "Figma", "Design", "figma.com", "Preview frames inline and turn feedback into comments on the right layer.", ["Inline frame previews", "Comment from chat", "Follow file updates"]),
  mk("hubspot", "HubSpot", "CRM", "hubspot.com", "Keep contacts and deals up to date from every customer conversation.", ["Log conversations to contacts", "Create and update deals", "Sync lifecycle stages"]),
  mk("shopify", "Shopify", "Commerce", "shopify.com", "Answer order questions with live data from your store.", ["Order and shipping lookup", "Edit orders with approval", "Product catalogue search"]),
  mk("airtable", "Airtable", "Databases", "airtable.com", "Read and update records in any base using plain language.", ["Query records", "Update fields", "Trigger automations"]),
  mk("slack", "Slack", "Messaging", "slack.com", "Bring agents into channels and get notified where your team already works.", ["Mention agents in channels", "Approval requests in DMs", "Daily digests"]),
  mk("github", "GitHub", "Code", "github.com", "Open pull requests, review diffs and link commits to requests.", ["Open and review PRs", "Link commits to issues", "Run checks"]),
  mk("zendesk", "Zendesk", "Support", "zendesk.com", "Draft replies and triage tickets with the full customer history.", ["Draft ticket replies", "Auto-triage by intent", "Macro suggestions"]),
];

const meta = {
  title: "Overlays/Integration Picker",
  component: IntegrationPicker,
  tags: ["autodocs"],
  args: {
    integrations,
    appName: "Acme",
    appIcon: icons.app,
    onSelect: fn(),
    onConnectedChange: fn(),
    onQueryChange: fn(),
    onConnectedIdsChange: fn(),
    onExplore: fn(),
    onBack: fn(),
  },
  argTypes: { appIcon: { control: false } },
} satisfies Meta<typeof IntegrationPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/integration-picker-dark.mp4`). */
export const Overview: Story = {};
export const AvailableSelected: Story = { args: { defaultSelectedId: "figma" } };

/** Selection, search text and connected ids owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [selectedId, setSelectedId] = useState("figma");
    const [query, setQuery] = useState("");
    const [connectedIds, setConnectedIds] = useState(["linear", "stripe"]);
    return (
      <IntegrationPicker
        {...args}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          args.onSelect?.(id);
        }}
        query={query}
        onQueryChange={(q) => {
          setQuery(q);
          args.onQueryChange?.(q);
        }}
        connectedIds={connectedIds}
        onConnectedIdsChange={(ids) => {
          setConnectedIds(ids);
          args.onConnectedIdsChange?.(ids);
        }}
      />
    );
  },
};

/** Every UI text replaced through `labels` and the text props. */
export const Translated: Story = {
  args: {
    scopeLabel: "Integrações",
    placeholder: "Pesquisar integrações",
    exploreLabel: "Explorar integração",
    labels: {
      back: "Voltar",
      noResults: "Nenhuma integração encontrada",
      connected: "Ligadas",
      available: "Disponíveis",
      statusConnected: "Ligada",
      statusNotConnected: "Não ligada",
      connect: (name) => `Ligar ${name}`,
      pairTitle: (app, name) => `${app} + ${name}`,
      connectedCount: (n, total) => `${n} de ${total} ligadas`,
      toMove: "para mover",
      toSwitch: "para alternar",
    },
  },
};
