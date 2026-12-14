/**
 * Small pieces shared by the agent-management screens: pill tabs with counts, detail key/value rows,
 * section captions, status dots. Reuses: radix-ui Tabs, @/components/button.
 */
import type { ReactNode } from "react";
import { Select, Tabs as TabsPrimitive } from "radix-ui";
import { useControllableState } from "@/lib/use-controllable-state";
import { Tabs, TabsList, TabsTrigger } from "@/components/tabs";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface PillTab {
  id: string;
  label: string;
  /** Muted count after the label. */
  count?: number | string;
  /** Count shown in the accent colour (needs attention). */
  hot?: boolean;
  /** Screen-reader text after a `hot` count ("waiting" is read as ", 2 waiting"). */
  countLabel?: string;
}

export interface PillTabsProps {
  tabs: PillTab[];
  /** Selected tab id (controlled). */
  value?: string;
  /** Initial tab id when uncontrolled; defaults to the first tab. */
  defaultValue?: string;
  /** Called with the tab id when the selection changes. */
  onValueChange?: (id: string) => void;
  /** `pill` = filled active pill (activity, inbox); `underline` = underlined active tab (analytics). */
  variant?: "pill" | "underline";
  className?: string;
  "aria-label"?: string;
}

/** Tab strip with optional counts. */
export function PillTabs({ tabs, value, defaultValue, onValueChange, variant = "pill", className, ...aria }: PillTabsProps) {
  const [cur, setCur] = useControllableState<string>({ value, defaultValue: defaultValue ?? tabs[0]?.id ?? "", onChange: onValueChange });
  if (variant === "underline") {
    return (
      <Tabs variant={variant} value={cur} onValueChange={setCur}>
        <TabsList aria-label={aria["aria-label"]} className={className}>
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id} count={t.count} hot={t.hot} aria-controls={undefined}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    );
  }
  return (
    <TabsPrimitive.Root value={cur} onValueChange={setCur}>
      <TabsPrimitive.List aria-label={aria["aria-label"]} className={cn("flex items-center gap-[2.5px]", className)}>
        {tabs.map((t) => (
          <TabsPrimitive.Trigger
            key={t.id}
            value={t.id}
            aria-controls={undefined}
            className="inline-flex h-[30px] items-center gap-[6.8px] whitespace-nowrap rounded-[6px] px-[8.5px] text-[13.77px] text-subtle outline-none transition-colors hover:text-fg focus-visible:ring-1 focus-visible:ring-white/40 data-[state=active]:bg-white/6 data-[state=active]:text-fg"
          >
            {t.count === undefined ? t.label : <span>{t.label}</span>}
            {t.count !== undefined &&
              (t.hot ? (
                <span className="inline-flex h-[18.8px] min-w-[18.8px] items-center justify-center rounded-[4.3px] bg-[#fb6a00]/14 px-[5px] text-[11.66px] font-medium tabular-nums text-[#ffb35c]">
                  <span aria-hidden={t.countLabel ? true : undefined}>{t.count}</span>
                  {t.countLabel && <span className="sr-only">{`, ${t.count} ${t.countLabel}`}</span>}
                </span>
              ) : (
                <span className="text-[12.71px] tabular-nums text-subtle">{t.count}</span>
              ))}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}

/** Muted caption above a block of a detail panel ("What happened"). */
export function Caption({ children, count, className }: { children: ReactNode; count?: number | string; className?: string }) {
  return (
    <h2 className={cn("flex items-center gap-[6.8px] text-[12.71px] font-medium leading-[18px] text-muted", className)}>
      {children}
      {count !== undefined && <span className="tabular-nums text-[#909096] light:text-[#68686e]">{count}</span>}
    </h2>
  );
}

/** Label + value row of a detail panel. `definition` renders `dt`/`dd` (use it inside a `<dl>`). */
export function KeyValue({ label, children, className, labelWidth = 72, definition }: { label: ReactNode; children: ReactNode; className?: string; labelWidth?: number; definition?: boolean }) {
  const Label = definition ? "dt" : "span";
  const Value = definition ? "dd" : "span";
  return (
    <div className={cn("flex min-h-[31.6px] items-center", className)}>
      <Label className={cn("shrink-0 text-[12.71px] text-muted", definition && "m-0")} style={{ width: labelWidth }}>
        {label}
      </Label>
      <Value className={cn("min-w-0 flex-1 text-[13.77px] text-fg", definition && "m-0")}>{children}</Value>
    </div>
  );
}

/** Coloured status dot. */
export function Dot({ className }: { className?: string }) {
  return <span className={cn("inline-block size-1.5 shrink-0 rounded-[53px]", className)} />;
}

/** 3x3 pixel-dot agent mark. `pattern` rows of 1/0, e.g. ["111","101","010"]. */
export function PixelGlyph({ pattern, color, size = 14, className }: { pattern: string[]; color: string; size?: number; className?: string }) {
  const rows = pattern.length;
  const cols = Math.max(1, ...pattern.map((r) => r.length));
  const cell = size / (cols * 1.6);
  const gap = cell * 0.6;
  return (
    <svg aria-hidden viewBox={`0 0 ${size} ${size}`} width={size} height={size} className={className}>
      <g fill={color} transform={`translate(${(size - (cols * cell + (cols - 1) * gap)) / 2} ${(size - (rows * cell + (rows - 1) * gap)) / 2})`}>
        {pattern.flatMap((row, y) =>
          [...row].map((c, x) => (c === "1" ? <rect key={`${x}-${y}`} x={x * (cell + gap)} y={y * (cell + gap)} width={cell} height={cell} rx={cell * 0.2} /> : null)),
        )}
      </g>
    </svg>
  );
}

/** Rounded tile that holds a glyph (row icons). */
export function GlyphTile({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-line bg-surface", className)}>{children}</span>;
}

export interface InlineSelectOption {
  value: string;
  label: string;
  /** Colour of the dot before the label. */
  dot?: string;
}

/** Borderless select used in dense settings rows (Radix Select). */
export function InlineSelect({
  options,
  value,
  onValueChange,
  "aria-label": ariaLabel,
  className,
}: {
  options: InlineSelectOption[];
  value: string;
  onValueChange?: (v: string) => void;
  "aria-label": string;
  className?: string;
}) {
  const cur = options.find((o) => o.value === value) ?? options[0];
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger
        aria-label={ariaLabel}
        className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 text-[0.875rem] text-fg transition-colors hover:bg-white/[0.05] data-[placeholder]:text-muted", className)}
      >
        {cur?.dot && <span className="size-1.5 rounded-full" style={{ background: cur.dot }} />}
        <Select.Value>{cur?.label}</Select.Value>
        <Select.Icon>
          <ChevronDown className="size-3.5 text-[#909096]" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={4} className="z-50 min-w-[8.75rem] rounded-lg border border-line-strong bg-raised p-1 shadow-overlay">
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item key={o.value} value={o.value} className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[0.875rem] text-fg outline-none data-[highlighted]:bg-white/[0.06]">
                {o.dot && <span className="size-1.5 rounded-full" style={{ background: o.dot }} />}
                <Select.ItemText>{o.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
