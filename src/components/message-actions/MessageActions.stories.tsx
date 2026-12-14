import type { Meta, StoryObj } from "@storybook/react-vite";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { fn } from "storybook/test";
import { MessageActions, type MessageRating } from "./MessageActions";

const answer = "Version 2.4 adds shared workspaces, cuts sync time in half and fixes the export bug on Windows.";
const regenerated = "Shared workspaces arrive in 2.4, sync is twice as fast, and exports on Windows work again.";

const Regenerate = createContext<() => void>(() => undefined);

function Frame({ children }: { children: React.ReactNode }) {
  const [text, setText] = useState({ value: answer, id: 0, writing: false });
  const [leaving, setLeaving] = useState<{ value: string; id: number } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const regenerate = () => {
    timers.current.forEach(clearTimeout);
    setText((t) => ({ ...t, writing: true }));
    timers.current = [
      setTimeout(() => {
        setLeaving({ value: text.value, id: text.id });
        setText((t) => ({ value: regenerated, id: t.id + 1, writing: false }));
      }, 1000),
      setTimeout(() => setLeaving(null), 1300),
    ];
  };
  return (
    <div className="w-[400px] max-w-full self-center rounded-[10px] bg-surface px-4 pt-4 ring-card">
      <p className="ml-[55px] rounded-[8px] bg-white/4 px-2.5 py-1.5 text-[13px] leading-5 text-fg ring-inset-soft">
        Summarize the 2.4 release notes in one sentence.
      </p>
      <p className="mt-[13px] flex items-center gap-1.5 text-xs leading-[18px] text-muted">
        <span aria-hidden className="size-2 rounded-[2px] bg-claude" />
        Sonnet 5.5
      </p>
      <style href="ui-message-actions-story" precedence="default">
        {"@keyframes ui-message-actions-text-in{from{opacity:0;filter:blur(3px)}}@keyframes ui-message-actions-text-out{from{opacity:1;filter:blur(0px)}to{opacity:0;filter:blur(2px)}}@keyframes ui-message-actions-writing{50%{opacity:.5}}"}
      </style>
      <div className="mt-[3px] pb-3.5 text-[13px] leading-5 text-fg">
        <div className={`grid ${text.writing ? "animate-[ui-message-actions-writing_1s_ease-in-out_infinite]" : ""}`}>
          {leaving && (
            <p key={`out-${leaving.id}`} aria-hidden className="[grid-area:1/1] animate-[ui-message-actions-text-out_0.26s_ease_both]">
              {leaving.value}
            </p>
          )}
          <p key={text.id} className="[grid-area:1/1] animate-[ui-message-actions-text-in_0.42s_ease_backwards]">
            {text.value}
          </p>
        </div>
      </div>
      <div className="-mx-4 border-t border-fill">
        <Regenerate.Provider value={regenerate}>{children}</Regenerate.Provider>
      </div>
    </div>
  );
}

function Wired(args: React.ComponentProps<typeof MessageActions>) {
  const regenerate = useContext(Regenerate);
  return (
    <MessageActions
      {...args}
      onRegenerate={() => {
        args.onRegenerate?.();
        regenerate();
      }}
    />
  );
}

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
    onRatingChange: fn(),
    onFeedbackOpenChange: fn(),
  },
  parameters: { stage: false },
  decorators: [
    (Story) => (
      <div className="ui-stage" style={{ minHeight: 480, justifyContent: "flex-start", padding: "74px 24px 0" }}>
        <Frame>
          <Story />
        </Frame>
      </div>
    ),
  ],
  render: (args) => <Wired {...args} />,
} satisfies Meta<typeof MessageActions>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording's composition: a message card with the action row underneath. */
export const Overview: Story = { args: { demo: true } };

export const FeedbackOpen: Story = {
  args: { defaultRating: "down", defaultFeedbackOpen: true, defaultReasons: ["Too long"] },
};

export const Disabled: Story = { args: { disabled: true } };

/** Optional download action (off by default): `onDownload` adds it after read-aloud. */
export const WithDownload: Story = { args: { onDownload: fn(), downloadLabel: "Download" } };

/** The app owns the rating and whether the feedback form is open. */
export const Controlled: Story = {
  render: (args) => {
    const [rating, setRating] = useState<MessageRating>("down");
    const [open, setOpen] = useState(true);
    return <MessageActions {...args} rating={rating} onRatingChange={setRating} feedbackOpen={open} onFeedbackOpenChange={setOpen} />;
  },
};

/** Every UI text replaced through `labels` and the text props. */
export const Translated: Story = {
  args: {
    defaultRating: "down",
    defaultFeedbackOpen: true,
    feedbackTitle: "O que correu mal?",
    reasons: ["Pouco preciso", "Demasiado longo", "Não seguiu as instruções", "Outro"],
    sendLabel: "Enviar",
    thanksLabel: "Obrigado!",
    copiedLabel: "Copiado",
    labels: {
      toolbar: "Ações da mensagem",
      copy: "Copiar",
      regenerate: "Gerar de novo",
      goodResponse: "Boa resposta",
      badResponse: "Má resposta",
      readAloud: "Ler em voz alta",
      closeFeedback: "Fechar feedback",
    },
  },
};
