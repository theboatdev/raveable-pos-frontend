import { OrganizationList } from '@clerk/nextjs';
import { Suspense } from 'react';
import { redirectStaffAccounts } from '@/lib/api/server';

export const metadata = { title: 'Choose an organisation' };

/**
 * Signed in without an active organisation (src/proxy.ts sends people here). Everything
 * in Raveable belongs to an organisation, so pick one or create one.
 */
export default function OnboardingPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
      <Suspense>
        <StaffAccountGate />
      </Suspense>
      <div className="flex max-w-md flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Choose your organisation</h1>
        <p className="text-muted-foreground">
          Raveable works inside an organisation: your events, team and customers belong to it.
          Create one, or open one you were invited to.
        </p>
      </div>
      <Suspense>
        <OrganizationList
          hidePersonal
          afterCreateOrganizationUrl="/dashboard"
          afterSelectOrganizationUrl="/dashboard"
        />
      </Suspense>
    </main>
  );
}

/** Staff accounts must not create organisations here; they belong in the admin console. */
async function StaffAccountGate() {
  await redirectStaffAccounts();
  return null;
}
