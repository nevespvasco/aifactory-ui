import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Bell, Briefcase, Calendar, Inbox, LayoutGrid, Shapes, Users, Workflow } from "lucide-react";
import { ScheduleScreen, type ScheduleAttendee, type ScheduleEvent, type ScheduleMeeting } from "./ScheduleScreen";

const MeetGlyph = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden>
    <path d="M1 3.5C1 2.7 1.7 2 2.5 2h4" />
    <path d="M1 3.5v5C1 9.3 1.7 10 2.5 10h4" />
    <path d="M6.5 2C7.3 2 8 2.7 8 3.5v5c0 .8-.7 1.5-1.5 1.5" />
    <path d="M8 4.5 11 2.7v6.6L8 7.5" />
    <path d="M3 6h3" />
    <path d="M4.5 4.5v3" />
  </svg>
);
const ZoomGlyph = () => (
  <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden>
    <path d="M1 4c0-.6.4-1 1-1h4.5c.6 0 1 .4 1 1v4c0 .6-.4 1-1 1H2c-.6 0-1-.4-1-1z" />
    <path d="M8.5 5.2 11 3.6v4.8L8.5 6.8z" />
  </svg>
);

/** Stand-in portraits: the recording uses photos, which are not shipped. */
const face = (name: string, hue: number): ScheduleAttendee => ({
  name,
  src:
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" fill="hsl(${hue} 22% 62%)"/><circle cx="10" cy="8" r="3.6" fill="hsl(${hue} 30% 86%)"/><path d="M2.5 21c0-5 3.4-7.6 7.5-7.6s7.5 2.6 7.5 7.6z" fill="hsl(${hue} 25% 28%)"/></svg>`,
    ),
});
const lena = face("Lena Fischer", 20);
const jonas = face("Jonas Weber", 35);
const theo = face("Theo Laurent", 200);
const noah = face("Noah Becker", 160);
const mara = face("Mara Lindqvist", 350);
const ava = face("Ava Chen", 250);
const sofia = face("Sofia Rossi", 300);
const omar = face("Omar Haddad", 120);
const pr: ScheduleAttendee = { name: "Priya Rao", initials: "PR" };

const meet = { joinHref: "#", joinIcon: <MeetGlyph />, joinProvider: "Google Meet" };
const zoom = { joinHref: "#", joinIcon: <ZoomGlyph />, joinProvider: "Zoom" };

const upNext: ScheduleMeeting[] = [
  { id: "satya", title: "Call with Satya – UX design", time: "10 AM – 11:30 AM", status: "Now", tone: "blue", attendees: [sofia, pr], ...zoom },
  { id: "lena", title: "1:1 Lena and Jonas", time: "12 PM – 1 PM", status: "In 40 min", tone: "teal", attendees: [lena, jonas], ...meet },
  { id: "release", title: "Release go / no-go", time: "1:30 PM – 2 PM", status: "In 2 h 10 min", tone: "red", attendees: [noah, ava, mara], ...meet },
  { id: "roadmap", title: "Roadmap review", time: "2:30 PM – 4 PM", status: "In 3 h 10 min", tone: "purple", attendees: [lena, omar, sofia, theo, pr, ava], ...zoom },
];

const days = [
  { id: "mon", weekday: "Mon", date: "29", name: "Monday" },
  { id: "tue", weekday: "Tue", date: "30", name: "Tuesday" },
  { id: "wed", weekday: "Wed", date: "31", name: "Wednesday", today: true },
  { id: "thu", weekday: "Thu", date: "01", name: "Thursday" },
  { id: "fri", weekday: "Fri", date: "02", name: "Friday" },
];

const e = (dayId: string, title: string, start: number, end: number, time: string, extra: Partial<ScheduleEvent> = {}): ScheduleEvent => ({
  id: `${dayId}-${start}-${title}`, dayId, title, start, end, time, ...extra,
});
const standup = (dayId: string) => e(dayId, "Standup", 9, 9.25, "9 – 9:15 AM", { tone: "blue", tentative: true });

