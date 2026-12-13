import type { Meta, StoryObj } from "@storybook/react-vite";
import { Avatar, AvatarGroup, type AvatarProps } from "./Avatar";

/** Flat illustrated portraits stand in for the photos used in the recording. */
const portrait = (bg: string, hair: string, shirt: string, skin = "#e7b99b") =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${bg}"/>` +
      `<ellipse cx="32" cy="27" rx="15" ry="17" fill="${hair}"/><path d="M8 64c2-14 12-19 24-19s22 5 24 19z" fill="${shirt}"/>` +
      `<rect x="27" y="36" width="10" height="11" rx="4" fill="${skin}"/><ellipse cx="32" cy="29" rx="10.5" ry="12.5" fill="${skin}"/>` +
      `<path d="M21 26c1-9 7-12 12-12s10 3 10 11c-5 0-11-2-14-6-2 4-5 6-8 7z" fill="${hair}"/></svg>`,
  );

const mara = portrait("#8d8378", "#2a1d1a", "#a3162c");
const jonas = portrait("#a9c0dc", "#1d1a1b", "#2c3e5a", "#dcae90");

interface Member extends AvatarProps {
  meta: string;
}

const members: Member[] = [
  { name: "Mara Lindqvist", src: mara, tone: "rose", status: "online", meta: "Design lead" },
  { name: "Jonas Weber", src: jonas, tone: "purple", status: "away", meta: "Reviewing PR #482" },
  { name: "Priya Raman", tone: "brown", status: "busy", meta: "In a call until 15:30" },
  { name: "Christopher Montgomery III", tone: "navy", meta: "Joined yesterday" },
  { name: "Triage agent", kind: "agent", active: true, meta: "Writing the summary for 14 tickets" },
  { name: "Northwind", kind: "workspace", tone: "teal", meta: "Workspace · 24 members" },
];

const meta = {
  title: "Primitives/Avatar",
  component: Avatar,
  tags: ["autodocs"],
  args: { name: "Priya Raman", size: "md", kind: "person" },
  argTypes: {
    size: { control: "inline-radio", options: ["xs", "sm", "md", "lg"] },
    kind: { control: "inline-radio", options: ["person", "agent", "workspace"] },
    status: { control: "inline-radio", options: [undefined, "online", "away", "busy", "offline"] },
    tone: { control: "select", options: [undefined, "brown", "navy", "teal", "purple", "green", "neutral"] },
    icon: { control: false },
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/avatar-dark.mp4`). */
export const Overview: Story = {
  render: () => (
    <div
      style={{
        boxShadow: "0 0 0 0.5px rgba(255,255,255,0.1), 0 1px 2px rgba(0,0,0,0.4)",
        ["--avatar-ring" as string]: "#1c1c1e",
      }}
      className="w-[380px] max-w-full overflow-hidden rounded-[10px] bg-[#1c1c1e]"
    >
      <div className="flex h-12 items-center justify-between px-4 shadow-[inset_0_-0.5px_0_rgb(255_255_255/0.08)]">
        <span className="text-[13px] font-medium text-[#e8e8e9]">Release 4.2</span>
        <AvatarGroup
          total={9}
          max={4}
          aria-label="9 people on this release"
          avatars={[
            { name: "Mara Lindqvist", src: mara, tone: "rose" },
            { name: "Triage agent", kind: "agent" },
            { name: "Jonas Weber", src: jonas, tone: "purple" },
            { name: "Priya Raman", tone: "brown" },
          ]}
        />
      </div>
      <ul className="py-1.5">
        {members.map(({ meta: sub, ...avatar }) => (
          <li key={avatar.name} className="flex h-12 items-center gap-3 px-4">
            <Avatar {...avatar} />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium leading-4 text-[#e8e8e9]">{avatar.name}</p>
              <p className="mt-0.5 truncate text-[12px] leading-[15px] text-[#828283]">{sub}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  ),
};

export const Playground: Story = {};
export const Initials: Story = { args: { name: "Christopher Montgomery III", tone: "navy" } };
export const WithImage: Story = { args: { name: "Mara Lindqvist", src: mara } };
export const BrokenImage: Story = { args: { name: "Jonas Weber", src: "/missing.png" } };
export const Presence: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Avatar name="Mara Lindqvist" src={mara} status="online" />
      <Avatar name="Jonas Weber" src={jonas} status="away" />
      <Avatar name="Priya Raman" tone="brown" status="busy" />
      <Avatar name="Ada Park" status="offline" />
    </div>
  ),
};
export const Agent: Story = { args: { name: "Triage agent", kind: "agent", active: true } };
export const AgentIdle: Story = { args: { name: "Triage agent", kind: "agent", active: false } };
export const Workspace: Story = { args: { name: "Northwind", kind: "workspace", tone: "teal" } };
export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      {(["xs", "sm", "md", "lg"] as const).map((size) => (
        <Avatar key={size} name="Priya Raman" tone="brown" size={size} status="online" />
      ))}
    </div>
  ),
};
export const Group: Story = {
  render: () => (
    <AvatarGroup
      size="md"
      ringColor="var(--color-canvas)"
      max={3}
      avatars={[
        { name: "Mara Lindqvist", src: mara },
        { name: "Jonas Weber", src: jonas },
        { name: "Priya Raman", tone: "brown" },
        { name: "Christopher Montgomery III", tone: "navy" },
        { name: "Ada Park" },
      ]}
    />
  ),
};
