import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export type CodeLanguage = "ts" | "js" | "json" | "bash" | "text";
export type CodeTokenType = "plain" | "keyword" | "string" | "number" | "comment" | "function" | "command";

export interface CodeToken {
  type: CodeTokenType;
  text: string;
}

export interface CodeBlockLabels {
  /** Accessible name of the copy button. */
  copy: string;
  /** Accessible name of the copy button right after copying. */
  copied: string;
  /** Spoken to screen readers after copying. */
  copiedAnnouncement: string;
}

const defaultLabels: CodeBlockLabels = {
  copy: "Copy code",
  copied: "Copied",
  copiedAnnouncement: "Copied to clipboard",
};

export interface CodeBlockProps {
  /** Source code. */
  code: string;
  /** Language used for highlighting. */
  language?: CodeLanguage;
  /** Header label: a filename or language name. Header is hidden when omitted and `copyable` is false. */
  title?: ReactNode;
  /** Shows the line-number gutter. */
  showLineNumbers?: boolean;
  /** 1-based line numbers to emphasise. */
  highlightLines?: number[];
  /** Shows the copy button. */
  copyable?: boolean;
  /** Fired after the code is copied. */
  onCopy?: (code: string) => void;
  /** Max height before the code scrolls. */
  maxHeight?: number;
  /** Fill the width of the container instead of the fixed 480px of the demo. */
  fluid?: boolean;
  /** UI copy. */
  labels?: Partial<CodeBlockLabels>;
  className?: string;
}

const KEYWORDS =
  /^(import|from|export|default|const|let|var|function|return|if|else|for|while|await|async|new|class|extends|type|interface|as|in|of|typeof|throw|try|catch)$/;
const LITERALS = /^(true|false|null|undefined)$/;

const colors: Record<CodeTokenType, string> = {
  plain: "",
  keyword: "text-[#cfaef5] in-data-[theme=light]:text-code-keyword",
  string: "text-[#4fc3b4] in-data-[theme=light]:text-code-string",
  number: "text-[#f2a15c] in-data-[theme=light]:text-code-number",
  comment: "text-white/50 light:text-black/60",
  function: "text-[#7cb4ff] in-data-[theme=light]:text-code-function",
  command: "text-[#7cb4ff] in-data-[theme=light]:text-code-function",
};

const HL_BAR = "[box-shadow:inset_2px_0_0_0_rgb(77_141_255/0.6)]";

