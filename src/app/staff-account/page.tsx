import { SignOutButton } from '@clerk/nextjs';
import { UserMenu } from '@/components/clerk-widgets';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Raveable staff account' };

const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? 'http://localhost:3001';

/**
 * Where the organiser app sends Raveable platform staff. Staff manage tenants in the
 * admin console only; the API refuses their account here (backend ADR-0011). To work as
 * an organiser, sign in with a different account.
 */
export default function StaffAccountPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">This is a Raveable staff account</h1>
        <p className="text-muted-foreground">
          Staff accounts work in the admin console, not in the organiser app. To run events
          yourself, sign out and use a separate, non-staff account.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <a href={ADMIN_URL}>Open the admin console</a>
        </Button>
        <Suspense>
          <SignOutButton>
            <Button variant="outline">Sign out</Button>
          </SignOutButton>
          <UserMenu />
        </Suspense>
      </div>
    </main>
  );
}
