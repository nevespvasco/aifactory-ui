import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, CircleAlert, Info, TriangleAlert, X } from "lucide-react";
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
  /** Accessible name of the spinner on loading toasts. */
  loading: string;
}

const defaultLabels: ToasterLabels = { dismiss: "Dismiss", loading: "Loading" };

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

const OFFSET = 13;
const SCALE = 0.048;

const positions: Record<NonNullable<ToasterProps["position"]>, string> = {
  inline: "relative",
  "top-center": "fixed left-1/2 top-4 z-50 -translate-x-1/2",
  "top-right": "fixed right-4 top-4 z-50",
  "bottom-center": "fixed bottom-4 left-1/2 z-50 -translate-x-1/2",
  "bottom-right": "fixed bottom-4 right-4 z-50",
};

/** Renders the toast stack: newest in front, older ones peeking out below; timers pause on hover and focus. */
export function Toaster({
  store = defaultStore,
  duration = 4000,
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
  const [frontHeight, setFrontHeight] = useState(60);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== hotkey) return;
      const first = regionRef.current?.querySelector<HTMLElement>("[data-toast]");
      if (first) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey]);

  const shown = toasts.slice(0, visibleToasts + 1);
  const depth = Math.min(Math.max(toasts.length - 1, 0), visibleToasts - 1);

  return (
    <ol
      ref={regionRef}
      role="region"
      aria-label={`${label} (${hotkey})`}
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
      className={cn("w-[22.25rem] max-w-full", positions[position], className)}
      style={{ ...style, height: toasts.length ? frontHeight + depth * OFFSET : 0, transition: "height 300ms cubic-bezier(0.22,1,0.36,1)" }}
    >
      <AnimatePresence initial>
        {shown.map((item, i) => (
          <ToastItem
            key={item.id}
            data={item}
            index={i}
            hidden={i >= visibleToasts}
            frontHeight={frontHeight}
            onHeight={i === 0 ? setFrontHeight : undefined}
            paused={paused}
            duration={item.duration ?? duration}
            showProgress={showProgress}
            reduce={!!reduce}
            labels={t}
            onDismiss={() => {
              onDismiss?.(item.id, item);
              store.toast.dismiss(item.id);
            }}
          />
        ))}
      </AnimatePresence>
    </ol>
  );
}

interface ToastItemProps {
  data: ToastData;
  index: number;
  hidden: boolean;
  frontHeight: number;
  onHeight?: (h: number) => void;
  paused: boolean;
  duration: number;
  showProgress: boolean;
  reduce: boolean;
  labels: ToasterLabels;
  onDismiss: () => void;
}

function ToastItem({ data, index, hidden, frontHeight, onHeight, paused, duration, showProgress, reduce, labels, onDismiss }: ToastItemProps) {
  const ref = useRef<HTMLLIElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const front = index === 0;
  const timed = data.type !== "loading" && Number.isFinite(duration);
  const remaining = useRef(duration);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el || !onHeight) return;
    const measure = () => onHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onHeight, data.rev]);

  useEffect(() => {
    remaining.current = duration;
  }, [data.rev, duration]);

  useEffect(() => {
    if (!timed || paused || !front) return;
    const started = performance.now();
    const timer = window.setTimeout(() => dismissRef.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [timed, paused, front, data.rev]);

  const spring = reduce ? { duration: 0 } : ({ type: "spring", stiffness: 380, damping: 34, mass: 0.9 } as const);

  return (
    <motion.li
      ref={ref}
      data-toast
      role="status"
      aria-live={data.type === "error" ? "assertive" : "polite"}
      aria-atomic
      aria-hidden={front ? undefined : true}
      tabIndex={front ? 0 : -1}
      onKeyDown={(e) => {
        if (e.key === "Escape") onDismiss();
      }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -18, scale: 0.97 }}
      animate={{
        opacity: hidden ? 0 : 1,
        y: index * OFFSET,
        scale: 1 - index * SCALE,
      }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: index * OFFSET + 8, scale: 1 - index * SCALE - 0.03, transition: { duration: 0.2 } }}
      transition={spring}
      style={{ zIndex: 10 - index, height: front ? undefined : frontHeight, transformOrigin: "50% 100%" }}
      className={cn(
        "group absolute inset-x-0 top-0 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_8px_24px_-6px_rgb(0_0_0/0.55),0_1px_2px_rgb(0_0_0/0.3)] outline-none",
        "focus-visible:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        hidden && "pointer-events-none",
      )}
    >
      <div
        ref={contentRef}
        className={cn("flex items-start gap-3 pb-4 pl-[0.8125rem] pr-[0.6875rem] pt-[0.6875rem] transition-opacity duration-200", front ? "opacity-100" : "opacity-0")}
      >
        <span className="flex h-5 w-4 shrink-0 items-center justify-center">
          <ToastIcon data={data} labels={labels} />
        </span>
        <div className="min-w-0 flex-1">
          <p key={`t${data.rev}`} className={cn("text-[0.875rem] font-medium leading-5 text-fg", data.rev > 0 && "animate-fade-in")}>
            {data.title}
          </p>
          {data.description ? (
            <p key={`d${data.rev}`} className={cn("text-[0.875rem] leading-5 text-muted", data.rev > 0 && "animate-fade-in")}>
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
            className="mt-1 inline-flex h-8 shrink-0 items-center rounded-md bg-raised px-3 text-[0.875rem] font-medium text-fg transition-[background-color,transform] duration-150 ease-out-quint hover:bg-hover active:scale-[0.97]"
          >
            {data.action.label}
          </button>
        ) : (
          <button
            type="button"
            aria-label={labels.dismiss}
            tabIndex={front ? 0 : -1}
            onClick={onDismiss}
            className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-subtle opacity-0 transition-[opacity,color,background-color] duration-150 hover:bg-raised hover:text-fg focus-visible:opacity-100 group-hover:opacity-100"
          >
            <X className="size-3.5 stroke-[1.75]" />
          </button>
        )}
      </div>
      {showProgress && timed && front ? (
        <span
          key={data.rev}
          aria-hidden
          className="absolute inset-x-3 bottom-0 h-px origin-left bg-white/[0.12]"
          style={{
            animation: `toast-progress ${duration}ms linear forwards`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      ) : null}
      <style>{"@keyframes toast-progress{from{transform:scaleX(1)}to{transform:scaleX(0)}}"}</style>
    </motion.li>
  );
}

function ToastIcon({ data, labels }: { data: ToastData; labels: ToasterLabels }) {
  if (data.icon) return <span className="flex text-muted [&_svg]:size-3.5 [&_svg]:stroke-[1.5]">{data.icon}</span>;
  switch (data.type) {
    case "loading":
      return (
        <svg viewBox="0 0 14 14" className="size-3.5 animate-[spin_0.9s_linear_infinite] text-muted" fill="none" aria-label={labels.loading}>
          <path d="M7 1.25A5.75 5.75 0 0 0 1.25 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "success":
      return (
        <span className="flex size-3.5 animate-pop-in items-center justify-center rounded-full border border-success/45 bg-success-bg text-success">
          <Check className="size-2 stroke-[3]" />
        </span>
      );
    case "warning":
      return <TriangleAlert className="size-3.5 animate-pop-in stroke-[1.75] text-warning" />;
    case "error":
      return <CircleAlert className="size-3.5 animate-pop-in stroke-[1.75] text-danger" />;
    case "info":
      return <Info className="size-3.5 stroke-[1.75] text-info" />;
    default:
      return null;
  }
}
