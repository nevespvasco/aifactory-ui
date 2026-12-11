/**
 * Screen: a single folder (Files > Q3 Campaign): breadcrumb, back link, folder title with menu / Share / Upload files,
 * and a grid of file cards. Reuses: screens/_shared/{product-app,product-files}, @/components/button, lucide-react.
 */
import { ArrowLeft, MoreHorizontal, Upload, Users } from "lucide-react";
import { Button } from "@/components/button";
import { FileCard, FolderGlyph, type FileCardProps } from "../_shared/product-files";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

export interface FolderScreenProps {
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  /** Parent crumb ("Files"). */
  parent: string;
  title: string;
  share: string;
  upload: string;
  files: (FileCardProps & { id: string })[];
  onBack?: () => void;
}

/** Folder contents screen. */
export function FolderScreen(p: FolderScreenProps) {
  return (
    <ProductApp workspace={p.workspace} nav={p.nav} active={p.active} footer={p.footer} contentClassName="overflow-hidden">
      <div className="h-full">
        <header className="flex h-[52px] items-center gap-2 pl-[18px] pt-1 text-[14px] text-muted">
          <span>{p.parent}</span>
          <span className="text-faint">/</span>
          <span className="text-fg">{p.title}</span>
        </header>
        <div className="px-[35px]">
          <button type="button" onClick={p.onBack} className="mt-[11px] inline-flex h-7 items-center gap-2 rounded-md text-[14px] text-muted hover:text-fg">
            <ArrowLeft className="size-4" />
            {p.parent}
          </button>
          <div className="mt-[17px] flex h-9 items-center justify-between">
            <h1 className="flex items-center gap-3 text-[28px] font-medium leading-9 tracking-[-0.01em] text-fg">
              <FolderGlyph className="h-[26px] w-[30px]" />
              {p.title}
            </h1>
            <div className="flex items-center gap-1.5">
              <button type="button" aria-label="More" className="inline-flex size-[29px] items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-fg">
                <MoreHorizontal className="size-4" />
              </button>
              <Button variant="secondary" size="sm" className="h-[29px]" leadingIcon={<Users className="!size-4" />}>{p.share}</Button>
              <Button variant="primary" size="sm" className="h-[29px]" leadingIcon={<Upload className="!size-4" />}>{p.upload}</Button>
            </div>
          </div>
          <ul className="mt-[16px] flex flex-wrap gap-x-[13px] gap-y-[21px]">
            {p.files.map(({ id, ...f }) => (
              <li key={id}>
                <FileCard {...f} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </ProductApp>
  );
}
