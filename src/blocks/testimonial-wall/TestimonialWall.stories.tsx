import type { Meta, StoryObj } from "@storybook/react-vite";
import { TestimonialWall, type TestimonialColumn } from "./TestimonialWall";

const columns: TestimonialColumn[] = [
  {
    id: "c1", direction: "up", speed: 14, initialY: 0,
    items: [
      { id: "lena", name: "Lena Hartmann", role: "Design Lead · Fieldnote", tone: "brown", rating: 5, quote: "We replaced three half-finished internal kits with it in a sprint. Our product finally looks like one product." },
      { id: "mara", name: "Mara Lindqvist", role: "Product Designer · Kitewise", tone: "navy", rating: 5, quote: "Copy, paste, ship. Then actually read the code and learn something." },
      { id: "camille", name: "Camille Roux", role: "Design Engineer · Sundial", tone: "teal", rating: 5, quote: "It feels like it was built by people who care about the last 5%." },
    ],
  },
  {
    id: "c2", direction: "down", speed: 12, initialY: -116,
    items: [
      { id: "daniel", name: "Daniel Okafor", role: "Head of Design · Northpeak", tone: "green", quote: "Customer quote placeholder … second pass." /* placeholder: unreadable in recording (only the tail "second pass." is visible) */ },
      { id: "sofia", name: "Sofia Marino", role: "Product Manager · Brightloop", verified: true, tone: "purple", quote: "We shipped a new onboarding flow in two days. The dropzone and the command menu alone saved us a week of polish – the empty states and the little transitions were already better than what we had planned." },
      { id: "marcus", name: "Marcus Lee", role: "Accessibility Lead · Quillstack", verified: true, tone: "neutral", quote: "Accessible by default, without me having to argue for it in planning." },
    ],
  },
  {
    id: "c3", direction: "up", speed: 16, initialY: 70,
    items: [
      { id: "priya", name: "Priya Raman", role: "Frontend Engineer · Tidepool Health", tone: "navy", quote: "Customer quote placeholder text." /* placeholder: unreadable in recording (faded out) */ },
      { id: "noah", name: "Noah Fischer", role: "Tech Lead · Parcelwise", verified: true, tone: "brown", quote: "Every component is one file with no dependencies. Our bundle audit took five minutes." },
      { id: "elif", name: "Elif Demir", role: "Brand Designer · Harbor Studio", rating: 5, tone: "neutral", quote: "Finally a library that doesn't look like every other AI-generated dashboard." },
    ],
  },
];

const meta = {
  title: "Blocks/Testimonial Wall",
  component: TestimonialWall,
  tags: ["autodocs"],
  args: { eyebrow: "Testimonials", title: "Loved by product teams", columns, height: 500, pauseOnHover: true },
  argTypes: { columns: { control: false } },
} satisfies Meta<typeof TestimonialWall>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/blocks/testimonial-wall-dark.mp4`). Photos are replaced by initials avatars; the quotes of
 * Daniel Okafor (only "second pass." readable) and Priya Raman (faded out) are generic placeholders.
 */
export const Overview: Story = {};

/** Taller wall. */
export const Tall: Story = { args: { height: 640 } };

/** Portuguese texts. */
export const Translated: Story = {
  args: {
    eyebrow: "Testemunhos",
    title: "Adorado por equipas de produto",
    labels: { verified: "Verificado", rating: (n) => `${n} em 5` },
  },
};