/** Minimal tokenizer: good enough for snippets, not a parser. */
export function tokenizeLine(line: string, language: CodeLanguage): CodeToken[] {
  if (language === "text") return [{ type: "plain", text: line }];
  const out: CodeToken[] = [];
  const push = (type: CodeTokenType, text: string) => {
    const last = out[out.length - 1];
    if (last && last.type === type) last.text += text;
    else out.push({ type, text });
  };
  const comment = language === "bash" ? /^#.*/ : /^\/\/.*/;
  let rest = line;
  let first = true;
  while (rest.length) {
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^\s+/))) push("plain", m[0]);
    else if ((m = rest.match(comment))) push("comment", m[0]);
    else if ((m = rest.match(/^("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`(?:[^`\\]|\\.)*`?)/))) push("string", m[0]);
    else if (language !== "bash" && (m = rest.match(/^\d[\d._]*/))) push("number", m[0]);
    else if ((m = rest.match(/^[A-Za-z_$][\w$]*/))) {
      const w = m[0];
      const next = rest.slice(w.length);
      if (language === "bash") push(first ? "command" : "plain", w);
      else if (KEYWORDS.test(w)) push("keyword", w);
      else if (LITERALS.test(w)) push("number", w);
      else if (/^\(/.test(next)) push("function", w);
      else push("plain", w);
    } else {
      m = [rest[0]];
      push("plain", rest[0]);
    }
    if (m[0].trim()) first = false;
    rest = rest.slice(m[0].length);
  }
  return out;
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 15 15" fill="none" aria-hidden className="size-[15px]">
      <path
        d="M5.5 11.2H5a2.2 2.2 0 0 1-2.2-2.2V5A2.2 2.2 0 0 1 5 2.8h4A2.2 2.2 0 0 1 11.2 5v.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <rect x="5.5" y="5.5" width="8" height="8" rx="2.5" fill="currentColor" />
    </svg>
  );
}

/** Code snippet with a header, copy action, line numbers and highlighted lines. */
export function CodeBlock({
  code,
  language = "ts",
  title,
  showLineNumbers = false,
  highlightLines = [],
  copyable = true,
  onCopy,
  maxHeight,
  fluid,
  labels: labelsProp,
  className,
}: CodeBlockProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const lines = useMemo(() => code.replace(/\n$/, "").split("\n"), [code]);
  const tokens = useMemo(() => lines.map((l) => tokenizeLine(l, language)), [lines, language]);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = () => {
    void navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(true);
    onCopy?.(code);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };
  const gutter = String(lines.length).length;

  return (
    <figure
      className={cn(
        "relative m-0 overflow-x-auto overflow-y-hidden rounded-lg bg-surface [--cb-line:rgb(255_255_255/0.08)] in-data-[theme=light]:[--cb-line:rgb(0_0_0/0.08)] [box-shadow:0_0_0_0.5px_var(--cb-line)]",
        fluid ? "w-full" : "w-[30rem] max-w-full",
        className,
      )}
    >
      {copyable && (
        <span role="status" className="sr-only [margin:0]">
          {copied ? labels.copiedAnnouncement : ""}
        </span>
      )}
      {(title || copyable) && (
        <figcaption className="flex h-9 items-center justify-between pl-3.5 pr-1.5 [box-shadow:inset_0_-0.5px_0_0_var(--cb-line)]">
          <span className="truncate text-xs font-medium text-muted">{title}</span>
          {copyable && (
            <button
              type="button"
              onClick={copy}
              aria-label={copied ? labels.copied : labels.copy}
              className="grid size-6 shrink-0 place-items-center rounded-sm text-white/50 transition-[background-color,color,transform] hover:bg-raised hover:text-fg active:scale-90"
            >
              <span key={String(copied)} className={cn("grid place-items-center", copied && "animate-pop-in")}>
                {copied ? <Check className="size-[15px] text-success" strokeWidth={2} /> : <CopyIcon />}
              </span>
            </button>
          )}
        </figcaption>
      )}
      <pre
        tabIndex={0}
        className="m-0 overflow-auto py-2.5 text-[12px] leading-5 [font-variant-ligatures:none] outline-offset-[-0.125rem] [scrollbar-width:thin]"
        style={{ maxHeight }}
      >
        <code className="block min-w-fit [font-family:ui-monospace,SFMono-Regular,Menlo,monospace]">
          {tokens.map((line, i) => {
            const hl = highlightLines.includes(i + 1);
            return (
              <span key={i} data-highlighted={hl || undefined} className={cn("flex", hl && "bg-[#4d8dff]/10", hl && HL_BAR)}>
                {showLineNumbers && (
                  <span
                    aria-hidden
                    className={cn(
                      "sticky left-0 z-[1] shrink-0 select-none bg-surface pr-3.5 pl-4 text-right tabular-nums",
                      hl
                        ? cn("bg-[image:linear-gradient(rgb(77_141_255/0.1),rgb(77_141_255/0.1))] text-muted", HL_BAR)
                        : "text-white/50 light:text-black/60",
                    )}
                    style={{ minWidth: `calc(${Math.max(gutter, 2)}ch + 30px)` }}
                  >
                    {i + 1}
                  </span>
                )}
                <span className={cn("whitespace-pre pr-3.5 text-fg", !showLineNumbers && "pl-3.5")}>
                  {line.length === 0
                    ? "\n"
                    : line.map((t, j) =>
                        t.type === "plain" ? (
                          t.text
                        ) : (
                          <span key={j} className={colors[t.type]}>
                            {t.text}
                          </span>
                        ),
                      )}
                </span>
              </span>
            );
          })}
        </code>
      </pre>
    </figure>
  );
}
