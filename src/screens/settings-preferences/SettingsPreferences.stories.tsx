import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Globe, ImageIcon, Brain, Monitor, Sun, Moon } from "lucide-react";
import { ClaudeIcon, GeminiIcon, OpenAIIcon } from "@/components/autonomy-dial/brandIcons";
import { SettingsPreferences } from "./SettingsPreferences";

const meta = {
  title: "Screens/Settings Preferences",
  component: SettingsPreferences,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    userName: "Alex Morgan",
    title: "Preferences",
    description: "Make the assistant work the way you do.",
    modelsTitle: "Models",
    defaultModel: {
      label: "Default model",
      hint: "Picked whenever you start a new chat",
      value: "sonnet",
      options: [
        { value: "sonnet", label: "Claude Sonnet 5.5", icon: <ClaudeIcon /> },
        { value: "opus", label: "Claude Opus 5.5", icon: <ClaudeIcon /> },
        { value: "gemini", label: "Gemini 3 Pro", icon: <GeminiIcon /> },
      ],
    },
    auto: {
      title: "Get more out of your plan with Auto",
      description: "It picks the right model for each message, so quick questions don't use up your credits.",
      action: "Switch to Auto",
    },
    imageModel: { label: "Image model", hint: "Used when you ask for a picture", value: "gpt-image", options: [{ value: "gpt-image", label: "GPT Image 2", icon: <OpenAIIcon /> }] },
    language: { label: "Language", hint: "For menus and the assistant's answers", value: "en", options: [{ value: "en", label: "English", icon: <span aria-hidden>🇬🇧</span> }] },
    appearance: {
      label: "Appearance",
      hint: "System follows your device",
      value: "system",
      options: [
        { value: "system", label: "System", icon: <Monitor /> },
        { value: "light", label: "Light", icon: <Sun /> },
        { value: "dark", label: "Dark", icon: <Moon /> },
      ],
    },
    appActions: { label: "Find app actions on its own", badge: "Beta", hint: "The chat can use connected apps without you tagging them first", checked: false },
    toolsTitle: "Chat tools",
    toolsDescription: "Extra tools for your own chats. Agents bring their own.",
    tools: [
      { id: "web", title: "Web search", description: "Looks things up when it needs fresh facts", icon: <Globe />, checked: true },
      { id: "image", title: "Image generation", description: "Draws pictures when you ask for one", icon: <ImageIcon />, checked: true },
      { id: "memory", title: "Memory", description: "Remembers things you tell it across chats", icon: <Brain />, checked: false },
    ],
    instructionsTitle: "Custom instructions",
    instructionsDescription: "Added to every message you send, so you don't have to repeat yourself.",
    onAutoClick: fn(),
    onModelChange: fn(),
    onImageModelChange: fn(),
    onLanguageChange: fn(),
    onAppearanceChange: fn(),
    onAppActionsChange: fn(),
    onCheckedToolsChange: fn(),
    onToolToggle: fn(),
  },
  argTypes: { defaultModel: { control: false }, imageModel: { control: false }, language: { control: false }, appearance: { control: false }, tools: { control: false } },
} satisfies Meta<typeof SettingsPreferences>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/settings-preferences-dark.mp4`). */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { profile: "Perfil", preferences: "Preferências", notifications: "Notificações", privacy: "Privacidade", general: "Geral", members: "Membros", models: "Modelos", security: "Segurança", billing: "Faturação" },
      sectionLabels: { personal: "Pessoal", workspace: "Espaço de trabalho" },
    },
    onBack: fn(),
  },
};

/** The app owns every selection, the app actions switch and the ticked tools. */
export const Controlled: Story = {
  render: (args) => {
    const [model, setModel] = useState("opus");
    const [image, setImage] = useState("gpt-image");
    const [lang, setLang] = useState("en");
    const [look, setLook] = useState("dark");
    const [actions, setActions] = useState(true);
    const [tools, setTools] = useState(["memory"]);
    return (
      <SettingsPreferences
        {...args}
        modelValue={model}
        onModelChange={setModel}
        imageModelValue={image}
        onImageModelChange={setImage}
        languageValue={lang}
        onLanguageChange={setLang}
        appearanceValue={look}
        onAppearanceChange={setLook}
        appActionsChecked={actions}
        onAppActionsChange={setActions}
        checkedTools={tools}
        onCheckedToolsChange={setTools}
      />
    );
  },
};
