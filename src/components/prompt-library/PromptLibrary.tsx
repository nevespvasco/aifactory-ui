import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ArrowRight, Check, Copy, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type PromptLibraryTone = "blue" | "purple" | "yellow" | "green" | "neutral";

export interface PromptLibraryField {
  /** Placeholder shown while the field is empty. Defaults to the key. */
  placeholder?: string;
  /** Pre-filled value. */
  defaultValue?: string;
  /** What the field asks for; names the input and shows beside the key while the field is hovered or focused. */
  description?: string;
}

export interface PromptLibraryTemplate {
  /** Unique id. */
  id: string;
  /** Template name. */
  title: string;
  /** Category tag. */
  tag?: string;
  /** Tag colour. */
  tone?: PromptLibraryTone;
  /** Prompt body; `{key}` marks a fillable field. */
  body: string;
  /** Options for the fields used in `body`, by key. */
  fields?: Record<string, PromptLibraryField>;
}

export type PromptLibraryDemoStep =
  | {
      /** Milliseconds after mount. */ at: number;
      type: "select";
      /** Template id. */ id: string;
    }
  | {
      /** Milliseconds after mount. */
      at: number;
      type: "fill";
      /** Field key in the selected template. */
      field: string;
      /** Text typed into the field. */
      text: string;
      /** Milliseconds per character. */
      interval?: number;
    };

export interface PromptLibraryProps extends Omit<HTMLAttributes<HTMLElement>, "onCopy" | "onSelect"> {
  /** Heading of the template list. */
  title: string;
  /** Templates to browse. */
  templates: PromptLibraryTemplate[];
  /** Selected template id (controlled). */
  selectedId?: string;
  /** Initially selected template id when uncontrolled. Defaults to the first. */
  defaultSelectedId?: string;
  /** Called with the template id whenever the selection changes (also during the `demo`). */
  onSelectedIdChange?: (templateId: string) => void;
  /** Search text (controlled). */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called as the search text changes. */
  onQueryChange?: (query: string) => void;
  /** Field values by template id, then field key (controlled). Falls back to each field's `defaultValue`. */
  values?: Record<string, Record<string, string>>;
  /** Initial field values when uncontrolled. */
  defaultValues?: Record<string, Record<string, string>>;
  /** Called with the full values map as a field is typed into (also during the `demo`). */
  onValuesChange?: (values: Record<string, Record<string, string>>) => void;
  /** Search field placeholder. */
  searchPlaceholder?: string;
  /** Label above the rendered prompt. */
  previewLabel?: string;
  /** Text shown when the search has no matches. */
  emptyLabel?: string;
  /** Label of the copy button. */
  copyLabel?: string;
  /** Label of the copy button right after copying. */
  copiedLabel?: string;
  /** Label of the primary action (enabled once every field is filled). */
  useLabel?: string;
  /** Accessible name of the copy button. */
  copyAriaLabel?: string;
  /** Accessible name of the template list. */
  listLabel?: string;
  /** Footer hint while the primary action is hovered or focused before every field is filled. */
  remainingLabel?: (remaining: number) => string;
  /** Formats the fill counter. */
  filledLabel?: (filled: number, total: number) => string;
  /** Formats the token estimate. */
  tokensLabel?: (tokens: number) => string;
  /** Fires with the rendered prompt when the copy button is pressed. */
  onCopy?: (prompt: string) => void;
  /** Fires with the rendered prompt and template id when the primary action is pressed. */
  onUse?: (prompt: string, templateId: string) => void;
  /** Fires when the user picks another template (not during the `demo`). */
  onSelect?: (templateId: string) => void;
  /** Scripted selection and typing replayed after mount (the self-playing demo of the recording). */
  demo?: PromptLibraryDemoStep[];
}

const tagTones: Record<PromptLibraryTone, string> = {
  blue: "bg-[#4d8dff]/14 text-[#90cdfe] light:bg-[#4d8dff]/10 light:text-[#005bb0]",
  purple: "bg-[#b98af0]/15 text-[#c79af4] light:text-[#8a35d6]",
  yellow: "bg-[#e6c24d]/14 text-[#e6c24d] light:text-[#8f6c00]",
  green: "bg-[#7dcf9f]/16 text-[#7dcf9f] light:bg-[#7dcf9f]/10 light:text-[#197a45]",
  neutral: "bg-fill text-muted",
};

