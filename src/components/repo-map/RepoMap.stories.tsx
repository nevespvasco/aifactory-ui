import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RepoMap, type RepoMapAgent, type RepoMapDirectory, type RepoMapEvent } from "./RepoMap";

const agents: RepoMapAgent[] = [
  { id: "auth", name: "Auth agent", color: "#9b5de5", glyph: [0, 2, 4, 6, 8] },
  { id: "ui", name: "UI agent", color: "#22a3db", glyph: [1, 3, 4, 5, 6, 8] },
  { id: "test", name: "Test agent", color: "#5cc98b", glyph: [0, 2, 3, 4, 5, 7] },
];

const directories: RepoMapDirectory[] = [
  {
    name: "src/app",
    rect: [0, 0, 46.9, 50.3],
    files: [
      { id: "app/layout", name: "layout.tsx", lines: 140, rect: [0, 0, 39.1, 38.9] },
      { id: "app/page", name: "page.tsx", lines: 220, rect: [0, 38.9, 39.1, 61.1] },
      { id: "app/login/page", name: "page.tsx", lines: 180, rect: [39.1, 0, 19.7, 100] },
      { id: "app/settings/page", name: "page.tsx", lines: 260, rect: [58.8, 0, 41.2, 68] },
      { id: "app/route", name: "route.ts", lines: 120, rect: [58.8, 68, 41.2, 32] },
    ],
  },
  {
    name: "src/components",
    rect: [0, 50.3, 46.9, 49.7],
    files: [
      { id: "c/login", name: "LoginForm.tsx", lines: 210, rect: [0, 0, 40.5, 58.3], changed: { agent: "ui", added: 36, removed: 14 } },
      { id: "c/header", name: "Header.tsx", lines: 150, rect: [0, 58.3, 40.5, 41.7] },
      { id: "c/sidebar", name: "Sidebar.tsx", lines: 190, rect: [40.5, 0, 21.3, 100] },
      { id: "c/avatar", name: "Avatar.tsx", lines: 60, rect: [61.8, 0, 13.3, 76.2] },
      { id: "c/dialog", name: "Dialog.tsx", lines: 170, rect: [75.1, 0, 24.9, 76.2] },
      { id: "c/toast", name: "Toast.tsx", lines: 90, rect: [61.8, 76.2, 38.2, 23.8] },
    ],
  },
  {
    name: "src/lib",
    rect: [46.9, 0, 28.4, 100],
    files: [
      { id: "lib/auth", name: "auth.ts", lines: 320, rect: [0, 0, 57, 50.4] },
      { id: "lib/session", name: "session.ts", lines: 240, rect: [57, 0, 43, 50.4] },
      { id: "lib/api", name: "api.ts", lines: 280, rect: [0, 50.4, 50.6, 49.6] },
      { id: "lib/db", name: "db.ts", lines: 160, rect: [50.6, 50.4, 49.4, 29.4] },
      { id: "lib/utils", name: "utils.ts", lines: 110, rect: [50.6, 79.8, 49.4, 20.2] },
    ],
  },
  {
    name: "tests",
    rect: [75.3, 0, 24.7, 57.6],
    files: [
      { id: "t/auth", name: "auth.test.ts", lines: 230, rect: [0, 0, 69.4, 60.5] },
      { id: "t/session", name: "session.test.ts", lines: 150, rect: [0, 60.5, 69.4, 39.5] },
      { id: "t/api", name: "api.test.ts", lines: 90, rect: [69.4, 0, 30.6, 100] },
    ],
  },
  {
    name: "docs",
    rect: [75.3, 57.6, 13.4, 42.4],
    files: [
      { id: "d/auth", name: "auth.md", lines: 130, rect: [0, 0, 100, 59.5] },
      { id: "d/setup", name: "setup.md", lines: 90, rect: [0, 59.5, 100, 40.5] },
    ],
  },
  {
    name: "/",
    rect: [88.7, 57.6, 11.3, 42.4],
    files: [
      { id: "r/package", name: "package.json", lines: 70, rect: [0, 0, 100, 38.6] },
      { id: "r/readme", name: "README.md", lines: 110, rect: [0, 38.6, 100, 61.4] },
    ],
  },
];

