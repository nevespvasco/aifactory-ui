import { createContext, forwardRef, useContext, type ComponentPropsWithoutRef, type ElementRef, type ReactNode } from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";

export type TabsVariant = "pill" | "underline";

const VariantContext = createContext<TabsVariant>("pill");

export interface TabsProps extends ComponentPropsWithoutRef<typeof TabsPrimitive.Root> {
  /** `pill`: filled active tab on a raised chip. `underline`: text tabs with a 1px rule under the active one (its colour is `--tabs-rule`, the text colour by default). */
  variant?: TabsVariant;
  /** Called with the newly selected tab value. */
  onValueChange?: (value: string) => void;
}

/** Tab set: wraps Radix Tabs and passes the visual `variant` to its list and triggers. */
export const Tabs = forwardRef<ElementRef<typeof TabsPrimitive.Root>, TabsProps>(function Tabs({ variant = "pill", ...props }, ref) {
  return (
    <VariantContext.Provider value={variant}>
      <TabsPrimitive.Root ref={ref} {...props} />
    </VariantContext.Provider>
  );
});

export type TabsListProps = ComponentPropsWithoutRef<typeof TabsPrimitive.List>;

/** Row that holds the triggers. Give it an `aria-label` when the tabs have no visible heading. */
export const TabsList = forwardRef<ElementRef<typeof TabsPrimitive.List>, TabsListProps>(function TabsList({ className, ...props }, ref) {
  const variant = useContext(VariantContext);
  return <TabsPrimitive.List ref={ref} className={cn("flex items-center", variant === "pill" ? "gap-1" : "gap-5", className)} {...props} />;
});

export interface TabsTriggerProps extends ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> {
  /** Muted count after the label. */
  count?: ReactNode;
  /** Shows the count in the warning colour (needs attention). */
  hot?: boolean;
}

/** One tab button. */
export const TabsTrigger = forwardRef<ElementRef<typeof TabsPrimitive.Trigger>, TabsTriggerProps>(function TabsTrigger(
  { className, children, count, hot, ...props },
  ref,
) {
  const variant = useContext(VariantContext);
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-[0.875rem] transition-colors duration-150 disabled:pointer-events-none disabled:opacity-45",
        variant === "pill"
          ? "h-7 rounded-md px-2 text-muted hover:text-fg data-[state=active]:bg-raised data-[state=active]:text-fg"
          : "relative h-9 text-muted hover:text-fg data-[state=active]:text-fg data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:-bottom-px data-[state=active]:after:h-px data-[state=active]:after:bg-[var(--tabs-rule,var(--color-fg))]",
        className,
      )}
      {...props}
    >
      {children}
      {count !== undefined && <span className={cn("text-[0.8125rem]", hot ? "text-warning" : "text-subtle")}>{count}</span>}
    </TabsPrimitive.Trigger>
  );
});

export type TabsContentProps = ComponentPropsWithoutRef<typeof TabsPrimitive.Content>;

/** Panel shown for the matching trigger. */
export const TabsContent = forwardRef<ElementRef<typeof TabsPrimitive.Content>, TabsContentProps>(function TabsContent({ className, ...props }, ref) {
  return <TabsPrimitive.Content ref={ref} className={cn("outline-none", className)} {...props} />;
});
