import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { BillingSchedule, type BillingOption, type BillingProduct } from "./BillingSchedule";

const durationOptions: BillingOption[] = [
  { value: "milestone", label: "Milestone" },
  { value: "1m", label: "1 month" },
  { value: "3m", label: "3 months" },
  { value: "6m", label: "6 months" },
  { value: "12m", label: "12 months" },
];
const repeatOptions: BillingOption[] = [
  { value: "once", label: "Once", unit: "once" },
  { value: "monthly", label: "Monthly", unit: "month" },
  { value: "quarterly", label: "Quarterly", unit: "quarter" },
  { value: "yearly", label: "Yearly", unit: "year" },
];
const timingOptions: BillingOption[] = [
  { value: "advance", label: "Billed in advance" },
  { value: "arrears", label: "Billed in arrears" },
];
const products: BillingProduct[] = [
  { id: "setup", name: "Set-up fee", price: 4999, repeats: "once", timing: "advance" },
];
const catalog: BillingProduct[] = [
  { id: "setup", name: "Set-up fee", price: 4999, repeats: "once", timing: "advance" },
  { id: "platform", name: "Platform licence", price: 1200, repeats: "monthly", timing: "advance" },
  { id: "support", name: "Premium support", price: 350, repeats: "monthly", timing: "advance" },
  { id: "seats", name: "Extra seats (10)", price: 240, repeats: "monthly", timing: "advance" },
  { id: "workshop", name: "Onboarding workshop", price: 1500, repeats: "once", timing: "advance" },
];

const meta = {
  title: "Forms/Billing Schedule",
  component: BillingSchedule,
  tags: ["autodocs"],
  args: {
    title: "Create a billing schedule",
    phaseName: "Build-out phase",
    startDate: "2026-01-01",
    duration: "milestone",
    durationOptions,
    repeatOptions,
    timingOptions,
    products,
    catalog,
    newDiscount: 10,
    newMinimum: 10000,
    currency: "USD",
    disabled: false,
    onStartDateChange: fn(),
    onDurationChange: fn(),
    onProductChange: fn(),
    demo: true,
    onRemoveProduct: fn(),
    onPriceChange: fn(),
    onPhaseNameChange: fn(),
    onAddProduct: fn(),
    onAddDiscount: fn(),
    onAddMinimum: fn(),
  },
} satisfies Meta<typeof BillingSchedule>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/billing-schedule-dark.mp4`); controls are live. */
export const Overview: Story = {
  render: function Render(args) {
    const [startDate, setStartDate] = useState(args.startDate);
    const [duration, setDuration] = useState(args.duration);
    const [items, setItems] = useState(args.products);
    return (
      <BillingSchedule
        {...args}
        startDate={startDate}
        duration={duration}
        products={items}
        onStartDateChange={(d) => { setStartDate(d); args.onStartDateChange?.(d); }}
        onDurationChange={(d) => { setDuration(d); args.onDurationChange?.(d); }}
        onAddProduct={(p) => {
          if (p) setItems((list) => [...list, { ...p, id: `${p.id}-${Date.now().toString(36)}` }]);
          args.onAddProduct?.(p);
        }}
        onRemoveProduct={(id, p) => {
          setItems((list) => list.filter((x) => x.id !== id));
          args.onRemoveProduct?.(id, p);
        }}
        onPriceChange={(id, price, p) => {
          setItems((list) => list.map((x) => (x.id === id ? { ...x, price } : x)));
          args.onPriceChange?.(id, price, p);
        }}
        onProductChange={(id, patch) => {
          setItems((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
          args.onProductChange?.(id, patch);
        }}
      />
    );
  },
};

export const MultipleProducts: Story = {
  args: {
    duration: "12m",
    onRemoveProduct: fn(),
    products: [
      ...products,
      { id: "platform", name: "Platform licence", price: 1200, repeats: "monthly", timing: "advance" },
      { id: "support", name: "Priority support", price: 300, repeats: "monthly", timing: "arrears" },
    ],
    firstInvoice: 6199,
    phaseTotal: 22999,
  },
};

export const Disabled: Story = { args: { disabled: true } };

/** Every UI text through `labels`, dates and money through `locale`. The Overview story is already the controlled setup. */
export const Translated: Story = {
  args: {
    title: "Criar um calendário de faturação",
    phaseName: "Fase de arranque",
    startDate: "2026-01-01",
    locale: "pt-PT",
    startDateLabel: "Data de início",
    durationLabel: "Duração",
    durationOptions: [
      { value: "milestone", label: "Marco" },
      { value: "1m", label: "1 mês" },
      { value: "12m", label: "12 meses" },
    ],
    repeatOptions: [
      { value: "once", label: "Uma vez", unit: "vez" },
      { value: "monthly", label: "Mensal", unit: "mês" },
    ],
    timingOptions: [
      { value: "advance", label: "Faturado antecipadamente" },
      { value: "arrears", label: "Faturado no fim" },
    ],
    onRemoveProduct: fn(),
    labels: {
      phaseName: "Nome da fase",
      billingLines: "Linhas de faturação",
      priceOf: (product) => `Preço de ${product}`,
      noProducts: "Ainda sem produtos – adicione um abaixo",
      to: "até",
      name: "Nome",
      repeats: "Repete",
      price: "Preço",
      repeatsOf: (product, option) => `${product} repete: ${option}`,
      timingOf: (product, option) => `${product} faturado: ${option}`,
      removeProduct: (product) => `Remover ${product}`,
      addProduct: "Adicionar produto",
      addDiscount: "Adicionar desconto",
      addMinimum: "Adicionar mínimo",
      firstInvoice: "Primeira fatura",
      phaseTotal: "Total da fase",
      chooseStartDate: "Escolher a data de início",
      previousMonth: "Mês anterior",
      nextMonth: "Mês seguinte",
      weekdays: ["Se", "Te", "Qu", "Qu", "Se", "Sá", "Do"],
      discount: "Desconto",
      discountScope: "Toda a fase",
      discountPercent: "Percentagem de desconto",
      off: "de desconto",
      removeDiscount: "Remover desconto",
      minimum: "Compromisso mínimo",
      minimumScope: "Por fase",
      minimumAmount: "Valor mínimo",
      minimumWord: "mínimo",
      removeMinimum: "Remover mínimo",
      minimumApplies: "Aplica-se o mínimo",
      catalogDetail: (price, repeats) => `${price} · ${repeats}`,
    },
  },
};
