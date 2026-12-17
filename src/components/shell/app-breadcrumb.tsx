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
    <Breadcrumb className="min-w-0 flex-1">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          // Phones show the last two crumbs only; the sidebar covers the rest.
          const mobile = index >= crumbs.length - 2 ? 'min-w-0' : 'hidden md:inline-flex';
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              <BreadcrumbItem className={mobile}>
                {isLast || !crumb.href ? (
                  <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={crumb.href} className="truncate">
                      {crumb.label}
                    </Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {isLast ? null : (
                <BreadcrumbSeparator
                  className={index >= crumbs.length - 2 ? undefined : 'hidden md:block'}
                />
              )}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
