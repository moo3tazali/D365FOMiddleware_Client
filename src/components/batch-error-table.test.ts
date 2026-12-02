import { describe, expect, it } from 'vitest';

import type { TDataBatchError } from '@/interfaces/data-batch-error';
import { groupErrorsByMessage } from './batch-error-table';

describe('groupErrorsByMessage', () => {
  it('keeps the Excel line and UniqueId on the dedicated error page', () => {
    const items = [
      {
        id: 'error-1',
        batchId: 'batch-1',
        sourceRecordIds: ['Line 3 (UniqueId 466596)'],
        errorMessages: [],
        enhancedRecordIds: ['3'],
        accountDimensionsModel: {},
        enhancedData: {
          errors: [
            {
              property: 'Account - SubVendorDimensions',
              message: 'Dimension value SL-000007 was not found.',
            },
          ],
        },
      },
    ] as unknown as TDataBatchError[];

    expect(groupErrorsByMessage(items)).toEqual([
      {
        property: 'Account - SubVendorDimensions',
        message: 'Dimension value SL-000007 was not found.',
        sourceRecordIds: ['Line 3 (UniqueId 466596)'],
      },
    ]);
  });

  it('gives each affected source a readable label from its line data', () => {
    const items = [
      {
        id: 'yard-1',
        batchId: 'batch-1',
        sourceRecordIds: ['213'],
        errorMessages: [
          'Yard: offset account (SAFE_BankAccount) was not validated in D365',
        ],
        enhancedRecordIds: ['1'],
        accountDimensionsModel: {},
        enhancedData: {
          Invoice: '000001864/OF-SH',
          AccountDisplayValue: '101010607',
          CustomerName: 'SSF DREAM',
          CreditAmount: 80,
          DebitAmount: 0,
          CurrencyCode: 'USD',
          PaymentReference: 'TT26211VKNDZ',
          errors: [
            {
              property: 'Yard',
              message:
                'offset account (SAFE_BankAccount) was not validated in D365',
            },
          ],
        },
      },
    ] as unknown as TDataBatchError[];

    expect(groupErrorsByMessage(items)).toEqual([
      {
        property: 'Yard',
        message: 'offset account (SAFE_BankAccount) was not validated in D365',
        sourceRecordIds: ['213'],
        recordLabels: {
          '213':
            '000001864/OF-SH · SSF DREAM (101010607) · USD 80.00 · ref TT26211VKNDZ',
        },
      },
    ]);
  });

  it('lists affected records by their uploaded file rows, in file order', () => {
    const line = (id: string, row: string) => ({
      id,
      batchId: 'yard-2',
      sourceRecordIds: [id],
      errorMessages: ['Yard: total 12.00 exceeds the eligible balance 11.40'],
      enhancedRecordIds: ['1'],
      accountDimensionsModel: {},
      enhancedData: { UploadFileRows: [row] },
    });

    const [group] = groupErrorsByMessage([
      line('1', '216'),
      line('2', '9'),
    ] as unknown as TDataBatchError[]);

    expect(group.sourceRecordIds).toEqual(['2', '1']);
    expect(group.recordFileRows).toEqual({ '1': ['216'], '2': ['9'] });
  });

  it('shows skipped UniqueIds with Excel lines instead of the raw posting dump', () => {
    const items = [
      {
        id: 'skip-1',
        batchId: 'batch-1',
        sourceRecordIds: ['488810'],
        errorMessages: [
          'Upload skipped: UniqueId 488810 186 Excel lines (4267–4452): already marked',
        ],
        enhancedRecordIds: ['1'],
        accountDimensionsModel: {},
        enhancedData: {
          kind: 'custody-settlement-skip',
          uniqueId: '488810',
          excelLineNumbers: [4267, 4268, 4452],
          phase: 'post',
          error: 'This transaction has been marked for settlement.',
        },
      },
    ] as unknown as TDataBatchError[];

    expect(groupErrorsByMessage(items)).toEqual([
      {
        property: 'Upload skipped',
        message: 'This transaction has been marked for settlement.',
        sourceRecordIds: ['488810'],
        excelLineNumbers: [4267, 4268, 4452],
      },
    ]);
  });
});
