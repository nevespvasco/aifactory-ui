import type { Meta, StoryObj } from "@storybook/react-vite";
import { IntegrationGrid, type IntegrationGridItem } from "./IntegrationGrid";
import {
  AirtableIcon, AsanaIcon, CircleIcon, DiscordIcon, DriveIcon, DropboxIcon, FigmaIcon, FlowerMark, GitHubIcon, GmailIcon,
  HubSpotIcon, IntercomIcon, JiraIcon, LinearIcon, NotionIcon, SalesforceIcon, SegmentIcon, ShopifyIcon, SlackIcon, StripeIcon,
  TrelloIcon, WebflowIcon, ZapierIcon,
} from "../_parts";

const it = (label: string, icon: IntegrationGridItem["icon"], featured?: boolean): IntegrationGridItem => ({ label, icon, featured });
const rows: IntegrationGridItem[][] = [
  [it("Notion", <NotionIcon />), it("Stripe", <StripeIcon />), it("Figma", <FigmaIcon />), it("Linear", <LinearIcon />), it("HubSpot", <HubSpotIcon />), it("Dropbox", <DropboxIcon />), it("Jira", <JiraIcon />)],
  [it("Shopify", <ShopifyIcon />), it("Zapier", <ZapierIcon />), it("Airtable", <AirtableIcon />), it("Slack", <SlackIcon />), it("Hub", <FlowerMark />, true), it("GitHub", <GitHubIcon />), it("Google Drive", <DriveIcon />), it("Gmail", <GmailIcon />), it("Asana", <AsanaIcon />)],
  [it("Trello", <TrelloIcon />), it("Discord", <DiscordIcon />), it("Salesforce", <SalesforceIcon />), it("Segment", <SegmentIcon />), it("Intercom", <IntercomIcon />), it("Webflow", <WebflowIcon />), it("Circle", <CircleIcon />)],
];

const meta = {
  title: "Illustrations/Integration Grid",
  component: IntegrationGrid,
  tags: ["autodocs"],
  args: { rows, pulse: true },
  argTypes: { tileSize: { control: { type: "range", min: 40, max: 90, step: 1 } }, gap: { control: { type: "range", min: 0, max: 24, step: 1 } } },
} satisfies Meta<typeof IntegrationGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Compact: Story = { args: { tileSize: 48, gap: 6, rows: rows.map((r) => r.slice(1, -1)) } };
