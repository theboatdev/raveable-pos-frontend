import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { PosProvider } from '@/components/pos/pos-provider';
import { RegisterServiceWorker } from '@/components/pos/register-service-worker';
import { Skeleton } from '@/components/ui/skeleton';

export const metadata: Metadata = { title: 'Gate POS' };

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

/**
 * Gate POS shell: full screen, no organiser navigation. Selling needs a signed-in person
 * attached to this gate's POS by an Owner; the URL alone grants nothing, and there is no
 * device pairing (backend ADR-0012). The till runs in the browser from cached data, so
 * it keeps selling offline (frontend docs/07-offline-sync.md).
 */
export default function PosLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background select-none">
      <Suspense
        fallback={
          <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
            <span className="font-semibold">Raveable POS</span>
            <Skeleton className="h-4 w-32" />
          </header>
        }
      >
        {/* The header with its tabs is part of the page (components/pos/pos-app). */}
        <PosProvider>{children}</PosProvider>
      </Suspense>
      <RegisterServiceWorker />
    </div>
  );
}
