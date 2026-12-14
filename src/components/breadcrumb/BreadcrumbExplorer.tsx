import { useMemo, type ReactNode } from "react";
import { ChevronRight, Folder } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Breadcrumb, type BreadcrumbItem } from "./Breadcrumb";

export interface BreadcrumbNode {
  /** Stable id, unique across the tree. */
  id: string;
  /** Name shown in the trail, in the list and as the detail title. */
  label: string;
  /** Leading icon in the trail and in lists. Folders get a folder icon by default. */
  icon?: ReactNode;
  /** Secondary text: right-aligned in lists, under the title in the detail view. */
  meta?: string;
  /** Child nodes. A node without children opens as a detail view. */
  children?: BreadcrumbNode[];
}

export interface BreadcrumbExplorerLabels {
  /** Accessible name of the card. */
  region: string;
  /** Accessible name of the ellipsis button. */
  more: (count: number) => string;
  /** Accessible name of the collapsed-crumbs menu. */
  menu: string;
}

export interface BreadcrumbExplorerProps {
  /** Top of the tree; it is always the first crumb. */
  root: BreadcrumbNode;
  /** Ids of the open path, from the root down. Controlled. */
  path?: string[];
  /** Initial path when uncontrolled. Defaults to the root. */
  defaultPath?: string[];
  /** Called when the open path changes. */
  onPathChange?: (path: string[]) => void;
  /** Longest trail shown whole; a longer one keeps the first crumb and the last two and collapses the rest. */
  maxItems?: number;
  /** Translatable strings. */
  labels?: Partial<BreadcrumbExplorerLabels>;
  className?: string;
}

const DEFAULT_LABELS: BreadcrumbExplorerLabels = {
  region: "Workspace",
  more: (count) => `Show ${count} more crumbs`,
  menu: "More crumbs",
};

function resolve(root: BreadcrumbNode, path: string[]): BreadcrumbNode[] {
  const nodes = [root];
  for (const id of path.slice(1)) {
    const next = nodes[nodes.length - 1]!.children?.find((c) => c.id === id);
    if (!next) break;
    nodes.push(next);
  }
  return nodes;
}

/** A breadcrumb trail above the folder it points at: pick a crumb to go up, pick a row to go down. */
export function BreadcrumbExplorer({
  root,
  path: pathProp,
  defaultPath,
  onPathChange,
  maxItems = 4,
  labels,
  className,
}: BreadcrumbExplorerProps) {
  const l = { ...DEFAULT_LABELS, ...labels };
  const [path, setPath] = useControllableState<string[]>({
    value: pathProp,
    defaultValue: defaultPath ?? [root.id],
    onChange: onPathChange,
  });
  const nodes = useMemo(() => resolve(root, path), [root, path]);
  const current = nodes[nodes.length - 1]!;
  const open = (depth: number, next?: BreadcrumbNode) =>
    setPath([...nodes.slice(0, depth + 1).map((n) => n.id), ...(next ? [next.id] : [])]);

  const items: BreadcrumbItem[] = nodes.map((n) => ({ id: n.id, label: n.label, icon: n === root ? n.icon : undefined }));

  return (
    <section
      aria-label={l.region}
      className={cn("ring-card grid w-[28.75rem] max-w-full rounded-[0.625rem] bg-[#141416]", className)}
    >
      <header className="flex h-12 min-w-0 items-center px-4 shadow-[inset_0_-0.5px_0_0_rgb(255_255_255/0.08)]">
        <Breadcrumb
          items={items}
          maxItems={maxItems}
          itemsAfterCollapse={2}
          moreLabel={l.more}
          menuLabel={l.menu}
          onNavigate={(item) => open(items.findIndex((i) => i.id === item.id))}
        />
      </header>
      <div key={current.id} className="h-[8.5rem] animate-[ui-in_0.24s_var(--ease-out-quint)_both] [--in-y:3px]">
        {current.children ? (
          <ul className="flex flex-col gap-0.5 px-1.5 py-1.5">
            {current.children.map((child) => (
              <li key={child.id}>
                <button
                  type="button"
                  onClick={() => open(nodes.length - 1, child)}
                  className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.8125rem] text-white/90 transition-colors hover:bg-white/3 [&_svg]:shrink-0"
                >
                  <span className="flex size-4 shrink-0 items-center justify-center text-white/50 [&_svg]:size-4 [&_svg]:stroke-[1.5]">
                    {child.icon ?? <Folder aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{child.label}</span>
                  {child.meta && <span className="shrink-0 text-xs tabular-nums text-white/50 light:text-black/60">{child.meta}</span>}
                  <ChevronRight aria-hidden className="size-3.5 stroke-[1.5] text-white/30" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-start gap-2.5 px-4 pt-4">
            <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center text-white/50 [&_svg]:size-4 [&_svg]:stroke-[1.5]">
              {current.icon}
            </span>
            <div className="min-w-0">
              <p className="text-[0.8125rem] leading-5 text-white/90">{current.label}</p>
              {current.meta && <p className="mt-0.5 text-xs tabular-nums leading-[0.9375rem] text-white/50 light:text-black/60">{current.meta}</p>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
