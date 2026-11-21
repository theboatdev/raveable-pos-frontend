'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment } from 'react';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import type { ShellData } from '@/lib/api/server';
import { buildBreadcrumbs, getNavContext } from '@/lib/navigation';

/** Reads the URL; render inside <Suspense>. `shell` supplies real names when loaded. */
export function AppBreadcrumb({ shell }: { shell: ShellData | null }) {
  const pathname = usePathname();
  const context = getNavContext(pathname);
  const eventName =
    context.level === 'event'
      ? shell?.events.find((event) => event.id === context.eventId)?.name
      : undefined;
  const crumbs = buildBreadcrumbs(pathname, {
    organisation: shell?.organisationName,
    eventName,
  });

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              <BreadcrumbItem>
                {isLast || !crumb.href ? (
                  <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={crumb.href}>{crumb.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {isLast ? null : <BreadcrumbSeparator />}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