type Part = { text: string } | { key: string };
type Chunk = { text: string } | { key: string; tail: string };

function parse(body: string): Part[] {
  return body
    .split(/(\{[\w-]+\})/g)
    .filter(Boolean)
    .map((chunk) => (/^\{[\w-]+\}$/.test(chunk) ? { key: chunk.slice(1, -1) } : { text: chunk }));
}

/** A field keeps the punctuation right after it, so a full stop never wraps onto a line of its own. */
function chunk(parts: Part[]): Chunk[] {
  const out: Chunk[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if ("text" in part) {
      if (part.text) out.push(part);
      continue;
    }
    const next = parts[i + 1];
    if (next && "text" in next && /^[.,;:!?)]/.test(next.text)) {
      out.push({ key: part.key, tail: next.text[0] });
      parts[i + 1] = { text: next.text.slice(1) };
    } else out.push({ key: part.key, tail: "" });
  }
  return out;
}

function Tag({ tone = "neutral", children }: { tone?: PromptLibraryTone; children: string }) {
  return <span className={cn("shrink-0 rounded-[5px] px-1.5 text-[11px] font-medium leading-[18px]", tagTones[tone])}>{children}</span>;
}

/** Swaps its content when `id` changes: the old content plays `out` (alone with `wait`, else over the new one), then the new one plays its entrance. */
function Swap({
  id,
  wait,
  outMs,
  out,
  base,
  enter,
  children,
}: {
  id: string;
  wait?: boolean;
  outMs: number;
  out: string;
  base?: string;
  enter: string;
  children: ReactNode;
}) {
  const [leaving, setLeaving] = useState<{ id: string; node: ReactNode } | null>(null);
  const last = useRef({ id, node: children });
  useLayoutEffect(() => {
    if (last.current.id === id) {
      last.current = { id, node: children };
      return;
    }
    const gone = last.current;
    last.current = { id, node: children };
    setLeaving(gone);
    const timer = window.setTimeout(() => setLeaving(null), outMs);
    return () => window.clearTimeout(timer);
  }, [id, children, outMs]);
  const hold = wait && leaving !== null && leaving.id !== id;
  return (
    <>
      {leaving && (
        <div key={`out-${leaving.id}`} aria-hidden className={cn(base, out, !wait && "pointer-events-none absolute inset-0")}>
          {leaving.node}
        </div>
      )}
      {!hold && (
        <div key={id} className={cn(base, enter)}>
          {children}
        </div>
      )}
    </>
  );
}

