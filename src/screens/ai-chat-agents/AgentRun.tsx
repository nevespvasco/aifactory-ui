/**
 * Screen: AI chat with an agent run. Composition of screens/_layouts ChatLayout: conversation on the left,
 * an orchestrator + worker-agent board on the right that plays a short timeline (autoPlay) and ends with a
 * run that needs the user. Reuses: ChatLayout (+ ChatComposer), @/components/{button,badge,spinner,icon-button}.
 * Wiring: `shell` (rail), `composer` (send a message: onSubmit, value / onValueChange...), board and header callbacks, `labels`.
 */
import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { AlertTriangle, Check, History, Link2, Maximize, Minus, Plus, RotateCcw, SquarePen, Workflow } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { Spinner } from "@/components/spinner";
import { IconButton } from "@/components/icon-button";
import type { ChatComposerProps } from "@/components/chat-composer";
import { useFitScale } from "@/lib/use-fit-scale";
import { ChatLayout, type ChatLayoutProps } from "../_layouts";

export interface RunAgent {
  id: string;
  name: string;
  /** Mark shown in the card header. */
  icon: ReactNode;
  /** "Pulls the numbers". */
  role: string;
  /** "Sonnet 5.5". */
  model: string;
  /** Steps the first agent goes through (only the first agent animates). */
  steps?: string[];
}

/** UI text of the agent run screen that is not data. */
export interface AgentRunLabels {
  zoomOut: string;
  zoomIn: string;
  fitView: string;
  resetView: string;
  history: string;
  newChat: string;
  /** Label of the composer's approval toggle (icon only; accessible name). */
  approval: string;
  /** Composer mode menu entries. */
  modeAuto: string;
  modeFast: string;
}
const defaultLabels: AgentRunLabels = {
  zoomOut: "Zoom out",
  zoomIn: "Zoom in",
  fitView: "Fit to view",
  resetView: "Reset view",
  history: "History",
  newChat: "New chat",
  approval: "Approval",
  modeAuto: "Auto",
  modeFast: "Fast",
};

export interface AgentRunScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children" | "placeholder"> {
  /**
   * Props for the collapsed rail (nav icons, user...). Nav item ids come from `nav`; `navLabels` / `sectionLabels` /
   * `brandIcon` / `onBrandClick` translate and decorate it (see `ScreenShell`).
   */
  shell: ChatLayoutProps["shell"];
  /** Props merged over the docked composer's defaults: `onSubmit`, `value` / `onValueChange`, `placeholder`, `onModeChange`, `labels`... */
  composer?: Partial<ChatComposerProps>;
  /** Override the screen's fixed text (aria-labels, composer mode names). */
  labels?: Partial<AgentRunLabels>;
  /** Conversation header title. */
  title: string;
  /** Composer placeholder. */
  placeholder: string;
  /** User message. */
  userMessage: string;
  /** First assistant message, streamed. */
  reply: string;
  /** Second assistant message shown when the run gets stuck. */
  stuckReply: string;
  /** Inline question card in the chat. */
  question: { agent: string; title: string; connect: string; skip: string };
  /** Task pill above the board. */
  task: string;
  doneLabel: string;
  needsYouLabel: string;
  workingLabel: string;
  queuedLabel: string;
  idleLabel: string;
  nothingYet: string;
  waitsLabel: string;
  orchestrator: { name: string; role: string; model: string; icon: ReactNode; steps: string[] };
  agents: RunAgent[];
  blocker: { title: string; hint: string; connect: string; skip: string };
  /** Starts the timeline at load. When false the board is frozen at `time`. */
  autoPlay?: boolean;
  /** Seconds into the timeline (start value when autoPlay). */
  time?: number;
  onConnect?: () => void;
  onSkip?: () => void;
  /** Called by the board's "zoom out" button. */
  onZoomOut?: () => void;
  /** Called by the board's "zoom in" button. */
  onZoomIn?: () => void;
  /** Called by the board's "fit to view" button. */
  onFitView?: () => void;
  /** Called by the board's "reset view" button. */
  onResetView?: () => void;
  /** Called by the conversation header's history button. */
  onHistory?: () => void;
  /** Called by the conversation header's new chat button. */
  onNewChat?: () => void;
}

