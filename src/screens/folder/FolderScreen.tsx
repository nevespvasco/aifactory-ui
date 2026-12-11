/**
 * Screen: a single folder (Files > Q3 Campaign): breadcrumb, back link, folder title with menu / Share / Upload files,
 * and a grid of file cards. Reuses: screens/_shared/{product-app,product-files}, @/components/button, lucide-react.
 */
import type { HTMLAttributes } from "react";
import { ArrowLeft, MoreHorizontal, Upload, Users } from "lucide-react";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";
import { ScreenBreadcrumb, type ScreenCrumb, type ScreenShell } from "../_layouts";
import { FileCard, FolderGlyph, type FileCardProps } from "../_shared/product-files";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

/** A button of the screen: optional text override, click handler and disabled state. */
export interface FolderAction {
  /** Replaces the text from the screen's props. */
  label?: string;
  /** Called when the button is pressed. */
  onClick?: () => void;
  /** Disables the button. */
  disabled?: boolean;
}
/** Fixed words of the screen. */
export interface FolderLabels {
  /** Accessible name of the breadcrumb. */
  breadcrumb: string;
  /** Accessible name of the "more" icon button. */
  more: string;
  /** Shown when the folder has no files. */
  empty: string;
}
const defaultLabels: FolderLabels = { breadcrumb: "Breadcrumb", more: "More", empty: "This folder is empty" };

export interface FolderScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translated labels, `fluid`. */
  shell?: ScreenShell;
  /** Extra classes for the scrolling content area (added to `overflow-hidden`). */
  contentClassName?: string;
  /** Fixed words (aria-labels, empty state). */
  labels?: Partial<FolderLabels>;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  /** Parent crumb ("Files"); also the text of the back link. */
  parent: string;
  title: string;
  /** Breadcrumb override; by default `[parent, title]` with ids `"parent"` and `"title"`. */
  crumbs?: readonly (string | ScreenCrumb)[];
  /** Called with the crumb id and the crumb when a crumb before the last is pressed. Without it they stay plain text. */
  onCrumbSelect?: (id: string, crumb: ScreenCrumb) => void;
  share: string;
  upload: string;
  files: (FileCardProps & { id: string })[];
  /** Called when the back link is pressed. */
  onBack?: () => void;
  /** Called when the "more" icon button is pressed. */
  onMore?: () => void;
  /** Called with the file id and the card data when a file is opened (in addition to the card's own `onOpen`). */
  onOpenFile?: (id: string, file: FileCardProps & { id: string }) => void;
  /** Buttons: `share` (text from `share`), `upload` (text from `upload`). */
  actions?: { share?: FolderAction; upload?: FolderAction };
}

/** Folder contents screen. */
export function FolderScreen({
  shell,
  labels,
  workspace,
  nav,
  active,
  footer,
  parent,
  title,
  crumbs,
  onCrumbSelect,
  share,
  upload,
  files,
  onBack,
  onMore,
  onOpenFile,
  actions,
  contentClassName,
  ...rest
}: FolderScreenProps) {
  const t = { ...defaultLabels, ...labels };
  return (
    <ProductApp shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName={cn("overflow-hidden", contentClassName)} {...rest}>
      <div className="h-full @max-[72rem]/main:overflow-y-auto @max-[72rem]/main:pb-6">
        <header className="flex h-[3.25rem] items-center gap-2 pl-[1.125rem] pt-1 text-[0.875rem] text-muted">
          <ScreenBreadcrumb
            items={crumbs ?? [{ id: "parent", label: parent }, { id: "title", label: title }]}
            onSelect={onCrumbSelect}
            label={t.breadcrumb}
            inline
            className="text-muted"
          />
        </header>
        <div className="px-[2.1875rem] @max-[24rem]/main:px-4">
          <button type="button" onClick={onBack} className="mt-[0.6875rem] inline-flex h-7 items-center gap-2 rounded-md text-[0.875rem] text-muted hover:text-fg">
            <ArrowLeft className="size-4" />
            {parent}
          </button>
          <div className="mt-[1.0625rem] flex h-9 items-center justify-between @max-[36rem]/main:h-auto @max-[36rem]/main:flex-wrap @max-[36rem]/main:gap-y-2">
            <h1 className="flex items-center gap-3 text-[1.75rem] font-medium leading-9 tracking-[-0.01em] text-fg">
              <FolderGlyph className="h-[1.625rem] w-[1.875rem]" />
              {title}
            </h1>
            <div className="flex items-center gap-1.5 @max-[36rem]/main:flex-wrap">
              <button type="button" aria-label={t.more} onClick={onMore} className="inline-flex size-[1.8125rem] items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-fg">
                <MoreHorizontal className="size-4" />
              </button>
              <Button variant="secondary" size="sm" className="h-[1.8125rem]" leadingIcon={<Users className="!size-4" />} onClick={actions?.share?.onClick} disabled={actions?.share?.disabled}>{actions?.share?.label ?? share}</Button>
              <Button variant="primary" size="sm" className="h-[1.8125rem]" leadingIcon={<Upload className="!size-4" />} onClick={actions?.upload?.onClick} disabled={actions?.upload?.disabled}>{actions?.upload?.label ?? upload}</Button>
            </div>
          </div>
          <ul className="mt-[1rem] flex flex-wrap gap-x-[0.8125rem] gap-y-[1.3125rem]">
            {files.map((item) => {
              const { id, ...f } = item;
              return (
                <li key={id}>
                  <FileCard
                    {...f}
                    onOpen={() => {
                      f.onOpen?.();
                      onOpenFile?.(id, item);
                    }}
                  />
                </li>
              );
            })}
            {files.length === 0 && <li className="text-[0.875rem] text-muted">{t.empty}</li>}
          </ul>
        </div>
      </div>
    </ProductApp>
  );
}
