import { useId, useMemo, type HTMLAttributes, type ReactNode } from "react";
import { Checkbox } from "radix-ui";
import { ArrowDown, ArrowUp, Check, Plus, Redo2, Undo2 } from "lucide-react";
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
  /** Accessible name of a row checkbox. */
  selectRow: string;
}

const defaultLabels: DataTableLabels = { undo: "Undo", redo: "Redo", selectAll: "Select all rows", selectRow: "Select row" };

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
  "grid size-7 place-items-center rounded-md text-subtle transition-colors duration-150 hover:bg-raised hover:text-fg " +
  "disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-4 [&_svg]:stroke-[1.5]";

function RowCheckbox({ checked, onChange, label }: { checked: boolean | "indeterminate"; onChange: (v: boolean) => void; label: string }) {
  return (
    <Checkbox.Root
      checked={checked}
      onCheckedChange={(v) => onChange(v === true)}
      aria-label={label}
      className={cn(
        "grid size-[0.9375rem] place-items-center rounded-[0.25rem] border border-white/20 bg-transparent transition-colors duration-150",
        "hover:border-white/35 data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=indeterminate]:border-accent data-[state=indeterminate]:bg-accent",
      )}
    >
      <Checkbox.Indicator className="text-white">
        {checked === "indeterminate" ? <span className="block h-[1.5px] w-2 bg-white" /> : <Check className="size-3 stroke-[2.5]" />}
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
  selectable,
  selectedIds,
  defaultSelectedIds = NO_IDS,
  onSelectedIdsChange,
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

  const hasToolbar = title || titleIcon || onUndo || onRedo;
  const hasFooter = addRowLabel || footerHint;

  return (
    <div
      {...rest}
      className={cn("@container w-[45.1875rem] max-w-full overflow-x-auto overflow-y-hidden rounded-xl border border-line bg-[#1c1c1e] shadow-card", className)}
    >
      {hasToolbar && (
        <div className="flex h-[3.25rem] items-center gap-2.5 border-b border-line px-4">
          {titleIcon}
          <h3 id={titleId} className="text-[0.96875rem] font-medium text-fg">
            {title}
          </h3>
          <div className="ml-auto flex items-center gap-1">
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
      <table aria-labelledby={title ? titleId : undefined} className="w-full table-fixed border-collapse text-left @max-[44rem]:min-w-[40rem]">
        <colgroup>
          {selectable && <col style={{ width: 42 }} />}
          {columns.map((c) => (
            <col key={c.id} style={c.width ? { width: c.width } : undefined} />
          ))}
        </colgroup>
        <thead>
          <tr className="h-9 border-b border-line">
            {selectable && (
              <th scope="col" className="pl-3.5 pr-0 text-left font-normal">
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
                  {c.icon && <span className="grid shrink-0 place-items-center [&_svg]:size-4 [&_svg]:stroke-[1.5]">{c.icon}</span>}
                  <span className="truncate">{c.header}</span>
                  {sortable && active && (sort.direction === "asc" ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />)}
                </>
              );
              return (
                <th
                  key={c.id}
                  scope="col"
                  aria-sort={sortable ? (active ? (sort.direction === "asc" ? "ascending" : "descending") : "none") : undefined}
                  className="px-3 text-[0.8125rem] font-normal text-muted"
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(c.id)}
                      className="-mx-1.5 flex h-7 max-w-full items-center gap-2 rounded-md px-1.5 transition-colors duration-150 hover:bg-raised hover:text-fg"
                    >
                      {label}
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">{label}</div>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const id = getRowId(row);
            const isSel = selected.includes(id);
            return (
              <tr
                key={id}
                aria-selected={selectable ? isSel : undefined}
                className="h-10 border-b border-line transition-colors duration-150 last:border-b-0 hover:bg-white/[0.02] data-[selected=true]:bg-white/[0.03]"
                data-selected={isSel}
              >
                {selectable && (
                  <td className="pl-3.5 pr-0">
                    <RowCheckbox
                      checked={isSel}
                      onChange={(v) => setSel(v ? [...selected, id] : selected.filter((s) => s !== id))}
                      label={t.selectRow}
                    />
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.id} className="truncate px-3 text-[0.875rem] text-fg">
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {hasFooter && (
        <div className="flex h-[2.6875rem] items-center justify-between border-t border-line px-4 text-[0.8125rem]">
          {addRowLabel ? (
            <button
              type="button"
              onClick={onAddRow}
              className="-ml-2 flex h-7 items-center gap-2 rounded-md px-2 text-muted transition-colors duration-150 hover:bg-raised hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]"
            >
              <Plus />
              {addRowLabel}
            </button>
          ) : (
            <span />
          )}
          {footerHint && <span className="text-[0.78125rem] text-subtle">{footerHint}</span>}
        </div>
      )}
    </div>
  );
}
