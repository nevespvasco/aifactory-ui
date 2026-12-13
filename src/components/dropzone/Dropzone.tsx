import { useId, useRef, useState, type DragEvent, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, RotateCw } from "lucide-react";
import { cn } from "@/lib/cn";

export type DropzoneFileStatus = "uploading" | "done" | "error";

export interface DropzoneFile {
  /** Stable identifier. */
  id: string;
  /** File name including extension; the extension picks the icon colour. */
  name: string;
  /** Total size in bytes. */
  size: number;
  /** Bytes uploaded so far. */
  uploaded?: number;
  /** Current state of the file. */
  status: DropzoneFileStatus;
  /** Secondary line while uploading (e.g. "4s left"). */
  hint?: string;
  /** Error message shown in place of the size line. */
  error?: string;
}

/** Every piece of UI text, so the dropzone can be translated. Sizes arrive already formatted by `formatSize`. */
export interface DropzoneLabels {
  /** Idle prompt before the browse link (overridden by `prompt`). */
  prompt: string;
  /** Label of the browse link (overridden by `browseLabel`). */
  browse: string;
  /** Text shown when `files` is empty (overridden by `emptyText`). */
  empty: string;
  /** Prompt while files are dragged over (overridden by `releaseText`). */
  release: (count: number) => string;
  /** Accessible name of the file list. */
  files: string;
  /** Accessible name of the check mark on a finished file. */
  uploaded: string;
  /** Error line of a failed file without its own `error`. */
  uploadFailed: string;
  /** Size line of a finished file, e.g. "2.6 MB". */
  fileSize: (size: string) => string;
  /** Progress line of an uploading file, e.g. "1.7 of 2.6 MB". */
  fileProgress: (uploaded: string, total: string) => string;
  /** Accessible name of a file's progress bar. */
  uploadOf: (name: string) => string;
  /** Accessible name of a file's retry button. */
  retry: (name: string) => string;
  /** Accessible name of a file's remove button. */
  remove: (name: string) => string;
  /** First part of the footer while uploading, e.g. "Uploading 2 of 4". */
  uploadingOf: (uploading: number, total: number) => string;
  /** Second part of the footer while uploading, e.g. "3.1 of 8.5 MB". */
  bytesOf: (uploaded: string, total: string) => string;
  /** Footer when nothing is uploading, e.g. "1 of 4 uploaded". */
  doneOf: (done: number, total: number) => string;
  /** Type tag on the left illustration tile. */
  pdf: string;
  /** Type tag on the right illustration tile. */
  png: string;
}

const defaultLabels: DropzoneLabels = {
  prompt: "Drop files here or",
  browse: "browse",
  empty: "No files yet",
  release: (n) => `Release to upload ${n} ${n === 1 ? "file" : "files"}`,
  files: "Files",
  uploaded: "Uploaded",
  uploadFailed: "Upload failed",
  fileSize: (size) => `${size} MB`,
  fileProgress: (uploaded, total) => `${uploaded} of ${total} MB`,
  uploadOf: (name) => `${name} upload`,
  retry: (name) => `Retry ${name}`,
  remove: (name) => `Remove ${name}`,
  uploadingOf: (n, total) => `Uploading ${n} of ${total}`,
  bytesOf: (uploaded, total) => `${uploaded} of ${total} MB`,
  doneOf: (done, total) => `${done} of ${total} uploaded`,
  pdf: "PDF",
  png: "PNG",
};

