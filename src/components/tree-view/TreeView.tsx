import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronRight, File, Folder, FolderOpen } from "lucide-react";
import { cn } from "@/lib/cn";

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
  /** Height of the scrolling list area in px. */
  height?: number;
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
  height = 298,
  className,
  ...rest
}: TreeViewProps) {
  const reduce = useReducedMotion();
  const [expandedState, setExpandedState] = useState(defaultExpanded);
  const [selectedState, setSelectedState] = useState(defaultSelected);
  const expandedIds = expandedProp ?? expandedState;
  const selected = selectedProp !== undefined ? selectedProp : selectedState;
  const expanded = useMemo(() => new Set(expandedIds), [expandedIds]);
  const flat = useMemo(() => flatten(nodes, expanded), [nodes, expanded]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const tabId = focusId && flat.some((f) => f.node.id === focusId) ? focusId : (selected && flat.some((f) => f.node.id === selected) ? selected : flat.find((f) => !f.node.disabled)?.node.id);
  const listRef = useRef<HTMLDivElement>(null);

  const setExpanded = useCallback(
    (id: string, open: boolean) => {
      const next = open ? [...expandedIds.filter((x) => x !== id), id] : expandedIds.filter((x) => x !== id);
      if (expandedProp === undefined) setExpandedState(next);
      onExpandedChange?.(next);
    },
    [expandedIds, expandedProp, onExpandedChange],
  );

  const activate = (f: Flat) => {
    if (f.node.disabled) return;
    if (f.node.children) setExpanded(f.node.id, !expanded.has(f.node.id));
    else {
      if (selectedProp === undefined) setSelectedState(f.node.id);
      onSelect?.(f.node.id, f.path);
    }
  };

  const focus = (id: string | undefined) => {
    if (!id) return;
    setFocusId(id);
    listRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent, f: Flat) => {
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
        <div key={node.id} role="none">
          <div
            role="treeitem"
            data-id={node.id}
            aria-level={depth + 1}
            aria-expanded={isFolder ? open : undefined}
            aria-selected={isFolder ? undefined : isSelected}
            aria-disabled={node.disabled || undefined}
            tabIndex={tabId === node.id ? 0 : -1}
            onClick={() => { setFocusId(node.id); activate(f); }}
            onKeyDown={(e) => onKeyDown(e, f)}
            onFocus={() => setFocusId(node.id)}
            style={{ paddingLeft: 6 + depth * INDENT }}
            className={cn(
              "relative mx-1.5 flex h-7 cursor-default select-none items-center rounded-md pr-1.5 text-[0.8125rem] outline-offset-[-0.125rem] transition-colors duration-150",
              node.disabled ? "text-faint" : "text-fg hover:bg-raised/60",
              isSelected && "bg-hover hover:bg-hover",
            )}
          >
            <ChevronRight
              aria-hidden
              className={cn(
                "size-3.5 shrink-0 stroke-[1.5] transition-transform duration-200 ease-out-quint",
                node.disabled ? "text-faint/60" : "text-subtle",
                !isFolder && "invisible",
                open && "rotate-90",
              )}
            />
            <span aria-hidden className={cn("ml-[0.3125rem] flex size-4 shrink-0 items-center justify-center [&_svg]:size-4 [&_svg]:stroke-[1.5]", node.disabled ? "text-faint" : isSelected ? "text-fg" : "text-muted")}>
              {isFolder ? (open ? <FolderOpen /> : <Folder />) : (node.icon ?? <File />)}
            </span>
            <span className="ml-2 min-w-0 flex-1 truncate">{node.label}</span>
            {node.meta != null && <span className="ml-2 shrink-0 text-[0.8125rem] text-muted">{node.meta}</span>}
          </div>
          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                role="group"
                initial={reduce ? false : { height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={reduce ? undefined : { height: 0, opacity: 0 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="relative overflow-hidden"
              >
                <span aria-hidden className="absolute bottom-1 top-0.5 z-10 w-px bg-line-strong" style={{ left: 18 + depth * INDENT }} />
                {renderNodes(node.children ?? [], depth + 1, node.id, f.path)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
    });

  return (
    <div className={cn("w-[22.5rem] overflow-hidden rounded-xl border border-line bg-surface shadow-card", className)}>
      {(title != null || subtitle != null) && (
        <div className="flex h-[2.875rem] items-center gap-2 px-[0.875rem] pt-px text-[0.8125rem]">
          {title != null && <span className="font-medium text-fg">{title}</span>}
          {subtitle != null && <span className="text-[0.75rem] text-subtle">{subtitle}</span>}
        </div>
      )}
      <div
        ref={listRef}
        role="tree"
        aria-label={rest["aria-label"] ?? (typeof title === "string" ? title : "Files")}
        className="overflow-y-auto [scrollbar-width:none]"
        style={{ height }}
      >
        {renderNodes(nodes, 0, null, [])}
      </div>
      <div className="flex h-9 items-center border-t border-line px-[0.875rem] text-[0.75rem] text-subtle" aria-live="polite">
        <span className="truncate">{selectedPath ? selectedPath.join(" / ") : placeholder}</span>
      </div>
    </div>
  );
}
