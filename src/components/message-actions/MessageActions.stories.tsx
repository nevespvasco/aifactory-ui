import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { MessageActions } from "./MessageActions";

const answer = "Version 2.4 adds shared workspaces, cuts sync time in half and fixes the export bug on Windows.";

const meta = {
  title: "AI/Message Actions",
  component: MessageActions,
  tags: ["autodocs"],
  args: {
    copyText: answer,
    feedbackTitle: "What went wrong?",
    reasons: ["Not accurate", "Too long", "Didn't follow instructions", "Other"],
    onCopy: fn(),
    onRegenerate: fn(),
    onRate: fn(),
    onReadAloud: fn(),
    onFeedback: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-[400px] self-center rounded-xl border border-line bg-surface shadow-card">
        <div className="px-4 pt-4">
          <p className="ml-[55px] rounded-[10px] border border-line bg-raised px-[10px] py-[5px] text-[13px] leading-5 text-fg">
            Summarize the 2.4 release notes in one sentence.
          </p>
          <p className="mt-[13px] flex items-center gap-[7px] text-xs leading-[18px] text-muted">
            <span aria-hidden className="size-[7px] rounded-[2px] bg-claude" />
            Sonnet 5.5
          </p>
          <p className="mt-[3px] pb-[14px] text-[13px] leading-5 text-fg">{answer}</p>
        </div>
        <div className="border-t border-line">
          <Story />
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof MessageActions>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording's composition: a message card with the action row underneath. */
export const Overview: Story = {};

export const FeedbackOpen: Story = {
  args: { defaultRating: "down", defaultFeedbackOpen: true, defaultReasons: ["Too long"] },
};

export const Disabled: Story = { args: { disabled: true } };

/** Optional download action (off by default): `onDownload` adds it after read-aloud. */
export const WithDownload: Story = { args: { onDownload: fn(), downloadLabel: "Download" } };
