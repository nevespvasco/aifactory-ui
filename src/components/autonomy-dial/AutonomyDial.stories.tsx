import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
import { fn } from "storybook/test";
import { AutonomyDial, type AutonomyAction, type AutonomyMode } from "./AutonomyDial";
import { DriveIcon, GmailIcon, HubSpotIcon, NotionIcon, StripeIcon } from "./brandIcons";

const SparkIcon = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden>
    <path d="M7 1.5c.5 3.3 2.2 5 5.5 5.5-3.3.5-5 2.2-5.5 5.5-.5-3.3-2.2-5-5.5-5.5 3.3-.5 5-2.2 5.5-5.5Z" />
    <circle cx="13" cy="13.2" r="1.3" />
  </svg>
);

const actions: AutonomyAction[] = [
  { id: "read", label: "Read files and docs", icon: <NotionIcon />, risk: "safe" },
  { id: "draft", label: "Draft emails", icon: <GmailIcon />, risk: "safe" },
  { id: "crm", label: "Update CRM records", icon: <HubSpotIcon />, risk: "risky" },
  { id: "send", label: "Send emails", icon: <GmailIcon />, risk: "risky" },
  { id: "delete", label: "Delete files", icon: <DriveIcon />, risk: "destructive" },
  { id: "spend", label: "Spend money", icon: <StripeIcon />, risk: "destructive" },
];

const meta = {
  title: "Agents/Autonomy Dial",
  component: AutonomyDial,
  tags: ["autodocs"],
  args: {
    title: "Sales agent",
    description: "What it may do without asking you",
    icon: <SparkIcon />,
    actions,
    defaultMode: "risky",
    defaultLockedIds: ["spend"],
    onModeChange: fn(),
    onLockedChange: fn(),
  },
  argTypes: {
    icon: { control: false },
    mode: { control: "inline-radio", options: [undefined, "ask", "risky", "auto"] },
    defaultMode: { control: "inline-radio", options: ["ask", "risky", "auto"] },
  },
} satisfies Meta<typeof AutonomyDial>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/components/autonomy-dial-dark.mp4`):
 * choose "Full auto" to move rows up, then lock "Delete files" to send it back. Any click or key press in the dial stops the demo.
 */
export const Overview: Story = {
  render: (args) => {
    const [mode, setMode] = useState<AutonomyMode>("risky");
    const demo = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => {
      demo.current = setTimeout(() => setMode("auto"), 2000);
      return () => clearTimeout(demo.current);
    }, []);
    const stop = () => clearTimeout(demo.current);
    return (
      <AutonomyDial
        {...args}
        mode={mode}
        onPointerDownCapture={stop}
        onKeyDownCapture={stop}
        onModeChange={(m) => {
          stop();
          setMode(m);
          args.onModeChange?.(m);
        }}
      />
    );
  },
};

export const FullAuto: Story = { args: { defaultMode: "auto" } };
export const FullAutoWithLocks: Story = { args: { defaultMode: "auto", defaultLockedIds: ["spend", "delete"] } };
export const AlwaysAsk: Story = { args: { defaultMode: "ask" } };
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the level and the locked ids. */
export const Controlled: Story = {
  render: (args) => {
    const [mode, setMode] = useState<AutonomyMode>("auto");
    const [lockedIds, setLockedIds] = useState<string[]>(["delete"]);
    return <AutonomyDial {...args} mode={mode} onModeChange={setMode} lockedIds={lockedIds} onLockedChange={setLockedIds} />;
  },
};

/** Every UI text replaced through `labels`, `modes` and the heading props. */
export const Translated: Story = {
  args: {
    title: "Agente de vendas",
    description: "O que pode fazer sem lhe perguntar",
    modes: [
      { value: "ask", label: "Perguntar sempre" },
      { value: "risky", label: "Se arriscado" },
      { value: "auto", label: "Automático" },
    ],
    autoLabel: "Age sozinho",
    askLabel: "Pergunta primeiro",
    labels: {
      autonomyLevel: "Nível de autonomia",
      hint: { ask: "Nada acontece sem o seu OK", risky: "As ações seguras correm, as arriscadas esperam por si", auto: "Tudo corre, exceto o que bloqueou" },
      summary: (mode, auto, ask) => `${mode}: ${auto} sozinhas, ${ask} perguntam primeiro`,
      emptyAuto: "Cada ação espera por si",
      emptyAsk: "Nada espera por si",
      risk: { risky: "Arriscado", destructive: "Destrutivo" },
      row: (action, risk, group, locked) => `${action}${risk ? `, ${risk.toLowerCase()}` : ""}: ${group.toLowerCase()}${locked ? ", bloqueado" : ""}`,
      unlock: (action) => `Desbloquear ${action}`,
      lock: (action) => `Perguntar sempre antes de: ${action}`,
      lockedTitle: "Bloqueado: pergunta sempre primeiro",
      lockTitle: "Bloquear para perguntar sempre",
    },
  },
};
