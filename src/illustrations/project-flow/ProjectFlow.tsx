// Reuses: brand icons from @/components/autonomy-dial/brandIcons (Slack, Gmail, Figma).
// Framer / ClickUp marks and the avatars are small neutral stand-ins drawn here.
import type { CSSProperties, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Flower2 } from "lucide-react";
import { FigmaIcon, GmailIcon, SlackIcon } from "@/components/autonomy-dial/brandIcons";
import { cn } from "@/lib/cn";

export type StackIcon = "slack" | "gmail" | "figma" | "framer" | "clickup";
export type ProjectFlowAvatarTone = "gold" | "indigo" | "plum" | "slate";

export interface FlowBadgeRow {
  /** Label of the amber badge in front of the tool icons. */
  badge: string;
  /** Tool icons, left to right. */
  stack: StackIcon[];
}

export interface FlowPerson extends FlowBadgeRow {
  name: string;
  role: string;
  tone: ProjectFlowAvatarTone;
  /** Fades the card out (used for the last, partly visible card). */
  faded?: boolean;
}

export interface ProjectFlowData {
  client: { label: string; name: string; meta: string };
  task: FlowBadgeRow & { title: string; assignedLabel: string; assignees: ProjectFlowAvatarTone[] };
  notes: { title: string; meta: string };
  rolesLabel: string;
  people: FlowPerson[];
  subtasks: { title: string; assignedLabel: string; assignees: ProjectFlowAvatarTone[]; child: FlowBadgeRow & { title: string; assignees: ProjectFlowAvatarTone[] } };
}

export interface ProjectFlowProps {
  /** Content of the graph. */
  data: ProjectFlowData;
  /** Builds the graph step by step. Turn off to show the finished graph. */
  animated?: boolean;
  /** Colour of the connector lines. */
  lineColor?: string;
  className?: string;
}

const tones: Record<ProjectFlowAvatarTone, [string, string]> = {
  gold: ["#4a3a22", "#d9a86a"],
  indigo: ["#2f2b5a", "#8f8ae0"],
  plum: ["#4a2748", "#d18ac4"],
  slate: ["#2b3342", "#9aa8c4"],
};

function Avatar({ tone, size }: { tone: ProjectFlowAvatarTone; size: number }) {
  const [bg, fg] = tones[tone];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className="shrink-0 rounded-full" aria-hidden>
      <rect width="24" height="24" fill={bg} />
      <circle cx="12" cy="10" r="4.5" fill={fg} />
      <path d="M3.5 24c.6-5.500 4-7.500 8.500-7.500s7.900 2 8.500 7.500z" fill={fg} />
    </svg>
  );
}

const FramerIcon = () => (
  <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden>
    <path d="M4 1.500h8v4H8zM4 5.500h8L8 9.500zM4 9.500h4v4z" fill="#fff" />
  </svg>
);
const ClickUpIcon = () => (
  <svg viewBox="0 0 16 16" width="1em" height="1em" fill="none" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m3.500 11 4.500-3.500 4.500 3.500" stroke="#7b68ee" />
    <path d="m5 6 3-2.500L11 6" stroke="#49ccf9" />
  </svg>
);

const stackIcons: Record<StackIcon, { icon: ReactNode; bg: string }> = {
  slack: { icon: <SlackIcon />, bg: "#3a1f3e" },
  gmail: { icon: <GmailIcon />, bg: "#262628" },
  figma: { icon: <FigmaIcon />, bg: "#1b1b1d" },
  framer: { icon: <FramerIcon />, bg: "#1f5cff" },
  clickup: { icon: <ClickUpIcon />, bg: "#262628" },
};

