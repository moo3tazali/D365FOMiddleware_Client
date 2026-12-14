import { createContext, useContext } from 'react';

import type { ErrorRes } from '@/interfaces/api-res';
import { TEntryProcessorTypes } from '@/interfaces/data-batch';

/**
 * What the new-batch page shares between the upload form and the results: the chosen
 * Target Service and why a MAS Revenue file was refused.
 */
export interface CashInTargetState {
  target: string;
  setTarget: (value: string) => void;
  uploadError: ErrorRes | null;
  setUploadError: (error: ErrorRes | null) => void;
}

export const CashInTargetContext = createContext<CashInTargetState | null>(
  null,
);

export const useCashInTarget = () => useContext(CashInTargetContext);

export const isMasRevenueTarget = (value: string | undefined | null) =>
  value === String(TEntryProcessorTypes.CashInMasRevenue);
