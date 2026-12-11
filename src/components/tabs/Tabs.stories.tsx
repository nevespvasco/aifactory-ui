import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./Tabs";

const meta = {
  title: "Navigation/Tabs",
  component: Tabs,
  tags: ["autodocs"],
  args: { variant: "pill", defaultValue: "all", onValueChange: fn() },
  argTypes: { variant: { control: "inline-radio", options: ["pill", "underline"] } },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Filter tabs with counts, as in the agent activity and inbox screens. */
export const Overview: Story = {
  render: (args) => (
    <Tabs {...args} className="w-[420px] max-w-full">
      <TabsList aria-label="Activity">
        <TabsTrigger value="all" count={24}>All</TabsTrigger>
        <TabsTrigger value="needs" count={3} hot>Needs you</TabsTrigger>
        <TabsTrigger value="done" count={21}>Done</TabsTrigger>
      </TabsList>
      <TabsContent value="all" className="mt-4 text-[14px] text-muted">24 runs in the last 7 days.</TabsContent>
      <TabsContent value="needs" className="mt-4 text-[14px] text-muted">3 runs are waiting for a decision.</TabsContent>
      <TabsContent value="done" className="mt-4 text-[14px] text-muted">21 runs finished.</TabsContent>
    </Tabs>
  ),
};

/** Underlined tabs with a 1px rule under the active one (analytics screen). */
export const Underline: Story = {
  args: { variant: "underline", defaultValue: "overview" },
  render: (args) => (
    <Tabs {...args} className="w-[420px] max-w-full">
      <TabsList aria-label="Analytics" className="border-b border-line">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="models">Models</TabsTrigger>
        <TabsTrigger value="tools">Tools</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="mt-4 text-[14px] text-muted">Overview of this period.</TabsContent>
      <TabsContent value="models" className="mt-4 text-[14px] text-muted">Usage by model.</TabsContent>
      <TabsContent value="tools" className="mt-4 text-[14px] text-muted">Usage by tool.</TabsContent>
    </Tabs>
  ),
};
