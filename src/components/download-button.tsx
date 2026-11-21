'use client';

import { Download, LoaderCircle } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import type { ExportResult } from '@/lib/actions/exports';

/** Runs an export Server Action and saves the file it returns. */
export function DownloadButton({
  action,
  label = 'Export CSV',
}: {
  action: () => Promise<ExportResult>;
  label?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="flex items-center gap-2">
      <Button
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await action();
            if (!result.ok) {
              setError(result.message);
              return;
            }
            const url = URL.createObjectURL(
              new Blob([result.text], { type: 'text/csv;charset=utf-8' }),
            );
            const link = Object.assign(document.createElement('a'), {
              href: url,
              download: result.filename,
            });
            link.click();
            URL.revokeObjectURL(url);
          })
        }
      >
        {pending ? <LoaderCircle className="animate-spin" /> : <Download />}
        {label}
      </Button>
      {error ? <span className="text-sm text-destructive">{error}</span> : null}
    </span>
  );
}