const events: ScheduleEvent[] = [
  standup("mon"),
  e("mon", "Sprint planning", 10, 11.5, "10 – 11:30 AM", { tone: "purple", attendees: [lena, jonas, theo, mara, ava], ...meet }),
  e("mon", "Lunch with Mara", 13, 14, "1 – 2 PM", { tone: "gray", attendees: [mara] }),
  e("mon", "Interview – Senior engineer", 15, 16, "3 – 4 PM", { tone: "orange", attendees: [omar, pr], ...zoom }),
  standup("tue"),
  e("tue", "Focus time", 9.5, 11, "9:30 – 11 AM", { tone: "gray" }),
  e("tue", "Customer call – Northwind", 11.5, 12.5, "11:30 AM – 12:30 PM", { tone: "teal", attendees: [ava, noah], ...meet }),
  e("tue", "Design critique", 14, 15.5, "2 – 3:30 PM", { tone: "red", attendees: [sofia, theo] }),
  e("wed", "Daily check-in", 9, 10, "9 – 10 AM", { tone: "blue", attendees: [lena, jonas, theo, noah], maxAttendees: 4, ...meet }),
  e("wed", "Call with Satya – UX design", 10, 11.5, "10 – 11:30 AM", { tone: "orange", attendees: [sofia, pr], ...zoom }),
  e("wed", "1:1 Lena and Jonas", 12, 13, "12 – 1 PM", { tone: "teal", attendees: [lena, jonas], ...meet }),
  e("wed", "Release go / no-go", 13.5, 14, "1:30 – 2 PM", { tone: "red", tentative: true, compactTime: false }),
  e("wed", "Roadmap review", 14.5, 16, "2:30 – 4 PM", { tone: "orange", attendees: [lena, omar, sofia, theo, pr, ava], ...zoom }),
  e("wed", "Weekly wins", 16.5, 17, "4:30 – 5 PM", { tone: "gray", tentative: true }),
  standup("thu"),
  e("thu", "Call with Jay – Website", 10, 11, "10 – 11 AM", { tone: "orange", attendees: [mara, pr], ...meet }),
  e("thu", "Call with Marcel – Design system", 12, 13.5, "12 – 1:30 PM", { tone: "teal", attendees: [noah, ava], ...meet }),
  e("thu", "Pricing workshop", 14.5, 16, "2:30 – 4 PM", { tone: "purple", attendees: [jonas, sofia, ava] }),
  e("thu", "Docs cleanup", 16.5, 17, "4:30 – 5 PM", { tone: "gray", tentative: true }),
  standup("fri"),
  e("fri", "Investor update", 10, 11, "10 – 11 AM", { tone: "red", attendees: [lena, pr], ...zoom }),
  e("fri", "Team retro", 13, 14, "1 – 2 PM", { tone: "teal", attendees: [noah, jonas, mara, ava], maxAttendees: 4, ...meet }),
];

const meta = {
  title: "Screens/Schedule",
  component: ScheduleScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Northwind",
    active: "Schedule",
    nav: [
      { items: [{ label: "Dashboard", icon: LayoutGrid }, { label: "Inbox", icon: Inbox, count: 4 }, { label: "Notifications", icon: Bell }, { label: "Schedule", icon: Calendar }, { label: "Customers", icon: Users }] },
      { label: "Spaces", items: [{ label: "Product design", icon: Shapes }, { label: "Hiring", icon: Briefcase }, { label: "Sales workflow", icon: Workflow }] },
    ],
    upNextDate: "Wednesday, Dec 31",
    upNext,
    rangeLabel: "Dec 29 – Jan 02, 1970",
    days,
    events,
    now: { dayId: "wed", time: 11 + 20 / 60, label: "11:20 AM" },
    onNewMeeting: fn(),
    onEarlier: fn(),
    onLater: fn(),
    onSelectMeeting: fn(),
    onSelectEvent: fn(),
    onPickWeek: fn(),
    onFilter: fn(),
    onPreviousWeek: fn(),
    onNextWeek: fn(),
    onRangeChange: fn(),
    onQueryChange: fn(),
  },
} satisfies Meta<typeof ScheduleScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: "Up next" strip, toolbar and the week grid. */
export const Overview: Story = {};

/** Every fixed word replaced through `labels`. */
export const Translated: Story = {
  args: {
    labels: {
      title: "Agenda", newMeeting: "Nova reunião", upNext: "A seguir", earlier: "Reuniões anteriores", later: "Reuniões seguintes",
      search: "Pesquisar", range: "Intervalo", today: "Hoje", thisWeek: "Esta semana", pickWeek: (r) => `${r} – escolher semana`, filter: "Filtrar",
      previousWeek: "Semana anterior", nextWeek: "Semana seguinte", joinOn: (p) => (p ? `Entrar no ${p}` : "Entrar"), now: (t) => `Agora, ${t}`,
    },
  },
};
