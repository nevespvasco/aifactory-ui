// Reuses: _parts/soft-glow (SoftGlow). Bubbles are drawn here (they are decorative, not the chat-bubble component).
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { SoftGlow } from "../_parts/soft-glow";

export interface GhostedChatMessage {
  /** Message text. */
  text: string;
  /** `sent` bubbles are tight and bright; `received` ones are wider and dimmer. */
  kind: "sent" | "received";
  /** Milliseconds after the start at which the bubble blurs in. */
  at: number;
  /** Adds the warm under-glow (used on the unanswered message). */
  glow?: boolean;
}

export interface GhostedChatProps {
  /** Empty-state line above the thread. */
  heading: string;
  /** The thread. */
  messages: GhostedChatMessage[];
  /** "Read" receipt shown under the last message. */
  receipt?: string;
  /** Milliseconds after the start at which the receipt shows. */
  receiptAt?: number;
  /** Play the thread in. Off under `prefers-reduced-motion` (shows everything). */
  autoPlay?: boolean;
  /** Seconds the finished thread stays before it replays; `0` plays once. */
  hold?: number;
  className?: string;
}

/** A one-sided conversation that never gets an answer: bubbles blur in one by one, then a "Read" receipt. */
export function GhostedChat({ heading, messages, receipt, receiptAt = 3500, autoPlay = true, hold = 4, className }: GhostedChatProps) {
  const reduced = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(384);
  const play = autoPlay && !reduced;
  const [t, setT] = useState(play ? 0 : Infinity);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!play) {
      setT(Infinity);
      return;
    }
    setT(0);
    const end = Math.max(receiptAt, ...messages.map((m) => m.at));
    const ids = [
      ...messages.map((m) => setTimeout(() => setT(m.at), m.at)),
      setTimeout(() => setT(receiptAt), receiptAt),
      ...(hold > 0 ? [setTimeout(() => setRun((r) => r + 1), end + hold * 1000)] : []),
    ];
    return () => ids.forEach(clearTimeout);
  }, [play, messages, receiptAt, hold, run]);

  const last = messages.length - 1;
  return (
    <div ref={fit.ref} className={cn("flex w-[24rem] flex-col items-end", className)} style={fit.style}>
      <p className="mb-[0.75rem] w-full text-center text-[0.8125rem] text-subtle">{heading}</p>
      <AnimatePresence initial={false}>
        {messages.map((m, i) =>
          t >= m.at ? (
            <motion.div
              key={m.text}
              initial={{ opacity: 0, filter: "blur(6px)", y: 8 }}
              animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className={cn("relative mt-2 max-w-[17.125rem]", i === 0 && "mt-[1.0625rem]")}
            >
              {m.glow && <SoftGlow className="-bottom-2 left-1/2 h-4 w-[70%] -translate-x-1/2" colors={["#d0607a", "#6a5adf"]} blur={9} opacity={0.5} />}
              <p
                className={cn(
                  "relative rounded-[1.125rem] px-[0.9375rem] py-[0.5625rem] text-[0.9375rem] leading-5 shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_4px_10px_rgb(0_0_0/0.35)]",
                  m.kind === "sent" ? "rounded-br-[0.375rem] bg-[#2a2a2d] text-fg" : "rounded-bl-[0.375rem] bg-[#252527] text-[#c9c9cd]",
                )}
              >
                {m.text}
              </p>
            </motion.div>
          ) : null,
        )}
      </AnimatePresence>
      {receipt && (
        <motion.p
          className="mt-[0.5625rem] pr-px text-[0.75rem] text-[#909096] light:text-[#68686e]"
          initial={false}
          animate={{ opacity: t >= receiptAt && t >= (messages[last]?.at ?? 0) ? 1 : 0 }}
          transition={{ duration: 0.4 }}
        >
          {receipt}
        </motion.p>
      )}
    </div>
  );
}
