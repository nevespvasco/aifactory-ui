import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight, File, Folder, FolderOpen } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface TreeNode {
  /** Unique id; also used as the path segment unless `label` is a string. */
  id: string;
  /** Row label. */
  label: string;
  /** Right-aligned secondary text (count, size, date). */
  meta?: ReactNode;
  /** Custom icon for a leaf (folders use the folder glyphs). */
  icon?: ReactNode;
  /** Child nodes. Presence (even empty) makes the node a folder. */
  children?: TreeNode[];
  /** Dimmed, not selectable or expandable. */
  disabled?: boolean;
}

export interface TreeViewLabels {
  /** Accessible name of the tree when `aria-label` and a string `title` are missing. */
  tree: string;
}

export interface TreeViewProps {
  /** Tree data. */
  nodes: TreeNode[];
  /** Header title. */
  title?: ReactNode;
  /** Muted text after the title. */
  subtitle?: ReactNode;
  /** Footer text while nothing is selected. */
  placeholder?: ReactNode;
  /** Controlled expanded folder ids. */
  expanded?: string[];
  /** Initially expanded folder ids (uncontrolled). */
  defaultExpanded?: string[];
  /** Called with the next expanded ids. */
  onExpandedChange?: (ids: string[]) => void;
  /** Controlled selected leaf id. */
  selected?: string | null;
  /** Initially selected leaf id (uncontrolled). */
  defaultSelected?: string | null;
  /** Called when a leaf is selected, with its id and label path. */
  onSelect?: (id: string, path: string[]) => void;
  /** Height of the list area in px (the footer overlays its bottom edge). */
  height?: number;
  /** Folder ids opened one after the other once the tree has mounted (a self-running demo). */
  autoExpand?: string[];
  /** Milliseconds before the first `autoExpand` folder opens. */
  autoExpandDelay?: number;
  /** Milliseconds between two `autoExpand` folders. */
  autoExpandInterval?: number;
  /** Translatable texts. */
  labels?: Partial<TreeViewLabels>;
  /** Accessible name for the tree. */
  "aria-label"?: string;
  className?: string;
}

interface Flat {
  node: TreeNode;
  depth: number;
  parent: string | null;
  path: string[];
}

function flatten(nodes: TreeNode[], expanded: Set<string>, depth = 0, parent: string | null = null, path: string[] = []): Flat[] {
  return nodes.flatMap((node) => {
    const p = [...path, node.label];
    const self: Flat = { node, depth, parent, path: p };
    return node.children && expanded.has(node.id) && !node.disabled
      ? [self, ...flatten(node.children, expanded, depth + 1, node.id, p)]
      : [self];
  });
}

function findPath(nodes: TreeNode[], id: string, path: string[] = []): string[] | null {
  for (const n of nodes) {
    const p = [...path, n.label];
    if (n.id === id) return p;
    const hit = n.children && findPath(n.children, id, p);
    if (hit) return hit;
  }
  return null;
}

const INDENT = 16;
const GROW = "cubic-bezier(0.25,0.9,0.3,1)";

