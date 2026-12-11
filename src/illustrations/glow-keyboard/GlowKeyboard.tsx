import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { GradientFloor, type GradientFloorColors } from "@/motion/gradient-floor";
import { cn } from "@/lib/cn";

export interface GlowKeyboardProps {
  /** Text typed into the prompt bar, one character per key press. */
  text: string;
  /** Hint shown (with a blinking caret) before typing starts. */
  placeholder: string;
  /** Milliseconds before the first key press. */
  startDelay?: number;
  /** Milliseconds between key presses. */
  keyInterval?: number;
  /** Milliseconds to hold the finished text before the demo restarts. `0` plays once. */
  holdDuration?: number;
  /** Colours of the light under the keyboard. */
  colors?: Partial<GradientFloorColors>;
  className?: string;
}

type Key = { id: string; label?: ReactNode; u?: number; kind?: "fn" | "mod" | "arrow" | "power" | "stack"; sub?: [string, string] };

const k = (id: string, label: ReactNode = id, u = 1, kind?: Key["kind"]): Key => ({ id, label, u, kind });
const letters = (s: string) => s.split("").map((c) => k(c));

const rows: Key[][] = [
  [k("esc", "esc", 1.5, "fn"), ...Array.from({ length: 12 }, (_, i) => k(`f${i + 1}`, `F${i + 1}`, 1, "fn")), k("power", "", 1, "power")],
  [k("^", "^", 1, "mod"), ...letters("1234567890ß´"), k("backspace", "⌫", 1.5, "mod")],
  [k("tab", "⇥", 1.5, "mod"), ...letters("qwertzuiopü+")],
  [k("caps", "⇪", 1.5, "mod"), ...letters("asdfghjklöä#")],
  [k("shift-l", "⇧", 1.25, "mod"), ...letters("<yxcvbnm,.-"), k("shift-r", "⇧", 2.25, "mod")],
  [
    k("fn", "fn", 1, "mod"),
    k("ctrl", "^", 1, "mod"),
    k("alt", "⌥", 1, "mod"),
    k("cmd", "⌘", 1.25, "mod"),
    k(" ", "", 5),
    k("cmd-r", "⌘", 1.25, "mod"),
    k("alt-r", "⌥", 1, "mod"),
    k("left", "←", 1, "arrow"),
    { id: "updown", u: 1, kind: "stack", sub: ["↑", "↓"] },
    k("right", "→", 1, "arrow"),
  ],
];

const U = 46;
const GAP = 5;

function KeyCap({ def, pressed }: { def: Key; pressed: boolean }) {
  const width = (def.u ?? 1) * U - GAP;
  const base: CSSProperties = { width };
  if (def.kind === "stack") {
    return (
      <div className="flex flex-col gap-[5px]" style={base}>
        {def.sub!.map((s) => (
          <span key={s} className="grid h-[18px] place-items-center rounded-[6px] bg-[#252528] text-[10px] text-[#aaaab0] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            {s}
          </span>
        ))}
      </div>
    );
  }
  const fn = def.kind === "fn" || def.kind === "power";
  return (
    <span
      className={cn(
        "grid place-items-center rounded-[7px] text-[#c9c9ce] shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_1px_0_rgba(0,0,0,0.35)] transition-[background-color,transform,color] duration-150",
        fn ? "h-6 text-[11px]" : "h-[41px]",
        def.kind === "mod" || def.kind === "arrow" ? "text-[15px] text-[#a9a9af]" : !fn && "text-[22px]",
        pressed ? "translate-y-px bg-[#4a3732] text-white" : "bg-[#242427]",
      )}
      style={base}
    >
      {def.kind === "power" ? <span className="size-[15px] rounded-full border border-[#4a4a50]" /> : def.label}
    </span>
  );
}

/** Which keycap lights up for a typed character. */
const keyFor = (c: string) => (c === " " ? " " : c.toLowerCase());

/**
 * A prompt bar typing along on a keyboard (German layout) that glows from below. The text types itself one
 * key at a time and the matching keycap lights up; the light under it is the motion `GradientFloor`.
 */
export function GlowKeyboard({
  text,
  placeholder,
  startDelay = 1650,
  keyInterval = 500,
  holdDuration = 2500,
  colors,
  className,
}: GlowKeyboardProps) {
  const reduced = useReducedMotion();
  const [count, setCount] = useState(reduced ? text.length : 0);
  const [pressed, setPressed] = useState<string | null>(null);
  const started = count > 0;

  useEffect(() => {
    if (reduced) return setCount(text.length);
    const timers: number[] = [];
    const run = () => {
      setCount(0);
      for (let i = 1; i <= text.length; i++) {
        timers.push(
          window.setTimeout(() => {
            setCount(i);
            setPressed(keyFor(text[i - 1]));
            timers.push(window.setTimeout(() => setPressed(null), 170));
          }, startDelay + (i - 1) * keyInterval),
        );
      }
      if (holdDuration > 0) timers.push(window.setTimeout(run, startDelay + (text.length - 1) * keyInterval + holdDuration));
    };
    run();
    return () => timers.forEach(window.clearTimeout);
  }, [text, startDelay, keyInterval, holdDuration, reduced]);

  return (
    <GradientFloor
      className={cn("h-[520px] w-[894px] rounded-[18px]", className)}
      background="#111113"
      colors={{ floor: "#8a92ff", haze: "#6a74f0", cool: "#6a56e0", warm: "#ff7436", band: "#b4405c", ...colors }}
    >
      <div className="relative size-full">
        <motion.div
          className="absolute left-[221px] top-[100px] flex h-[66px] w-[453px] items-center rounded-full border-[1.5px] pl-[10px]"
          style={{
            borderColor: "#ff5a45",
            background: "linear-gradient(90deg,#3b1b22,#33221c)",
            boxShadow: "0 0 28px 2px rgba(255,86,56,0.5), inset 0 0 16px rgba(255,90,60,0.16)",
          }}
          initial={false}
          animate={{ opacity: started ? 1 : 0.38 }}
          transition={{ duration: 0.5 }}
        >
          <span className="mr-[14px] size-[42px] shrink-0 rounded-full" style={{ background: "linear-gradient(180deg,#ff8a1a 0%,#ff7b6b 55%,#ff86b4 100%)" }} />
          <span className={cn("text-[20px] leading-[26px]", started ? "text-[#f3e8e8]" : "text-white/[0.28]")} aria-live="polite">
            {started ? text.slice(0, count) : placeholder}
            <span className="ml-px inline-block h-[22px] w-[1.5px] translate-y-[4px] animate-pulse bg-white/70" aria-hidden />
          </span>
        </motion.div>

        <motion.div
          aria-hidden
          className="absolute left-[106px] top-[191px] flex h-[274px] w-[682px] flex-col gap-[5px] rounded-[24px] border border-white/[0.07] bg-[#141417]/70 px-[10.5px] pt-[10.5px] backdrop-blur-[6px]"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {rows.map((row, r) => (
            <div key={r} className={cn("flex gap-[5px]", r === 0 && "mb-[-0.5px]")}>
              {row.map((def) => (
                <KeyCap key={def.id} def={def} pressed={pressed === def.id} />
              ))}
              {(r === 2 || r === 3) && <span style={{ width: U - GAP }} />}
            </div>
          ))}
          <span className="absolute right-[10.5px] top-[74px] grid h-[87.5px] place-items-center rounded-[7px] bg-[#242427] text-[13px] text-[#a9a9af] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]" style={{ width: U - GAP }}>
            ↩
          </span>
        </motion.div>
      </div>
    </GradientFloor>
  );
}
