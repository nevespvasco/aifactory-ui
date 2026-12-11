import type { Meta, StoryObj } from "@storybook/react-vite";
import { ProjectFlow, type ProjectFlowData } from "./ProjectFlow";

// Copy as read from the recording. The "Updated…" note on the right is cut off by a fade, so only its first word is real.
// placeholder: not shown in recording (stand-in avatars/marks, and the "Updated…" note beyond its first word).
const data: ProjectFlowData = {
  client: { label: "Client:", name: "Unify", meta: "Onboarded: 25 Jun" },
  task: { title: "Task: Web Design", assignedLabel: "Assigned to", assignees: ["gold", "indigo"], badge: "Tech-Stack", stack: ["slack", "gmail", "figma", "framer", "clickup"] },
  notes: { title: "Client Notes", meta: "Updated" },
  rolesLabel: "Assigned Roles",
  people: [
    { name: "Project Manager", role: "Managing Project Progress", tone: "gold", badge: "Tech-Stack", stack: ["slack", "gmail", "clickup"] },
    { name: "UX Designer", role: "Designing UX Elements", tone: "indigo", badge: "Tech-Stack", stack: ["slack", "gmail", "clickup"], faded: true },
  ],
  subtasks: {
    title: "Subtasks: List Below",
    assignedLabel: "Assigned to",
    assignees: ["gold", "indigo", "plum"],
    child: { title: "Subtask 1: Create Wireframe", assignees: ["indigo"], badge: "Tech-Stack", stack: ["slack", "gmail", "figma", "framer"] },
  },
};

const meta = {
  title: "Illustrations/Project Flow",
  component: ProjectFlow,
  tags: ["autodocs"],
  args: { data, animated: true },
  argTypes: { data: { control: false }, lineColor: { control: "color" } },
} satisfies Meta<typeof ProjectFlow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/project-flow-dark.mp4`). */
export const Overview: Story = {};

export const Finished: Story = { args: { animated: false } };

/** With `label` the graph is exposed as one image; without it it stays decorative. */
export const Labelled: Story = { args: { label: "Project breakdown graph", animated: false } };

/** Translated graph content and accessible name. */
export const Translated: Story = {
  args: {
    animated: false,
    label: "Gráfico da decomposição do projeto",
    data: {
      client: { label: "Cliente:", name: "Unify", meta: "Integração: 25 jun" },
      task: { title: "Tarefa: Web Design", assignedLabel: "Atribuída a", assignees: ["gold", "indigo"], badge: "Tecnologias", stack: ["slack", "gmail", "figma", "framer", "clickup"] },
      notes: { title: "Notas do cliente", meta: "Atualizado" },
      rolesLabel: "Funções atribuídas",
      people: [
        { name: "Gestor de projeto", role: "Acompanha o progresso", tone: "gold", badge: "Tecnologias", stack: ["slack", "gmail", "clickup"] },
        { name: "Designer de UX", role: "Desenha elementos de UX", tone: "indigo", badge: "Tecnologias", stack: ["slack", "gmail", "clickup"], faded: true },
      ],
      subtasks: {
        title: "Subtarefas: lista abaixo",
        assignedLabel: "Atribuída a",
        assignees: ["gold", "indigo", "plum"],
        child: { title: "Subtarefa 1: criar wireframe", assignees: ["indigo"], badge: "Tecnologias", stack: ["slack", "gmail", "figma", "framer"] },
      },
    },
  },
};
