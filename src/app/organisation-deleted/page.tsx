import { OrganizationSwitcher, UserButton } from '@clerk/nextjs';
import { Suspense } from 'react';

export const metadata = { title: 'Organisation deleted' };

/**
 * Where the organiser panel sends people whose organisation Raveable staff deleted. Its
 * data is gone (or about to be); people can switch to another organisation or create one.
 */
export default function OrganisationDeletedPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">This organisation was deleted</h1>
        <p className="text-muted-foreground">
          Raveable deleted it, so its events, team and tills can no longer be used. Switch to
          another organisation, create a new one, or contact Raveable support.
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
