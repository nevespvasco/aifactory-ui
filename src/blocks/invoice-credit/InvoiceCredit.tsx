/**
 * Reuses: SegmentedControl (Invoice / Credit note), Button (PDF, Credit invoice), lucide icons.
 * Laid out at natural size and shrunk with CSS `zoom` (the recording shows the block at about 0.75).
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Download, Undo2 } from "lucide-react";
import { Button } from "@/components/button";
import { SegmentedControl } from "@/components/segmented-control";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface InvoiceParty {
  /** Party name (first line, emphasised). */
  name: string;
  /** Remaining address lines. */
  address: string[];
}

export interface InvoiceTerm {
  /** Term label. */
  label: string;
  /** Value; strings render plain, nodes can carry a link. */
  value: ReactNode;
}

export interface InvoiceLine {
  /** Unique id. */
  id: string;
  /** Item name. */
  name: string;
  /** Quantity, preformatted. */
  qty: string;
  /** Unit rate, preformatted. */
  rate: string;
  /** Tax, preformatted. */
  tax: string;
  /** Line price, preformatted. */
  price: string;
}

export type InvoiceRow =
  | ({ kind: "item" } & InvoiceLine)
  | { kind: "group"; id: string; title: string; items: InvoiceLine[] };

export interface InvoiceTotal {
  /** Label. */
  label: string;
  /** Preformatted amount. */
  value: string;
  /** Emphasise the row. */
  strong?: boolean;
}

export interface InvoiceDocument {
  /** Headline amount. */
  amount: string;
  /** Text before the pay link, e.g. "Due 31 Oct 2026". */
  dueLabel: string;
  /** Pay link. */
  payLink?: { label: string; href: string };
  /** Issuer shown top right. */
  issuer: { name: string; mark?: ReactNode };
  /** Sender block. */
  from: InvoiceParty;
  /** Recipient block. */
  to: InvoiceParty;
  /** Key/value terms. */
  terms: InvoiceTerm[];
  /** Line items and groups. */
  rows: InvoiceRow[];
  /** Totals under the table. */
  totals: InvoiceTotal[];
}

/** UI text of the block that has no dedicated prop. */
export interface InvoiceCreditLabels {
  /** Accessible name of the invoice / credit note switch. */
  document: string;
}

const defaultLabels: InvoiceCreditLabels = { document: "Document" };

/** Which document is shown. */
export type InvoiceCreditTab = "invoice" | "credit";

export interface InvoiceCreditProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Invoice to render. */
  invoice: InvoiceDocument;
  /** Credit note to render when its tab is selected; otherwise `emptyCredit` is shown. */
  creditNote?: InvoiceDocument;
  /** Tab labels. */
  tabLabels?: { invoice: string; credit: string };
  /** Section captions. */
  captions?: { from: string; to: string; terms: string; columns: [string, string, string, string, string] };
  /** Label of the PDF action. */
  pdfLabel?: string;
  /** Label of the credit action. */
  creditLabel?: string;
  /** Shown on the credit tab when there is no credit note. */
  emptyCredit?: ReactNode;
  /** Selected document (controlled). */
  tab?: InvoiceCreditTab;
  /** Initially selected document when uncontrolled. */
  defaultTab?: InvoiceCreditTab;
  /** Called when the other document is selected. */
  onTabChange?: (tab: InvoiceCreditTab) => void;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<InvoiceCreditLabels>;
  /** Called by the PDF action. */
  onDownload?: () => void;
  /** Called by the credit action. */
  onCredit?: () => void;
  /** Zoom applied to the whole block (the recording shows it at about 0.75). */
  scale?: number;
  className?: string;
}

const COLS = "grid-cols-[250px_1fr_128px_80px_152px]";
const cap = "text-[0.6875rem] font-medium uppercase leading-4 tracking-[0.06em] text-[#909096] light:text-[#68686e]";

function Party({ p }: { p: InvoiceParty }) {
  return (
    <address className="mt-3 text-[0.875rem] not-italic leading-[1.3125rem] text-muted">
      <span className="block text-fg">{p.name}</span>
      {p.address.map((l) => (
        <span key={l} className="block">
          {l}
        </span>
      ))}
    </address>
  );
}

function Line({ l, indent }: { l: InvoiceLine; indent?: boolean }) {
  return (
    <div className={cn("grid items-center text-[0.875rem]", COLS)}>
      <span className={cn("text-fg", indent && "pl-[1.125rem]")}>{l.name}</span>
      <span className="text-muted">{l.qty}</span>
      <span className="text-right text-muted">{l.rate}</span>
      <span className="text-right text-muted">{l.tax}</span>
      <span className="text-right text-fg">{l.price}</span>
    </div>
  );
}

