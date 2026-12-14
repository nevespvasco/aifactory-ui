import { createContext, useContext, type ReactNode } from "react";

/** App-wide defaults for every screen below the provider. */
export interface ScreenLayoutValue {
  /** Render screens at real size filling their parent (`fluid`) instead of the fixed 1526x952 zoomed stage. */
  fluid?: boolean;
  /** Drag handles on the sidebar and detail panel of `AgentApp`, `AgentFrame` and `ProductApp` (a screen's own `resizable` still wins). Off by default. */
  resizable?: boolean;
}

const ScreenLayoutContext = createContext<ScreenLayoutValue>({});

/**
 * Turns every screen below it `fluid` and/or `resizable` at once (a screen's own `shell.fluid` still wins):
 * `<ScreenLayoutProvider fluid><AgentInboxScreen .../></ScreenLayoutProvider>`.
 */
export function ScreenLayoutProvider({ fluid, resizable, children }: ScreenLayoutValue & { children?: ReactNode }) {
  return <ScreenLayoutContext.Provider value={{ fluid, resizable }}>{children}</ScreenLayoutContext.Provider>;
}

/** Layout defaults set by the nearest `ScreenLayoutProvider`. */
export function useScreenLayout(): ScreenLayoutValue {
  return useContext(ScreenLayoutContext);
}