/** File-tree panel: collapsible folders, single selection, breadcrumb footer, full ARIA tree keyboard model. */
export function TreeView({
  nodes,
  title,
  subtitle,
  placeholder,
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  selected: selectedProp,
  defaultSelected = null,
  onSelect,
  height = 334,
  autoExpand,
  autoExpandDelay = 880,
  autoExpandInterval = 1100,
  labels: labelsProp,
  className,
  ...rest
}: TreeViewProps) {
  const labels = { tree: "Files", ...labelsProp };
  const [expandedIds, setExpandedIds] = useControllableState<string[]>({
    value: expandedProp,
    defaultValue: defaultExpanded,
    onChange: onExpandedChange,
  });
  const [selected, setSelected] = useControllableState<string | null>({ value: selectedProp, defaultValue: defaultSelected });
  const expanded = useMemo(() => new Set(expandedIds), [expandedIds]);
  const flat = useMemo(() => flatten(nodes, expanded), [nodes, expanded]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const tabId = focusId && flat.some((f) => f.node.id === focusId) ? focusId : (selected && flat.some((f) => f.node.id === selected) ? selected : flat.find((f) => !f.node.disabled)?.node.id);
  const listRef = useRef<HTMLUListElement>(null);

  const setExpanded = useCallback(
    (id: string, open: boolean) => setExpandedIds((cur) => (open ? [...cur.filter((x) => x !== id), id] : cur.filter((x) => x !== id))),
    [setExpandedIds],
  );

  const demoKey = autoExpand?.join("\u0000");
  useEffect(() => {
    if (!autoExpand?.length) return;
    const timers = autoExpand.map((id, i) => setTimeout(() => setExpanded(id, true), autoExpandDelay + i * autoExpandInterval));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoKey, autoExpandDelay, autoExpandInterval, setExpanded]);

  const activate = (f: Flat) => {
    if (f.node.disabled) return;
    if (f.node.children) setExpanded(f.node.id, !expanded.has(f.node.id));
    else {
      setSelected(f.node.id);
      onSelect?.(f.node.id, f.path);
    }
  };

  const focus = (id: string | undefined) => {
    if (!id) return;
    setFocusId(id);
    listRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent, f: Flat) => {
    if (e.target !== e.currentTarget) return;
    const enabled = flat.filter((x) => !x.node.disabled);
    const i = enabled.findIndex((x) => x.node.id === f.node.id);
    const isFolder = !!f.node.children;
    const open = expanded.has(f.node.id);
    let handled = true;
    switch (e.key) {
      case "ArrowDown": focus(enabled[i + 1]?.node.id); break;
      case "ArrowUp": focus(enabled[i - 1]?.node.id); break;
      case "Home": focus(enabled[0]?.node.id); break;
      case "End": focus(enabled[enabled.length - 1]?.node.id); break;
      case "ArrowRight":
        if (isFolder && !open) setExpanded(f.node.id, true);
        else if (isFolder) focus(enabled[i + 1]?.parent === f.node.id ? enabled[i + 1].node.id : undefined);
        break;
      case "ArrowLeft":
        if (isFolder && open) setExpanded(f.node.id, false);
        else if (f.parent) focus(f.parent);
        break;
      case "Enter":
      case " ": activate(f); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  };

  const selectedPath = selected ? findPath(nodes, selected) : null;

  const renderNodes = (list: TreeNode[], depth: number, parent: string | null, path: string[]): ReactNode =>
    list.map((node) => {
      const isFolder = !!node.children;
      const open = isFolder && expanded.has(node.id) && !node.disabled;
      const isSelected = selected === node.id;
      const f: Flat = { node, depth, parent, path: [...path, node.label] };
      return (
        <li
          key={node.id}
          role="treeitem"
          data-id={node.id}
          aria-level={depth + 1}
          aria-expanded={isFolder ? open : undefined}
          aria-selected={isFolder ? undefined : isSelected}
          aria-disabled={node.disabled || undefined}
          tabIndex={tabId === node.id ? 0 : -1}
          onKeyDown={(e) => onKeyDown(e, f)}
          onFocus={(e) => e.target === e.currentTarget && setFocusId(node.id)}
          className="group/item list-none outline-none"
        >
          <div
            onClick={() => { setFocusId(node.id); activate(f); }}
            style={{ paddingLeft: 6 + depth * INDENT }}
            className={cn(
              "flex h-7 cursor-default select-none items-center gap-1 rounded-md pr-1.5 outline-offset-[-2px] transition-colors group-focus-visible/item:outline-2 group-focus-visible/item:outline-white/30",
              node.disabled && "opacity-40",
              !node.disabled && (isSelected ? "bg-fill" : "hover:bg-fill-soft"),
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex size-4 shrink-0 items-center justify-center text-white/28 transition-[transform] duration-200 ease-[cubic-bezier(0.25,0.9,0.3,1)] [transform:none]",
                !isFolder && "invisible",
                open && "[transform:rotate(90deg)]",
              )}
            >
              <ChevronRight className="size-3 stroke-[1.5]" />
            </span>
            <span aria-hidden className="flex size-4 shrink-0 items-center justify-center text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]">
              {isFolder ? (open ? <FolderOpen /> : <Folder />) : (node.icon ?? <File />)}
            </span>
            <span className="ml-1 min-w-0 flex-1 truncate text-[13px]/4 text-fg">{node.label}</span>
            {node.meta != null && <span className="ml-2 shrink-0 text-[12px]/[15px] tabular-nums text-subtle">{node.meta}</span>}
          </div>
          {isFolder && (
            <div
              className={cn(
                "grid",
                open
                  ? "visible grid-rows-[1fr] [transition:grid-template-rows_0.22s_cubic-bezier(0.25,0.9,0.3,1),visibility_0s]"
                  : "invisible grid-rows-[0fr] [transition:grid-template-rows_0.22s_cubic-bezier(0.25,0.9,0.3,1),visibility_0s_linear_0.22s]",
              )}
            >
              <ul role="group" className="m-0 min-h-0 list-none overflow-hidden p-0">
                {renderNodes(node.children ?? [], depth + 1, node.id, f.path)}
              </ul>
            </div>
          )}
        </li>
      );
    });

  return (
    <div className={cn("relative w-[22.5rem] overflow-hidden rounded-[10px] bg-surface ring-card", className)}>
      {(title != null || subtitle != null) && (
        <div className="flex h-[46px] items-start gap-2 px-3.5 pt-3.5">
          {title != null && <span className="text-[13px]/4 font-medium text-white/92">{title}</span>}
          {subtitle != null && <span className="mt-px text-[12px]/[15px] text-muted">{subtitle}</span>}
        </div>
      )}
      <div className="overflow-y-auto px-1.5 [scrollbar-width:none]" style={{ height }}>
        <ul
          ref={listRef}
          role="tree"
          aria-label={rest["aria-label"] ?? (typeof title === "string" ? title : labels.tree)}
          className="m-0 list-none p-0 pb-7"
        >
          {renderNodes(nodes, 0, null, [])}
        </ul>
      </div>
      <div className="absolute inset-x-0 bottom-0 px-3.5 before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-white/8 py-2.5 text-[12px]/[15px] text-muted" aria-live="polite">
        <span className="block truncate">{selectedPath ? selectedPath.join(" / ") : placeholder}</span>
      </div>
    </div>
  );
}
