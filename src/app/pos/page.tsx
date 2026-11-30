import { UserMenu } from '@/components/clerk-widgets';
import { DoorOpen } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { Notice } from '@/components/notice';
import { StatusBadge } from '@/components/status-badge';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { getMe } from '@/lib/api/server';

export const metadata = { title: 'Choose a POS' };

/**
 * Where cashiers land: straight into the POS when they are attached to one gate's POS,
 * a choice when they are attached to several.
 */
export default function PosHomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between border-b px-4">
        <span className="font-semibold">Raveable POS</span>
        <UserMenu />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold tracking-tight">Your POS terminals</h1>
        <Suspense fallback={<Skeleton className="h-24 w-full" />}>
          <GateList />
        </Suspense>
      </main>
    </div>
  );
}

async function GateList() {
  const me = await getMe();
  const gates = me.assignments.gates.filter((gate) => gate.eventStatus !== 'closed');

  if (me.role !== 'cashier' && gates.length === 0) {
    return (
      <Notice title="You are not attached to any POS">
        Owners set up each gate’s POS, and attach the people who sell there, on an event’s Gates
        &amp; POS page.{' '}
        <Link href="/events" className="underline">
          Go to events
        </Link>
      </Notice>
    );
  }
  if (gates.length === 0) {
    return (
      <Notice title="No POS yet">
        Ask an Owner to attach you to a gate’s POS on the event’s Gates &amp; POS page.
      </Notice>
    );
  }
  if (gates.length === 1) redirect(`/pos/${gates[0]!.id}`);

  return (
    <div className="grid gap-3">
      {gates.map((gate) => (
        <Link key={gate.id} href={`/pos/${gate.id}`}>
          <Card className="transition-colors hover:bg-muted/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DoorOpen className="size-4" />
                {gate.name}
              </CardTitle>
              <CardDescription className="flex items-center gap-2">
                {gate.eventName} <StatusBadge status={gate.eventStatus} />
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      ))}
    </div>
  );
}