export interface DropzoneProps extends Omit<HTMLAttributes<HTMLDivElement>, "onDrop" | "children"> {
  /** Files shown in the list. Upload progress is owned by the consumer. */
  files: DropzoneFile[];
  /** Called with the dropped or browsed files. */
  onFilesAdded?: (files: File[]) => void;
  /** Called with the row's id and file when its remove button is pressed. */
  onRemove?: (id: string, file: DropzoneFile) => void;
  /** Called with the row's id and file when a failed row's retry button is pressed. */
  onRetry?: (id: string, file: DropzoneFile) => void;
  /** Idle prompt text before the browse link. Defaults to `labels.prompt`. */
  prompt?: string;
  /** Label of the browse link. Defaults to `labels.browse`. */
  browseLabel?: string;
  /** Supporting line under the prompt. */
  description?: ReactNode;
  /** Text shown when `files` is empty. Defaults to `labels.empty`. */
  emptyText?: string;
  /** Builds the prompt shown while files are dragged over. Defaults to `labels.release`. */
  releaseText?: (count: number) => string;
  /** Formats a byte count for the size lines (the unit comes from `labels`). Defaults to `formatMB`. */
  formatSize?: (bytes: number) => string;
  /** Override any UI text. */
  labels?: Partial<DropzoneLabels>;
  /** Value of the native input `accept` attribute. */
  accept?: string;
  /** Allow selecting several files. */
  multiple?: boolean;
  /** Force the drag-over appearance (for docs and tests). */
  dragging?: boolean;
  /** Number of files announced while `dragging` is forced. */
  dragCount?: number;
  /** Disable dropping and browsing. */
  disabled?: boolean;
}

/** Formats bytes as MB with one decimal. */
export const formatMB = (bytes: number) => (bytes / 1_000_000).toFixed(1);

function FileGlyph() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4 shrink-0 text-fg"
    >
      <path d="M4.5 1.75h4.75L13 5.5v8a.75.75 0 0 1-.75.75h-7.75a.75.75 0 0 1-.75-.75v-11a.75.75 0 0 1 .75-.75Z" />
      <path d="M9 1.75V5.5h4" />
      <path d="M5.5 9.25h5M5.5 11.5h3" />
    </svg>
  );
}

function PageTile() {
  return (
    <svg
      aria-hidden
      width="30"
      height="36"
      viewBox="0 0 30 36"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-white/16"
    >
      <path
        d="M4 .5h14.5L29.5 11.5V32a3.5 3.5 0 0 1-3.5 3.5H4A3.5 3.5 0 0 1 .5 32V4A3.5 3.5 0 0 1 4 .5Z"
        className="fill-canvas"
      />
      <path d="M18.5.5V8a3.5 3.5 0 0 0 3.5 3.5h7.5" />
      <path d="M7 20h16M7 26h10" />
    </svg>
  );
}

function Hero({ active }: { active: boolean }) {
  const side = "absolute inset-0 grid place-items-center transition-transform duration-[420ms] ease-out-quint";
  return (
    <div aria-hidden className="relative h-[42px] w-[38px]">
      <span
        className={cn(
          side,
          active ? "[transform:translate(-22.75px,0.66px)_rotate(-14deg)]" : "[transform:translate(-12px,2px)_rotate(-10deg)]",
        )}
      >
        <PageTile />
      </span>
      <span
        className={cn(
          side,
          active ? "[transform:translate(22.75px,0.66px)_rotate(14deg)]" : "[transform:translate(12px,2px)_rotate(10deg)]",
        )}
      >
        <PageTile />
      </span>
      <span
        className={cn(
          "absolute left-1 top-[2.5px] grid h-9 w-[30px] place-items-center rounded-[6px] bg-surface ring-card transition-transform duration-[420ms] ease-out-quint",
          active ? "[transform:translateY(-6.03px)_scale(1.0336)]" : "[transform:translateY(-2px)]",
        )}
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn("size-4 transition-colors duration-[160ms]", active ? "text-[#4fb0fe]" : "text-white/50")}
        >
          <path d="M8 10.5V2.5M5 5.25 8 2.25l3 3M2.5 10v2.25a1.25 1.25 0 0 0 1.25 1.25h8.5a1.25 1.25 0 0 0 1.25-1.25V10" />
        </svg>
      </span>
    </div>
  );
}

