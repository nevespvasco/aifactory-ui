/**
 * Screen: revenue analytics chat. Collapsed rail + centred thread (the RevenueChat block, scaled 1.1x to the screen
 * column) with the composer docked below. Reuses: blocks/revenue-chat (RevenueChat), _shared/chat-screens (CenterChat).
 */
import { RevenueChat, type ChatItem } from "@/blocks/revenue-chat";
import type { ChatComposerProps } from "@/components/chat-composer";
import type { AppShellProps } from "../_layouts";
import { CenterChat } from "../_shared/chat-screens";
import { THREAD_ZOOM } from "../_shared/chat-thread";

export interface AiChatRevenueProps {
  shell: Omit<AppShellProps, "children">;
  composer: ChatComposerProps;
  /** Thread (see RevenueChat). */
  items: ChatItem[];
  /** Plays the thread timeline. */
  autoPlay?: boolean;
  onAsk?: (q: string) => void;
  onChartAsk?: (label: string) => void;
}

/** Revenue chat screen. */
export function AiChatRevenue({ shell, composer, items, autoPlay = true, onAsk, onChartAsk }: AiChatRevenueProps) {
  return (
    <CenterChat shell={shell} composer={composer} width={805}>
      <div className="h-full min-h-0" style={{ zoom: THREAD_ZOOM }}>
        <RevenueChat items={items} autoPlay={autoPlay} onAsk={onAsk} onChartAsk={onChartAsk} className="!h-full !w-full rounded-none border-0 bg-transparent" />
      </div>
    </CenterChat>
  );
}
