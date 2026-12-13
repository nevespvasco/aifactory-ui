import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import { CircleAlert, Info, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type ToastType = "default" | "success" | "warning" | "error" | "info" | "loading";

export interface ToastAction {
  /** Button label. */
  label: string;
  /** Called on press; the toast is dismissed afterwards. */
  onClick: () => void;
}

export interface ToastOptions {
  /** Reuse an id to update an existing toast in place. */
  id?: string;
  /** Second line. */
  description?: ReactNode;
  /** Leading icon; overrides the icon implied by the type. */
  icon?: ReactNode;
  /** Inline action, e.g. Undo. */
  action?: ToastAction;
  /** Auto-dismiss delay in ms. `Infinity` keeps it until dismissed. Loading toasts never time out. */
  duration?: number;
}

export interface ToastData extends ToastOptions {
  id: string;
  title: ReactNode;
  type: ToastType;
  /** Bumped on every update so the timer restarts. */
  rev: number;
}

export interface ToastApi {
  /** Shows a plain toast and returns its id. */
  (title: ReactNode, options?: ToastOptions): string;
  success: (title: ReactNode, options?: ToastOptions) => string;
  warning: (title: ReactNode, options?: ToastOptions) => string;
  error: (title: ReactNode, options?: ToastOptions) => string;
  info: (title: ReactNode, options?: ToastOptions) => string;
  loading: (title: ReactNode, options?: ToastOptions) => string;
  /** Shows a loading toast that resolves into a success or error toast. */
  promise: <T>(
    promise: Promise<T>,
    messages: {
      loading: ReactNode | ({ title: ReactNode } & ToastOptions);
      success: ReactNode | ({ title: ReactNode } & ToastOptions) | ((value: T) => { title: ReactNode } & ToastOptions);
      error: ReactNode | ({ title: ReactNode } & ToastOptions) | ((error: unknown) => { title: ReactNode } & ToastOptions);
    },
  ) => string;
  /** Dismisses one toast, or all when no id is given. */
  dismiss: (id?: string) => void;
}

export interface ToastStore {
  toast: ToastApi;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => ToastData[];
}

const isMessage = (m: unknown): m is { title: ReactNode } & ToastOptions =>
  typeof m === "object" && m !== null && "title" in (m as object);

/** Creates an isolated toast queue. Most apps use the shared `toast` export instead. */
export function createToastStore(): ToastStore {
  let toasts: ToastData[] = [];
  let counter = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  const push = (type: ToastType, title: ReactNode, options: ToastOptions = {}) => {
    const id = options.id ?? `toast-${++counter}`;
    const existing = toasts.find((t) => t.id === id);
    if (existing) {
      toasts = toasts.map((t) =>
        t.id === id ? { description: undefined, icon: undefined, action: undefined, duration: undefined, ...options, id, title, type, rev: t.rev + 1 } : t,
      );
    } else {
      toasts = [{ ...options, id, title, type, rev: 0 }, ...toasts];
    }
    emit();
    return id;
  };

  const toast = ((title: ReactNode, options?: ToastOptions) => push("default", title, options)) as ToastApi;
  toast.success = (t, o) => push("success", t, o);
  toast.warning = (t, o) => push("warning", t, o);
  toast.error = (t, o) => push("error", t, o);
  toast.info = (t, o) => push("info", t, o);
  toast.loading = (t, o) => push("loading", t, o);
  toast.dismiss = (id) => {
    toasts = id ? toasts.filter((t) => t.id !== id) : [];
    emit();
  };
  toast.promise = (promise, messages) => {
    const loading = isMessage(messages.loading) ? messages.loading : { title: messages.loading };
    const id = push("loading", loading.title, loading);
    const settle = (type: ToastType, m: unknown, arg: unknown) => {
      const resolved = typeof m === "function" ? (m as (a: unknown) => { title: ReactNode } & ToastOptions)(arg) : m;
      const msg = isMessage(resolved) ? resolved : { title: resolved as ReactNode };
      if (toasts.some((t) => t.id === id)) push(type, msg.title, { ...msg, id });
    };
    promise.then(
      (value) => settle("success", messages.success, value),
      (error) => settle("error", messages.error, error),
    );
    return id;
  };

  return {
    toast,
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getSnapshot: () => toasts,
  };
}

const defaultStore = createToastStore();
/** Shared toast function: `toast("Saved")`, `toast.success(...)`, `toast.promise(...)`. */
export const toast = defaultStore.toast;

/** Every piece of UI text built in, so the toaster can be translated. The region name has its own `label` prop. */
export interface ToasterLabels {
  /** Accessible name of a toast's dismiss button. */
  dismiss: string;
  /** Name of the loading state; the live region announces the toast text itself. */
  loading: string;
}

const defaultLabels: ToasterLabels = { dismiss: "Dismiss notification", loading: "Loading" };

export interface ToasterProps extends Omit<HTMLAttributes<HTMLOListElement>, "children"> {
  /** Queue to render. Defaults to the shared one behind `toast`. */
  store?: ToastStore;
  /** Default auto-dismiss delay in ms. */
  duration?: number;
  /** How many toasts stay visible in the stack. */
  visibleToasts?: number;
  /** Key that moves focus to the newest toast. */
  hotkey?: string;
  /** Where the stack sits. `inline` renders it in the normal flow (as in the recording). */
  position?: "inline" | "top-center" | "top-right" | "bottom-center" | "bottom-right";
  /** Thin countdown line along the bottom edge of the front toast. */
  showProgress?: boolean;
  /** Accessible name of the region. */
  label?: string;
  /** Override any built-in UI text. */
  labels?: Partial<ToasterLabels>;
  /** Called with the toast's id and data when the Toaster dismisses it: the close button, Escape, its action or its timer. */
  onDismiss?: (id: string, toast: ToastData) => void;
}

const OFFSET = 11;
const GAP = 11;
const SCALE = 0.05;
const QUINT = "cubic-bezier(0.22,1,0.36,1)";

const positions: Record<NonNullable<ToasterProps["position"]>, string> = {
  inline: "relative",
  "top-center": "fixed left-1/2 top-4 z-50 -translate-x-1/2",
  "top-right": "fixed right-4 top-4 z-50",
  "bottom-center": "fixed bottom-4 left-1/2 z-50 -translate-x-1/2",
  "bottom-right": "fixed bottom-4 right-4 z-50",
};

interface Shown {
  data: ToastData;
  leaving: boolean;
}

/** Renders the toast stack: newest in front, older ones peeking out below; timers pause on hover and focus. */
export function Toaster({
  store = defaultStore,
  duration = 9000,
  visibleToasts = 3,
  hotkey = "F8",
  position = "inline",
  showProgress = true,
  label = "Notifications",
  labels,
  onDismiss,
  className,
  style,
  ...rest
}: ToasterProps) {
  const t = { ...defaultLabels, ...labels };
  const toasts = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const reduce = useReducedMotion();
  const regionRef = useRef<HTMLOListElement>(null);
  const [paused, setPaused] = useState(false);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const reportHeight = useCallback((id: string, h: number) => setHeights((prev) => (prev[id] === h ? prev : { ...prev, [id]: h })), []);
  const [shown, setShown] = useState<Shown[]>(() => toasts.map((data) => ({ data, leaving: false })));
  const scheduled = useRef(new Set<string>());

  useLayoutEffect(() => {
    setShown((prev) => {
      const ids = new Set(toasts.map((d) => d.id));
      const ghosts = prev.filter((s) => !ids.has(s.data.id)).map((s) => ({ ...s, leaving: true }));
      return [...toasts.map((data) => ({ data, leaving: false })), ...ghosts];
    });
  }, [toasts]);

  useEffect(() => {
    const timers: number[] = [];
    shown.forEach((s) => {
      if (!s.leaving || scheduled.current.has(s.data.id)) return;
      scheduled.current.add(s.data.id);
      timers.push(
        window.setTimeout(() => {
          scheduled.current.delete(s.data.id);
          setShown((prev) => prev.filter((x) => !(x.leaving && x.data.id === s.data.id)));
        }, 460),
      );
    });
  }, [shown]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== hotkey) return;
      const first = regionRef.current?.querySelector<HTMLElement>("[data-toast]:not([data-leaving])");
      if (first) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey]);

  const [gate, setGate] = useState<ReadonlySet<string>>(() => new Set());
  const latestIds = useRef<string[]>([]);
  latestIds.current = toasts.map((d) => d.id);
  useEffect(() => {
    if (!latestIds.current.some((id) => !gate.has(id))) {
      if (gate.size && [...gate].some((id) => !latestIds.current.includes(id))) setGate(new Set(latestIds.current));
      return;
    }
    if (reduce) {
      setGate(new Set(latestIds.current));
      return;
    }
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setGate(new Set(latestIds.current)));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [toasts, gate, reduce]);

  const active = shown.filter((s) => !s.leaving);
  const leaving = shown.filter((s) => s.leaving);
  const expanded = paused;
  const frontHeight = (active[0] && heights[active[0].data.id]) || 60;
  const depth = Math.min(Math.max(toasts.length - 1, 0), visibleToasts - 1);
  const listed = expanded ? active : active.slice(0, visibleToasts + 1);
  const offsets: number[] = [];
  const ranks: number[] = [];
  let running = 0;
  let rank = 0;
  listed.forEach((item) => {
    const entered = gate.has(item.data.id);
    offsets.push(running);
    ranks.push(entered ? rank : 0);
    if (entered) {
      rank += 1;
      running += (heights[item.data.id] || frontHeight) + GAP;
    }
  });
  const expandedHeight = Math.max(0, running - GAP);
  const announced: ToastData | undefined = toasts[0];
  const announce = announced ? (
    <>
      {announced.title}
      {announced.description}
    </>
  ) : null;

  return (
    <section aria-label={`${label} (${hotkey})`} className={cn("w-[22.25rem] max-w-full", positions[position], className)} style={style}>
      <ol
        ref={regionRef}
        tabIndex={-1}
        {...rest}
        onPointerEnter={(e) => {
          rest.onPointerEnter?.(e);
          setPaused(true);
        }}
        onPointerLeave={(e) => {
          rest.onPointerLeave?.(e);
          setPaused(false);
        }}
        onFocus={(e) => {
          rest.onFocus?.(e);
          setPaused(true);
        }}
        onBlur={(e) => {
          rest.onBlur?.(e);
          setPaused(false);
        }}
        className="relative"
        style={{ height: toasts.length ? (expanded ? expandedHeight : frontHeight + depth * OFFSET) : 0, transition: reduce ? undefined : `height 0.44s ${QUINT}` }}
      >
        {listed.map((item, i) => (
          <ToastItem
            key={item.data.id}
            data={item.data}
            index={ranks[i]}
            entered={gate.has(item.data.id)}
            hidden={!expanded && ranks[i] >= visibleToasts}
            expanded={expanded}
            offset={offsets[i]}
            frontHeight={frontHeight}
            onHeight={reportHeight}
            paused={paused}
            duration={item.data.duration ?? duration}
            showProgress={showProgress}
            reduce={!!reduce}
            labels={t}
            onDismiss={() => {
              onDismiss?.(item.data.id, item.data);
              store.toast.dismiss(item.data.id);
            }}
          />
        ))}
        {leaving.map((item) => (
          <ToastItem
            key={item.data.id}
            data={item.data}
            index={0}
            entered
            leaving
            hidden={false}
            expanded={false}
            offset={0}
            frontHeight={frontHeight}
            paused={paused}
            duration={item.data.duration ?? duration}
            showProgress={false}
            reduce={!!reduce}
            labels={t}
            onDismiss={() => {}}
          />
        ))}
      </ol>
      <div role="status" aria-live="polite" aria-atomic className="sr-only !m-0 text-[14.3px] leading-[22px] text-fg-soft">
        {announced && announced.type !== "error" ? announce : null}
      </div>
      <div role="alert" aria-atomic className="sr-only !m-0">
        {announced && announced.type === "error" ? announce : null}
      </div>
    </section>
  );
}

