import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Calendar, type CalendarAttendee, type CalendarEvent, type CalendarTone } from "./Calendar";

/** Simplified meeting-provider glyphs (brand marks are passed in as `joinIcon`). */
const MeetGlyph = () => (
  <svg viewBox="0 0 12 12" aria-hidden>
    <g>
      <rect x="0.5" y="2" width="8" height="8" rx="1.4" fill="#00ac47" />
      <path d="M0.5 3.4c0-.8.6-1.4 1.4-1.4h2.6v4H0.5z" fill="#2684fc" />
      <path d="M0.5 6h4v4H1.9c-.8 0-1.4-.6-1.4-1.4z" fill="#ffba00" />
      <rect x="2.8" y="4.3" width="3.4" height="3.4" fill="#fff" />
      <path d="M8.5 4.4l3-2.2v7.6l-3-2.2z" fill="#00832d" />
    </g>
  </svg>
);
const ZoomGlyph = () => (
  <svg viewBox="0 0 12 12" aria-hidden>
    <rect x="0.5" y="0.5" width="11" height="11" rx="3" fill="#0b5cff" />
    <path d="M2.6 5c0-.55.45-1 1-1h2.6c.55 0 1 .45 1 1v2c0 .55-.45 1-1 1H3.6c-.55 0-1-.45-1-1zM7.6 5.4l1.8-1.2v3.6L7.6 6.6z" fill="#fff" />
  </svg>
);

