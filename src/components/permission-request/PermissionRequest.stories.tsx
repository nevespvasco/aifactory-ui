import { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileText, Rocket, User } from "lucide-react";
import { PermissionGrant, PermissionRequest, type PermissionRequestProps } from "./PermissionRequest";

const OpenAI = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
    {[0, 60, 120].map((r) => (
      <rect key={r} x="7.5" y="3" width="9" height="18" rx="4.5" transform={`rotate(${r} 12 12)`} />
    ))}
  </svg>
);
const Burst = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#e8805f" strokeWidth="1.6" strokeLinecap="round">
    {Array.from({ length: 12 }, (_, i) => (
      <path key={i} d="M12 3.5v5" transform={`rotate(${i * 30} 12 12)`} />
    ))}
  </svg>
);
const GitHub = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="text-fg">
    <path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.700-.200.7-.500v-1.7c-2.8.600-3.4-1.3-3.4-1.3-.5-1.1-1.1-1.4-1.1-1.4-.9-.600.1-.600.1-.600 1 .100 1.5 1 1.5 1 .9 1.5 2.4 1.1 3 .800.1-.700.4-1.1.700-1.3-2.2-.300-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.300-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.8v2.7c0 .3.2.600.7.500A10 10 0 0 0 12 2Z" />
  </svg>
);
const Gmail = () => (
  <svg viewBox="0 0 24 24">
    <path fill="#ea4335" d="M3 6.5 12 13l9-6.5V6a1 1 0 0 0-1-1h-.600L12 10.5 4.6 5H4a1 1 0 0 0-1 1Z" />
    <path fill="#c5c5c8" d="M3 6.5V18a1 1 0 0 0 1 1h2.5v-9.2Zm18 0V18a1 1 0 0 1-1 1h-2.5v-9.2Z" />
  </svg>
);

const pushArgs: PermissionRequestProps = {
  agent: { name: "Coder", icon: <OpenAI /> },
  action: "push to main",
  target: { icon: <GitHub />, label: "acme/web" },
  risk: "Risky",
  reason: "The fix for the flaky checkout test passed review and all 214 checks.",
  detailsTitle: "What will happen",
  details: [
    {
      id: "cart",
      icon: <FileText />,
      label: "src/checkout/cart.ts",
      meta: (
        <>
          <span className="text-[#5fc88a] light:text-[#1f8d47]">+12</span> <span className="text-[#ff8a7a] light:text-[#dd4425]">−4</span>
        </>
      ),
    },
    {
      id: "spec",
      icon: <FileText />,
      label: "tests/checkout.spec.ts",
      meta: (
        <>
          <span className="text-[#5fc88a] light:text-[#1f8d47]">+31</span> <span className="text-[#ff8a7a] light:text-[#dd4425]">−2</span>
        </>
      ),
    },
    { id: "deploy", icon: <Rocket />, label: "Deploys to production after the merge" },
  ],
  scopes: [
    { value: "once", label: "Just once", allowLabel: "Allow once", grantedLabel: "Allowed once", grantedMeta: "At 01:00 AM · it won't carry over" },
    { value: "hour", label: "1 hour", allowLabel: "Allow for 1 hour", grantedLabel: "Allowed for 1 hour", grantedMeta: "1 h left · until 11:30 AM", grantedProgress: 1 },
    { value: "always", label: "Always", allowLabel: "Always allow", grantedLabel: "Always allowed", grantedMeta: "Until you revoke it", grantedProgress: 1 },
  ],
  defaultScope: "once",
  resolvable: true,
  labels: { revoke: "Change" },
  onAllow: fn(),
  onDeny: fn(),
  onScopeChange: fn(),
};

const emailArgs: PermissionRequestProps = {
  agent: { name: "Sales agent", icon: <Burst /> },
  action: "send 40 emails",
  target: { icon: <Gmail />, label: "Gmail · to customers" },
  risk: "Risky",
  reason: "Follow-ups for everyone who started a trial last week and hasn't logged in since.",
  detailsTitle: "Recipients",
  detailsCount: 40,
  details: [
    { id: "a", icon: <User />, label: "anna.berg@northwind.com", meta: "Trial ends Fri" },
    { id: "b", icon: <User />, label: "j.chen@lumen.io", meta: "Trial ends Sat" },
    { id: "c", icon: <User />, label: "maria@acme-retail.co", meta: "Trial ends Sat" },
  ],
  detailsMore: "37 more",
  scopes: pushArgs.scopes,
  defaultScope: "once",
  onAllow: fn(),
  onDeny: fn(),
};

