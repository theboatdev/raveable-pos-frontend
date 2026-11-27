'use client';

import { OrganizationSwitcher, UserButton } from '@clerk/nextjs';
import type { ComponentProps } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useHydrated } from '@/hooks/use-hydrated';

/*
 * Clerk's widgets render nothing until Clerk's browser script has loaded, and something
 * once it has. The server never loads it, so wherever a widget hydrates after Clerk is
 * ready (inside a streamed Suspense boundary, after a client navigation), the first
 * client render would differ from the server HTML: a hydration error. These render a
 * same-size placeholder until hydration is over, then the real widget.
 */

/** Clerk's OrganizationSwitcher, safe to server-render. */
export function OrgSwitcher(props: ComponentProps<typeof OrganizationSwitcher>) {
  return useHydrated() ? (
    <OrganizationSwitcher {...props} />
  ) : (
    <Skeleton aria-hidden className="h-8 w-full max-w-56 rounded-md" />
  );
}

/** Clerk's UserButton, safe to server-render. */
export function UserMenu(props: ComponentProps<typeof UserButton>) {
  return useHydrated() ? (
    <UserButton {...props} />
  ) : (
    <Skeleton
      aria-hidden
      className={props.showName ? 'h-8 w-full max-w-40 rounded-md' : 'size-7 rounded-full'}
    />
  );
}
