import { SignUp } from '@clerk/nextjs';
import { Suspense } from 'react';

export const metadata = { title: 'Sign up' };

export default function SignUpPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
      {/* Clerk reads the URL (usePathname), so it streams in after the static shell. */}
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}