interface ToastItemProps {
  data: ToastData;
  index: number;
  entered: boolean;
  leaving?: boolean;
  hidden: boolean;
  expanded: boolean;
  offset: number;
  frontHeight: number;
  onHeight?: (id: string, h: number) => void;
  paused: boolean;
  duration: number;
  showProgress: boolean;
  reduce: boolean;
  labels: ToasterLabels;
  onDismiss: () => void;
}

function ToastItem({ data, index, entered: gated, leaving = false, hidden, expanded, offset, frontHeight, onHeight, paused, duration, showProgress, reduce, labels, onDismiss }: ToastItemProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const entered = gated || reduce;
  const front = index === 0 && !leaving;
  const timed = data.type !== "loading" && Number.isFinite(duration);
  const remaining = useRef(duration);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el || !onHeight) return;
    onHeight(data.id, el.offsetHeight);
    const ro = new ResizeObserver(([entry]) => onHeight(data.id, entry?.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [onHeight, data.id, data.rev]);

  useEffect(() => {
    remaining.current = duration;
  }, [data.rev, duration]);

  useEffect(() => {
    if (!timed || paused || leaving) return;
    const started = performance.now();
    const timer = window.setTimeout(() => dismissRef.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [timed, paused, leaving, data.rev]);

  let transform = expanded ? `translateY(${offset}px)` : `translateY(${index * OFFSET}px) scale(${1 - index * SCALE})`;
  if (leaving) transform = "translateY(-10px) scale(0.96)";
  else if (!entered) transform = "translateY(-64px)";
  const visible = entered && !leaving && !hidden;

  return (
    <li
      data-toast
      data-leaving={leaving ? "" : undefined}
      inert={leaving || undefined}
      tabIndex={leaving ? undefined : 0}
      onKeyDown={(e) => {
        if (e.key === "Escape") onDismiss();
      }}
      style={{
        zIndex: 10 - index,
        height: front || leaving || expanded ? undefined : frontHeight,
        transformOrigin: "50% 100%",
        boxShadow: "0 0 0 0.5px rgb(255 255 255 / 0.1), 0 1px 2px 0 rgb(0 0 0 / 0.4), 0 12px 28px -10px rgb(0 0 0 / 0.6)",
        transform,
        opacity: visible ? 1 : 0,
        transition: reduce ? "none" : `transform 0.44s ${QUINT}, opacity 0.32s ease`,
      }}
      className={cn(
        "group absolute inset-x-0 top-0 rounded-[11px] bg-surface outline-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        (hidden || leaving) && "pointer-events-none",
      )}
    >
      <div
        ref={contentRef}
        className={cn("flex items-start gap-[9px] pb-[13px] pl-[13px] pr-[15.5px] pt-[13.5px] transition-opacity duration-[260ms] ease-[ease]", front || leaving || expanded ? "opacity-100" : "opacity-0")}
      >
        <ToastIcon data={data} labels={labels} />
        <div className="min-w-0 flex-1">
          <p key={`t${data.rev}`} className={cn("text-[14.3px] font-medium leading-[22px] text-white", data.rev > 0 && "animate-fade-in")}>
            {data.title}
          </p>
          {data.description ? (
            <p key={`d${data.rev}`} className={cn("text-[14.3px] leading-[22px] text-fg-soft", data.rev > 0 && "animate-fade-in")}>
              {data.description}
            </p>
          ) : null}
        </div>
        {data.action ? (
          <button
            type="button"
            tabIndex={front ? 0 : -1}
            onClick={() => {
              data.action?.onClick();
              onDismiss();
            }}
            className="-mr-[2.5px] mt-[5.5px] inline-flex h-[31px] shrink-0 items-center rounded-[6.5px] bg-white/6 px-[11px] text-[14.3px] font-medium text-white ring-card transition-colors hover:bg-white/10"
          >
            <span>{data.action.label}</span>
          </button>
        ) : null}
      </div>
      {!leaving && (front || expanded) ? (
        <button
          type="button"
          aria-label={labels.dismiss}
          onClick={onDismiss}
          className="absolute -left-2 -top-[7px] flex size-[22px] items-center justify-center rounded-[55px] bg-[#2a2a2d] text-muted opacity-0 ring-card [transition:opacity_0.16s_ease,transform_0.2s_cubic-bezier(0.22,1,0.36,1),box-shadow_0.16s_ease,color_0.16s_ease] [transform:scale(0.8)] hover:text-fg hover:shadow-[0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_0_rgb(0_0_0/0.4)] focus-visible:opacity-100 group-hover:opacity-100 group-hover:[transform:none] group-focus-within:opacity-100 group-focus-within:[transform:none]"
        >
          <X className="size-[18px] stroke-[1.5]" />
        </button>
      ) : null}
      {showProgress && timed && !leaving ? (
        <span
          key={data.rev}
          aria-hidden
          className={cn("absolute inset-x-[13px] bottom-0 h-px origin-left bg-white/12 transition-opacity duration-[260ms] ease-[ease]", !front && !expanded && "opacity-0")}
          style={{
            animation: `toast-progress ${duration}ms linear forwards`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      ) : null}
      <style>{"@keyframes toast-progress{from{transform:scaleX(1)}to{transform:scaleX(0)}}"}</style>
    </li>
  );
}

function ToastIcon({ data, labels }: { data: ToastData; labels: ToasterLabels }) {
  void labels;
  const box = "mt-[2.25px] flex size-[17.5px] shrink-0 items-center justify-center text-muted";
  if (data.icon) return <span className={cn(box, "[&_svg]:size-[17.5px] [&_svg]:stroke-[1.5]")}>{data.icon}</span>;
  switch (data.type) {
    case "loading":
      return (
        <svg aria-hidden viewBox="0 0 18 18" className={cn(box, "fill-none")}>
          <g className="origin-center animate-[spin_0.76s_linear_infinite] [transform-box:fill-box]">
            <circle cx="9" cy="9" r="6.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="9.8 29.5" />
          </g>
        </svg>
      );
    case "success":
      return <SuccessIcon />;
    case "warning":
      return <TriangleAlert className="mt-[2.25px] size-[17.5px] shrink-0 animate-pop-in stroke-[1.75] text-warning" />;
    case "error":
      return <CircleAlert className="mt-[2.25px] size-[17.5px] shrink-0 animate-pop-in stroke-[1.75] text-danger" />;
    case "info":
      return <Info className="mt-[2.25px] size-[17.5px] shrink-0 stroke-[1.75] text-info" />;
    default:
      return null;
  }
}

function SuccessIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="mt-[3px] size-4 shrink-0 animate-[ui-toaster-pop_0.46s_cubic-bezier(0.34,1.56,0.64,1)_both] motion-reduce:animate-none" fill="none">
      <style href="ui-toaster-pop" precedence="default">{"@keyframes ui-toaster-pop{from{transform:scale(0.82)}to{transform:scale(1)}}"}</style>
      <g className="origin-center animate-[spin_0.76s_linear_infinite] [transform-box:fill-box]">
        <circle cx="8" cy="8" r="6.25" className="fill-success-bg stroke-success/45" strokeWidth="1" />
      </g>
      <path
        d="M6 8.25l1.75 1.75L11 6.5"
        pathLength={1}
        strokeDasharray={1}
        className="animate-[ui-draw_0.34s_cubic-bezier(0.22,1,0.36,1)_0.16s_both] stroke-success"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
