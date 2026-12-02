/**
 * Readable summary of the batch line behind an error, built from the line data the
 * error carries (enhancedData). Used so an affected record shows its invoice,
 * customer, amount and payment reference instead of a bare number.
 */

export interface BatchRecordParts {
  invoice: string;
  /** Customer account, e.g. 101010607 */
  customer: string;
  /** Customer name when the line has it */
  customerName: string;
  /** Signed amount text, e.g. "80.00" (credit positive, debit side negative); empty when none */
  amount: string;
  currency: string;
  reference: string;
}

/**
 * Parts of a batch line, or null when the line carries none of the known fields
 * (other batch types), so the caller falls back to the source ID alone.
 */
export function batchRecordParts(
  enhancedData: unknown,
): BatchRecordParts | null {
  if (!enhancedData || typeof enhancedData !== 'object') return null;
  const data = enhancedData as Record<string, unknown>;

  const text = (key: string): string => {
    const value = data[key];
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number') return String(value);
    return '';
  };
  const number = (key: string): number => {
    const value = Number(data[key] ?? 0);
    return Number.isFinite(value) ? value : 0;
  };

  const invoice = text('Invoice') || text('INVOICE');
  const customer = text('AccountDisplayValue');
  const customerName = text('CustomerName');
  const reference = text('PaymentReference');
  const currency = text('CurrencyCode');

  // Credit is a receipt (positive); a debit side (credit note) shows negative.
  const credit = number('CreditAmount');
  const debit = number('DebitAmount');
  const amount = credit !== 0 ? credit : debit !== 0 ? -debit : 0;

  if (!invoice && !customer && !reference && amount === 0) return null;
  return {
    invoice,
    customer,
    customerName,
    amount: amount === 0 ? '' : amount.toFixed(2),
    currency,
    reference,
  };
}

/** Rows of the uploaded file behind a batch line; empty when not recorded. */
export function uploadFileRows(enhancedData: unknown): string[] {
  if (!enhancedData || typeof enhancedData !== 'object') return [];
  const rows = (enhancedData as Record<string, unknown>).UploadFileRows;
  return Array.isArray(rows) ? rows.map(String).filter(Boolean) : [];
}

/** One-line summary: invoice · customer (name) · currency amount · ref. */
export function describeBatchRecord(enhancedData: unknown): string | null {
  const parts = batchRecordParts(enhancedData);
  if (!parts) return null;
  const segments: string[] = [];
  if (parts.invoice) segments.push(parts.invoice);
  if (parts.customer) {
    segments.push(
      parts.customerName
        ? `${parts.customerName} (${parts.customer})`
        : parts.customer,
    );
  }
  if (parts.amount) {
    segments.push(`${parts.currency} ${parts.amount}`.trim());
  }
  if (parts.reference) segments.push(`ref ${parts.reference}`);
  return segments.length > 0 ? segments.join(' · ') : null;
}
