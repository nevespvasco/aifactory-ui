/**
 * Screen: AI chat that tests an integration. Conversation on the left (resizable), a connection panel on the right:
 * what the connection is, its settings, and a list of checks that pass one after the other while the test runs.
 * Reuses: _layouts ChatLayout (+ ChatComposer), @/components/icon-button, lucide-react.
 * Wiring: `shell` (rail), `composer` (send a message), `connection` / `settings` / `checks` (data), `onTest`, `onHistory`,
 * `onNewChat`, `onCheckSelect`, chat width (`chatWidth` / `defaultChatWidth` / `onChatWidthChange`, drag or arrow keys), `labels`.
 */
import { useRef, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Check, History, SquarePen, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconButton } from "@/components/icon-button";
import type { ChatComposerProps } from "@/components/chat-composer";
import { useControllableState } from "@/lib/use-controllable-state";
import { ChatLayout, type ChatLayoutProps } from "../_layouts";

/** State of one check. */
export type ConnectionCheckStatus = "passed" | "running" | "pending" | "failed";
/** State of the whole test, shown by the badge next to the connection's name. */
export type ConnectionTestState = "testing" | "passed" | "failed" | "idle";

/** One check of the connection test. */
export interface ConnectionCheck {
  id: string;
  title: string;
  /** Line under the title ("200 OK from api.openai.com", "Checking…", "Not run yet"). */
  detail: string;
  status: ConnectionCheckStatus;
  /** Time the check took, shown at the right once it has run ("142ms"). */
  duration?: string;
}
/** One row of the settings list. */
export interface ConnectionSetting {
  id: string;
  label: string;
  /** Leading icon of the label. */
  icon?: ReactNode;
  value: string;
  /** Show the value in a monospace font. Default true. */
  mono?: boolean;
}

/** UI text of the connection chat screen that is not data. */
export interface AiChatConnectionLabels {
  history: string;
  newChat: string;
  /** Label of the composer's approval toggle. */
  approval: string;
  modeAuto: string;
  modeFast: string;
  /** Accessible name of the drag handle between the conversation and the panel. */
  resizeChat: string;
  /** Accessible name of the connection panel. */
  connection: (name: string) => string;
  /** Accessible name of one check row. */
  check: (check: ConnectionCheck, statusWord: string) => string;
  /** Word for each check state in a check's accessible name. */
  statusWords: Record<ConnectionCheckStatus, string>;
}
const defaultLabels: AiChatConnectionLabels = {
  history: "History",
  newChat: "New chat",
  approval: "Request approval",
  modeAuto: "Auto",
  modeFast: "Fast",
  resizeChat: "Resize the chat",
  connection: (name) => `${name} connection`,
  check: (c, word) => (c.status === "passed" || c.status === "failed" ? `${c.title}, ${word}: ${c.detail}` : `${c.title}, ${word}`),
  statusWords: { passed: "passed", running: "running", pending: "not run", failed: "failed" },
};

export interface AiChatConnectionProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children" | "placeholder"> {
  /** Props for the collapsed rail (nav icons, user...); also accepts `navLabels`, `sectionLabels`, `brandIcon`, `onBrandClick`. */
  shell: ChatLayoutProps["shell"];
  /** Props merged over the docked composer's defaults: `onSubmit`, `value` / `onValueChange`, `placeholder`, `onModeChange`, `labels`... */
  composer?: Partial<ChatComposerProps>;
  /** Override the screen's fixed text. */
  labels?: Partial<AiChatConnectionLabels>;
  /** Conversation title in the header. */
  title: string;
  placeholder: string;
  userMessage: string;
  answer: ReactNode;
  /** The connection the panel is about. */
  connection: { name: string; icon: ReactNode; description: string };
  /** Badge next to the name; "testing" shows a spinner and disables the test button. */
  status: { state: ConnectionTestState; label: string };
  settingsTitle: string;
  settings: ConnectionSetting[];
  checksTitle: string;
  /** Text at the right of the checks title ("Testing…"). */
  checksStatus?: string;
  checks: ConnectionCheck[];
  testLabel: string;
  /** Called by the "Test connection" button. */
  onTest?: () => void;
  /** Called with the check id and the check when a row is pressed. Makes the rows buttons. */
  onCheckSelect?: (id: string, check: ConnectionCheck) => void;
  /** Called by the conversation header's history button. */
  onHistory?: () => void;
  /** Called by the conversation header's new chat button. */
  onNewChat?: () => void;
  /** Width of the conversation column in native px (controlled). */
  chatWidth?: number;
  /** Initial width of the conversation column. Default 403. */
  defaultChatWidth?: number;
  /** Called with the next width while the handle is dragged or moved with the arrow keys. */
  onChatWidthChange?: (width: number) => void;
  /** Smallest width of the conversation column. Default 300. */
  minChatWidth?: number;
  /** Largest width of the conversation column. Default 640. */
  maxChatWidth?: number;
}

