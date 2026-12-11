import { createContext, useContext, type ReactNode } from "react";

/** App-wide defaults for every screen below the provider. */
export interface ScreenLayoutValue {
  /** Render screens at real size filling their parent (`fluid`) instead of the fixed 1526x952 zoomed stage. */
  fluid?: boolean;
}

const ScreenLayoutContext = createContext<ScreenLayoutValue>({});

/**
 * Turns every screen below it `fluid` at once (a screen's own `shell.fluid` still wins):
 * `<ScreenLayoutProvider fluid><AgentInboxScreen .../></ScreenLayoutProvider>`.
 */
export function ScreenLayoutProvider({ fluid, children }: ScreenLayoutValue & { children?: ReactNode }) {
  return <ScreenLayoutContext.Provider value={{ fluid }}>{children}</ScreenLayoutContext.Provider>;
}

/** Layout defaults set by the nearest `ScreenLayoutProvider`. */
export function useScreenLayout(): ScreenLayoutValue {
  return useContext(ScreenLayoutContext);
}
