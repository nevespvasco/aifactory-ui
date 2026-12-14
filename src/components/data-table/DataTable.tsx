import { useId, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { Checkbox } from "radix-ui";
import { ArrowDown, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type SortDirection = "asc" | "desc";

export interface DataTableColumn<T> {
  /** Unique column id (used for sorting state and React keys). */
  id: string;
  /** Header label. */
  header: ReactNode;
  /** Icon shown before the header label. */
  icon?: ReactNode;
  /** Renders the cell. */
  cell: (row: T) => ReactNode;
  /** Value used for sorting; omit to make the column unsortable. */
  sortValue?: (row: T) => string | number | Date;
  /** CSS width of the column, e.g. `"187px"`. Remaining columns share the rest. */
  width?: string;
}

export interface DataTableSort {
  columnId: string;
  direction: SortDirection;
}

/** Every piece of UI text, so the table can be translated. */
export interface DataTableLabels {
  /** Accessible name of the undo button. */
  undo: string;
  /** Accessible name of the redo button. */
  redo: string;
  /** Accessible name of the header checkbox. */
  selectAll: string;
  /** Accessible name of a row checkbox; `{row}` is replaced by the row label (see `getRowLabel`). */
  selectRow: string;
  /** Selection summary in the footer; `{count}` is replaced by the number of selected rows. */
  selectedCount: string;
  /** Delete button of the selection bar. */
  deleteSelected: string;
  /** Clear button of the selection bar. */
  clearSelection: string;
}

const defaultLabels: DataTableLabels = {
  undo: "Undo (⌘ Z)",
  redo: "Redo (⌘ Shift Z)",
  selectAll: "Select all rows",
  selectRow: "Select {row}",
  selectedCount: "{count} selected",
  deleteSelected: "Delete",
  clearSelection: "Clear",
};

export interface DataTableProps<T> extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** Table title shown in the toolbar. */
  title?: ReactNode;
  /** Icon shown before the title. */
  titleIcon?: ReactNode;
  /** Column definitions. */
  columns: DataTableColumn<T>[];
  /** Row data. */
  rows: T[];
  /** Stable row key. */
  getRowId: (row: T) => string;
  /** Name of a row, used in the accessible name of its checkbox (`labels.selectRow`). */
  getRowLabel?: (row: T) => string;
  /** Shows a leading checkbox column. */
  selectable?: boolean;
  /** Controlled selected row ids. */
  selectedIds?: string[];
  /** Initially selected row ids when uncontrolled. */
  defaultSelectedIds?: string[];
  /** Called when the selection changes. */
  onSelectedIdsChange?: (ids: string[]) => void;
  /** Controlled sort. */
  sort?: DataTableSort | null;
  /** Initial sort when uncontrolled. */
  defaultSort?: DataTableSort | null;
  /** Called when a sortable header is activated. */
  onSortChange?: (sort: DataTableSort | null) => void;
  /** Shows Delete in the selection bar that replaces the add-row button while rows are selected; called with the selected ids. */
  onDeleteSelected?: (ids: string[]) => void;
  /** Label of the add-row footer button; omit to hide it. */
  addRowLabel?: ReactNode;
  /** Called when the add-row button is pressed. */
  onAddRow?: () => void;
  /** Hint text at the right of the footer. */
  footerHint?: ReactNode;
  /** Shows undo/redo buttons in the toolbar. */
  onUndo?: () => void;
  /** Called when redo is pressed. */
  onRedo?: () => void;
  /** Disables the undo button. */
  canUndo?: boolean;
  /** Disables the redo button. */
  canRedo?: boolean;
  /** Override any UI text. */
  labels?: Partial<DataTableLabels>;
}

const NO_IDS: string[] = [];

const iconBtn =
  "grid size-7 place-items-center rounded-md text-white/50 transition-colors enabled:hover:bg-fill-soft enabled:hover:text-fg " +
  "disabled:pointer-events-none [&_svg]:size-4 [&_svg]:stroke-[1.5]";

const cellBorder = "border-b border-white/8";

function RowCheckbox({ checked, onChange, label }: { checked: boolean | "indeterminate"; onChange: (v: boolean) => void; label: string }) {
  return (
    <Checkbox.Root
      checked={checked}
      onCheckedChange={(v) => onChange(v === true)}
      aria-label={label}
      className={cn(
        "grid size-3.5 place-items-center rounded-[4px] bg-surface [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.28)]",
        "transition-[background-color,box-shadow] hover:[box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.45)]",
        "data-[state=checked]:bg-fg data-[state=checked]:[box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0)] data-[state=indeterminate]:bg-fg data-[state=indeterminate]:[box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0)]",
      )}
    >
      <Checkbox.Indicator asChild forceMount>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={cn(
            "size-3 text-surface [transition:opacity_0.14s_ease,transform_0.22s_cubic-bezier(0.34,1.56,0.64,1)]",
            !checked && "[transform:scale(0.6)] opacity-0",
          )}
        >
          <path d={checked === "indeterminate" ? "M5 12h14" : "M20 6 9 17l-5-5"} />
        </svg>
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
}

/** Typed, sortable data table with optional selection and footer. */
export function DataTable<T>({
  title,
  titleIcon,
  columns,
  rows,
  getRowId,
  getRowLabel,
  selectable,
  selectedIds,
  defaultSelectedIds = NO_IDS,
  onSelectedIdsChange,
  onDeleteSelected,
  sort: sortProp,
  defaultSort = null,
  onSortChange,
  addRowLabel,
  onAddRow,
  footerHint,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  labels: labelOverrides,
  className,
  ...rest
}: DataTableProps<T>) {
  const titleId = useId();
  const t = { ...defaultLabels, ...labelOverrides };
  const [sort, setSort] = useControllableState<DataTableSort | null>({ value: sortProp, defaultValue: defaultSort, onChange: onSortChange });
  const [selected, setSel] = useControllableState<string[]>({ value: selectedIds, defaultValue: defaultSelectedIds, onChange: onSelectedIdsChange });
  const [activeCell, setActiveCell] = useState<string | null>(null);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.id === sort?.columnId);
    if (!col?.sortValue || !sort) return rows;
    const val = col.sortValue;
    const dir = sort.direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      const nx = x instanceof Date ? x.getTime() : x;
      const ny = y instanceof Date ? y.getTime() : y;
      return (typeof nx === "string" && typeof ny === "string" ? nx.localeCompare(ny) : (nx as number) - (ny as number)) * dir;
    });
  }, [rows, columns, sort]);

  const toggleSort = (id: string) => {
    const next: DataTableSort | null =
      sort?.columnId !== id ? { columnId: id, direction: "asc" } : sort.direction === "asc" ? { columnId: id, direction: "desc" } : null;
    setSort(next);
  };

  const allSelected = rows.length > 0 && rows.every((r) => selected.includes(getRowId(r)));
  const someSelected = !allSelected && selected.length > 0;
  const showSelectionBar = !!selectable && !!onDeleteSelected && selected.length > 0;

  const hasToolbar = title || titleIcon || onUndo || onRedo;
  const hasFooter = addRowLabel || footerHint || showSelectionBar;
  const cellAddress = (rowIndex: number, colIndex: number) => `${String.fromCharCode(65 + colIndex)}${rowIndex + 1}`;

  return (
    <section
      {...(rest as HTMLAttributes<HTMLElement>)}
      aria-label={typeof title === "string" ? title : undefined}
      aria-labelledby={typeof title === "string" || !title ? undefined : titleId}
      className={cn("@container w-[45rem] max-w-full overflow-x-auto overflow-y-hidden rounded-[10px] bg-surface ring-card", className)}
    >
      {hasToolbar && (
        <div className="flex h-[3.25rem] items-center gap-2 px-4">
          {titleIcon}
          <h3 id={titleId} className="text-[15px] font-medium text-white">
            {title}
          </h3>
          <div className="-mr-1 ml-auto flex items-center gap-0.5">
            {onUndo && (
              <button type="button" className={iconBtn} aria-label={t.undo} disabled={!canUndo} onClick={onUndo}>
                <Undo2 />
              </button>
            )}
            {onRedo && (
              <button type="button" className={iconBtn} aria-label={t.redo} disabled={!canRedo} onClick={onRedo}>
                <Redo2 />
              </button>
            )}
          </div>
        </div>
      )}
      <div role="grid" tabIndex={0} className="pb-[0.5px]" aria-label={typeof title === "string" ? title : undefined} aria-labelledby={typeof title === "string" ? undefined : title ? titleId : undefined}>
        <table role="presentation" className="w-full table-fixed border-collapse text-left @max-[44rem]:min-w-[40rem]">
          <colgroup>
            {selectable && <col style={{ width: 40 }} />}
            {columns.map((c) => (
              <col key={c.id} style={c.width ? { width: c.width } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr role="row" className="h-9">
              {selectable && (
                <th role="columnheader" scope="col" className={cn(cellBorder, "pl-[13px] pr-0 text-left font-normal")}>
                  <RowCheckbox
                    checked={allSelected ? true : someSelected ? "indeterminate" : false}
                    onChange={(v) => setSel(v ? rows.map(getRowId) : [])}
                    label={t.selectAll}
                  />
                </th>
              )}
              {columns.map((c) => {
                const active = sort?.columnId === c.id;
                const sortable = !!c.sortValue;
                const label = (
                  <>
                    {c.icon && <span className="grid shrink-0 place-items-center text-white/50 [&_svg]:size-3.5 [&_svg]:stroke-[1.5]">{c.icon}</span>}
                    <span className="truncate">{c.header}</span>
                    {sortable && (
                      <span
                        aria-hidden
                        className={cn(
                          "ml-auto grid size-3 shrink-0 place-items-center [transition:opacity_0.14s_ease,transform_0.22s_cubic-bezier(0.22,1,0.36,1)] [&_svg]:size-3 [&_svg]:stroke-[1.75]",
                          active
                            ? cn("text-fg opacity-100", sort.direction === "asc" ? "[transform:rotate(180deg)]" : "[transform:none]")
                            : "text-white/50 light:text-black/60 opacity-0 [transform:none] group-hover/sort:opacity-50",
                        )}
                      >
                        <ArrowDown />
                      </span>
                    )}
                  </>
                );
                return (
                  <th
                    key={c.id}
                    role="columnheader"
                    scope="col"
                    aria-sort={sortable ? (active ? (sort.direction === "asc" ? "ascending" : "descending") : "none") : undefined}
                    className={cn(cellBorder, "px-1.5 text-[12px] font-medium text-white/62 transition-colors", activeCell?.[0] === String.fromCharCode(65 + columns.indexOf(c)) && "text-fg")}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.id)}
                        className="group/sort flex h-7 w-full items-center gap-1.5 rounded-md px-1.5 transition-colors hover:bg-fill-soft hover:text-fg"
                      >
                        {label}
                      </button>
                    ) : (
                      <div className="flex h-7 items-center gap-1.5 px-1.5">{label}</div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="[&_tr:last-child_td]:border-b-0">
            {sorted.map((row, rowIndex) => {
              const id = getRowId(row);
              const isSel = selected.includes(id);
              return (
                <tr
                  key={id}
                  role="row"
                  aria-selected={selectable ? isSel : undefined}
                  className="h-10 transition-colors duration-120 hover:bg-white/2 data-[selected=true]:bg-[#4d8dff]/14"
                  data-selected={isSel}
                >
                  {selectable && (
                    <td role="gridcell" className={cn(cellBorder, "pl-[13px] pr-0")}>
                      <RowCheckbox
                        checked={isSel}
                        onChange={(v) => setSel(v ? [...selected, id] : selected.filter((s) => s !== id))}
                        label={t.selectRow.replace("{row}", getRowLabel ? getRowLabel(row) : "row")}
                      />
                    </td>
                  )}
                  {columns.map((c, colIndex) => (
                    <td
                      key={c.id}
                      role="gridcell"
                      onClick={(e) => {
                        if (!(e.target as HTMLElement).closest("a,button,input,select,textarea")) setActiveCell(cellAddress(rowIndex, colIndex));
                      }}
                      className={cn(cellBorder, "truncate px-3 text-[13px] text-fg")}
                    >
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <span className="sr-only" aria-live="polite">
        {activeCell}
      </span>
      {hasFooter && (
        <div className="flex h-[45px] items-center justify-between border-t border-white/8 px-2 text-[13px] font-medium">
          {showSelectionBar ? (
            <div role="status" className="flex h-7 items-center gap-3.5 pl-2 pr-1.5">
              <span className="text-fg">{t.selectedCount.replace("{count}", String(selected.length))}</span>
              <button
                type="button"
                onClick={() => onDeleteSelected(selected)}
                className="flex h-7 items-center gap-1.5 rounded-md px-1 text-[#ff6b5f] transition-colors hover:bg-fill-soft [&_svg]:size-4 [&_svg]:stroke-[1.5]"
              >
                <Trash2 />
                {t.deleteSelected}
              </button>
              <button type="button" onClick={() => setSel([])} className="flex h-7 items-center rounded-md px-1 text-white/62 transition-colors hover:bg-fill-soft hover:text-fg">
                {t.clearSelection}
              </button>
            </div>
          ) : addRowLabel ? (
            <button
              type="button"
              onClick={onAddRow}
              className="flex h-7 items-center gap-1.5 rounded-md px-2 text-white/62 transition-colors hover:bg-fill-soft hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5] [&_svg]:text-white/50"
            >
              <Plus />
              {addRowLabel}
            </button>
          ) : (
            <span />
          )}
          {footerHint && <span className="mr-2 text-[12px] font-normal tabular-nums text-muted">{footerHint}</span>}
        </div>
      )}
    </section>
  );
}
