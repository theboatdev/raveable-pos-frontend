import { OrganizationSwitcher, UserButton } from '@clerk/nextjs';
import { Suspense } from 'react';

export const metadata = { title: 'Organisation suspended' };

/**
 * Where the organiser panel sends people whose organisation Raveable staff suspended.
 * Its data is kept; access returns when the organisation is reactivated.
 */
export default function SuspendedPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">This organisation is suspended</h1>
        <p className="text-muted-foreground">
          Raveable has paused it, so its events, team and tills cannot be used for now. Nothing has
          been deleted. Contact Raveable support to have it reactivated, or switch to another
          organisation.
        </p>
      </div>
      <Suspense>
        <div className="flex items-center gap-3">
          <OrganizationSwitcher
            hidePersonal
            afterSelectOrganizationUrl="/dashboard"
            afterCreateOrganizationUrl="/dashboard"
          />
          <UserButton />
        </div>
      </Suspense>
    </main>
  );
}