/** Template browser: pick a prompt, fill its inline fields, preview the result, then copy or use it. */
export function PromptLibrary({
  title,
  templates,
  selectedId: selectedIdProp,
  defaultSelectedId,
  onSelectedIdChange,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  values: valuesProp,
  defaultValues,
  onValuesChange,
  searchPlaceholder = "Search templates",
  previewLabel = "Preview",
  emptyLabel = "No templates found",
  copyLabel = "Copy",
  copiedLabel = "Copied",
  useLabel = "Use prompt",
  copyAriaLabel = "Copy prompt",
  listLabel = "Templates",
  remainingLabel = (remaining) => `Fill ${remaining} more to use`,
  filledLabel = (filled, total) => `${filled} of ${total} filled`,
  tokensLabel = (tokens) => `~${tokens} tokens`,
  onCopy,
  onUse,
  onSelect,
  demo,
  className,
  ...rest
}: PromptLibraryProps) {
  const [query, setQuery] = useControllableState({
    value: queryProp,
    defaultValue: defaultQuery,
    onChange: onQueryChange,
  });
  const [selectedId, setSelectedId] = useControllableState({
    value: selectedIdProp,
    defaultValue: defaultSelectedId ?? templates[0]?.id ?? "",
    onChange: onSelectedIdChange,
  });
  const [values, setValues] = useControllableState<Record<string, Record<string, string>>>({
    value: valuesProp,
    defaultValue: defaultValues ?? {},
    onChange: onValuesChange,
  });
  const [active, setActive] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [useHover, setUseHover] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const listRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<number>(undefined);

  const template = templates.find((t) => t.id === selectedId) ?? templates[0];
  const visible = templates.filter((t) => `${t.title} ${t.tag ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const parts = useMemo(() => (template ? parse(template.body) : []), [template]);
  const chunks = useMemo(() => chunk(parts.map((p) => ({ ...p }))), [parts]);
  const keys = useMemo(() => [...new Set(parts.flatMap((p) => ("key" in p ? [p.key] : [])))], [parts]);

  const valueOf = (key: string) => (template ? (values[template.id]?.[key] ?? template.fields?.[key]?.defaultValue ?? "") : "");
  const setValue = (templateId: string, key: string, value: string) =>
    setValues((prev) => ({
      ...prev,
      [templateId]: { ...prev[templateId], [key]: value },
    }));

  const filled = keys.filter((key) => valueOf(key).trim()).length;
  const rendered = parts.map((p) => ("key" in p ? valueOf(p.key).trim() || `{${p.key}}` : p.text)).join("");
  const tokens = Math.ceil(rendered.length / 4);
  const ready = keys.length === filled;

  const select = (id: string, silent?: boolean) => {
    setSelectedId(id);
    setActive(null);
    setHovered(null);
    // The scripted demo only reports state; it never calls the action callbacks.
    if (!silent) onSelect?.(id);
  };

  useEffect(() => {
    if (!demo?.length) return;
    const timers: number[] = [];
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    let current = selectedId;
    for (const step of demo) {
      if (step.type === "select") {
        const id = step.id;
        current = id;
        later(step.at, () => select(id, true));
      } else {
        const id = current;
        const interval = step.interval ?? 90;
        later(step.at, () => setActive(step.field));
        for (let n = 1; n <= step.text.length; n++) later(step.at + n * interval, () => setValue(id, step.field, step.text.slice(0, n)));
      }
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const selectedIndex = visible.findIndex((t) => t.id === template?.id);
  const focusKey = hovered ?? active;
  const hint = focusKey && keys.includes(focusKey) ? focusKey : null;

  const onListKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step || !visible.length) return;
    event.preventDefault();
    const next = visible[(Math.max(selectedIndex, 0) + step + visible.length) % visible.length];
    select(next.id);
    listRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(next.id)}"]`)?.focus();
  };

  const footer: { id: string; node: ReactNode } = hint
    ? {
        id: `hint-${hint}`,
        node: (
          <>
            <b className="font-medium text-fg">{hint}</b>
            {template?.fields?.[hint]?.description && ` · ${template.fields[hint].description}`}
          </>
        ),
      }
    : useHover && !ready
      ? { id: "remaining", node: remainingLabel(keys.length - filled) }
      : { id: "tokens", node: tokensLabel(tokens) };

  const renderField = (key: string, mode: "input" | "preview", tail: string) => {
    const value = valueOf(key);
    const field = template?.fields?.[key];
    const placeholder = field?.placeholder ?? key;
    if (mode === "preview") {
      const trimmed = value.trim();
      return (
        <span key={key} className="whitespace-nowrap">
          {trimmed ? <span className="font-medium text-fg">{trimmed}</span> : <span className="text-subtle">{`{${key}}`}</span>}
          {tail}
        </span>
      );
    }
    return (
      <span key={key} className="whitespace-nowrap">
        <span
          className={cn(
            "relative -top-[1.5px] inline-flex h-[22px] items-center rounded-[5px] px-1.5 align-middle transition-[background-color,box-shadow] duration-200 ease-[ease]",
            active === key
              ? "bg-surface [box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.12)]"
              : value
                ? "bg-[#4d8dff]/14 [box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0)] light:bg-[#4d8dff]/7"
                : "bg-white/4 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.12)] hover:bg-fill light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.1)]",
          )}
          onMouseEnter={() => {
            window.clearTimeout(hoverTimer.current);
            hoverTimer.current = window.setTimeout(() => setHovered(key), 60);
          }}
          onMouseLeave={() => {
            window.clearTimeout(hoverTimer.current);
            setHovered((current) => (current === key ? null : current));
          }}
        >
          <span className="inline-grid h-[22px]">
            <span aria-hidden className={cn("invisible col-start-1 row-start-1 whitespace-pre", value ? "pr-px font-medium" : "pr-[2px]")}>
              {value || placeholder}
            </span>
            <input
              value={value}
              placeholder={placeholder}
              aria-label={field?.description ? `${placeholder} – ${field.description}` : placeholder}
              onChange={(event) => setValue(template!.id, key, event.target.value)}
              onFocus={() => setActive(key)}
              onBlur={() => setActive((current) => (current === key ? null : current))}
              size={1}
              className={cn(
                "col-start-1 row-start-1 h-[22px] w-full min-w-0 bg-transparent p-0 text-[13px] text-fg outline-none placeholder:font-normal placeholder:text-subtle",
                value && "font-medium",
              )}
            />
          </span>
        </span>
        {tail}
      </span>
    );
  };

  return (
    <div role="group" {...rest} className={cn("@container w-full max-w-[38.75rem]", className)}>
      <div className="overflow-hidden rounded-[10px] bg-surface ring-card">
        <div className="flex h-[15.625rem] @max-[32rem]:h-auto @max-[32rem]:flex-col">
          <div className="flex w-[13.75rem] shrink-0 flex-col border-r border-white/8 px-2 pt-3 @max-[32rem]:w-full @max-[32rem]:border-b @max-[32rem]:border-r-0 @max-[32rem]:pb-3">
            <h3 className="flex h-5 items-center gap-1.5 px-2 text-[13px] font-medium text-white">
              <span>{title}</span>
              <span className="text-xs font-normal tabular-nums text-subtle">{templates.length}</span>
            </h3>
            <label className="mt-2.5 flex h-7 items-center gap-1.5 rounded-[6px] pl-1.5 pr-2 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.12)] transition-shadow duration-[160ms] ease-[ease] hover:[box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.18)] focus-within:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.12)]">
              <Search aria-hidden className="size-4 shrink-0 stroke-[1.75] text-white/50" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:hidden"
              />
            </label>
            <div
              ref={listRef}
              role="listbox"
              aria-label={listLabel}
              aria-orientation="vertical"
              onKeyDown={onListKey}
              className="relative mt-2 flex flex-col gap-0.5 overflow-y-auto @max-[32rem]:max-h-40"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute left-0 top-0 h-8 w-full rounded-[6px] bg-fill"
                style={{
                  transition: "opacity 140ms ease, transform 90ms ease-out",
                  transform: `translateY(${Math.max(selectedIndex, 0) * 34}px)`,
                  opacity: shown && selectedIndex >= 0 ? 1 : 0,
                }}
              />
              {visible.map((item) => {
                const on = item.id === template?.id;
                return (
                  <div
                    key={item.id}
                    role="option"
                    data-id={item.id}
                    aria-selected={on}
                    tabIndex={on ? 0 : -1}
                    onClick={() => select(item.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        select(item.id);
                      }
                    }}
                    className={cn(
                      "relative flex h-8 shrink-0 cursor-pointer items-center justify-between gap-2 rounded-[6px] pl-2 pr-1.5 text-left text-[13px] outline-none transition-colors hover:text-fg",
                      on ? "text-fg" : "text-fg-soft",
                    )}
                  >
                    <span className="truncate">{item.title}</span>
                    {item.tag && <Tag tone={item.tone}>{item.tag}</Tag>}
                  </div>
                );
              })}
              {visible.length === 0 && <p className="px-2 py-1.5 text-[13px] text-subtle">{emptyLabel}</p>}
            </div>
          </div>

          <div className="relative min-w-0 flex-1">
            {template && (
              <Swap
                id={template.id}
                outMs={240}
                out="animate-[ui-out_0.24s_ease_both] [--out-blur:2px]"
                base="h-full w-full px-4 pt-3 @max-[32rem]:pb-3"
                enter="animate-[ui-in_0.36s_var(--ease-out-quint)_both] [--in-blur:2px] [--in-y:3px]"
              >
                <div className="flex h-5 items-center gap-2">
                  <h4 className="min-w-0 flex-1 truncate text-[13px] font-medium text-white">{template.title}</h4>
                  {template.tag && <Tag tone={template.tone}>{template.tag}</Tag>}
                  <span aria-hidden className="flex gap-0.5">
                    {keys.map((key) => (
                      <span
                        key={key}
                        className={cn(
                          "size-1.5 rounded-[1.5px] transition-colors duration-300",
                          valueOf(key).trim() ? "bg-[#4fb0fe] light:bg-[#3c85e9]" : "bg-fill",
                        )}
                      />
                    ))}
                  </span>
                  <span className="text-xs tabular-nums text-muted">{filledLabel(filled, keys.length)}</span>
                </div>

                <p className="mt-2.5 text-[13px] leading-7 text-fg">
                  {chunks.map((c, i) => ("text" in c ? <Fragment key={i}>{c.text}</Fragment> : renderField(c.key, "input", c.tail)))}
                </p>

                <p className="mt-3 text-[10px] font-medium uppercase leading-4 tracking-[0.5px] text-muted">{previewLabel}</p>
                <div
                  role="region"
                  aria-label={previewLabel}
                  className="mt-1 min-h-[4.75rem] rounded-[8px] bg-fill-faint px-3 py-2 text-[13px] leading-5 whitespace-pre-wrap text-fg-soft ring-inset-soft"
                >
                  {chunks.map((c, i) => ("text" in c ? <Fragment key={i}>{c.text}</Fragment> : renderField(c.key, "preview", c.tail)))}
                </div>
              </Swap>
            )}
          </div>
        </div>

        <div className="flex h-11 items-center gap-2 border-t border-white/8 pl-4 pr-2">
          <div className="flex-1 text-xs tabular-nums text-muted">
            <Swap
              id={footer.id}
              wait
              outMs={220}
              out="animate-[ui-out_0.22s_ease_both] [--out-blur:2px]"
              enter="animate-[ui-in_0.32s_ease_both] [--in-blur:2px] [--in-y:0px]"
            >
              {footer.node}
            </Swap>
          </div>
          <button
            type="button"
            aria-label={copyAriaLabel}
            onClick={() => {
              void navigator.clipboard?.writeText(rendered).catch(() => undefined);
              setCopied(true);
              onCopy?.(rendered);
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-[6px] bg-surface pl-2 pr-2.5 text-[13px] font-medium text-white ring-card transition-[background-color,transform] active:scale-[0.97]"
          >
            <span key={copied ? "done" : "copy"} className="inline-flex size-4 animate-[ui-in_0.3s_ease_both] [--in-blur:2px] [--in-y:0px]">
              {copied ? (
                <Check aria-hidden className="size-4 stroke-2 text-success" />
              ) : (
                <Copy aria-hidden className="size-4 stroke-[1.75] text-white/50" />
              )}
            </span>
            <span>{copied ? copiedLabel : copyLabel}</span>
          </button>
          <button
            type="button"
            aria-disabled={!ready}
            onClick={() => ready && template && onUse?.(rendered, template.id)}
            onMouseEnter={() => setUseHover(true)}
            onMouseLeave={() => setUseHover(false)}
            onFocus={() => setUseHover(true)}
            onBlur={() => setUseHover(false)}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-[6px] pl-2.5 pr-2 text-[13px] font-medium transition-[background-color,color,transform] duration-300 ease-out-quint",
              ready ? "bg-[#f0f0f0] text-solid-fg hover:bg-white active:scale-[0.97]" : "cursor-default bg-fill text-white/50 light:text-black/60",
            )}
          >
            <span>{useLabel}</span>
            <ArrowRight aria-hidden className="size-4 stroke-2" />
          </button>
        </div>
      </div>
      <span role="status" className="sr-only !m-0">
        {copied ? copiedLabel : ""}
      </span>
    </div>
  );
}