function Tile({ kind, size = 14 }: { kind: StackIcon; size?: number }) {
  const t = stackIcons[kind];
  return (
    <span className="grid shrink-0 place-items-center rounded-[4px] shadow-[0_0_0_1px_rgba(255,255,255,0.05)]" style={{ width: size, height: size, background: t.bg, fontSize: size * 0.6 }}>
      {t.icon}
    </span>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return <span className="rounded-[4px] bg-[#3a3120] px-[4px] text-[5.3px] leading-[10px] text-[#e2b04c]">{children}</span>;
}

function BadgeRow({ row, size = 14, className }: { row: FlowBadgeRow; size?: number; className?: string }) {
  return (
    <div className={cn("flex items-center gap-[3.5px]", className)}>
      <Badge>{row.badge}</Badge>
      {row.stack.map((s, i) => (
        <Tile key={s + i} kind={s} size={size} />
      ))}
    </div>
  );
}

function Assigned({ label, who, className }: { label: string; who: ProjectFlowAvatarTone[]; className?: string }) {
  return (
    <div className={cn("flex items-center gap-[2.5px] text-[6.7px] leading-3 text-[#8a8a8f]", className)}>
      <span className="-mr-[0.5px]">{label}</span>
      {who.map((w, i) => (
        <Avatar key={i} tone={w} size={12.5} />
      ))}
    </div>
  );
}

const card = "absolute whitespace-nowrap rounded-lg bg-[#19191b] shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_8px_20px_-6px_rgba(0,0,0,0.6)]";

/** Local origin: the graph is drawn in a 470 x 340 box whose top-left is (30, 40) of the measured layout. */
const OX = 30;
const OY = 40;
const at = (x: number, y: number): CSSProperties => ({ left: x - OX, top: y - OY });

function Step({ delay, children, className, style, enabled, opacity = 1 }: { delay: number; children: ReactNode; className?: string; style?: CSSProperties; enabled: boolean; opacity?: number }) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={enabled ? { opacity: 0, y: 8, filter: "blur(4px)" } : false}
      animate={{ opacity, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/**
 * A work-breakdown graph that builds itself: client, task, notes, role cards and a subtask panel joined by
 * rounded connectors. Positions follow the recording; content comes from `data`.
 */
export function ProjectFlow({ data, animated = true, lineColor = "#98bbe8", className }: ProjectFlowProps) {
  const reduced = useReducedMotion();
  const on = animated && !reduced;
  const d = (s: number) => (on ? s : 0);
  const [pm, ux] = data.people;
  const draw = (start: number, dur = 0.5, o = 1) => ({
    initial: on ? { pathLength: 0, opacity: 0 } : false,
    animate: { pathLength: 1, opacity: o },
    transition: { duration: dur, delay: start, ease: "easeOut" as const },
  });
  const P = (x: number, y: number) => `${x - OX} ${y - OY}`;
  const dot = (x: number, y: number, delay: number, o = 1) => (
    <motion.circle
      cx={x - OX}
      cy={y - OY}
      r={3.2}
      fill="#5b86c9"
      stroke="#d4e3fa"
      strokeWidth={1.4}
      initial={on ? { opacity: 0, scale: 0.4 } : false}
      animate={{ opacity: o, scale: 1 }}
      transition={{ delay, duration: 0.3 }}
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
    />
  );

  return (
    <div role="img" aria-label="Project breakdown graph" className={cn("relative h-[340px] w-[470px]", className)}>
      {/* connectors */}
      <svg className="absolute inset-0 size-full overflow-visible" fill="none" stroke={lineColor} strokeWidth={1.6} strokeLinecap="round" aria-hidden>
        <motion.path d={`M${P(271, 74)} V${90 - OY}`} {...draw(d(0.7), 0.3, 0.5)} />
        <motion.path d={`M${P(349, 126)} H${364.5 - OX}`} {...draw(d(1.5), 0.3)} />
        <motion.path d={`M${P(271, 162)} V${176 - OY} Q${P(271, 184)} ${P(261, 184)} H${P(147, 184)} Q${P(137, 184)} ${P(137, 194)} V${209.5 - OY}`} {...draw(d(2), 0.7)} />
        <motion.path d={`M${P(271, 176)} Q${P(271, 184)} ${P(281, 184)} H${P(391, 184)} Q${P(401, 184)} ${P(401, 194)} V${233.5 - OY}`} {...draw(d(2), 0.7)} />
        <motion.path d={`M${P(399, 306)} V${318.5 - OY}`} {...draw(d(3.1), 0.3)} />
        {dot(271, 71.5, d(0.6), 0.5)}
        {dot(346, 126, d(1.4))}
        {dot(271, 162, d(1.9))}
        {dot(399, 304.5, d(3), 0.5)}
      </svg>

      <Step enabled={on} opacity={0.35} delay={d(0.25)} className="absolute flex items-center gap-[5px] whitespace-nowrap" style={{ ...at(198, 45), maskImage: "linear-gradient(90deg,#000 55%,transparent)", WebkitMaskImage: "linear-gradient(90deg,#000 55%,transparent)" }}>
        <span className="text-[9.5px] text-[#a0a0a5]">{data.client.label}</span>
        <span className="grid size-[15px] place-items-center rounded-[4px] bg-[#2a2a2d] text-[#c9c9ce]">
          <Flower2 className="size-[9px]" aria-hidden />
        </span>
        <span className="text-[9.4px] font-medium text-fg">{data.client.name}</span>
        <i className="mx-[3px] h-4 w-px bg-white/15" />
        <span className="text-[7.2px] text-[#8a8a8f]">{data.client.meta}</span>
      </Step>

      <Step enabled={on} delay={d(0.9)} className={cn(card, "h-[70.5px] w-[150px]")} style={at(196.5, 90.5)}>
        <p className="absolute left-2.5 top-[10px] text-[9.4px] font-medium leading-[14px] text-white">{data.task.title}</p>
        <Assigned label={data.task.assignedLabel} who={data.task.assignees} className="absolute left-2.5 top-[23.5px]" />
        <BadgeRow row={data.task} className="absolute left-2.5 top-[42.5px]" />
      </Step>

      <Step enabled={on} delay={d(1.5)} className="absolute flex items-center gap-[5px] whitespace-nowrap" style={{ ...at(374.5, 117.5), maskImage: "linear-gradient(90deg,#000 35%,transparent 80%)", WebkitMaskImage: "linear-gradient(90deg,#000 35%,transparent 80%)", width: 96 }}>
        <span className="grid size-[15.5px] place-items-center rounded-[4px] bg-[#2a2a2d] text-[#c9c9ce]">
          <Flower2 className="size-[9px]" aria-hidden />
        </span>
        <span className="text-[9.9px] font-medium text-[#d0d0d4]">{data.notes.title}</span>
        <i className="mx-[3px] h-4 w-px bg-white/15" />
        <span className="text-[8.5px] text-[#6e6e73]">{data.notes.meta}</span>
      </Step>

      <Step enabled={on} delay={d(2.4)} className="absolute grid h-5 w-[66.5px] place-items-center rounded-md bg-[#1a1a1c] text-[8.5px] text-[#b0b0b5]" style={at(367.5, 201)}>
        {data.rolesLabel}
      </Step>

      {[pm, ux].map((p, i) => (
        <Step
          key={p.name}
          enabled={on}
          delay={d(i === 0 ? 2.5 : 3.2)}
          className={cn(card, "h-[70.5px] w-[130.5px]")}
          style={{ ...at(325.5, i === 0 ? 233.5 : 318.5), ...(p.faded ? { maskImage: "linear-gradient(180deg,rgba(0,0,0,0.65),transparent 78%)", WebkitMaskImage: "linear-gradient(180deg,rgba(0,0,0,0.65),transparent 78%)" } : null) }}
        >
          <span className="absolute left-[8.5px] top-3 grid size-[27.5px] place-items-center overflow-hidden rounded-full bg-[#2a2418]">
            <Avatar tone={p.tone} size={27.5} />
          </span>
          <p className="absolute left-[41.5px] top-[13px] text-[9.3px] font-medium leading-[15px] text-white">{p.name}</p>
          <p className="absolute left-[41.5px] top-[27px] text-[6.5px] leading-[10px] text-[#8a8a8f]">{p.role}</p>
          <BadgeRow row={p} size={15} className="absolute left-2 top-[44px]" />
        </Step>
      ))}

      <Step enabled={on} delay={d(3.9)} className={cn(card, "h-[85.5px] w-[178.5px] bg-[#161618]")} style={at(47.5, 209.5)}>
        <p className="absolute left-[9.5px] top-[9.5px] text-[9.4px] font-medium leading-[14px] text-white">{data.subtasks.title}</p>
        <Assigned label={data.subtasks.assignedLabel} who={data.subtasks.assignees} className="absolute left-[9.5px] top-[23px]" />
      </Step>
      <Step enabled={on} delay={d(4.3)} className={cn(card, "h-[70px] w-[165px] bg-[#1a1a1c] shadow-[0_0_0_1px_rgba(255,255,255,0.025),0_10px_24px_-6px_rgba(0,0,0,0.7)]")} style={at(53.5, 250)}>
        <p className="absolute left-[11px] top-[10px] text-[9.4px] font-medium leading-[14px] text-white">{data.subtasks.child.title}</p>
        <Assigned label={data.subtasks.assignedLabel} who={data.subtasks.child.assignees} className="absolute left-[11px] top-[23.5px]" />
        <BadgeRow row={data.subtasks.child} className="absolute left-[11px] top-[43px]" />
      </Step>
    </div>
  );
}
