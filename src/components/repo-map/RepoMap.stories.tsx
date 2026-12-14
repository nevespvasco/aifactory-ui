import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RepoMap, type RepoMapAgent, type RepoMapDirectory, type RepoMapEvent } from "./RepoMap";

const agents: RepoMapAgent[] = [
  { id: "auth", name: "Auth agent", color: "rgb(166 81 240 / 0.85)", glyph: [0, 2, 4, 6, 8] },
  { id: "ui", name: "UI agent", color: "rgb(20 179 240 / 0.85)", glyph: [1, 3, 4, 5, 6, 8] },
  { id: "test", name: "Test agent", color: "rgb(95 200 138 / 0.9)", glyph: [0, 2, 3, 4, 5, 7] },
];

const directories: RepoMapDirectory[] = [
  {
    name: "src/app",
    rect: [0, 0, 46.79, 50.89],
    files: [
      { id: "app/layout", name: "layout.tsx", lines: 140, rect: [0, 0, 39.06, 38.7] },
      { id: "app/page", name: "page.tsx", lines: 220, rect: [0, 38.7, 39.06, 60.96] },
      { id: "app/login/page", name: "page.tsx", path: "src/app/login/page.tsx", lines: 180, rect: [39.06, 0, 19.6, 100] },
      { id: "app/settings/page", name: "page.tsx", path: "src/app/settings/page.tsx", lines: 260, rect: [58.66, 0, 41.34, 68.15] },
      { id: "app/route", name: "route.ts", path: "src/app/api/auth/route.ts", lines: 120, rect: [58.66, 68.15, 41.34, 31.51] },
    ],
  },
  {
    name: "src/components",
    rect: [0, 50.89, 46.79, 49.11],
    files: [
      { id: "c/login", name: "LoginForm.tsx", lines: 210, rect: [0, 0, 40.43, 58.57], changed: { agent: "ui", added: 36, removed: 14 } },
      { id: "c/header", name: "Header.tsx", lines: 150, rect: [0, 58.21, 40.43, 41.79] },
      { id: "c/sidebar", name: "Sidebar.tsx", lines: 190, rect: [40.43, 0, 21.28, 100] },
      { id: "c/button", name: "Button.tsx", lines: 90, rect: [61.7, 0, 13.22, 76.43] },
      { id: "c/dialog", name: "Dialog.tsx", lines: 170, rect: [74.92, 0, 24.92, 76.43] },
      { id: "c/toast", name: "Toast.tsx", lines: 80, rect: [61.7, 76.43, 38.15, 23.57] },
    ],
  },
  {
    name: "src/lib",
    rect: [46.79, 0, 28.7, 100],
    files: [
      { id: "lib/auth", name: "auth.ts", lines: 320, rect: [0, 0, 57.14, 50.48] },
      { id: "lib/session", name: "session.ts", lines: 240, rect: [57.14, 0, 42.86, 50.48] },
      { id: "lib/api", name: "api.ts", lines: 280, rect: [0, 50.48, 50.88, 49.52] },
      { id: "lib/db", name: "db.ts", lines: 160, rect: [50.88, 50.48, 49.12, 29.42] },
      { id: "lib/utils", name: "utils.ts", lines: 110, rect: [50.88, 79.74, 49.12, 20.26] },
    ],
  },
  {
    name: "tests",
    rect: [75.42, 0, 24.58, 57.89],
    files: [
      { id: "t/auth", name: "auth.test.ts", lines: 230, rect: [0, 0, 69.12, 60.47] },
      { id: "t/session", name: "session.test.ts", lines: 150, rect: [0, 60.47, 69.12, 39.53] },
      { id: "t/login", name: "login.spec.ts", lines: 170, rect: [69.12, 0, 30.88, 100] },
    ],
  },
  {
    name: "docs",
    rect: [75.42, 57.89, 13.48, 42.11],
    files: [
      { id: "d/auth", name: "auth.md", lines: 130, rect: [0, 0, 100, 59.23] },
      { id: "d/setup", name: "setup.md", lines: 90, rect: [0, 59.23, 100, 40.77] },
    ],
  },
  {
    name: "/",
    rect: [88.97, 57.89, 11.03, 42.11],
    files: [
      { id: "r/package", name: "package.json", lines: 70, rect: [0, 0, 100, 39.06] },
      { id: "r/readme", name: "README.md", lines: 110, rect: [0, 39.06, 100, 60.94] },
    ],
  },
];

const events: RepoMapEvent[] = [
  { type: "edit", at: 0, agent: "auth", file: "lib/auth", duration: 1500, added: 64, removed: 12 },
  { type: "edit", at: 0, agent: "ui", file: "app/login/page", duration: 1500, added: 19, removed: 7 },
  { type: "park", at: 0, agent: "test", file: "lib/auth" },
  { type: "edit", at: 1500, agent: "auth", file: "lib/api", duration: 1500, added: 28, removed: 6 },
  { type: "edit", at: 1500, agent: "ui", file: "c/toast", duration: 1500, added: 12, removed: 4 },
  { type: "edit", at: 1500, assignedAt: 0, agent: "test", file: "t/auth", duration: 1500, added: 58, removed: 3 },
  {
    type: "conflict",
    at: 3000,
    agents: ["auth", "ui"],
    file: "lib/session",
    duration: 1500,
    resolvedBy: "ui",
    added: 49,
    removed: 12,
  },
  { type: "edit", at: 3000, agent: "test", file: "t/session", duration: 1400, added: 44, removed: 0 },
  { type: "edit", at: 4500, agent: "auth", file: "app/route", duration: 2200, added: 21, removed: 5 },
  { type: "edit", at: 4500, agent: "ui", file: "c/header", duration: 2200, added: 17, removed: 9 },
  { type: "edit", at: 4500, agent: "test", file: "t/login", duration: 2200, added: 33, removed: 2 },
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
    onSelectedAgentChange: fn(),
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

/** Clicking a legend button highlights that agent's files and dims the rest. */
export const AgentHighlighted: Story = { args: { defaultSelectedAgent: "ui" } };

/** Timeline paused mid-conflict: two agents on `session.ts`. */
export const Conflict: Story = { args: { autoPlay: false, time: 3700 } };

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
    const [time, setTime] = useState(3700);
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
      lines: (n) => `${n} linhas`,
      fileDescription: (file, lines) => `${file}, ${lines} linhas`,
      changedDescription: (file, added, removed, agent, lines) => `${file}, ${lines} linhas, alterado por ${agent}, +${added} \u2212${removed}`,
      editingDescription: (file, agent, lines) => `${file}, ${lines} linhas, ${agent} a editar`,
      conflictDescription: (file, text, lines) => `${file}, ${lines} linhas, ${text}`,
      editingStatus: (agent, file) => `${agent} está a editar ${file}`,
    },
  },
};
