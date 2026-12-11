import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ClaudeIcon, DeepSeekIcon, GeminiIcon, MetaIcon, MistralIcon, OpenAIIcon, QwenIcon } from "../_parts/logos";
import { ModelMenu } from "./ModelMenu";

const models = [
  { id: "deepseek", name: "DeepSeek", icon: <DeepSeekIcon /> },
  { id: "gpt", name: "GPT", icon: <OpenAIIcon className="text-fg" /> },
  { id: "claude", name: "Claude Opus", icon: <ClaudeIcon /> },
  { id: "gemini", name: "Gemini", icon: <GeminiIcon /> },
  { id: "mistral", name: "Mistral Large", icon: <MistralIcon /> },
  { id: "qwen", name: "Qwen", icon: <QwenIcon /> },
  { id: "llama", name: "Llama", icon: <MetaIcon /> },
];

const meta = {
  title: "Illustrations/Model Menu",
  component: ModelMenu,
  tags: ["autodocs"],
  args: { heading: "Best models", models, sequence: ["gpt", "claude", "deepseek"], interval: 2200, autoPlay: true, onValueChange: fn() },
} satisfies Meta<typeof ModelMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/model-menu-dark.mp4`). */
export const Overview: Story = {};
export const Static: Story = { args: { autoPlay: false, defaultValue: "claude" } };
