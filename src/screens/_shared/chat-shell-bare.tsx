/**
 * AssistantShell without the sidebar promo / progress cards (recordings whose sidebar ends after the chat list).
 * Reuses: _shared/chat-screens AssistantShell.
 */
import { AssistantShell, type AssistantShellProps } from "./chat-screens";

/** AssistantShell with an empty sidebar footer (promo and progress props are accepted but not rendered). */
export function BareAssistantShell(props: AssistantShellProps) {
  const noFooter = { sidebarFooter: null } as object;
  return <AssistantShell {...props} {...noFooter} />;
}
