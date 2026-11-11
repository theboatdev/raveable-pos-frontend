import { UserButton } from '@clerk/nextjs';
import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { ConnectionStatus } from '@/components/pos/connection-status';
import { GateLabel } from '@/components/pos/gate-label';

export const metadata: Metadata = { title: 'Gate POS' };

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

/**
 * Gate POS shell: full screen, no organiser navigation. Access needs a signed-in
 * cashier AND a device paired to this gate; the URL alone grants nothing
 * (backend docs/05-auth-and-tenancy.md). Becomes an installable offline PWA in Milestone 4.
 */
export default function PosLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background select-none">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b px-4">
        <div className="flex items-center gap-3">
          <span className="font-semibold">Raveable POS</span>
          <Suspense>
            <GateLabel />
          </Suspense>
        </div>
        <div className="flex items-center gap-3">
          <ConnectionStatus />
          <UserButton />
        </div>
      </header>
      <main className="flex min-h-0 flex-1">{children}</main>
    </div>
  );
}