/** File drop area with a browse link, drag-over state and a list of files showing upload progress, with remove and retry. Upload progress is owned by the consumer. */
export function Dropzone({
  files,
  onFilesAdded,
  onRemove,
  onRetry,
  prompt,
  browseLabel,
  description,
  emptyText,
  releaseText,
  formatSize = formatMB,
  labels,
  accept,
  multiple = true,
  dragging,
  dragCount = 1,
  disabled,
  className,
  ...props
}: DropzoneProps) {
  const t = { ...defaultLabels, ...labels };
  const reduce = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const [count, setCount] = useState(1);
  const descId = useId();
  const swapped = useRef(false);
  const active = (dragging ?? over) && !disabled;
  const shownCount = dragging ? dragCount : count;
  if (active) swapped.current = true;

  const hasFile = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
  const onEnter = (e: DragEvent) => {
    if (disabled || !hasFile(e)) return;
    e.preventDefault();
    depth.current += 1;
    setCount(e.dataTransfer.items?.length || 1);
    setOver(true);
  };
  const onOver = (e: DragEvent) => {
    if (disabled || !hasFile(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  const onLeave = () => {
    depth.current = Math.max(0, depth.current - 1);
    if (depth.current === 0) setOver(false);
  };
  const onDropFiles = (e: DragEvent) => {
    if (disabled) return;
    e.preventDefault();
    depth.current = 0;
    setOver(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length) onFilesAdded?.(multiple ? dropped : dropped.slice(0, 1));
  };

  const uploading = files.filter((f) => f.status === "uploading");
  const upBytes = uploading.reduce((s, f) => s + (f.uploaded ?? 0), 0);
  const upTotal = uploading.reduce((s, f) => s + f.size, 0);
  const done = files.filter((f) => f.status === "done").length;

  const failed = files.filter((f) => f.status === "error" && f.error);
  const iconBtn =
    "grid size-7 place-items-center rounded-md text-white/50 transition-colors hover:bg-fill hover:text-fg [&_svg]:size-4";

  return (
    <div
      className={cn("w-[520px] max-w-full relative overflow-hidden rounded-[10px] bg-surface ring-card", className)}
      {...props}
    >
      <span
        role="status"
        className="pointer-events-none absolute left-0 top-0.5 whitespace-nowrap text-[13px] leading-4 opacity-0"
      >
        {failed.map((f) => `${f.name}: ${f.error}`).join(". ")}
      </span>
      <div className="px-2 pb-1 pt-2">
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled || undefined}
          aria-describedby={descId}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (!disabled) inputRef.current?.click();
            }
          }}
          onDragEnter={onEnter}
          onDragOver={onOver}
          onDragLeave={onLeave}
          onDrop={onDropFiles}
          data-dragging={active || undefined}
          className={cn(
            "flex h-[138px] cursor-pointer flex-col items-center justify-start gap-[8.5px] pt-[29.5px] rounded-[10px] border border-dashed text-center",
            "transition-[background-color,border-color] duration-[160ms] ease",
            active ? "border-[#4fb0fe]/70 bg-[#4fb0fe]/10" : "border-white/16 bg-surface",
            disabled && "pointer-events-none opacity-45",
          )}
        >
          <Hero active={active} />
          <div className="flex flex-col items-center" id={descId}>
            <p className="text-[13px] font-medium leading-5 text-fg">
              {active ? (
                <span key="release" className="inline-block animate-[ui-in_0.26s_var(--ease-out-quint)_both] [--in-y:3px]">
                  {(releaseText ?? t.release)(shownCount)}
                </span>
              ) : (
                <span
                  key="idle"
                  className={cn(
                    "inline-block animate-[ui-in_0.26s_var(--ease-out-quint)_both] [--in-y:3px]",
                    !swapped.current && "[animation-delay:300ms]",
                  )}
                >
                  <span className="whitespace-pre">{prompt ?? t.prompt} </span>
                  <span className="text-[#4fb0fe]">{browseLabel ?? t.browse}</span>
                </span>
              )}
            </p>
            {description && <p className="text-xs leading-[15px] text-muted">{description}</p>}
          </div>
          <input
            ref={inputRef}
            type="file"
            hidden
            multiple={multiple}
            accept={accept}
            disabled={disabled}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const picked = Array.from(e.target.files ?? []);
              if (picked.length) onFilesAdded?.(picked);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {files.length === 0 ? (
        <p className="border-t border-white/8 px-4 py-3 text-[13px] text-subtle">{emptyText ?? t.empty}</p>
      ) : (
        <ul aria-label={t.files} className="px-2 pb-1">
          <AnimatePresence initial={false}>
            {files.map((f) => {
              const pct = f.size ? Math.min(100, ((f.uploaded ?? 0) / f.size) * 100) : 0;
              const showBar = f.status === "uploading" || (f.status === "error" && (f.uploaded ?? 0) > 0);
              const isError = f.status === "error";
              return (
                <motion.li
                  key={f.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduce ? undefined : { height: 0, opacity: 0 }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden border-t border-white/8 first:border-t-0"
                >
                  <div className="flex items-center gap-2.5 pl-2">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5 pb-2 pt-2.5">
                      <FileGlyph />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[13px] font-medium leading-4 text-fg">
                          <span className="truncate">{f.name}</span>
                          {f.status === "done" && (
                            <span
                              role="img"
                              aria-label={t.uploaded}
                              className="grid size-3 shrink-0 place-items-center rounded-full bg-success text-canvas [&_svg]:size-2 [&_svg]:stroke-[3.5]"
                            >
                              <Check />
                            </span>
                          )}
                        </div>
                        <p
                          className={cn(
                            "mt-0.5 text-xs leading-4 tabular-nums",
                            isError ? "text-[#ff6b5f]" : "text-muted",
                            f.status === "uploading" && "animate-[ui-in_0.24s_var(--ease-out-quint)_both] [--in-y:3px]",
                          )}
                        >
                          {isError
                            ? (f.error ?? t.uploadFailed)
                            : f.status === "done"
                              ? t.fileSize(formatSize(f.size))
                              : t.fileProgress(formatSize(f.uploaded ?? 0), formatSize(f.size))}
                          {f.status === "uploading" && f.hint && (
                            <>
                              <span className="mx-[5px] text-faint">·</span>
                              {f.hint}
                            </>
                          )}
                        </p>
                        {showBar && (
                          <div
                            role="progressbar"
                            aria-label={t.uploadOf(f.name)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(pct)}
                            className="mb-0.5 mt-1.5 h-0.5 overflow-hidden rounded-[1px] bg-fill"
                          >
                            <span
                              className={cn(
                                "block h-full transition-[width] duration-300 ease-out",
                                isError ? "bg-[#ff6b5f]" : "bg-[#4fb0fe]",
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center">
                      {isError && onRetry && (f.uploaded ?? 0) > 0 && (
                        <button type="button" aria-label={t.retry(f.name)} onClick={() => onRetry(f.id, f)} className={iconBtn}>
                          <RotateCw className="stroke-[1.5]" />
                        </button>
                      )}
                      <button type="button" aria-label={t.remove(f.name)} onClick={() => onRemove?.(f.id, f)} className={iconBtn}>
                        <svg
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          aria-hidden
                        >
                          <path d="M4 4l8 8M12 4l-8 8" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}

      {files.length > 0 && (
        <p
          aria-live="polite"
          className="flex gap-[5px] border-t border-white/8 px-4 py-3.5 text-xs leading-[15px] tabular-nums text-fg-soft"
        >
          {uploading.length > 0 ? (
            <>
              <span>{t.uploadingOf(uploading.length, files.length)}</span>
              <span className="text-faint">·</span>
              <span>{t.bytesOf(formatSize(upBytes), formatSize(upTotal))}</span>
            </>
          ) : (
            <span>{t.doneOf(done, files.length)}</span>
          )}
        </p>
      )}
    </div>
  );
}
