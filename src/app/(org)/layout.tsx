import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { AppBreadcrumb } from '@/components/shell/app-breadcrumb';
import { AppSidebar } from '@/components/shell/app-sidebar';
import { Separator } from '@/components/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api/errors';
import { getMe, getShellData } from '@/lib/api/server';

/** Organiser panel shell: sidebar (organisation or event menu) + breadcrumb header. */
export default function OrgLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <Suspense fallback={<AppSidebar shell={null} />}>
        <SidebarWithData />
      </Suspense>
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 sm:px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <Suspense fallback={<Skeleton className="h-4 w-48 max-w-full" />}>
            <BreadcrumbWithData />
          </Suspense>
        </header>
        <Suspense>
          <CashierGate />
        </Suspense>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}

async function SidebarWithData() {
  return <AppSidebar shell={await getShellData()} />;
}

async function BreadcrumbWithData() {
  return <AppBreadcrumb shell={await getShellData()} />;
}

/** Cashiers work at the gate: the organiser panel sends them to their POS. */
async function CashierGate() {
  try {
    const me = await getMe();
    if (me.role === 'cashier') redirect('/pos');
  } catch (error) {
    // The page itself shows API problems; the gate only routes.
    if (!(error instanceof ApiError)) throw error;
  }
  return null;
}