const ring = "ring-card";
/** Below 56rem of content width the conversation and the panel stack: the layout's row scrolls as a column and the panel gets a fixed height. */
const STACK =
  "@max-[56rem]/main:[&_main>div]:flex-col @max-[56rem]/main:[&_main>div]:overflow-y-auto! @max-[56rem]/main:[&_main>div>section]:w-full! " +
  "@max-[56rem]/main:[&_main>div>section]:border-b @max-[56rem]/main:[&_main>div>div:last-child]:flex-none! " +
  "@max-[56rem]/main:[&_main>div>div:last-child]:h-[44rem]!";
const ACCENT = "text-[#4fb0fe] light:text-[#005bb0]";
const OK = "text-[#7dcf9f] light:text-[#197a45]";

function Spinner({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className={cn("animate-spin [animation-duration:0.8s]", className)}>
      <circle cx="8" cy="8" r="6" opacity="0.25" />
      <path d="M14 8a6 6 0 0 0-6-6" />
    </svg>
  );
}

function PixelMark() {
  return (
    <span aria-hidden className="grid size-[12.8px] grid-cols-3 gap-[1.3px]">
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className="block rounded-[0.85px] bg-[#4d8dff]/85 [--pixel-min:0.3] [animation:ui-pixel_1.2s_ease-in-out_infinite_both] light:bg-[#2a6fd6]"
          style={{ animationDelay: `${0.12 * ((i % 3) + Math.floor(i / 3))}s` }}
        />
      ))}
    </span>
  );
}

function CheckGlyph({ status }: { status: ConnectionCheckStatus }) {
  const box = "grid size-[23px] shrink-0 place-items-center rounded-[5.1px] [&_svg]:size-[12.8px]";
  if (status === "passed") return <span aria-hidden className={cn(box, "bg-[#7dcf9f]/14", OK)}><Check strokeWidth={2.2} /></span>;
  if (status === "failed") return <span aria-hidden className={cn(box, "bg-danger-bg text-danger")}><X strokeWidth={2.2} /></span>;
  if (status === "running") return <span aria-hidden className={cn(box, "bg-white/6 text-muted")}><Spinner /></span>;
  return <span aria-hidden className={cn(box, "[box-shadow:inset_0_0_0_1.7px_rgb(255_255_255/0.14)] light:[box-shadow:inset_0_0_0_1.7px_rgb(0_0_0/0.14)]")} />;
}

