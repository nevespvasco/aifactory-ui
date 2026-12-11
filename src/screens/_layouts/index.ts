/**
 * Shared screen layouts. Import from "@/screens/_layouts".
 *
 * Every layout renders its root at NATIVE size (1526x952) with CSS zoom 0.586 into the 894x558 stage, so
 * existing components keep their real sizes. Design in native px: native = recording CSS px / 0.586 = frame px * 0.853.
 *
 * - AppShell        sidebar (brand, search, nav sections, footer, profile) + content card (+ aside panel);
 *                   `flat` drops the card border and adds a top bar; `collapsed` gives an icon rail.
 *                   Used by: app-shell, app-shell-flat
 * - SettingsLayout  AppShell with settings sub-nav in the sidebar + centered column (title, description, body);
 *                   helpers SettingsSection / SettingsCard / SettingsRow.
 *                   Used by: settings-general
 * - OnboardingLayout AppShell + breadcrumb + left steps column + right step content + footer actions.
 *                   Used by: onboarding
 * - ChatLayout      collapsed rail + conversation (messages as children, ChatComposer docked) + right rail slot.
 *                   Used by: ai-chat-agents
 *
 * - shell.tsx      `ScreenShell` (the `shell` prop every screen frame accepts), `shellProps`, `translateNav`, `resolveLayoutShell`,
 *                   `ScreenBreadcrumb` / `ScreenCrumb` ({ id, label } crumbs).
 *
 * Later screens (settings-*, onboarding-*, ai-chat-*, agent-*): append your screen name to the lines above.
 */
export * from "./AppShell";
export * from "./SettingsLayout";
export * from "./OnboardingLayout";
export * from "./ChatLayout";
export * from "./shell";
export * from "./layout-context";
