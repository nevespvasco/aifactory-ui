import type { Meta, StoryObj } from "@storybook/react-vite";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { fn } from "storybook/test";
import { MessageActions, type MessageRating } from "./MessageActions";

const answer = "Version 2.4 adds shared workspaces, cuts sync time in half and fixes the export bug on Windows.";
const regenerated = "Shared workspaces arrive in 2.4, with sync time cut in half and the Windows export bug fixed.";

const Regenerate = createContext<() => void>(() => undefined);

function Frame({ children }: { children: React.ReactNode }) {
  const [text, setText] = useState({ value: answer, id: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const regenerate = () => {
    clearTimeout(timer.current);
    setText((t) => ({ value: "Writing…", id: t.id + 1 }));
    timer.current = setTimeout(() => setText((t) => ({ value: regenerated, id: t.id + 1 })), 900);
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
      <p key={text.id} className="mt-[3px] pb-3.5 text-[13px] leading-5 text-fg animate-[ui-in_0.42s_ease_backwards] [--in-blur:3px] [--in-y:0px]">
        {text.value}
      </p>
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
  decorators: [(Story) => <Frame><Story /></Frame>],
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
