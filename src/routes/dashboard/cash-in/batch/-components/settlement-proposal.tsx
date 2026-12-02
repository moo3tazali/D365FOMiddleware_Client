import { useQuery } from '@tanstack/react-query';

import { TEntryProcessorTypes, type TDataBatch } from '@/interfaces/data-batch';
import {
  yardInvoiceApi,
  type YardInvoiceLine,
  type YardSettlementProposal,
} from '@/services/api/yard-invoice';
import { Badge } from '@/components/ui/badge';
import { Description } from '@/components/ui/description';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const PAGE_SIZE = 200;

/** Batches created from an invoice-driven upload (ShipLink reviews use the Yard processor). */
const INVOICE_UPLOAD_TYPES = new Set<number>([
  TEntryProcessorTypes.CashInShiplink,
  TEntryProcessorTypes.CashInYard,
]);

const KIND_LABEL: Record<YardSettlementProposal['kind'], string> = {
  EXACT: 'Exact',
  PARTIAL: 'Partial',
  OVERPAYMENT: 'Overpayment',
};

/**
 * How each reviewed invoice is settled: what was received, what is applied to
 * the invoice, what stays open on either side, the rate used and the exchange
 * difference D365 will record. Nothing renders for batches without a review.
 */
export const SettlementProposal = ({ batch }: { batch: TDataBatch }) => {
  const enabled = INVOICE_UPLOAD_TYPES.has(Number(batch.entryProcessorType));
  const { data } = useQuery({
    queryKey: ['yard-invoice-batch-lines', batch.id],
    queryFn: () => yardInvoiceApi.getLinesByBatch(batch.id, 1, PAGE_SIZE),
    enabled,
    retry: false,
    staleTime: 60_000,
  });

  const lines = (data?.items ?? []).filter(
    (line): line is YardInvoiceLine & { settlement: YardSettlementProposal } =>
      !!line.settlement,
  );
  if (!enabled || lines.length === 0) return null;
  const shown =
    data && data.total > lines.length && data.total > PAGE_SIZE
      ? `First ${PAGE_SIZE} of ${data.total} invoices`
      : null;

  return (
    <section className='space-y-3'>
      <div>
        <h3>Settlement proposal</h3>
        <Description>
          The receipt keeps the amount received in its own currency. Only the
          applied amount settles the invoice; any shortfall stays open on the
          invoice and any excess stays on the receipt. D365 records the exchange
          difference itself when it settles.
        </Description>
        {shown && <Description>{shown}</Description>}
      </div>
      <div className='overflow-x-auto rounded-xl border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Result</TableHead>
              <TableHead className='text-right'>Received</TableHead>
              <TableHead className='text-right'>Open on invoice</TableHead>
              <TableHead className='text-right'>Applied</TableHead>
              <TableHead className='text-right'>Left on invoice</TableHead>
              <TableHead className='text-right'>Left on receipt</TableHead>
              <TableHead>Rate</TableHead>
              <TableHead className='text-right'>Exchange difference</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line) => (
              <SettlementRow key={line.invoiceNumber} line={line} />
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
};

const SettlementRow = ({
  line,
}: {
  line: YardInvoiceLine & { settlement: YardSettlementProposal };
}) => {
  const s = line.settlement;
  const fx = s.accounting;
  return (
    <>
      <TableRow>
        <TableCell className='font-medium whitespace-nowrap'>
          {line.invoiceNumber}
          <div className='text-xs text-muted-foreground'>
            {line.sourceRefs.join(', ')}
          </div>
        </TableCell>
        <TableCell>
          <Badge
            size='small'
            color={s.kind === 'EXACT' ? 'success' : 'warning'}
          >
            {KIND_LABEL[s.kind]}
          </Badge>
        </TableCell>
        <Amount value={s.paymentTotal} currency={s.paymentCurrency} />
        <Amount value={s.openBalance} currency={s.invoiceCurrency} />
        <Amount value={s.applied} currency={s.invoiceCurrency} />
        <Amount value={s.invoiceRemaining} currency={s.invoiceCurrency} />
        <Amount value={s.receiptExcess} currency={s.paymentCurrency} />
        <TableCell className='whitespace-nowrap text-xs'>
          {s.rate ? (
            <>
              1 {s.paymentCurrency} = {s.rate.crossRate} {s.invoiceCurrency}
              <div className='text-muted-foreground'>
                {s.rate.rateType} on {s.rate.effectiveDate}: {s.paymentCurrency}{' '}
                {s.rate.paymentToAccounting}, {s.invoiceCurrency}{' '}
                {s.rate.invoiceToAccounting} {s.rate.accountingCurrency}
              </div>
            </>
          ) : (
            <span className='text-muted-foreground'>Same currency</span>
          )}
        </TableCell>
        <TableCell className='text-right whitespace-nowrap tabular-nums'>
          {fx ? (
            <>
              {fx.direction === 'NONE'
                ? 'None'
                : `${fx.direction === 'GAIN' ? 'Gain' : 'Loss'} ${fx.realizedFx.replace(/^-/, '')} ${fx.accountingCurrency}`}
              <div className='text-xs text-muted-foreground'>
                booked rate {fx.bookedRate}
              </div>
            </>
          ) : (
            <span className='text-muted-foreground'>--</span>
          )}
        </TableCell>
      </TableRow>
      {line.warnings.length > 0 && (
        <TableRow className='bg-muted/30 hover:bg-muted/30'>
          <TableCell colSpan={9} className='text-xs text-muted-foreground'>
            <ul className='list-disc ps-5 space-y-0.5 whitespace-normal'>
              {line.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </TableCell>
        </TableRow>
      )}
    </>
  );
};

const Amount = ({ value, currency }: { value: string; currency: string }) => (
  <TableCell className='text-right whitespace-nowrap tabular-nums'>
    {value} <span className='text-xs text-muted-foreground'>{currency}</span>
  </TableCell>
);