const events: RepoMapEvent[] = [
  { type: "edit", at: 0, agent: "auth", file: "lib/auth", duration: 1600, added: 64, removed: 12 },
  { type: "edit", at: 0, agent: "ui", file: "app/login/page", duration: 1600, added: 19, removed: 7 },
  { type: "park", at: 0, agent: "test", file: "lib/auth" },
  { type: "edit", at: 1600, assignedAt: 0, agent: "test", file: "t/auth", duration: 1600, added: 58, removed: 3 },
  { type: "edit", at: 1600, agent: "auth", file: "lib/api", duration: 1500, added: 28, removed: 6 },
  { type: "edit", at: 1600, agent: "ui", file: "c/toast", duration: 1400, added: 12, removed: 4 },
  {
    type: "conflict",
    at: 3100,
    agents: ["auth", "ui"],
    file: "lib/session",
    duration: 1500,
    resolvedBy: "ui",
    added: 49,
    removed: 12,
  },
  { type: "edit", at: 3200, agent: "test", file: "t/session", duration: 1400, added: 44, removed: 0 },
  { type: "edit", at: 4600, agent: "auth", file: "app/route", duration: 2200, added: 21, removed: 5 },
  { type: "edit", at: 4600, agent: "ui", file: "c/header", duration: 2200, added: 17, removed: 9 },
  { type: "edit", at: 4600, agent: "test", file: "t/api", duration: 2200, added: 33, removed: 2 },
];

const meta = {
  title: "Agents/Repo Map",
  component: RepoMap,
  tags: ["autodocs"],
  args: {
    repo: "acme/web",
    branch: "feat/token-refresh",
    agents,
    directories,
    events,
    totalFiles: 23,
    autoPlay: true,
    loop: false,
    onFileSelect: fn(),
  },
  argTypes: {
    agents: { control: false },
    directories: { control: false },
    events: { control: false },
    changedLabel: { control: false },
    conflictLabel: { control: false },
    time: { control: { type: "range", min: 0, max: 7000, step: 50 } },
  },
} satisfies Meta<typeof RepoMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/repo-map-dark.mp4`). */
export const Overview: Story = {};

/** Timeline paused mid-conflict: two agents on `session.ts`. */
export const Conflict: Story = { args: { autoPlay: false, time: 3800 } };

/** Every edit landed. */
export const Finished: Story = { args: { autoPlay: false, time: 7000 } };

/** Before any agent starts. */
export const Untouched: Story = { args: { autoPlay: false, events: [], directories: directories.map((d) => ({ ...d, files: d.files.map(({ changed: _c, ...f }) => f) })) } };

/** Plays forever. */
export const Looping: Story = { args: { loop: true } };

/** The app owns the timeline position through a scrubber. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: function ControlledStory(args) {
    const [time, setTime] = useState(3800);
    return (
      <div className="flex flex-col gap-3">
        <RepoMap {...args} time={time} />
        <input type="range" min={0} max={7000} step={50} value={time} onChange={(e) => setTime(Number(e.target.value))} aria-label="Timeline" />
      </div>
    );
  },
};

/** Portuguese copy. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    time: 7000,
    agents: agents.map((a, i) => ({ ...a, name: ["Agente de autenticação", "Agente de UI", "Agente de testes"][i] ?? a.name })),
    changedLabel: (_c, total) => `de ${total} ficheiros alterados`,
    conflictLabel: (n) => `${n} ${n === 1 ? "conflito" : "conflitos"}`,
    conflictText: "Conflito",
    labels: {
      agents: "Agentes",
      fileMap: (repo) => `Mapa de ficheiros de ${repo}`,
      lines: (n) => <>{n} linhas</>,
      fileDescription: (file, lines) => `${file}, ${lines} linhas`,
      changedDescription: (file, added, removed, agent) => `${file}, +${added} -${removed} por ${agent}`,
      editingDescription: (file, agent) => `${file}, a ser editado por ${agent}`,
      conflictDescription: (file, text) => `${file}, ${text}`,
    },
  },
};
