import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { OnboardingTone } from "./OnboardingTone";

const meta = {
  title: "Screens/Onboarding Tone",
  component: OnboardingTone,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    backLabel: "Back",
    loggedInAs: "Logged in as",
    email: "alex@northwind.com",
    logOutLabel: "Log out",
    copyright: "© 2026 Lumen",
    footerLinks: ["Terms", "Privacy"],
    steps: 4,
    title: "How should your assistant sound?",
    subtitle: "Give it a name, a voice and someone to ask.",
    name: { label: "Name", value: "Northwind Assistant" },
    tone: { label: "Tone", value: "neutral", options: [{ value: "friendly", label: "Friendly" }, { value: "neutral", label: "Neutral" }, { value: "formal", label: "Formal" }] },
    length: { label: "Reply length", value: "balanced", options: [{ value: "short", label: "Short" }, { value: "balanced", label: "Balanced" }, { value: "detailed", label: "Detailed" }] },
    handover: { label: "Hand over to a person", hint: "When it can't answer for sure", checked: true, email: "support@northwind.com" },
    continueLabel: "Continue",
    preview: {
      testChatTitle: "Test chat",
      question: "Can I change my plan mid-month?",
      assistantName: "Northwind Assistant",
      answer: "Yes. You can change your plan at any time; the difference is prorated.",
      note: "Not sure? It hands over to",
      noteLink: "support@northwind.com",
    },
    onContinue: fn(),
    onBack: fn(),
    onLogOut: fn(),
    onFooterLink: fn(),
    onNameChange: fn(),
    onToneChange: fn(),
    onLengthChange: fn(),
    onHandoverCheckedChange: fn(),
    onHandoverEmailChange: fn(),
  },
  argTypes: { tone: { control: false }, length: { control: false }, preview: { control: false } },
} satisfies Meta<typeof OnboardingTone>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/onboarding-tone-dark.mp4`). */
export const Overview: Story = {};

/** Every text of the frame and the step in Portuguese. */
export const Translated: Story = {
  args: {
    backLabel: "Voltar",
    loggedInAs: "Sessão iniciada como",
    logOutLabel: "Terminar sessão",
    copyright: "© 2026 Lumen",
    footerLinks: [{ id: "terms", label: "Termos", href: "#termos" }, { id: "privacy", label: "Privacidade", href: "#privacidade" }],
    labels: { setupProgress: "Progresso da configuração" },
    title: "Como deve soar o seu assistente?",
    subtitle: "Dê-lhe um nome, uma voz e alguém a quem recorrer.",
    name: { label: "Nome", value: "Assistente Northwind" },
    tone: { label: "Tom", value: "neutral", options: [{ value: "friendly", label: "Amigável" }, { value: "neutral", label: "Neutro" }, { value: "formal", label: "Formal" }] },
    length: { label: "Tamanho das respostas", value: "balanced", options: [{ value: "short", label: "Curtas" }, { value: "balanced", label: "Equilibradas" }, { value: "detailed", label: "Detalhadas" }] },
    handover: { label: "Passar a uma pessoa", hint: "Quando não consegue responder com certeza", checked: true, email: "apoio@northwind.com" },
    continueLabel: "Continuar",
  },
};

/** The app owns the name, tone, reply length and hand-over settings. */
export const Controlled: Story = {
  render: (args) => {
    const [name, setName] = useState("Northwind Assistant");
    const [tone, setTone] = useState("formal");
    const [length, setLength] = useState("short");
    const [on, setOn] = useState(false);
    const [mail, setMail] = useState("support@northwind.com");
    return (
      <OnboardingTone
        {...args}
        nameValue={name}
        onNameChange={setName}
        toneValue={tone}
        onToneChange={setTone}
        lengthValue={length}
        onLengthChange={setLength}
        handoverChecked={on}
        onHandoverCheckedChange={setOn}
        handoverEmail={mail}
        onHandoverEmailChange={setMail}
      />
    );
  },
};
