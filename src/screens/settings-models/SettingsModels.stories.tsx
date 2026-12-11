import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Sparkles, Users } from "lucide-react";
import { ClaudeIcon, GeminiIcon, OpenAIIcon } from "@/components/autonomy-dial/brandIcons";
import { SettingsModels } from "./SettingsModels";

const meta = {
  title: "Screens/Settings Models",
  component: SettingsModels,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    userName: "Alex Morgan",
    title: "Models",
    description: "Choose the models people in your workspace can use.",
    defaultsTitle: "Defaults",
    chatModel: {
      label: "Chat model",
      hint: "Every new chat starts with it. People can pick their own in their preferences.",
      value: "auto",
      options: [
        { value: "auto", label: "Auto", icon: <Sparkles /> },
        { value: "gemini", label: "Gemini 3 Pro", icon: <GeminiIcon /> },
        { value: "opus", label: "Claude Opus 5.5", icon: <ClaudeIcon /> },
      ],
    },
    auto: {
      title: "How Auto works",
      description: "Auto picks the model and how long it thinks for each message – the strongest one for hard questions, a fast one for quick replies.",
      points: ["The best answer for what it costs", "Only models you've turned on, hosted in the EU first"],
      activeId: "gemini",
      carousel: [
        { id: "gpt6", label: "GPT-6", icon: <OpenAIIcon /> },
        { id: "gpt6mini", label: "GPT-6 mini", icon: <OpenAIIcon /> },
        { id: "gemini", label: "Gemini 3 Pro", icon: <GeminiIcon /> },
        { id: "opus", label: "Claude Opus 5.5", icon: <ClaudeIcon /> },
        { id: "sonnet", label: "Claude Sonnet 5.5", icon: <ClaudeIcon /> },
      ],
    },
    imageModel: { label: "Image model", hint: "Used when someone asks for a picture", value: "gpt-image", options: [{ value: "gpt-image", label: "GPT Image 2", icon: <OpenAIIcon /> }] },
    filters: [
      { value: "all", label: "All" },
      { value: "chat", label: "Chat" },
      { value: "image", label: "Image" },
      { value: "custom", label: "Custom" },
    ],
    searchPlaceholder: "Search models...",
    customModel: "Custom model",
    accessOptions: [
      { value: "everyone", label: "Everyone", icon: <Users /> },
      { value: "admins", label: "Admins", icon: <Users /> },
    ],
    onLabel: "on",
    regions: [
      {
        id: "eu",
        title: "Hosted in the EU",
        note: "Zero data retention, data stays in Frankfurt",
        // EU flag: ring of 12 stars on blue (read from the recording)
        flag: (<svg viewBox="0 0 22 16" width="22" height="16" fill="#f5c518" aria-hidden><circle cx="11.00" cy="3.40" r="0.9" /><circle cx="13.30" cy="4.02" r="0.9" /><circle cx="14.98" cy="5.70" r="0.9" /><circle cx="15.60" cy="8.00" r="0.9" /><circle cx="14.98" cy="10.30" r="0.9" /><circle cx="13.30" cy="11.98" r="0.9" /><circle cx="11.00" cy="12.60" r="0.9" /><circle cx="8.70" cy="11.98" r="0.9" /><circle cx="7.02" cy="10.30" r="0.9" /><circle cx="6.40" cy="8.00" r="0.9" /><circle cx="7.02" cy="5.70" r="0.9" /><circle cx="8.70" cy="4.02" r="0.9" /></svg>),
        providers: [
          {
            id: "anthropic",
            name: "Anthropic",
            icon: <ClaudeIcon />,
            rows: ["Claude Opus 5.5", "Claude Sonnet 5.5", "Claude Haiku 5.5"].map((n) => ({ id: n, name: n, hint: "Hosted by Anthropic in the EU", access: "everyone", on: true })),
          },
        ],
      },
    ],
    onCustomModel: fn(),
    onChatModelChange: fn(),
    onImageModelChange: fn(),
    onFilterChange: fn(),
    onQueryChange: fn(),
    onEnabledChange: fn(),
    onAccessChange: fn(),
    onOpenProvidersChange: fn(),
    onModelToggle: fn(),
    onModelAccessChange: fn(),
    onProviderToggle: fn(),
  },
  argTypes: { chatModel: { control: false }, auto: { control: false }, imageModel: { control: false }, filters: { control: false }, accessOptions: { control: false }, regions: { control: false } },
} satisfies Meta<typeof SettingsModels>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/settings-models-dark.mp4`). */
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

/** Portuguese label for the fixed text of the page. */
export const Translated: Story = {
  args: { labels: { modelType: "Tipo de modelo" } },
};

/** The app owns the defaults, the filter, the search text, every model switch and access, and the card state. */
export const Controlled: Story = {
  render: (args) => {
    const [chat, setChat] = useState("opus");
    const [image, setImage] = useState("gpt-image");
    const [filter, setFilter] = useState("chat");
    const [query, setQuery] = useState("");
    const [enabled, setEnabled] = useState<Record<string, boolean>>({ "Claude Haiku 5.5": false });
    const [access, setAccess] = useState<Record<string, string>>({});
    const [open, setOpen] = useState<Record<string, boolean>>({});
    return (
      <SettingsModels
        {...args}
        chatModelValue={chat}
        onChatModelChange={setChat}
        imageModelValue={image}
        onImageModelChange={setImage}
        filter={filter}
        onFilterChange={setFilter}
        query={query}
        onQueryChange={setQuery}
        enabled={enabled}
        onEnabledChange={setEnabled}
        access={access}
        onAccessChange={setAccess}
        openProviders={open}
        onOpenProvidersChange={setOpen}
      />
    );
  },
};
