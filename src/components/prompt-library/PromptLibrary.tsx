import { Fragment, useEffect, useMemo, useState, type HTMLAttributes } from "react";
import { ToggleGroup } from "radix-ui";
import { ArrowRight, Check, Copy, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type PromptLibraryTone = "blue" | "purple" | "yellow" | "green" | "neutral";

export interface PromptLibraryField {
  /** Placeholder shown while the field is empty. Defaults to the key. */
  placeholder?: string;
  /** Pre-filled value. */
  defaultValue?: string;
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
  | { /** Milliseconds after mount. */ at: number; type: "select"; /** Template id. */ id: string }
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
  blue: "bg-[#1f2c3f] text-[#8ec2f7]",
  purple: "bg-[#33263f] text-[#c59bea]",
  yellow: "bg-[#3a2f1e] text-[#e6bd5c]",
  green: "bg-[#1f3329] text-[#7fcf9b]",
  neutral: "bg-raised text-muted",
};

type Part = { text: string } | { key: string };

function parse(body: string): Part[] {
  return body
    .split(/(\{[\w-]+\})/g)
    .filter(Boolean)
    .map((chunk) => (/^\{[\w-]+\}$/.test(chunk) ? { key: chunk.slice(1, -1) } : { text: chunk }));
}

function Tag({ tone = "neutral", children }: { tone?: PromptLibraryTone; children: string }) {
  return <span className={cn("shrink-0 rounded-[0.3125rem] px-1.5 text-xs font-medium leading-[1.125rem]", tagTones[tone])}>{children}</span>;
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
  filledLabel = (filled, total) => `${filled} of ${total} filled`,
  tokensLabel = (tokens) => `~${tokens} tokens`,
  onCopy,
  onUse,
  onSelect,
  demo,
  className,
  ...rest
}: PromptLibraryProps) {
  const [query, setQuery] = useControllableState({ value: queryProp, defaultValue: defaultQuery, onChange: onQueryChange });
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
  const [copied, setCopied] = useState(false);

  const template = templates.find((t) => t.id === selectedId) ?? templates[0];
  const visible = templates.filter((t) => `${t.title} ${t.tag ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const parts = useMemo(() => (template ? parse(template.body) : []), [template]);
  const keys = useMemo(() => [...new Set(parts.flatMap((p) => ("key" in p ? [p.key] : [])))], [parts]);

  const valueOf = (key: string) => (template ? (values[template.id]?.[key] ?? template.fields?.[key]?.defaultValue ?? "") : "");
  const setValue = (templateId: string, key: string, value: string) =>
    setValues((prev) => ({ ...prev, [templateId]: { ...prev[templateId], [key]: value } }));

  const filled = keys.filter((key) => valueOf(key).trim()).length;
  const rendered = parts.map((p) => ("key" in p ? valueOf(p.key).trim() || `{${p.key}}` : p.text)).join("");
  const tokens = Math.ceil(rendered.length / 4);
  const ready = keys.length === filled;

  const select = (id: string, silent?: boolean) => {
    setSelectedId(id);
    setActive(null);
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
        for (let n = 1; n <= step.text.length; n++)
          later(step.at + n * interval, () => setValue(id, step.field, step.text.slice(0, n)));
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

  return (
    <section
      {...rest}
      aria-label={title}
      className={cn("@container w-full max-w-[38.75rem] overflow-hidden rounded-[0.875rem] border border-line bg-[#1c1c1e] shadow-card", className)}
    >
      <div className="flex h-[15.625rem] @max-[32rem]:h-auto @max-[32rem]:flex-col">
        <div className="flex w-[13.75rem] shrink-0 flex-col border-r border-line px-2 pt-3 @max-[32rem]:w-full @max-[32rem]:border-b @max-[32rem]:border-r-0 @max-[32rem]:pb-3">
          <h3 className="flex items-baseline gap-1.5 px-2 text-[0.8125rem] font-medium leading-5 text-fg">
            {title}
            <span className="text-xs font-normal tabular-nums text-faint">{templates.length}</span>
          </h3>
          <label className="mt-2.5 flex h-7 items-center gap-2 rounded-[0.4375rem] border border-line bg-[#1f1f21] px-2 transition-colors duration-150 focus-within:border-line-strong">
            <Search aria-hidden className="size-3.5 shrink-0 stroke-[1.75] text-muted" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:hidden"
            />
          </label>
          <ToggleGroup.Root
            type="single"
            orientation="vertical"
            value={template?.id}
            onValueChange={(id) => id && select(id)}
            aria-label={title}
            className="mt-2 flex flex-col gap-0.5 overflow-y-auto @max-[32rem]:max-h-40"
          >
            {visible.map((item) => (
              <ToggleGroup.Item
                key={item.id}
                value={item.id}
                className={cn(
                  "flex h-8 shrink-0 items-center justify-between gap-2 rounded-[0.4375rem] pl-2 pr-1.5 text-left text-[0.8125rem] text-[#a9a9ae]",
                  "transition-colors duration-200 hover:bg-white/[0.04] hover:text-fg data-[state=on]:bg-[#262628] data-[state=on]:text-fg",
                )}
              >
                <span className="truncate">{item.title}</span>
                {item.tag && <Tag tone={item.tone}>{item.tag}</Tag>}
              </ToggleGroup.Item>
            ))}
            {visible.length === 0 && <p className="px-2 py-1.5 text-[0.8125rem] text-subtle">{emptyLabel}</p>}
          </ToggleGroup.Root>
        </div>

        {template && (
          <div key={template.id} className="min-w-0 flex-1 animate-fade-in px-4 pt-3 @max-[32rem]:pb-3">
            <div className="flex items-center gap-2">
              <h4 className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium leading-5 text-fg">{template.title}</h4>
              {template.tag && <Tag tone={template.tone}>{template.tag}</Tag>}
              <span aria-hidden className="flex gap-[0.1875rem]">
                {keys.map((key) => (
                  <span
                    key={key}
                    className={cn(
                      "size-1.5 rounded-[0.125rem] transition-colors duration-300",
                      valueOf(key).trim() ? "bg-[#4cb0fc]" : "bg-[#343437]",
                    )}
                  />
                ))}
              </span>
              <span className="text-xs tabular-nums text-muted">{filledLabel(filled, keys.length)}</span>
            </div>

            <p className="mt-[0.625rem] text-[0.8125rem] leading-7 text-fg">
              {parts.map((part, i) => {
                if ("text" in part) return <Fragment key={i}>{part.text}</Fragment>;
                const value = valueOf(part.key);
                const placeholder = template.fields?.[part.key]?.placeholder ?? part.key;
                return (
                  <span
                    key={i}
                    className={cn(
                      "relative inline-flex h-[1.375rem] min-w-6 items-center rounded-[0.3125rem] border px-1.5 align-middle text-[0.8125rem] leading-5 transition-[background-color,border-color,min-width] duration-200",
                      active === part.key
                        ? "min-w-12 border-[#34466e] bg-[#2a3a5e]"
                        : value
                          ? "border-transparent bg-[#232c40]"
                          : "border-line-strong bg-[#212123]",
                    )}
                  >
                    <span aria-hidden className={cn("invisible whitespace-pre", value && "font-medium")}>
                      {value || placeholder}
                    </span>
                    <input
                      value={value}
                      placeholder={placeholder}
                      aria-label={placeholder}
                      onChange={(event) => setValue(template.id, part.key, event.target.value)}
                      onFocus={() => setActive(part.key)}
                      onBlur={() => setActive((current) => (current === part.key ? null : current))}
                      size={1}
                      className="absolute inset-0 w-full min-w-0 -translate-y-px rounded-[0.3125rem] bg-transparent px-1.5 font-medium placeholder:font-normal text-[#dfe6f5] outline-none placeholder:text-subtle"
                    />
                  </span>
                );
              })}
            </p>

            <p className="mt-[0.6875rem] text-[0.65625rem] font-medium uppercase leading-4 tracking-[0.06em] text-subtle">{previewLabel}</p>
            <p className="mt-1 min-h-[4.75rem] rounded-lg border border-line bg-[#232325] px-3 py-[0.4375rem] text-[0.8125rem] leading-5 text-muted">
              {parts.map((part, i) => {
                if ("text" in part) return <Fragment key={i}>{part.text}</Fragment>;
                const value = valueOf(part.key).trim();
                if (!value) return <span key={i} className="text-subtle">{`{${part.key}}`}</span>;
                return (
                  <span
                    key={i}
                    className={cn(
                      "rounded-[0.25rem] font-medium text-fg transition-[background-color,box-shadow] duration-300",
                      active === part.key && "bg-[#2a3a5e] shadow-[0_0_0_2px_#2a3a5e]",
                    )}
                  >
                    {value}
                  </span>
                );
              })}
            </p>
          </div>
        )}
      </div>

      <div className="flex h-11 items-center gap-2 border-t border-line pl-4 pr-2">
        <span className="flex-1 text-xs tabular-nums text-subtle">{tokensLabel(tokens)}</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(rendered).catch(() => undefined);
            setCopied(true);
            onCopy?.(rendered);
          }}
          className="inline-flex h-7 items-center gap-2 rounded-md border border-line bg-[#1f1f21] px-2.5 text-[0.8125rem] font-medium text-fg transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97]"
        >
          {copied ? (
            <Check aria-hidden className="size-3.5 animate-pop-in stroke-2 text-success" />
          ) : (
            <Copy aria-hidden className="size-3.5 stroke-[1.75] text-muted" />
          )}
          {copied ? copiedLabel : copyLabel}
        </button>
        <button
          type="button"
          disabled={!ready}
          onClick={() => template && onUse?.(rendered, template.id)}
          className={cn(
            "inline-flex h-7 items-center gap-2 rounded-md px-2.5 text-[0.8125rem] font-medium transition-[background-color,color,transform] duration-300 ease-out-quint active:scale-[0.97]",
            ready ? "bg-[#f0f0f0] text-solid-fg hover:bg-white" : "cursor-not-allowed bg-[#2a2a2c] text-[#8a8a8f]",
          )}
        >
          {useLabel}
          <ArrowRight aria-hidden className="size-3.5 stroke-2" />
        </button>
      </div>
    </section>
  );
}
