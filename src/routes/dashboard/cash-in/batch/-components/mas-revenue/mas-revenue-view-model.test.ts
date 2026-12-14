import { describe, expect, it } from 'vitest';

import type { MasRevenueReview } from '@/services/api/mas-revenue';

import {
  masResultCounts,
  masUploadError,
  messageOfError,
  newIdempotencyKey,
} from './mas-revenue-view-model';

function review(overrides: Partial<MasRevenueReview> = {}): MasRevenueReview {
  return {
    reviewId: 'r1',
    company: 'mas',
    fileName: 'upload.xlsx',
    templateVersion: 1,
    status: 'PREVIEWED',
    canSubmit: true,
    uploadValid: true,
    reviewVersion: 1,
    payloadHash: 'a'.repeat(64),
    receiptCount: 1,
    summary: null,
    blockers: [],
    batchId: null,
    submittedAt: null,
    lastError: null,
    correlationId: 'c1',
    ...overrides,
  };
}

describe('newIdempotencyKey', () => {
  it('returns a distinct, non-empty key for each submit attempt', () => {
    const first = newIdempotencyKey();
    const second = newIdempotencyKey();
    expect(first.length).toBeGreaterThan(0);
    expect(first).not.toBe(second);
  });
});

const summary = {
  sourceSheet: 'Receipts',
  headerRow: 4,
  scannedDataRows: 686,
  nonTransactionRows: { blank: 0, zeroPlaceholder: 0, cancelled: 0 },
  accounting: { transactionRowsRead: 686, accepted: 685, rejected: 1 },
  totalsByCurrency: {},
  journalGroups: [],
  issueCount: 2,
  issues: [
    {
      sourceSheet: 'Receipts',
      sourceRow: 688,
      column: 'Total',
      originalValue: '0',
      message: 'total must not be zero',
    },
    {
      sourceSheet: 'Receipts',
      sourceRow: 688,
      column: 'Total',
      originalValue: '0',
      message: 'Value + VAT differs from Total',
    },
  ],
};

describe('masUploadError', () => {
  it('lists each row issue under its sheet, row and column', () => {
    expect(
      masUploadError(review({ uploadValid: false, summary }), null),
    ).toMatchObject({
      message: 'The file was not uploaded.',
      validationErrors: {
        'Receipts row 688 · Total': [
          'total must not be zero',
          'Value + VAT differs from Total',
        ],
      },
    });
  });

  it('says when the server listed only some of the issues', () => {
    const error = masUploadError(
      review({ uploadValid: false, summary: { ...summary, issueCount: 900 } }),
      null,
    );
    expect(error?.message).toContain('Only the first 2 of 900 are listed.');
  });

  it('shows a refusal from the server, such as an already uploaded receipt', () => {
    expect(
      masUploadError(review(), 'Receipt(s) already submitted')
        ?.validationErrors,
    ).toEqual({ Upload: ['Receipt(s) already submitted'] });
  });

  it('reports nothing for a valid upload', () => {
    expect(masUploadError(review(), null)).toBeNull();
    expect(masUploadError(null, null)).toBeNull();
  });
});

describe('masResultCounts', () => {
  it('gives the standard cards no success for a refused file', () => {
    expect(masResultCounts(review({ uploadValid: false, summary }))).toEqual({
      totalUploadedCount: 686,
      totalFormattedCount: 685,
      successCount: 0,
      errorCount: 1,
    });
  });
});

describe('messageOfError', () => {
  it('reads the message of an API error object, not only Error instances', () => {
    expect(
      messageOfError(
        { code: 409, message: 'Receipt(s) already submitted in another batch' },
        'fallback',
      ),
    ).toBe('Receipt(s) already submitted in another batch');
    expect(messageOfError(new Error('boom'), 'fallback')).toBe('boom');
  });

  it('falls back only when there is no message', () => {
    expect(messageOfError({}, 'fallback')).toBe('fallback');
    expect(messageOfError({ message: '  ' }, 'fallback')).toBe('fallback');
    expect(messageOfError(null, 'fallback')).toBe('fallback');
  });
});