/** Timeline thresholds in seconds. */
const T = { reading: 0.2, planning: 1.2, watching: 2.2, working: 2.5, hubspot: 3.4, stuck: 4.3, replyStart: 1.2, replyEnd: 3.9 };

function useClock(autoPlay: boolean, start: number) {
  const [t, setT] = useState(start);
  useEffect(() => {
    setT(start);
    if (!autoPlay) return;
    const began = performance.now() - start * 1000;
    const id = setInterval(() => setT(Math.min((performance.now() - began) / 1000, 7)), 80);
    return () => clearInterval(id);
  }, [autoPlay, start]);
  return t;
}

/** Width the board is designed for (about the board column at the reference size); narrower columns shrink it with `useFitScale`. */
const BOARD_W = 1062;
/**
 * Below 56rem of content width the conversation column (fixed 393 px by ChatLayout) and the board stack: the layout's inner
 * row becomes a scrolling column, the conversation is full width and the board keeps its aspect ratio underneath.
 */
const STACK =
  "@max-[56rem]/main:[&_main>div]:flex-col @max-[56rem]/main:[&_main>div]:overflow-y-auto! @max-[56rem]/main:[&_main>div>section]:w-full! " +
  "@max-[56rem]/main:[&_main>div>section]:border-r-0! @max-[56rem]/main:[&_main>div>section]:border-b @max-[56rem]/main:[&_main>div>div:last-child]:flex-none! " +
  "@max-[56rem]/main:[&_main>div>div:last-child]:aspect-[1062/720]";

const card = "absolute rounded-xl border bg-[#18181a] px-3 pt-2.5";

/** `dim`: the card sits under a 60% opacity wrapper, so the muted tone is lifted to stay at 4.5:1 after the fade. */
function Tag({ tone, dim, children }: { tone: "info" | "warn" | "mute"; dim?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "ml-auto inline-flex h-[1.125rem] items-center gap-1 rounded-[0.3125rem] px-1.5 text-[0.625rem]",
        tone === "info" && "bg-info-bg text-info",
        tone === "warn" && "bg-warning-bg text-warning",
        tone === "mute" && (dim ? "bg-raised text-[#d4d4d7]" : "bg-raised text-[#909096] light:text-[#68686e]"),
      )}
    >
      {children}
    </span>
  );
}

function StepRow({ state, children }: { state: "done" | "active" | "warn"; children: ReactNode }) {
  return (
    <li className={cn("flex items-center gap-1.5 text-[0.6875rem] leading-5", state === "done" ? "text-muted" : "text-fg")}>
      {state === "done" && <Check className="size-3 rounded-full bg-muted p-0.5 text-[#18181a]" strokeWidth={3} />}
      {state === "active" && <Spinner size={12} label="" className="text-info" />}
      {state === "warn" && <AlertTriangle className="size-3 text-warning" />}
      {children}
    </li>
  );
}

