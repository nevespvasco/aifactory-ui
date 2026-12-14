import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Clock, KeyRound } from "lucide-react";
import { IntegrationSettings } from "./IntegrationSettings";

/** Simplified shopping-bag glyph standing in for the store brand mark. */
const BagGlyph = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M5.2 7.4 15.6 5l3 2.2L20.4 21l-13 1.2L3.6 21z" fill="#7ab55c" />
    <path d="m15.6 5 3 2.2L20.4 21l-4.2.4z" fill="#5e8e3e" />
    <path
      d="M8.5 8V6.2a3 3 0 0 1 5.6-1.4"
      fill="none"
      stroke="#5e8e3e"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <text
      x="10.6"
      y="18.3"
      textAnchor="middle"
      fontSize="10"
      fontWeight="700"
      fontStyle="italic"
      fill="#1b1b1d"
      fontFamily="Georgia, serif"
    >
      S
    </text>
  </svg>
);

const meta = {
  title: "Forms/Integration Settings",
  component: IntegrationSettings,
  tags: ["autodocs"],
  args: {
    icon: <BagGlyph />,
    name: "Shopify store",
    badge: "128",
    description: "Connected on March 4, 2026 at 09:12",
    defaultEnabled: true,
    onEnabledChange: fn(),
    onFieldChange: fn(),
    onValuesChange: fn(),
    onAction: fn(),
    fields: [
      {
        kind: "action",
        id: "api-key",
        label: "API key",
        text: "Generate a new API key",
        icon: <KeyRound className="fill-current" />,
        result: "sk_live_15836d3bf983afd64e4442c67845b76b",
        resultHint: "Copy it now – it is shown in full only once.",
      },
      {
        kind: "text",
        id: "site",
        label: "Site address",
        prefix: "https://",
        placeholder: "yourstore.com",
        defaultValue: "lumen-studio.com",
        hint: "Your store's primary domain from Settings › Domains",
        validate: (v: string) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(v),
      },
      {
        kind: "select",
        id: "tz",
        label: "Time zone",
        defaultValue: "berlin",
        icon: <Clock />,
        searchPlaceholder: "Search time zones",
        options: [
          { value: "los-angeles", label: "(GMT −08:00) Los Angeles" },
          { value: "new-york", label: "(GMT −05:00) New York" },
          { value: "sao-paulo", label: "(GMT −03:00) São Paulo" },
          { value: "london", label: "(GMT +00:00) London" },
          { value: "berlin", label: "(GMT +01:00) Berlin" },
          { value: "amsterdam", label: "(GMT +01:00) Amsterdam" },
          { value: "warsaw", label: "(GMT +01:00) Warsaw" },
          { value: "athens", label: "(GMT +02:00) Athens" },
          { value: "dubai", label: "(GMT +04:00) Dubai" },
          { value: "mumbai", label: "(GMT +05:30) Mumbai" },
          { value: "singapore", label: "(GMT +08:00) Singapore" },
          { value: "tokyo", label: "(GMT +09:00) Tokyo" },
        ],
      },
    ],
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof IntegrationSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/integration-settings-dark.mp4`). */
export const Overview: Story = {};
export const Disabled: Story = { args: { defaultEnabled: false } };

/** The app owns the switch and the field values. */
export const Controlled: Story = {
  render: (args) => {
    const [enabled, setEnabled] = useState(true);
    const [values, setValues] = useState<Record<string, string>>({
      site: "lumen-studio.com",
      tz: "berlin",
    });
    return (
      <IntegrationSettings
        {...args}
        defaultEnabled={undefined}
        enabled={enabled}
        onEnabledChange={setEnabled}
        values={values}
        onValuesChange={setValues}
      />
    );
  },
};

/** Every UI text through `labels`; the field copy is data. */
export const Translated: Story = {
  args: {
    name: "Loja Shopify",
    description: "Ligada a 4 de março de 2026 às 09:12",
    labels: {
      enable: (name) => `Ativar ${name}`,
      settings: (name) => `Definições de ${name}`,
      valid: "Válido",
      invalid: "Inválido",
    },
    fields: [
      {
        kind: "action",
        id: "api-key",
        label: "Chave de API",
        text: "Gerar uma nova chave de API",
        icon: <KeyRound className="fill-current" />,
      },
      {
        kind: "text",
        id: "site",
        label: "Endereço do site",
        prefix: "https://",
        defaultValue: "lumen-studio",
        hint: "O domínio principal da sua loja",
        validate: (v: string) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(v),
      },
    ],
  },
};
