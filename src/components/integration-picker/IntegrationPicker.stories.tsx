import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { IntegrationPicker, type Integration } from "./IntegrationPicker";

/** Simplified stand-ins for third-party brand glyphs; the picker paints the tile (`tile`). */
const glyph = (d: string, extra?: object) => (
  <svg viewBox="0 0 24 24" aria-hidden fill="currentColor" {...extra}>
    <path d={d} />
  </svg>
);
const icons = {
  app: glyph("M9 3h12v12h-6V9H9z M3 9h6v6h6v6H3z"),
  linear: glyph("M3 13.5a9.5 9.5 0 0 0 7.5 7.5zM2.6 10.3 13.7 21.4a9.5 9.5 0 0 0 2.4-.9L3.5 7.9a9.5 9.5 0 0 0-.9 2.4zM5 6.2l12.8 12.8a9.5 9.5 0 0 0 1.6-1.6L6.6 4.6A9.5 9.5 0 0 0 5 6.2zM8.6 3.4l12 12A9.500 9.500 0 0 0 12 2.5a9.500 9.500 0 0 0-3.400.9z"),
  notion: glyph("M4 4h16v16H4zM8.5 17V7l7 10V7", { fillRule: "evenodd" }),
  stripe: glyph("M13.5 8.2c0-.7.6-1 1.500-1 1.300 0 3 .4 4.300 1.100V4.500A11.300 11.300 0 0 0 15 3.800c-3.500 0-5.800 1.800-5.800 4.900 0 4.800 6.600 4 6.600 6.100 0 .8-.7 1.100-1.700 1.100-1.500 0-3.400-.6-4.900-1.400v3.900a12.500 12.500 0 0 0 4.900 1c3.600 0 6.100-1.800 6.100-4.900 0-5.200-6.700-4.300-6.700-6.300z"),
  hubspot: glyph("M14 5.500v3a4.500 4.500 0 1 1-3.200 1.800L7 7.500a2 2 0 1 1 .8-1.300l3.600 2.600a4.500 4.500 0 0 1 1.100-.8V5.500a1.800 1.800 0 1 1 1.500 0zM14.300 17a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z", { fillRule: "evenodd" }),
  shopify: glyph("M6 8h12l-1 12H7zM9 8V6.500a3 3 0 0 1 6 0V8H13.500V6.500a1.500 1.500 0 0 0-3 0V8z", { fillRule: "evenodd" }),
  figma: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="9" cy="5" r="3.400" fill="#f24e1e" />
      <circle cx="15" cy="5" r="3.400" fill="#ff7262" />
      <circle cx="9" cy="12" r="3.400" fill="#a259ff" />
      <circle cx="15" cy="12" r="3.400" fill="#1abcfe" />
      <circle cx="9" cy="19" r="3.400" fill="#0acf83" />
    </svg>
  ),
  airtable: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M12 3 2.500 6.800 12 10.600l9.500-3.800z" fill="#fcb400" />
      <path d="M13 12.400v9l8.500-3.600v-9z" fill="#18bfff" />
      <path d="M11 12.400 2.500 9v8.600L6 15.200z" fill="#f82b60" />
    </svg>
  ),
  webflow: glyph("M3 7.500l3 9 3-6 3 6 3-9h-2l-1 4-3-6-3 6-1-4z"),
  slack: glyph("M9 3v9M3 9h9M15 12v9M12 15h9", { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round" }),
  github: glyph("M12 3a9 9 0 0 0-2.800 17.500c.5.1.6-.2.6-.4v-1.600c-2.500.5-3-1.200-3-1.200-.4-1-1-1.300-1-1.300-.8-.6.1-.6.1-.6.9.1 1.400.9 1.400.9.8 1.400 2.100 1 2.600.8.1-.6.3-1 .6-1.200-2-.2-4.100-1-4.100-4.400 0-1 .4-1.800.9-2.400-.1-.2-.4-1.100.1-2.400 0 0 .8-.2 2.500.9a8.700 8.700 0 0 1 4.600 0c1.700-1.100 2.500-.9 2.500-.9.500 1.300.2 2.200.1 2.400.6.600.9 1.400.9 2.400 0 3.400-2.100 4.200-4.100 4.400.3.300.6.800.6 1.700v2.500c0 .2.200.5.600.4A9 9 0 0 0 12 3z"),
};
const tiles: Record<keyof typeof icons, string> = {
  app: "#000000",
  linear: "#5e6ad2",
  notion: "#2a2a2d",
  stripe: "#635bff",
  figma: "#2a2a2d",
  hubspot: "#ff7a59",
  shopify: "#95bf47",
  airtable: "#2a2a2d",
  webflow: "#4353ff",
  slack: "#4a154b",
  github: "#24292f",
};

const mk = (id: keyof typeof icons, name: string, category: string, description: string, features: string[], connected = false): Integration => ({
  id, name, category, domain: `${name.toLowerCase()}.${id === "notion" ? "so" : id === "linear" ? "app" : "com"}`, description, features, connected, icon: icons[id], tile: tiles[id],
});

const integrations: Integration[] = [
  mk("linear", "Linear", "Project management", "Turn requests from chat into issues and keep their status in sync both ways.", ["Create issues from any message", "Two-way status sync", "Link issues to customers"], true),
  mk("notion", "Notion", "Docs & wiki", "Search your workspace while you write and save answers as pages.", ["Search pages and databases", "Save answers as pages", "Keep docs in sync"], true),
  mk("stripe", "Stripe", "Payments", "See customers, invoices and subscriptions next to every conversation.", ["Customer and invoice lookup", "Subscription changes as events", "Revenue per account"], true),
  mk("figma", "Figma", "Design", "Preview frames where you talk about them and link designs to their tasks.", ["Live frame previews", "Comment threads in one place", "Link frames to tasks"]),
  mk("hubspot", "HubSpot", "CRM", "Keep contacts and deals current \u2013 notes and calls are logged for you.", ["Sync contacts and companies", "Log activity on deals", "Trigger workflows"]),
  mk("shopify", "Shopify", "Commerce", "Answer customer questions with the real order, product and stock in view.", ["Order and refund lookup", "Low-stock alerts", "Product catalog search"]),
  mk("airtable", "Airtable", "Databases", "Read and update any base \u2013 rows and fields stay linked to your projects.", ["Read and write records", "Watch views for changes", "Map fields to properties"]),
  mk("webflow", "Webflow", "Website", "Publish CMS items and collect form submissions right from your workspace.", ["Publish CMS items", "Collect form submissions", "Schedule site updates"]),
  mk("slack", "Slack", "Messaging", "Bring agents into channels and get notified where your team already works.", ["Mention agents in channels", "Approval requests in DMs", "Daily digests"]),
  mk("github", "GitHub", "Code", "Open pull requests, review diffs and link commits to requests.", ["Open and review PRs", "Link commits to issues", "Run checks"]),
];

const meta = {
  title: "Overlays/Integration Picker",
  component: IntegrationPicker,
  tags: ["autodocs"],
  args: {
    integrations,
    appName: "Acme",
    appIcon: icons.app,
    appTile: tiles.app,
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
      disconnect: (name) => `Desligar ${name}`,
      pairTitle: (app, name) => `${app} + ${name}`,
      connectedCount: (n, total) => `${n} de ${total} ligadas`,
      toMove: "para mover",
      toSwitch: "para alternar",
    },
  },
};
