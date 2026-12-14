import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ArrowRight, Check, Copy, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "./Button";

const meta = {
  title: "Primitives/Button",
  component: Button,
  tags: ["autodocs"],
  args: { children: "Save changes", variant: "primary", size: "md", onClick: fn() },
  argTypes: {
    variant: { control: "inline-radio", options: ["primary", "secondary", "ghost", "danger"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    leadingIcon: { control: false },
    trailingIcon: { control: false },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

const Title = ({ children }: { children: string }) => (
  <h4 className="mt-[22px] mb-[10px] text-center text-[13px] leading-[1.42] font-normal text-[#8f8f8f] light:text-[#737373] first:mt-0">{children}</h4>
);
const Row = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-center gap-[10px]">{children}</div>
);

const MoreDots = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
    <path d="M6.25 12h.01M12 12h.01M17.75 12h.01" />
  </svg>
);

function useFlash(ms: number) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  return [on, () => setOn(true)] as const;
}

function Showcase({ animateOnMount = true }: { animateOnMount?: boolean }) {
  const [copied, copy] = useFlash(1600);
  const [iconCopied, iconCopy] = useFlash(1600);
  const [uploading, upload] = useFlash(1800);
  const a = { animateOnMount };
  return (
    <div className="mb-8 flex flex-col">
      <Title>Styles</Title>
      <Row>
        <Button {...a} variant="primary">Save changes</Button>
        <Button {...a} variant="secondary">Secondary</Button>
        <Button {...a} variant="ghost">Ghost</Button>
        <Button {...a} variant="danger" leadingIcon={<Trash2 />}>Delete</Button>
      </Row>
      <Title>Icons and sizes</Title>
      <Row>
        <Button {...a} size="sm" leadingIcon={<Plus />}>Add item</Button>
        <Button {...a} variant="primary" trailingIcon={<ArrowRight />}>Continue</Button>
        <Button {...a} variant="ghost" iconOnly aria-label="More options"><MoreDots /></Button>
        <Button {...a} size="lg">Large</Button>
      </Row>
      <Title>Feedback and states</Title>
      <Row>
        <Button {...a} leadingIcon={copied ? <Check /> : <Copy />} onClick={copy}>{copied ? "Copied" : "Copy link"}</Button>
        <Button {...a} iconOnly aria-label={iconCopied ? "Copied" : "Copy"} onClick={iconCopy}>
          {iconCopied ? <Check /> : <Copy />}
        </Button>
        <Button {...a} leadingIcon={<Upload />} loading={uploading} loadingLabel="Uploading…" onClick={upload}>
          Upload file
        </Button>
        <Button {...a} disabled>Disabled</Button>
      </Row>
    </div>
  );
}

/** Mirrors the reference: three titled rows (styles, icons and sizes, feedback and states), entrances on mount. */
export const Playground: Story = { render: () => <Showcase /> };

/** One button driven by the controls. */
export const Single: Story = {};

/** The showcase without `animateOnMount`: entrances play only when a label or icon changes. */
export const Overview: Story = { render: () => <Showcase animateOnMount={false} /> };

export const Loading: Story = { args: { loading: true, children: "Saving" } };
export const Disabled: Story = { args: { disabled: true } };
