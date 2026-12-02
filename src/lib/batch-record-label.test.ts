import { describe, expect, it } from 'vitest';

import { describeBatchRecord } from './batch-record-label';

describe('describeBatchRecord', () => {
  it('describes a Cash In receipt line by invoice, customer, amount and reference', () => {
    expect(
      describeBatchRecord({
        Invoice: '000001864/OF-SH',
        AccountDisplayValue: '101010607',
        CustomerName: 'SSF DREAM',
        CreditAmount: 80,
        DebitAmount: 0,
        CurrencyCode: 'USD',
        PaymentReference: 'TT26211VKNDZ',
      }),
    ).toBe(
      '000001864/OF-SH · SSF DREAM (101010607) · USD 80.00 · ref TT26211VKNDZ',
    );
  });

  it('shows a debit side (credit note) as a negative amount', () => {
    expect(
      describeBatchRecord({
        INVOICE: '000017444/Inv-SH-CN',
        AccountDisplayValue: '101001424',
        CreditAmount: 0,
        DebitAmount: 440.04,
        CurrencyCode: 'USD',
      }),
    ).toBe('000017444/Inv-SH-CN · 101001424 · USD -440.04');
  });

  it('returns null when the line carries none of the known fields', () => {
    expect(describeBatchRecord({ kind: 'custody-settlement-skip' })).toBeNull();
    expect(describeBatchRecord(undefined)).toBeNull();
    expect(describeBatchRecord('text')).toBeNull();
  });
});