function CheckRow({ c, first, label, onSelect }: { c: ConnectionCheck; first: boolean; label: string; onSelect?: () => void }) {
  const body = (
    <>
      <CheckGlyph status={c.status} />
      <span className="ml-[12.8px] flex min-w-0 flex-1 flex-col gap-[4.3px] text-left">
        <b className={cn("text-[13.77px] font-medium leading-[17px]", c.status === "pending" ? "text-muted" : "text-white")}>{c.title}</b>
        <small
          className={cn(
            "text-[12.71px] leading-[16.2px] text-muted",
            c.status === "running" && "animate-shine [-webkit-text-fill-color:transparent] bg-[linear-gradient(90deg,rgb(255_255_255/0.3)_0%,rgb(255_255_255/0.9)_50%,rgb(255_255_255/0.3)_100%)] bg-[length:200%_100%] bg-clip-text light:bg-[linear-gradient(90deg,rgb(0_0_0/0.3)_0%,rgb(0_0_0/0.9)_50%,rgb(0_0_0/0.3)_100%)]",
          )}
        >
          {c.detail}
        </small>
      </span>
      {c.duration && <small className="ml-3 text-[12.71px] leading-[16.2px] tabular-nums text-muted">{c.duration}</small>}
    </>
  );
  const row = cn(
    "flex h-[63.7px] items-center pl-[15.4px] pr-[14.5px]",
    !first && "border-t-[0.85px] border-white/8",
  );
  return (
    <li aria-label={label} className={onSelect ? undefined : row}>
      {onSelect ? (
        <button type="button" onClick={onSelect} className={cn(row, "w-full transition-colors hover:bg-white/3")}>
          {body}
        </button>
      ) : (
        body
      )}
    </li>
  );
}