/** Invoice / credit note viewer with party blocks, terms, a line-item table and totals. */
export function InvoiceCredit({
  invoice,
  creditNote,
  tabLabels = { invoice: "Invoice", credit: "Credit note" },
  captions = { from: "From", to: "To", terms: "Terms", columns: ["Name", "Qty", "Rate", "Tax", "Price"] },
  pdfLabel = "PDF",
  creditLabel = "Credit invoice",
  emptyCredit,
  onDownload,
  onCredit,
  tab: tabProp,
  defaultTab = "invoice",
  onTabChange,
  labels,
  scale = 0.75,
  className,
  style,
  ...rest
}: InvoiceCreditProps) {
  const text = { ...defaultLabels, ...labels };
  const [tab, setTab] = useControllableState<InvoiceCreditTab>({ value: tabProp, defaultValue: defaultTab, onChange: onTabChange });
  const doc = tab === "credit" ? creditNote : invoice;
  return (
    <section {...rest} className={cn("@container w-full max-w-[51.0625rem]", className)} style={{ ...style, zoom: scale }}>
      <div className="flex items-center justify-between @max-[36rem]:flex-wrap @max-[36rem]:gap-3">
        <div style={{ zoom: 1.4 }}>
          <SegmentedControl
            variant="track"
            aria-label={text.document}
            value={tab}
            onValueChange={(v) => setTab(v as InvoiceCreditTab)}
            options={[
              { value: "invoice", label: tabLabels.invoice },
              { value: "credit", label: tabLabels.credit },
            ]}
          />
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" leadingIcon={<Download />} onClick={onDownload} className="bg-[#1b1b1d] text-[0.875rem] shadow-none ring-1 ring-line">
            {pdfLabel}
          </Button>
          <Button variant="secondary" leadingIcon={<Undo2 />} onClick={onCredit} className="bg-[#1b1b1d] text-[0.875rem] shadow-none ring-1 ring-line">
            {creditLabel}
          </Button>
        </div>
      </div>
      <article className="relative mt-3 rounded-2xl border border-line bg-[#1b1b1d] px-[2.375rem] pb-0 pt-[3.125rem]">
        <div aria-hidden className="absolute inset-x-4 -top-[0.4375rem] -z-0 h-4 rounded-t-2xl border border-b-0 border-line" />
        {doc ? (
          <>
            <header className="flex items-start justify-between @max-[36rem]:flex-wrap @max-[36rem]:gap-3">
              <div>
                <p className="text-[1.75rem] font-medium leading-8 text-fg">{doc.amount}</p>
                <p className="mt-2 text-[0.875rem] leading-5 text-[#909096] light:text-[#68686e]">
                  {doc.dueLabel}
                  {doc.payLink && (
                    <a href={doc.payLink.href} className="ml-3 text-[#4aa3ff] underline underline-offset-2">
                      {doc.payLink.label}
                    </a>
                  )}
                </p>
              </div>
              <p className="mt-1.5 flex items-center gap-2 text-[0.875rem] text-muted">
                {doc.issuer.mark}
                {doc.issuer.name}
              </p>
            </header>
            <div className="mt-9 grid grid-cols-[389px_1fr] @max-[48rem]:grid-cols-1 @max-[48rem]:gap-y-6">
              <div>
                <p className={cap}>{captions.from}</p>
                <Party p={doc.from} />
              </div>
              <div>
                <p className={cap}>{captions.to}</p>
                <Party p={doc.to} />
              </div>
            </div>
            <p className={cn(cap, "mt-8")}>{captions.terms}</p>
            <dl className="mt-3 grid grid-cols-[166px_1fr] text-[0.875rem] leading-[1.6875rem]">
              {doc.terms.map((t) => (
                <div key={t.label} className="contents">
                  <dt className="text-[#909096] light:text-[#68686e]">{t.label}</dt>
                  <dd className="text-fg">{t.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-8 @max-[48rem]:overflow-x-auto">
              <div className={cn("grid border-b border-line pb-[0.3125rem] @max-[48rem]:min-w-[43rem]", COLS, cap)}>
                <span>{captions.columns[0]}</span>
                <span>{captions.columns[1]}</span>
                <span className="text-right">{captions.columns[2]}</span>
                <span className="text-right">{captions.columns[3]}</span>
                <span className="text-right">{captions.columns[4]}</span>
              </div>
              <div className="flex flex-col pt-[0.25rem] @max-[48rem]:min-w-[43rem]">
                {doc.rows.map((r) =>
                  r.kind === "item" ? (
                    <div key={r.id} className="py-3">
                      <Line l={r} />
                    </div>
                  ) : (
                    <div key={r.id} className="pt-[0.3125rem]">
                      <p className="pb-[0.4375rem] pt-3 text-[0.875rem] font-medium text-fg">{r.title}</p>
                      {r.items.map((it) => (
                        <div key={it.id} className="py-3">
                          <Line l={it} indent />
                        </div>
                      ))}
                    </div>
                  ),
                )}
              </div>
            </div>
            <dl className="mt-5 flex flex-col gap-0.5 pl-[27.5rem] text-[0.875rem] @max-[48rem]:pl-[40%] @max-[32rem]:pl-0 leading-[1.625rem]">
              {doc.totals.map((t) => (
                <div key={t.label} className="flex justify-between">
                  <dt className={t.strong ? "font-medium text-fg" : "text-[#909096] light:text-[#68686e]"}>{t.label}</dt>
                  <dd className={t.strong ? "font-medium text-fg" : "text-fg"}>{t.value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="py-24 text-center text-[0.875rem] text-muted">{emptyCredit}</p>
        )}
      </article>
    </section>
  );
}
