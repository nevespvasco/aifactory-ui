// Reuses: _parts/portrait-avatar (PortraitAvatar), _parts/soft-glow (SoftGlow). The send button mirrors @/components/icon-button styling.
import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { PortraitAvatar, type PortraitTone } from "../_parts/portrait-avatar";
import { SoftGlow } from "../_parts/soft-glow";

export interface AgentTeamMember {
  /** Role shown in the chip. */
  role: string;
  /** Placeholder portrait tone. */
  tone: PortraitTone;
  /** Up to two tool marks in the chip. */
  apps: ReactNode[];
}

/** Translatable text of the illustration. */
export interface AgentTeamLabels {
  /** Accessible name of the send button. */
  send: string;
}

const defaultLabels: AgentTeamLabels = { send: "Send" };

export interface AgentTeamProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Text typed into the prompt. */
  prompt: string;
  /** The team that gets built, left to right. */
  members: AgentTeamMember[];
  /** Type the prompt and reveal the team. Off under `prefers-reduced-motion` (shows the final state). */
  autoPlay?: boolean;
  /** Seconds the finished team stays before the loop restarts; `0` plays once. */
  hold?: number;
  /** Milliseconds per typed character. */
  typeMs?: number;
  /** Called with the prompt when the send button is clicked. Without it the button is purely visual (not focusable, hidden from assistive tech). Never called by `autoPlay`. */
  onSend?: (prompt: string) => void;
  /** Accessible name. Without it the illustration is decorative (`aria-hidden`); with it the root is `role="img"` (`role="group"` when `onSend` is set). */
  label?: string;
  /** Overrides for the built-in text. */
  labels?: Partial<AgentTeamLabels>;
}

const X = [95, 280, 464];

/** A prompt that is typed out and fans into a team of agents, each with a role and the tools it uses. */
export function AgentTeam({ prompt, members, autoPlay = true, hold = 4.5, typeMs = 36, onSend, label, labels: labelOverrides, className, style, ...rest }: AgentTeamProps) {
  const fit = useFitScale<HTMLDivElement>(560);
  const reduced = useReducedMotion();
  const labels = { ...defaultLabels, ...labelOverrides };
  const interactive = onSend !== undefined;
  const a11y = label !== undefined ? { role: interactive ? "group" : "img", "aria-label": label } : interactive ? {} : { "aria-hidden": true as const };
  const play = autoPlay && !reduced;
  const [n, setN] = useState(play ? 0 : prompt.length);
  const [shown, setShown] = useState(!play);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!play) {
      setN(prompt.length);
      setShown(true);
      return;
    }
    setN(0);
    setShown(false);
    let i = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const start = setTimeout(() => {
      const id = setInterval(() => {
        i += 1;
        setN(i);
        if (i >= prompt.length) {
          clearInterval(id);
          timers.push(setTimeout(() => setShown(true), 650));
          if (hold > 0) timers.push(setTimeout(() => setRun((r) => r + 1), 650 + (hold + 1.5) * 1000));
        }
      }, typeMs);
      timers.push(id as unknown as ReturnType<typeof setTimeout>);
    }, 150);
    timers.push(start);
    return () => timers.forEach((t) => (clearTimeout(t), clearInterval(t)));
  }, [play, prompt, typeMs, hold, run]);

  const typing = n < prompt.length;
  return (
    <div {...a11y} {...rest} ref={fit.ref} className={cn("relative h-[20rem] w-[35rem]", className)} style={{ ...style, ...fit.style }}>
      <SoftGlow
        className="top-[1.5rem] left-[6rem] h-[3.625rem] w-[22.875rem] transition-opacity duration-700"
        colors={["#8a3a5e", "#4a3fa8"]}
        blur={20}
        opacity={shown ? 0.4 : 0}
      />
      <div className="absolute top-[1.875rem] left-[6.3125rem] flex h-[2.9375rem] w-[22.1875rem] items-center rounded-full bg-[#27272a] pr-[0.4375rem] pl-[1.3125rem] shadow-[0_0_0_1px_rgb(255_255_255/0.05),0_6px_16px_rgb(0_0_0/0.4)]">
        <span className="text-[0.9375rem] text-fg">
          {prompt.slice(0, n)}
          <span aria-hidden className={cn("ml-px inline-block h-[1.0625rem] w-px translate-y-[0.1875rem] bg-fg", !typing && "motion-safe:animate-pulse")} />
        </span>
        <button
          type="button"
          aria-label={labels.send}
          onClick={onSend ? () => onSend(prompt) : undefined}
          tabIndex={interactive ? undefined : -1}
          aria-hidden={interactive ? undefined : true}
          className="ml-auto grid size-[2.125rem] place-items-center rounded-full bg-[#2f66f3] text-white transition-colors hover:bg-[#3d74ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f66f3]"
        >
          <ArrowUp className="size-4" aria-hidden />
        </button>
      </div>
      <svg className="absolute inset-0" width="560" height="320" fill="none" aria-hidden>
        {X.slice(0, members.length).map((x, i) => (
          <motion.path
            key={i}
            d={i === 1 ? `M280 82V160` : `M280 80C${i === 0 ? "262 106, 110 98" : "298 106, 450 98"}, ${x} 160`}
            stroke="#4a4a4f"
            strokeWidth="1.5"
            strokeDasharray="5 5"
            initial={false}
            animate={{ opacity: shown ? 1 : 0 }}
            transition={{ duration: 0.5, delay: shown ? i * 0.08 : 0 }}
          />
        ))}
      </svg>
      {members.slice(0, 3).map((m, i) => (
        <motion.div
          key={m.role}
          className="absolute top-[10.0625rem] flex w-[12.5rem] -translate-x-1/2 flex-col items-center"
          style={{ left: X[i] }}
          initial={false}
          animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 8, scale: shown ? 1 : 0.9 }}
          transition={{ duration: 0.45, delay: shown ? 0.15 + i * 0.1 : 0, ease: [0.22, 1, 0.36, 1] }}
        >
          <PortraitAvatar tone={m.tone} size={64} online label={m.role} />
          <div className="mt-[1.375rem] flex h-[1.625rem] items-center gap-2 rounded-full bg-[#27272a] pr-3 pl-0.5 shadow-[0_0_0_1px_rgb(255_255_255/0.05),0_4px_10px_rgb(0_0_0/0.35)]">
            <span className="flex -space-x-1.5">
              {m.apps.map((a, k) => (
                <span key={k} className="grid size-[1.375rem] place-items-center rounded-full bg-[#ececee] text-[0.8125rem] ring-1 ring-[#27272a]">
                  {a}
                </span>
              ))}
            </span>
            <span className="text-[0.75rem] text-fg-soft">{m.role}</span>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