/** Connection test chat screen. */
export function AiChatConnection({
  shell, composer, labels, title, placeholder, userMessage, answer, connection, status, settingsTitle, settings, checksTitle, checksStatus, checks, testLabel,
  onTest, onCheckSelect, onHistory, onNewChat, chatWidth, defaultChatWidth, onChatWidthChange, minChatWidth = 300, maxChatWidth = 640, className, ...rest
}: AiChatConnectionProps) {
  const L = { ...defaultLabels, ...labels, statusWords: { ...defaultLabels.statusWords, ...labels?.statusWords } };
  const [width, setWidth] = useControllableState<number>({ value: chatWidth, defaultValue: defaultChatWidth ?? 403, onChange: onChatWidthChange });
  const clamp = (v: number) => Math.round(Math.min(maxChatWidth, Math.max(minChatWidth, v)));
  const drag = useRef<{ x: number; w: number; scale: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const scale = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
    drag.current = { x: e.clientX, w: width, scale: scale || 1 };
    el.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d) setWidth(clamp(d.w + (e.clientX - d.x) / d.scale));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 40 : 10;
    if (e.key === "ArrowLeft") setWidth(clamp(width - step));
    else if (e.key === "ArrowRight") setWidth(clamp(width + step));
    else if (e.key === "Home") setWidth(minChatWidth);
    else if (e.key === "End") setWidth(maxChatWidth);
    else return;
    e.preventDefault();
  };
  const testing = status.state === "testing";
  const edge = "[box-shadow:inset_-0.5px_0_0_0_rgb(255_255_255/0.08)] light:[box-shadow:inset_-0.5px_0_0_0_rgb(0_0_0/0.08)]";
  const panel = (
    <section aria-label={L.connection(connection.name)} className={cn("absolute inset-0 overflow-y-auto bg-surface px-5", edge)}>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={L.resizeChat}
        aria-valuemin={minChatWidth}
        aria-valuemax={maxChatWidth}
        aria-valuenow={width}
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={onKey}
        className="absolute -left-[6.8px] top-0 z-10 h-full w-[12.8px] cursor-col-resize touch-none outline-none focus-visible:bg-white/8"
      />
      <div className="mx-auto w-full max-w-[619px] pt-[31.6px] pb-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-[12.8px]">
            <span className={cn("grid size-[38.4px] shrink-0 place-items-center rounded-[10.2px] bg-surface text-white [&_svg]:size-[18.8px]", ring)}>{connection.icon}</span>
            <div>
              <h2 className="text-[15.89px] font-semibold leading-[20.5px] text-white">{connection.name}</h2>
              <small className="mt-[3.4px] block text-[12.71px] leading-[16.2px] text-muted">{connection.description}</small>
            </div>
          </div>
          <span className={cn("inline-flex h-[23px] items-center rounded-[5.1px] pl-[7.7px] pr-[9.4px] text-[12.71px] font-medium", status.state === "passed" ? "bg-[#7dcf9f]/14" : status.state === "failed" ? "bg-danger-bg" : "bg-[#4fb0fe]/14 light:bg-[#0070d6]/14", status.state === "passed" ? OK : status.state === "failed" ? "text-danger" : ACCENT)}>
            {testing && <Spinner className="mr-[4.3px] size-[12.8px]" />}
            {status.label}
          </span>
        </header>
        <h3 className="mt-[28.2px] text-[12.71px] font-medium leading-[16.2px] text-muted">{settingsTitle}</h3>
        <dl className="mt-[13.7px] overflow-hidden rounded-[10.2px] bg-white/5">
          {settings.map((s, i) => (
            <div key={s.id} className={cn("flex items-center pl-[15.4px]", i === 0 ? "h-[50.3px]" : "h-[51.2px] border-t-[0.85px] border-white/8")}>
              <dt className="flex w-[147.6px] shrink-0 items-center gap-[8.5px] text-[13.77px] leading-[17px] text-white/50 [&_svg]:size-[14.5px] [&_svg]:shrink-0 [&_svg]:stroke-[1.5]">
                {s.icon}
                {s.label}
              </dt>
              <dd title={s.value} className={cn("min-w-0 flex-1 truncate pr-[15.4px] text-[12.71px] leading-[14.5px] text-white/90", s.mono !== false && "font-mono")}>{s.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-[27.3px] flex items-center justify-between">
          <h3 className="text-[12.71px] font-medium leading-[16.2px] text-muted">{checksTitle}</h3>
          {checksStatus && <small className="text-[12.71px] leading-[16.2px] tabular-nums text-muted">{checksStatus}</small>}
        </div>
        <ol className={cn("mt-[13.7px] overflow-hidden rounded-[10.2px]", ring)}>
          {checks.map((c, i) => (
            <CheckRow key={c.id} c={c} first={i === 0} label={L.check(c, L.statusWords[c.status])} onSelect={onCheckSelect && (() => onCheckSelect(c.id, c))} />
          ))}
        </ol>
        <div className="mt-[25.6px] flex justify-end">
          <button
            type="button"
            disabled={testing}
            onClick={onTest}
            className={cn("inline-flex h-[29.9px] items-center rounded-[6px] bg-surface pl-[11px] pr-[10.2px] text-[13.77px] font-medium text-white/90 transition-colors hover:bg-white/6 disabled:opacity-50", ring)}
          >
            <Spinner className="mr-[6px] size-[13.65px] text-muted" />
            {testLabel}
          </button>
        </div>
      </div>
    </section>
  );
  return (
    <ChatLayout
      {...rest}
      className={cn("[&_main>div>section:first-child]:![box-shadow:none]", STACK, className)}
      shell={shell}
      title={title}
      threadWidth={width}
      titleIcon={
        <span className={cn("inline-flex size-[25.6px] items-center justify-center rounded-[7.7px] bg-surface", ring)}>
          <PixelMark />
        </span>
      }
      headerActions={
        <span className="-mr-[5.9px] flex items-center gap-[1.7px]">
          <IconButton aria-label={L.history} variant="ghost" size="md" className="size-[30px] [&_svg]:size-[16.2px]" onClick={onHistory}><History /></IconButton>
          <IconButton aria-label={L.newChat} variant="ghost" size="md" className="size-[30px] [&_svg]:size-[16.2px]" onClick={onNewChat}><SquarePen /></IconButton>
        </span>
      }
      composer={{
        placeholder,
        approvalLabel: L.approval,
        modes: [{ value: "auto", label: L.modeAuto }, { value: "fast", label: L.modeFast }],
        defaultMode: "auto",
        onAttach: () => {},
        onVoice: () => {},
        approvalIconOnly: true,
        ...composer,
      }}
      rail={panel}
    >
      <div className="ml-auto mt-[2.6px] max-w-[313px] rounded-[12.8px] bg-white/6 px-3 py-[10.6px] text-[13.77px] leading-[19.2px] text-fg">{userMessage}</div>
      <p className="mt-[5px] text-[13.77px] leading-[19.2px] text-fg">{answer}</p>
    </ChatLayout>
  );
}
