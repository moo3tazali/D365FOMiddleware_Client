import type { ErrorRes } from '@/interfaces/api-res';
import type { MasRevenueReview } from '@/services/api/mas-revenue';

/** Client-generated key for one submit attempt. A repeated attempt reuses it. */
export function newIdempotencyKey(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `mas-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/** The counts of an upload that created no batch, for the standard result cards. */
export function masResultCounts(review: MasRevenueReview | null) {
  const summary = review?.summary;
  if (!review || !summary) return null;
  return {
    totalUploadedCount: summary.scannedDataRows,
    totalFormattedCount: summary.accounting.accepted,
    successCount: review.uploadValid ? review.receiptCount : 0,
    errorCount: summary.accounting.rejected,
  };
}

/**
 * Why the workbook did not become a batch, in the shape of the standard upload
 * validation errors: one entry per file row and column. Null while there is
 * nothing to report.
 */
export function masUploadError(
  review: MasRevenueReview | null,
  requestError: string | null,
): ErrorRes | null {
  const issues = review?.summary?.issues ?? [];
  const validationErrors: Record<string, string[]> = {};
  const add = (location: string, message: string) => {
    validationErrors[location] = [
      ...(validationErrors[location] ?? []),
      message,
    ];
  };

  if (requestError) add('Upload', requestError);
  for (const issue of issues) {
    const column = issue.column ? ` · ${issue.column}` : '';
    add(`${issue.sourceSheet} row ${issue.sourceRow}${column}`, issue.message);
  }
  if (review && !review.uploadValid && issues.length === 0 && !requestError) {
    add('Upload', 'The file has no receipts.');
  }
  if (Object.keys(validationErrors).length === 0) return null;

  const total = review?.summary?.issueCount ?? 0;
  const shown =
    total > issues.length
      ? ` Only the first ${issues.length} of ${total} are listed.`
      : '';
  return {
    code: 400,
    message: `The file was not uploaded.${shown}`,
    validationErrors,
  };
}

/**
 * The message to show for a failed request. API errors arrive as plain objects with a
 * message, not as Error instances, so both are read. The fallback is used only when
 * there is no message at all.
 */
export function messageOfError(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim() !== '') {
      return message;
    }
  }
  return fallback;
}