/** Stand-in portraits: the recording uses photos, which are not shipped. */
const face = (name: string, hue: number): CalendarAttendee => ({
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
const pr: CalendarAttendee = { name: "Priya Rao", initials: "PR" };

const meet = { joinHref: "#", joinIcon: <MeetGlyph />, joinProvider: "Google Meet" };
const zoom = { joinHref: "#", joinIcon: <ZoomGlyph />, joinProvider: "Zoom" };

type Template = [day: number, title: string, start: number, end: number, tone: CalendarTone, extra?: Partial<CalendarEvent>];
const standup = (day: number): Template => [day, "Standup", 9, 9.25, "blue", { tentative: true }];

/** The demo repeats three weeks; the week of Jan 26, 2026 is the first. */
const cycle: Template[][] = [
  [
    standup(0),
    [0, "Kick-off – Mobile app", 10.5, 12, "purple", { attendees: [lena, jonas, theo, mara], maxAttendees: 4, ...meet }],
    [0, "Interview – Engineering manager", 14, 15, "orange", { attendees: [ava, pr], ...zoom }],
    [1, "Customer call – Fernway", 10, 11, "teal", { attendees: [ava, noah], ...meet }],
    [1, "Lunch and learn", 12, 13, "gray", { attendees: [lena, mara, noah, sofia, omar] }],
    [1, "Design critique", 14.5, 15.5, "red", { attendees: [sofia, theo] }],
    standup(2),
    [2, "Focus time", 9.5, 12, "gray"],
    [2, "1:1 Noah and Lena", 13, 14, "teal", { attendees: [noah, lena], ...meet }],
    [2, "Bug triage", 15, 16, "red", { attendees: [jonas, omar] }],
    [3, "Analytics review", 10, 11, "purple", { attendees: [theo, pr], ...zoom }],
    [3, "Vendor call – Printwell", 11.5, 12.5, "orange", { attendees: [mara], ...meet }],
    [3, "Usability tests", 14, 15, "teal", { attendees: [sofia, ava] }],
    [4, "All hands", 10, 11.5, "purple", { attendees: [lena, ava, noah, jonas, theo, mara, sofia], ...zoom }],
    [4, "Team retro", 13, 14, "teal", { attendees: [noah, jonas, mara, ava], maxAttendees: 4 }],
  ],
  [
    standup(0),
    [0, "Sprint planning", 10, 11.5, "purple", { attendees: [lena, jonas, theo, mara, ava], ...meet }],
    [0, "Lunch with Mara", 13, 14, "gray", { attendees: [mara] }],
    [0, "Interview – Senior engineer", 15, 16, "orange", { attendees: [omar, pr], ...zoom }],
    [1, "Focus time", 9.5, 11, "gray"],
    [1, "Customer call – Northwind", 11.5, 12.5, "teal", { attendees: [ava, noah], ...meet }],
    [1, "Design critique", 14, 15, "red", { attendees: [sofia, theo] }],
    [2, "1:1 Lena and Jonas", 10, 11, "teal", { attendees: [lena, jonas], ...meet }],
    [2, "Onboarding – Theo", 11.5, 12.5, "purple", { attendees: [theo, noah], ...meet }],
    [2, "Release go / no-go", 13.5, 14, "red", { tentative: true, time: "1:30 – 2 PM" }],
    [2, "Roadmap review", 15, 16.5, "orange", { attendees: [lena, omar], ...zoom }],
    standup(3),
    [3, "Interview – Product designer", 11, 12.5, "orange", { attendees: [mara, pr], ...zoom }],
    [3, "Pricing workshop", 14, 15, "purple", { attendees: [jonas, sofia, ava] }],
    [4, "Investor update", 10, 11, "red", { attendees: [lena, pr], ...zoom }],
    [4, "Team retro", 13, 14, "teal", { attendees: [noah, jonas, mara, ava], maxAttendees: 4 }],
    [4, "Weekly wins", 15.5, 16, "gray", { tentative: true }],
  ],
  [
    standup(0),
    [0, "Inbox zero", 9.5, 10.5, "gray"],
    [0, "Customer call – Lumen Health", 11, 12, "teal", { attendees: [theo, ava], ...zoom }],
    [0, "Hiring sync", 14, 15, "orange", { attendees: [omar, lena] }],
    [1, "Workshop – Onboarding flow", 10, 12, "purple", { attendees: [lena, mara, noah, ava], maxAttendees: 4, ...meet }],
    [1, "Coffee with Priya", 13, 13.5, "gray", { tentative: true }],
    [1, "Interview – Data analyst", 15, 16, "orange", { attendees: [sofia, pr], ...zoom }],
    standup(2),
    [2, "Focus time", 9.5, 11, "gray"],
    [2, "1:1 Sofia and Theo", 11.5, 12.5, "teal", { attendees: [sofia, theo], ...meet }],
    [2, "Design review", 14, 15, "purple", { attendees: [sofia, mara] }],
    [2, "Bug triage", 15.5, 16.5, "red", { attendees: [jonas, omar] }],
    [3, "Quarterly planning", 10, 11.5, "red", { attendees: [lena, ava, noah, jonas, theo, mara, sofia], ...zoom }],
    [3, "Partner call – Acme Cloud", 13.5, 14.5, "teal", { attendees: [omar, ava], ...meet }],
    [4, "Demo day", 11, 12, "orange", { attendees: [noah, ava, mara], ...meet }],
    [4, "Docs cleanup", 14, 15, "gray"],
  ],
];

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const anchor = Date.UTC(2026, 0, 26);

/** Every weekday of 2026, from the three-week cycle. */
const events: CalendarEvent[] = [];
for (let w = -5; w < 50; w++) {
  const monday = anchor + w * 7 * DAY;
  for (const [day, title, start, end, tone, extra] of cycle[((w % 3) + 3) % 3]) {
    const dayId = iso(monday + day * DAY);
    if (!dayId.startsWith("2026")) continue;
    events.push({ id: `${dayId}-${start}-${title}`, dayId, title, start, end, tone, ...extra });
  }
}

const views = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

const meta = {
  title: "Data/Calendar",
  component: Calendar,
  tags: ["autodocs"],
  args: {
    events,
    views,
    defaultView: "week",
    defaultDate: "2026-02-04",
    today: "2026-02-04",
    now: { dayId: "2026-02-04", time: 11 + 20 / 60 },
    startHour: 8,
    endHour: 18,
    height: 547.5,
    onViewChange: fn(),
    onDateChange: fn(),
    onPrevious: fn(),
    onNext: fn(),
    onToday: fn(),
    onSelectedEventIdChange: fn(),
  },
} satisfies Meta<typeof Calendar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference (`videos/components/calendar-dark.mp4`): Day, Week, Month and Year, arrows and Today all work. */
export const Overview: Story = {
  render: (args) => (
    <div className="w-[854px] max-[893px]:max-w-full">
      <Calendar {...args} />
    </div>
  ),
};

/** Fixed columns passed as `days`, with events placed by column id. */
const workWeek = [
  { id: "mon", label: "02 Mon" },
  { id: "tue", label: "03 Tue" },
  { id: "wed", label: "04 Wed", today: true },
  { id: "thu", label: "05 Thu" },
  { id: "fri", label: "06 Fri" },
];
export const WorkWeek: Story = {
  args: {
    title: "Feb 2 – 6, 2026",
    days: workWeek,
    startHour: 9,
    events: events
      .filter((e) => e.dayId >= "2026-02-02" && e.dayId <= "2026-02-06")
      .map((e) => ({ ...e, dayId: workWeek[Number(e.dayId.slice(8)) - 2].id })),
    now: { dayId: "wed", time: 11.33 },
    onEventSelect: fn(),
  },
};

export const Empty: Story = { args: { events: [], now: undefined } };

/** The app owns the view, the date and the selected event, and learns about every change. */
export const Controlled: Story = {
  render: (args) => {
    const [view, setView] = useState("day");
    const [date, setDate] = useState("2026-02-04");
    const [selected, setSelected] = useState<string>();
    return (
      <div className="w-[854px] max-[893px]:max-w-full">
        <Calendar
          {...args}
          view={view}
          onViewChange={setView}
          date={date}
          onDateChange={setDate}
          selectedEventId={selected}
          onSelectedEventIdChange={setSelected}
        />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`; dates follow `locale`. */
export const Translated: Story = {
  args: {
    locale: "pt-PT",
    views: [
      { value: "day", label: "Dia" },
      { value: "week", label: "Semana" },
      { value: "month", label: "Mês" },
      { value: "year", label: "Ano" },
    ],
    labels: {
      calendarView: "Vista",
      previousDay: "Dia anterior",
      nextDay: "Dia seguinte",
      previousWeek: "Semana anterior",
      nextWeek: "Semana seguinte",
      previousMonth: "Mês anterior",
      nextMonth: "Mês seguinte",
      previousYear: "Ano anterior",
      nextYear: "Ano seguinte",
      today: "Hoje",
      join: "Entrar",
      joinOn: (p) => `Entrar no ${p}`,
      more: (n) => `mais ${n}`,
      now: (time) => `Agora, ${time}`,
      event: (title, day, time) => `${title}, ${day} ${time}`,
      meetings: (n) => (n === 1 ? "1 reunião" : `${n} reuniões`),
      hasMeetings: "tem reuniões",
    },
    formatHour: (h) => `${String(h % 24).padStart(2, "0")}:00`,
  },
};