/** Chat + live agent board. */
export function AgentRunScreen({
  shell, composer, labels, onZoomOut, onZoomIn, onFitView, onResetView, onHistory, onNewChat, ...p
}: AgentRunScreenProps) {
  const {
    title, placeholder, userMessage, reply, stuckReply, question, task, doneLabel, needsYouLabel, workingLabel, queuedLabel, idleLabel,
    nothingYet, waitsLabel, orchestrator, agents, blocker, autoPlay, time, onConnect, onSkip, ...rest
  } = p;
  const L = { ...defaultLabels, ...labels };
  const reduced = useReducedMotion();
  const t = useClock((p.autoPlay ?? true) && !reduced, p.time ?? 0);
  const stuck = t >= T.stuck;
  const chars = Math.round(Math.max(0, Math.min(1, (t - T.replyStart) / (T.replyEnd - T.replyStart))) * p.reply.length);
  const orchDone = t >= T.watching ? 2 : t >= T.planning ? 1 : 0;
  const orchVisible = t >= T.watching ? 3 : t >= T.planning ? 2 : t >= T.reading ? 1 : 0;
  const fit = useFitScale<HTMLDivElement>(BOARD_W);
  const research = p.agents[0];
  const working = t >= T.working;
  const rState: "idle" | "work" | "stuck" = stuck ? "stuck" : working ? "work" : "idle";
  const X = [162, 407, 654, 901];
  const wire = (cx: number) => `M531 377 V404 Q531 416 ${531 + Math.sign(cx - 531) * 12} 416 H${cx - Math.sign(cx - 531) * 12} Q${cx} 416 ${cx} 428 V455`;

  const board = (
    <div
      ref={fit.ref}
      className="relative h-full w-full"
      style={{ ...fit.style, backgroundImage: "radial-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px)", backgroundSize: "24px 24px" }}
    >
      <div className="absolute left-3 top-3 flex h-8 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[0.875rem] text-fg [&_svg]:size-4 [&_svg]:text-muted">
        <Workflow />
        {p.task}
      </div>
      <div className="absolute right-3 top-3 flex items-center gap-2">
        <span className="inline-flex h-8 items-center rounded-lg bg-surface px-3 text-[0.875rem] text-muted">0/{p.agents.length} {p.doneLabel}</span>
        {stuck && (
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-warning-bg px-3 text-[0.875rem] text-warning">
            <AlertTriangle className="size-3.5" />
            {p.needsYouLabel}
          </span>
        )}
      </div>

      <svg className="pointer-events-none absolute inset-0 size-full" fill="none" aria-hidden>
        {X.slice(0, p.agents.length).map((cx, i) => {
          const amber = stuck && i === 0;
          return (
            <g key={cx} stroke={amber ? "#b78b45" : "rgb(255 255 255 / 0.18)"} strokeWidth="1.2">
              <path d={wire(cx)} strokeDasharray={amber ? "5 4" : undefined} />
              <circle cx={cx} cy="455" r="3" fill="#18181a" />
            </g>
          );
        })}
        <circle cx="531" cy="377" r="3.5" fill="#18181a" stroke="#4c9eeb" strokeWidth="1.2" />
        {stuck && <path d="M162 591 V599" stroke="#b78b45" strokeWidth="1.2" />}
      </svg>

      <div className={cn(card, "border-line-strong")} style={{ left: 420, top: 241, width: 222, height: 137 }}>
        <div className="flex items-center gap-1.5 text-[0.75rem] font-medium text-fg [&_svg]:size-3.5">
          {p.orchestrator.icon}
          {p.orchestrator.name}
          <Tag tone="info">
            <Spinner size={9} label="" className="text-info" />
            {p.workingLabel}
          </Tag>
        </div>
        <div className="mt-1.5 text-[0.65625rem] text-muted">
          {p.orchestrator.role} · {p.orchestrator.model} · {orchDone}/{p.orchestrator.steps.length}
        </div>
        <ul className="mt-1.5">
          {p.orchestrator.steps.slice(0, orchVisible).map((s, i) => (
            <StepRow key={s} state={i < orchDone ? "done" : "active"}>
              {s}
            </StepRow>
          ))}
        </ul>
      </div>

      {p.agents.map((a, i) => {
        const first = i === 0;
        const mode = first ? rState : working ? "queued" : "idle";
        const dim = mode !== "work" && mode !== "stuck" && !first;
        const steps = first ? (a.steps ?? []).slice(0, t >= T.hubspot || stuck ? 2 : working ? 1 : 0) : [];
        const done = first ? (stuck ? 1 : t >= T.hubspot ? 1 : 0) : 0;
        return (
          <div
            key={a.id}
            className={cn(card, mode === "stuck" ? "border-[#8a6a35]" : "border-line", dim && "opacity-60")}
            style={{ left: X[i]! - 111, top: 455, width: 223, height: 136 }}
          >
            <div className="flex items-center gap-1.5 text-[0.75rem] font-medium text-fg [&_svg]:size-3.5">
              {a.icon}
              {a.name}
              {mode === "work" && (
                <Tag tone="info">
                  <Spinner size={9} label="" className="text-info" />
                  {p.workingLabel}
                </Tag>
              )}
              {mode === "stuck" && (
                <Tag tone="warn">
                  <AlertTriangle className="size-2.5" />
                  {p.needsYouLabel}
                </Tag>
              )}
              {mode === "queued" && <Tag tone="mute" dim={dim}>{p.queuedLabel}</Tag>}
              {mode === "idle" && <Tag tone="mute" dim={dim}>{p.idleLabel}</Tag>}
            </div>
            <div className={cn("mt-1.5 text-[0.65625rem]", dim ? "text-[#cdcdd0]" : "text-muted")}>
              {a.role} · {a.model}
              {first && steps.length > 0 ? ` · ${done}/${a.steps?.length ?? 0}` : ""}
            </div>
            {steps.length > 0 ? (
              <ul className="mt-1.5">
                {steps.map((s, k) => (
                  <StepRow key={s} state={k < done ? "done" : stuck ? "warn" : "active"}>
                    {s}
                  </StepRow>
                ))}
              </ul>
            ) : (
              <div className={cn("mt-3 text-[0.65625rem]", dim ? "text-[#cdcdd0]" : "text-[#909096] light:text-[#68686e]")}>{mode === "idle" ? p.nothingYet : p.waitsLabel}</div>
            )}
          </div>
        );
      })}

      {stuck && (
        <div className={cn(card, "border-[#8a6a35] pb-2")} style={{ left: 51, top: 599, width: 223, height: 86 }}>
          <div className="flex items-center gap-1.5 text-[0.71875rem] font-medium text-fg">
            <AlertTriangle className="size-3 text-warning" />
            {p.blocker.title}
          </div>
          <div className="mt-0.5 text-[0.65625rem] text-muted">{p.blocker.hint}</div>
          <div className="mt-2 flex items-center gap-2">
            <button type="button" onClick={p.onConnect} className="inline-flex h-[1.375rem] items-center gap-1 rounded-md bg-raised px-2 text-[0.6875rem] text-fg hover:bg-hover">
              <Link2 className="size-3" />
              {p.blocker.connect}
            </button>
            <button type="button" onClick={p.onSkip} className="text-[0.6875rem] text-muted hover:text-fg">
              {p.blocker.skip}
            </button>
          </div>
        </div>
      )}

      <div className="absolute bottom-3 left-3 flex items-center gap-0.5 rounded-lg border border-line bg-surface p-1">
        <IconButton aria-label={L.zoomOut} size="sm" onClick={onZoomOut}><Minus /></IconButton>
        <IconButton aria-label={L.zoomIn} size="sm" onClick={onZoomIn}><Plus /></IconButton>
        <IconButton aria-label={L.fitView} size="sm" onClick={onFitView}><Maximize /></IconButton>
        <IconButton aria-label={L.resetView} size="sm" onClick={onResetView}><RotateCcw /></IconButton>
      </div>
    </div>
  );

  return (
    <ChatLayout
      {...rest}
      className={cn(STACK, rest.className)}
      shell={shell}
      title={p.title}
      titleIcon={<span className="inline-flex size-6 items-center justify-center rounded-md bg-info-bg text-info"><Workflow className="!size-4" /></span>}
      headerActions={
        <>
          <IconButton aria-label={L.history} size="sm" onClick={onHistory}><History /></IconButton>
          <IconButton aria-label={L.newChat} size="sm" onClick={onNewChat}><SquarePen /></IconButton>
        </>
      }
      composer={{
        placeholder: p.placeholder,
        approvalLabel: L.approval,
        modes: [
          { value: "auto", label: L.modeAuto },
          { value: "fast", label: L.modeFast },
        ],
        defaultMode: "auto",
        onAttach: () => {},
        onVoice: () => {},
        approvalIconOnly: true,
        minHeight: 64,
        ...composer,
      }}
      rail={board}
    >
      <div className="ml-auto max-w-[18.75rem] rounded-xl bg-surface px-3 py-2 @max-[30rem]/main:max-w-full text-[0.875rem] leading-5 text-fg">{p.userMessage}</div>
      {chars > 0 && (
        <p className="text-[0.875rem] leading-5 text-fg">
          {p.reply.slice(0, chars)}
          {chars < p.reply.length && <span className="ml-0.5 inline-block h-3.5 w-[0.125rem] translate-y-0.5 bg-info" />}
        </p>
      )}
      {stuck && (
        <>
          <p className="text-[0.875rem] leading-5 text-fg">{p.stuckReply}</p>
          <div className="rounded-xl bg-surface p-3">
            <div className="flex items-center gap-1.5 text-[0.8125rem] text-muted">
              {research?.icon}
              {p.question.agent}
            </div>
            <div className="mt-2 text-[0.875rem] font-medium text-fg">{p.question.title}</div>
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" variant="secondary" leadingIcon={<Link2 />} onClick={p.onConnect}>{p.question.connect}</Button>
              <Button size="sm" variant="ghost" onClick={p.onSkip}>{p.question.skip}</Button>
            </div>
          </div>
        </>
      )}
    </ChatLayout>
  );
}
