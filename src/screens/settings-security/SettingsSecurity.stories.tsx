import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Clock } from "lucide-react";
import { SettingsSecurity } from "./SettingsSecurity";

const meta = {
  title: "Screens/Settings Security",
  component: SettingsSecurity,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    userName: "Alex Morgan",
    title: "Security",
    description: "Decide who can sign in to your workspace and how.",
    domainsTitle: "Email domains",
    domainsDescription: "Verify the domains your team signs in with. Verified domains unlock joining by domain and single sign-on.",
    addDomain: "Add domain",
    verify: "Verify",
    domains: [
      { id: "com", domain: "acme.com", status: "verified", statusLabel: "Verified" },
      { id: "io", domain: "acme.io", status: "pending", statusLabel: "Pending", instruction: { before: "Add a TXT record", record: "workspace-verify=7f3a9c", after: "to the domain's DNS, then press Verify." } },
    ],
    joinByDomain: { label: "Join by domain", hint: "Anyone with a verified address joins as a member without an invite", checked: true },
    signInTitle: "Sign-in",
    sso: { label: "Require single sign-on (SAML)", hint: "Members at a verified domain sign in through your identity provider", checked: true },
    twoStep: { label: "Two-step verification", hint: "Everyone without SSO adds a code from an authenticator app", checked: false },
    // Only "30 days" is visible in the recording; no other options are shown.
    session: { label: "Session length", hint: "How long people stay signed in without activity", value: "30", icon: <Clock />, options: [{ value: "30", label: "30 days" }] },
    idpTitle: "Identity provider",
    idpDescription: "Copy these into Okta, Entra ID or Google Workspace, then paste the metadata URL they give you.",
    // Both URLs are truncated in the recording; only "https://app.workspace.ai/saml…" is readable (not completed).
    idpFields: [
      { id: "aud", label: "Audience URI", hint: "SP entity ID", value: "https://app.workspace.ai/saml…" },
      { id: "acs", label: "ACS URL", hint: "Assertion consumer service", value: "https://app.workspace.ai/saml…" },
    ],
    copyLabel: "Copy",
    onAddDomain: fn(),
    onVerify: fn(),
  },
  argTypes: { domains: { control: false }, session: { control: false }, idpFields: { control: false } },
} satisfies Meta<typeof SettingsSecurity>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/settings-security-dark.mp4`). */
export const Overview: Story = {};
