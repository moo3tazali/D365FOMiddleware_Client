import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';

import type { ErrorRes } from '@/interfaces/api-res';

import { SharedBatchHeader as BatchHeader } from '@/components/batch/shared-batch-header';
import { BatchForm } from '../-components/batch-form';
import { BatchResult } from '../-components/batch-result';
import { BatchFooter } from '../-components/batch-footer';
import { CashInTargetContext } from '../-components/cash-in-target-context';

export const Route = createFileRoute('/dashboard/cash-in/batch/new/')({
  component: NewBatchPage,
});

function NewBatchPage() {
  const [target, setTarget] = useState('');
  const [uploadError, setUploadError] = useState<ErrorRes | null>(null);

  return (
    <CashInTargetContext.Provider
      value={{ target, setTarget, uploadError, setUploadError }}
    >
      <div className='h-full flex flex-col gap-5'>
        <BatchHeader />
        <BatchForm />
        <BatchResult />
        <BatchFooter />
      </div>
    </CashInTargetContext.Provider>
  );
}
