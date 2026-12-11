import type { Meta, StoryObj } from "@storybook/react-vite";
import { LogoCluster } from "./LogoCluster";
import { BlocksMark, CalendarIcon, FigmaIcon, GitHubIcon, LinearIcon, NotionIcon, SpotifyIcon, StripeIcon, K } from "../_parts";

const px = (n: number) => n * K;
const satellites = [
  { label: "Notion", icon: <NotionIcon />, size: px(60), orbit: px(107), angle: -93 },
  { label: "Spotify", icon: <SpotifyIcon />, size: px(52), orbit: px(112), angle: -25 },
  { label: "Stripe", icon: <StripeIcon />, size: px(78), orbit: px(102), angle: 6 },
  { label: "Calendar", icon: <CalendarIcon />, size: px(66), orbit: px(107), angle: 72 },
  { label: "Linear", icon: <LinearIcon />, size: px(48), orbit: px(100), angle: 150 },
  { label: "GitHub", icon: <GitHubIcon />, size: px(16), orbit: px(116), angle: 168 },
  { label: "Figma", icon: <FigmaIcon />, size: px(78), orbit: px(99), angle: 195 },
];

const meta = {
  title: "Illustrations/Logo Cluster",
  component: LogoCluster,
  tags: ["autodocs"],
  args: { hub: <BlocksMark />, satellites, period: 55 },
  argTypes: { period: { control: { type: "range", min: 0, max: 120, step: 5 } } },
} satisfies Meta<typeof LogoCluster>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Frozen: Story = { args: { period: 0 } };
export const Fast: Story = { args: { period: 12 } };
