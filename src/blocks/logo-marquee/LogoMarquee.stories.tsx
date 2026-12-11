import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  AirbnbIcon, FigmaIcon, GitHubIcon, LinearIcon, NotionIcon, SlackIcon, StripeIcon, VercelIcon,
} from "@/components/autonomy-dial/brandIcons";
import { ShopifyIcon, SpotifyIcon } from "@/illustrations/_parts/logos";
import { LogoMarquee, type MarqueeRow } from "./LogoMarquee";

const rows: MarqueeRow[] = [
  {
    direction: "left",
    duration: 60,
    logos: [
      { name: "Notion", icon: <NotionIcon /> },
      { name: "Figma", icon: <FigmaIcon /> },
      { name: "GitHub", icon: <GitHubIcon /> },
      { name: "Spotify", icon: <SpotifyIcon /> },
      { name: "Vercel", icon: <VercelIcon /> },
    ],
  },
  {
    direction: "right",
    duration: 60,
    offset: -40,
    logos: [
      { name: "Slack", icon: <SlackIcon /> },
      { name: "Shopify", icon: <ShopifyIcon /> },
      { name: "Airbnb", icon: <AirbnbIcon /> },
      { name: "Linear", icon: <LinearIcon /> },
      { name: "Stripe", icon: <StripeIcon /> },
    ],
  },
];

const meta = {
  title: "Blocks/Logo Marquee",
  component: LogoMarquee,
  tags: ["autodocs"],
  args: { eyebrow: "Trusted by teams at", rows, pauseOnHover: true, width: 812 },
  argTypes: { rows: { control: false } },
} satisfies Meta<typeof LogoMarquee>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/logo-marquee-dark.mp4`): two rows drifting in opposite directions. */
export const Overview: Story = {};

/** Single row, faster. */
export const SingleRow: Story = { args: { rows: [{ ...rows[0]!, duration: 24 }] } };
