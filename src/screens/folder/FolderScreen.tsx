/**
 * Screen: a single folder (Files > Q3 Campaign): breadcrumb, back link, folder title with menu / Share / Upload files,
 * and a grid of file cards. Reuses: screens/_shared/{product-app,product-files}, @/components/button, lucide-react.
 */
import { Fragment, type HTMLAttributes } from "react";
import { ArrowLeft, FolderOpen, MoreHorizontal, Upload, Users } from "lucide-react";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";
import { normalizeCrumbs, type ScreenCrumb, type ScreenShell } from "../_layouts";
import { FileCard, type FileCardProps } from "../_shared/product-files";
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
  const trail = normalizeCrumbs(crumbs ?? [{ id: "parent", label: parent }, { id: "title", label: title }]);
  return (
    <ProductApp shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName={cn("overflow-hidden", contentClassName)} {...rest}>
      <div className="h-full @max-[72rem]/main:overflow-y-auto @max-[72rem]/main:pb-6">
        <nav aria-label={t.breadcrumb} className="flex h-[51.2px] items-center gap-2 bg-sunken pl-[17px] text-[13.77px] text-subtle">
          {trail.map((c, i) => {
            const last = i === trail.length - 1;
            return (
              <Fragment key={c.id}>
                {i > 0 && <span className="text-subtle">/</span>}
                {last ? (
                  <b className="font-medium text-fg">{c.label}</b>
                ) : onCrumbSelect ? (
                  <button type="button" onClick={() => onCrumbSelect(c.id, c)} className="rounded-[5px] outline-none transition-colors hover:text-fg focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-[#4fb0fe]/60">
                    {c.label}
                  </button>
                ) : (
                  <span>{c.label}</span>
                )}
              </Fragment>
            );
          })}
        </nav>
        <div className="px-[34.1px] @max-[24rem]/main:px-4">
          <button type="button" onClick={onBack} className="mt-[8.5px] inline-flex h-[27.3px] items-center gap-[6.8px] rounded-md text-[13.77px] text-subtle outline-none transition-colors hover:text-fg focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-[#4fb0fe]/60">
            <ArrowLeft className="size-[14.5px]" />
            {parent}
          </button>
          <div className="mt-[23px] flex h-[30.7px] items-center justify-between @max-[36rem]/main:h-auto @max-[36rem]/main:flex-wrap @max-[36rem]/main:gap-y-2">
            <h1 className="flex items-center gap-[10.2px] text-[25.43px] font-medium leading-[30.7px] tracking-[-0.01em] text-white">
              <FolderOpen className="size-[27.3px] shrink-0 stroke-[1.5] text-fg-soft" aria-hidden />
              {title}
            </h1>
            <div className="flex items-center gap-[8.5px] @max-[36rem]/main:flex-wrap">
              <button type="button" aria-label={t.more} onClick={onMore} className="inline-flex size-[25.6px] items-center justify-center rounded-[6px] text-white/50 outline-none transition-colors hover:bg-raised hover:text-fg focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60">
                <MoreHorizontal className="size-[14.5px]" />
              </button>
              <Button variant="secondary" size="sm" className="h-[25.6px]" leadingIcon={<Users className="!size-4" />} onClick={actions?.share?.onClick} disabled={actions?.share?.disabled}>{actions?.share?.label ?? share}</Button>
              <Button variant="primary" size="sm" className="h-[25.6px]" leadingIcon={<Upload className="!size-4" />} onClick={actions?.upload?.onClick} disabled={actions?.upload?.disabled}>{actions?.upload?.label ?? upload}</Button>
            </div>
          </div>
          <ul className="mt-[23px] flex flex-wrap gap-x-[11.95px] gap-y-[13.65px]">
            {files.map((item) => {
              const { id, ...f } = item;
              return (
                <li key={id}>
                  <FileCard
                    {...f}
                    className={cn("w-[253.4px]", f.className)}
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
