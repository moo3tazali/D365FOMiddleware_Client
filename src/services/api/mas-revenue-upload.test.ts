import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sync } from '../core/sync';
import { TEntryProcessorTypes } from '@/interfaces/data-batch';
import { CashIn } from './cash-in';
import { masUploadRefusal, type MasRevenueReview } from './mas-revenue';

vi.mock('../core/sync', () => ({
  sync: { save: vi.fn(), fetch: vi.fn(), download: vi.fn() },
}));

const save = vi.mocked(sync.save);
const fetchOne = vi.mocked(sync.fetch);

function review(overrides: Partial<MasRevenueReview> = {}): MasRevenueReview {
  return {
    reviewId: 'r1',
    company: 'mas',
    fileName: 'upload.xlsx',
    templateVersion: 3,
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

const refused = review({
  uploadValid: false,
  summary: {
    sourceSheet: 'Receipts',
    headerRow: 4,
    scannedDataRows: 686,
    nonTransactionRows: { blank: 0, zeroPlaceholder: 0, cancelled: 0 },
    accounting: { transactionRowsRead: 686, accepted: 685, rejected: 1 },
    totalsByCurrency: {},
    journalGroups: [],
    issueCount: 900,
    issues: ['total must not be zero', 'Value + VAT differs from Total'].map(
      (message) => ({
        sourceSheet: 'Receipts',
        sourceRow: 688,
        column: 'Total',
        originalValue: '0',
        message,
      }),
    ),
  },
});

const upload = () =>
  new CashIn().upload({
    type: String(TEntryProcessorTypes.CashInMasRevenue),
    data: { companyId: 'mas', dataFile: new File(['x'], 'upload.xlsx') },
  });

describe('MAS Revenue through the standard Cash In upload', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('creates the batch from a valid review and returns it', async () => {
    save
      .mockResolvedValueOnce(review())
      .mockResolvedValueOnce(review({ batchId: 'b1' }));
    fetchOne.mockResolvedValueOnce({ id: 'b1' });

    await expect(upload()).resolves.toEqual({ id: 'b1' });
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('throws the row errors and creates no batch for a refused file', async () => {
    save.mockResolvedValueOnce(refused);

    await expect(upload()).rejects.toEqual(masUploadRefusal(refused));
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('masUploadRefusal', () => {
  it('lists each issue under its row and says when the list is cut', () => {
    expect(masUploadRefusal(refused)).toEqual({
      code: 400,
      message: 'The file was not uploaded. Only the first 2 of 900 are listed.',
      validationErrors: {
        'Receipts row 688 · Total': [
          'total must not be zero',
          'Value + VAT differs from Total',
        ],
      },
    });
  });

  it('refuses nothing for a valid review', () => {
    expect(masUploadRefusal(review())).toBeNull();
  });
});
