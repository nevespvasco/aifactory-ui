import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Calendar, type CalendarAttendee, type CalendarEvent } from "./Calendar";

/** Simplified meeting-provider glyphs (brand marks are passed in as `joinIcon`). */
const MeetGlyph = () => (
  <svg viewBox="0 0 12 12" aria-hidden>
    <rect x="0.5" y="2" width="8" height="8" rx="1.4" fill="#00ac47" />
    <path d="M0.5 3.4c0-.8.6-1.4 1.400-1.400h2.600v4H0.500z" fill="#2684fc" />
    <path d="M0.5 6h4v4H1.900c-.8 0-1.400-.6-1.400-1.400z" fill="#ffba00" />
    <rect x="2.8" y="4.300" width="3.400" height="3.400" fill="#fff" />
    <path d="M8.500 4.400l3-2.200v7.600l-3-2.200z" fill="#00832d" />
  </svg>
);
const ZoomGlyph = () => (
  <svg viewBox="0 0 12 12" aria-hidden>
    <rect x="0.5" y="0.5" width="11" height="11" rx="3" fill="#0b5cff" />
    <rect x="2.6" y="4" width="4.6" height="4" rx="1" fill="#fff" />
    <path d="M7.6 5.4l1.8-1.2v3.6L7.6 6.6z" fill="#fff" />
  </svg>
);

/** Stand-in portraits: the recording uses photos, which are not shipped. */
const face = (name: string, hue: number): CalendarAttendee => ({
  name,
  avatar: (
    <svg viewBox="0 0 20 20" className="size-full" aria-hidden>
      <rect width="20" height="20" fill={`hsl(${hue} 22% 62%)`} />
      <circle cx="10" cy="8" r="3.6" fill={`hsl(${hue} 30% 86%)`} />
      <path d="M2.5 21c0-5 3.4-7.6 7.5-7.6s7.5 2.600 7.500 7.600z" fill={`hsl(${hue} 25% 28%)`} />
    </svg>
  ),
});
const lena = face("Lena", 20);
const jonas = face("Jonas", 35);
const theo = face("Theo", 200);
const mara = face("Mara", 350);
const ava = face("Ava", 250);
const noor = face("Noor", 90);
const pr: CalendarAttendee = { name: "Priya Rao", initials: "PR" };

const days = [
  { id: "mon", label: "02 Mon" },
  { id: "tue", label: "03 Tue" },
  { id: "wed", label: "04 Wed", today: true },
  { id: "thu", label: "05 Thu" },
  { id: "fri", label: "06 Fri" },
  { id: "sat", label: "07 Sat", muted: true },
  { id: "sun", label: "08 Sun", muted: true },
];

const meet = { joinHref: "#", joinIcon: <MeetGlyph /> };
const zoom = { joinHref: "#", joinIcon: <ZoomGlyph /> };

const events: CalendarEvent[] = [
  { id: "standup-mon", dayId: "mon", title: "Standup", start: 9, end: 9.25, tone: "blue", tentative: true },
  { id: "sprint", dayId: "mon", title: "Sprint planning", time: "10 – 11:30 AM", start: 10, end: 11.5, tone: "purple", attendees: [lena, jonas, theo, mara, ava], ...meet },
  { id: "lunch", dayId: "mon", title: "Lunch with Mara", time: "1 – 2 PM", start: 13, end: 14, tone: "gray", attendees: [mara] },
  { id: "focus", dayId: "tue", title: "Focus time", time: "9:30 – 11 AM", start: 9.5, end: 11, tone: "gray" },
  { id: "customer", dayId: "tue", title: "Customer call – Northwind", time: "11:30 AM – 12:30 PM", start: 11.5, end: 12.5, tone: "teal", attendees: [ava, noor], ...meet },
  { id: "one", dayId: "wed", title: "1:1 Lena and Jonas", time: "10 – 11 AM", start: 10, end: 11, tone: "teal", attendees: [lena, jonas], ...meet },
  { id: "onboarding", dayId: "wed", title: "Onboarding – Theo", time: "11:30 AM – 12:30 PM", start: 11.5, end: 12.5, tone: "purple", attendees: [noor, theo], ...meet },
  { id: "hold", dayId: "wed", title: "Hold", start: 13.5, end: 13.75, tone: "red", tentative: true },
  { id: "standup-thu", dayId: "thu", title: "Standup", start: 9, end: 9.25, tone: "blue", tentative: true },
  { id: "interview", dayId: "thu", title: "Interview – Product designer", time: "11 AM – 12:30 PM", start: 11, end: 12.5, tone: "orange", attendees: [mara, pr], ...zoom },
  { id: "investor", dayId: "fri", title: "Investor update", time: "10 – 11 AM", start: 10, end: 11, tone: "red", attendees: [lena, pr], ...zoom },
  { id: "retro", dayId: "fri", title: "Team retro", time: "1 – 2 PM", start: 13, end: 14, tone: "teal", attendees: [jonas, theo, mara, ava], maxAttendees: 4 },
];

const meta = {
  title: "Data/Calendar",
  component: Calendar,
  tags: ["autodocs"],
  args: {
    title: "Feb 2 – 8, 2026",
    days,
    events,
    views: [
      { value: "day", label: "Day" },
      { value: "week", label: "Week" },
      { value: "month", label: "Month" },
      { value: "year", label: "Year" },
    ],
    defaultView: "week",
    now: { dayId: "wed", time: 11.33 },
    onViewChange: fn(),
    onPrevious: fn(),
    onNext: fn(),
    onToday: fn(),
    onEventSelect: fn(),
  },
} satisfies Meta<typeof Calendar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/calendar-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="-mx-1 w-[854px] max-[893px]:max-w-[calc(100%+0.5rem)]">
      <Calendar {...args} />
    </div>
  ),
};

export const WorkWeek: Story = { args: { days: days.slice(0, 5), title: "Feb 2 – 6, 2026" } };
export const Empty: Story = { args: { events: [], now: undefined } };

/** The app owns the selected view and learns about every change. */
export const Controlled: Story = {
  render: (args) => {
    const [view, setView] = useState("week");
    return (
      <div className="-mx-1 w-[854px] max-[893px]:max-w-[calc(100%+0.5rem)]">
        <Calendar {...args} view={view} onViewChange={setView} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    title: "2 – 8 fev 2026",
    labels: { calendarView: "Vista do calendário", previous: "Anterior", next: "Seguinte", today: "Hoje", join: "Entrar", more: (n) => `mais ${n}` },
    formatHour: (h) => `${String(h % 24).padStart(2, "0")}:00`,
  },
};
