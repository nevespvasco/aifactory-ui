import { useId, useRef, useState, type DragEvent, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, FileText, RotateCw, Upload, X } from "lucide-react";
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

export interface DropzoneProps extends Omit<HTMLAttributes<HTMLDivElement>, "onDrop" | "children"> {
  /** Files shown in the list. Upload progress is owned by the consumer. */
  files: DropzoneFile[];
  /** Called with the dropped or browsed files. */
  onFilesAdded?: (files: File[]) => void;
  /** Called when a row's remove button is pressed. */
  onRemove?: (id: string) => void;
  /** Called when a failed row's retry button is pressed. */
  onRetry?: (id: string) => void;
  /** Idle prompt text before the browse link. */
  prompt?: string;
  /** Label of the browse link. */
  browseLabel?: string;
  /** Supporting line under the prompt. */
  description?: ReactNode;
  /** Text shown when `files` is empty. */
  emptyText?: string;
  /** Builds the prompt shown while files are dragged over. */
  releaseText?: (count: number) => string;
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

const EXT_COLORS: Record<string, string> = {
  pdf: "#e5604f",
  png: "#a45cf0",
  jpg: "#a45cf0",
  jpeg: "#a45cf0",
  gif: "#a45cf0",
  webp: "#a45cf0",
  xlsx: "#3fae6a",
  xls: "#3fae6a",
  csv: "#3fae6a",
  mp4: "#e8b93a",
  mov: "#e8b93a",
};

const extOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

/** Formats bytes as MB with one decimal. */
export const formatMB = (bytes: number) => (bytes / 1_000_000).toFixed(1);

function FileGlyph({ name }: { name: string }) {
  const color = EXT_COLORS[extOf(name)] ?? "#9b9ba0";
  return (
    <span
      aria-hidden
      className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-[0.25rem] [&_svg]:size-2.5 [&_svg]:stroke-[2]"
      style={{ color, background: `color-mix(in srgb, ${color} 22%, transparent)` }}
    >
      <FileText />
    </span>
  );
}

function Hero({ active }: { active: boolean }) {
  const tile = "absolute bottom-0 h-[2.125rem] w-[1.75rem] rounded-[0.375rem] border border-line-strong bg-canvas";
  return (
    <div aria-hidden className="relative h-[3rem] w-[4rem]">
      <div
        className={cn(
          tile,
          "left-[0.3125rem] origin-bottom-right transition-transform duration-300 ease-spring",
          active ? "-translate-x-[0.5rem] -rotate-[10deg]" : "-rotate-[6deg]",
        )}
      >
        <span className="absolute inset-x-0 bottom-1.5 text-center text-[0.5rem] font-semibold text-[#e5604f]">PDF</span>
      </div>
      <div
        className={cn(
          tile,
          "right-[0.3125rem] origin-bottom-left transition-transform duration-300 ease-spring",
          active ? "translate-x-[0.5rem] rotate-[10deg]" : "rotate-[6deg]",
        )}
      >
        <span className="absolute inset-x-0 bottom-1.5 text-center text-[0.5rem] font-semibold text-[#a45cf0]">PNG</span>
      </div>
      <div
        className={cn(
          "absolute bottom-0 left-1/2 grid h-[2.625rem] w-[2.125rem] -translate-x-1/2 place-items-center rounded-[0.4375rem] border bg-surface shadow-card",
          "transition-[transform,border-color,color] duration-300 ease-spring",
          active ? "-translate-y-[0.375rem] border-line-strong text-[#4a9de0]" : "border-line-strong text-fg-soft",
        )}
      >
        <Upload className="size-[0.9375rem] stroke-[1.5]" />
      </div>
    </div>
  );
}

/** File drop area with a browse link, drag-over state and a list of files showing upload progress, with remove and retry. Upload progress is owned by the consumer. */
export function Dropzone({
  files,
  onFilesAdded,
  onRemove,
  onRetry,
  prompt = "Drop files here or",
  browseLabel = "browse",
  description,
  emptyText = "No files yet",
  releaseText = (n) => `Release to upload ${n} ${n === 1 ? "file" : "files"}`,
  accept,
  multiple = true,
  dragging,
  dragCount = 1,
  disabled,
  className,
  ...props
}: DropzoneProps) {
  const reduce = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const [count, setCount] = useState(1);
  const descId = useId();
  const active = (dragging ?? over) && !disabled;
  const shownCount = dragging ? dragCount : count;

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

  return (
    <div
      className={cn("w-[32.5rem] max-w-full overflow-hidden rounded-xl border border-line bg-sunken", className)}
      {...props}
    >
      <div className="p-2">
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
            "flex h-[8.625rem] cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed text-center",
            "transition-[background-color,border-color] duration-200 ease-out-quint",
            active ? "border-[#3b8fd6] bg-[#1e2733]" : "border-line-strong hover:bg-surface/60",
            disabled && "pointer-events-none opacity-45",
          )}
        >
          <Hero active={active} />
          <div className="flex flex-col items-center gap-0.5" id={descId}>
            <p className={cn("text-[0.875rem] font-medium leading-5", active ? "text-fg" : "text-fg-soft")}>
              {active ? (
                releaseText(shownCount)
              ) : (
                <>
                  {prompt} <span className="text-[#4a9de0]">{browseLabel}</span>
                </>
              )}
            </p>
            {description && <p className="text-[0.8125rem] leading-4 text-muted">{description}</p>}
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
        <p className="border-t border-line px-[1.0625rem] py-3 text-[0.8125rem] text-subtle">{emptyText}</p>
      ) : (
        <ul aria-label="Files" className="px-2">
          <AnimatePresence initial={false}>
            {files.map((f) => {
              const pct = f.size ? Math.min(100, ((f.uploaded ?? 0) / f.size) * 100) : 0;
              const showBar = f.status === "uploading" || (f.status === "error" && (f.uploaded ?? 0) > 0);
              return (
                <motion.li
                  key={f.id}
                  layout={!reduce}
                  initial={reduce ? false : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={reduce ? undefined : { height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden border-t border-line first:border-t-0"
                >
                  <div className="flex items-start gap-2.5 px-[0.5625rem] py-[0.5625rem]">
                    <FileGlyph name={f.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[0.875rem] font-medium leading-[1.125rem] text-fg">
                        <span className="truncate">{f.name}</span>
                        {f.status === "done" && (
                          <span
                            role="img"
                            aria-label="Uploaded"
                            className="grid size-3 shrink-0 place-items-center rounded-full bg-success text-canvas [&_svg]:size-2 [&_svg]:stroke-[3.5]"
                          >
                            <Check />
                          </span>
                        )}
                      </div>
                      <p
                        className={cn("text-[0.8125rem] leading-4", f.error || f.status === "error" ? "text-danger-strong" : "text-muted")}
                      >
                        {f.status === "error"
                          ? (f.error ?? "Upload failed")
                          : f.status === "done"
                            ? `${formatMB(f.size)} MB`
                            : `${formatMB(f.uploaded ?? 0)} of ${formatMB(f.size)} MB${f.hint ? ` · ${f.hint}` : ""}`}
                      </p>
                      {showBar && (
                        <div
                          role="progressbar"
                          aria-label={`${f.name} upload`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(pct)}
                          className="mt-1.5 h-[0.1875rem] overflow-hidden rounded-full bg-line-strong"
                        >
                          <div
                            className={cn(
                              "h-full rounded-full transition-[width] duration-300 ease-out",
                              f.status === "error" ? "bg-danger-strong" : "bg-[#3b9eed]",
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1 self-start">
                      {f.status === "error" && onRetry && (f.uploaded ?? 0) > 0 && (
                        <button
                          type="button"
                          aria-label={`Retry ${f.name}`}
                          onClick={() => onRetry(f.id)}
                          className="grid size-6 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-fg [&_svg]:size-3.5 [&_svg]:stroke-[1.5]"
                        >
                          <RotateCw />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${f.name}`}
                        onClick={() => onRemove?.(f.id)}
                        className="grid size-6 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-fg [&_svg]:size-3.5 [&_svg]:stroke-[1.5]"
                      >
                        <X />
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
          className="border-t border-line px-[1.0625rem] py-3.5 text-[0.8125rem] text-muted"
        >
          {uploading.length > 0 ? (
            <>
              Uploading {uploading.length} of {files.length} <span className="mx-1.5 text-faint">·</span>
              {formatMB(upBytes)} of {formatMB(upTotal)} MB
            </>
          ) : (
            <>
              {done} of {files.length} uploaded
            </>
          )}
        </p>
      )}
    </div>
  );
}