const meta = {
  title: "Agents/Permission Request",
  component: PermissionRequest,
  tags: ["autodocs"],
  args: pushArgs,
  argTypes: { agent: { control: false }, target: { control: false }, details: { control: false } },
} satisfies Meta<typeof PermissionRequest>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Plays the reference demo: "Just once" is selected, then "1 hour" is picked. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [scope, setScope] = useState(args.defaultScope ?? "once");
    const touched = useRef(false);
    useEffect(() => {
      const t = setTimeout(() => {
        if (!touched.current) setScope("hour");
      }, 1500);
      return () => clearTimeout(t);
    }, []);
    return (
      <div className="h-[358.5px]" onPointerDownCapture={() => (touched.current = true)} onKeyDownCapture={() => (touched.current = true)}>
        <PermissionRequest
          {...args}
          scope={scope}
          onScopeChange={(v) => {
            args.onScopeChange?.(v);
            setScope(v);
          }}
        />
      </div>
    );
  },
};

/** Mirrors the reference recording: allow for 1 hour, grant countdown, then a second request. */
export const Overview: Story = {
  render: () => {
    const [phase, setPhase] = useState<"first" | "granted" | "second">("first");
    const [remaining, setRemaining] = useState(1);
    const [scope, setScope] = useState("once");
    useEffect(() => {
      if (phase === "first") {
        const pick = setTimeout(() => setScope("hour"), 1100);
        const t = setTimeout(() => setPhase("granted"), 1400);
        return () => (clearTimeout(pick), clearTimeout(t));
      }
      if (phase === "granted") {
        const t = setInterval(() => setRemaining((r) => Math.max(0.6, r - 0.05)), 500);
        const n = setTimeout(() => setPhase("second"), 3600);
        return () => (clearInterval(t), clearTimeout(n));
      }
    }, [phase]);
    const min = Math.round(remaining * 50);
    return (
      <div className="flex flex-col w-full items-center gap-2.5 self-stretch pt-[60px]">
        {phase !== "first" && (
          <PermissionGrant
            title="Allowed for 1 hour"
            subject="push to main"
            meta={`${min} min left · until 12:32 PM`}
            progress={remaining}
            onRevoke={() => (setScope("once"), setPhase("first"))}
          />
        )}
        {phase === "first" && <PermissionRequest {...pushArgs} resolvable={false} scope={scope} onScopeChange={setScope} onAllow={() => setPhase("granted")} />}
        {phase === "second" && <PermissionRequest {...emailArgs} />}
      </div>
    );
  },
};

export const Email: Story = { args: emailArgs };

export const Granted: Story = {
  render: () => (
    <PermissionGrant
      title="Allowed for 1 hour"
      subject="push to main"
      meta="43 min left · until 12:32 PM"
      progress={0.83}
      onRevoke={fn()}
    />
  ),
};

/** The app owns the selected scope. */
export const Controlled: Story = {
  render: function ControlledStory(args) {
    const [scope, setScope] = useState("always");
    return (
      <PermissionRequest
        {...args}
        scope={scope}
        onScopeChange={(v) => {
          args.onScopeChange?.(v);
          setScope(v);
        }}
      />
    );
  },
};

/** Portuguese copy. */
export const Translated: Story = {
  args: {
    ...pushArgs,
    verb: "quer",
    action: "fazer push para main",
    risk: "Arriscado",
    reason: "A correção do teste instável do checkout passou na revisão e em todas as 214 verificações.",
    detailsTitle: "O que vai acontecer",
    scopes: [
      { value: "once", label: "Só uma vez", allowLabel: "Permitir uma vez" },
      { value: "hour", label: "1 hora", allowLabel: "Permitir por 1 hora" },
      { value: "always", label: "Sempre", allowLabel: "Permitir sempre" },
    ],
    denyLabel: "Recusar",
    labels: { grantDuration: "Duração da permissão", escKey: "Esc" },
  },
};
