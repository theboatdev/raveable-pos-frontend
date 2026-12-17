'use client';

import { CircleAlert, WifiOff } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ExpensesTab } from './expenses-tab';
import { OrdersTab } from './orders-tab';
import { PosHeader, type PosTab } from './pos-header';
import { usePos } from './pos-provider';
import { SellScreen } from './sell-screen';
import type { CashUpSummary } from '@/lib/pos/types';
import { EndShift, OpenShift, ShiftEnded, TrayReport } from './shift';

function Blocked({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 justify-center overflow-y-auto p-4">
      <Card className="my-auto h-fit w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CircleAlert className="size-5" />
            {title}
          </CardTitle>
          <CardDescription>{children}</CardDescription>
        </CardHeader>
        {action ? <CardContent>{action}</CardContent> : null}
      </Card>
    </div>
  );
}

function SwitchPosButton() {
  return (
    <Button variant="outline" asChild>
      <Link href="/pos">See your POS terminals</Link>
    </Button>
  );
}

/**
 * The till: its header with the Sell / Orders / End shift tabs, and below it what the
 * state allows: blocked, opening your drawer, selling, the POS's orders, ending your
 * shift, counting your tray, or its report. Tabs switch in place (no navigation), so
 * they work offline.
 */
export function PosApp() {
  const { state } = usePos();
  const [tab, setTab] = useState<PosTab>('sell');
  const [report, setReport] = useState<CashUpSummary | null>(null);
  const ready = state.phase === 'ready';
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PosHeader tab={tab} onTab={setTab} showTabs={ready} />
      <main className="flex min-h-0 flex-1">
        {ready ? (
          report ? (
            <TrayReport
              report={report}
              onDone={() => {
                setReport(null);
                setTab('sell');
              }}
            />
          ) : tab === 'orders' ? (
            <OrdersTab />
          ) : tab === 'expenses' ? (
            <ExpensesTab />
          ) : tab === 'close' ? (
            <EndShift onSell={() => setTab('sell')} onCounted={setReport} />
          ) : state.shift ? (
            <SellScreen />
          ) : state.ended ? (
            <ShiftEnded onCounted={setReport} />
          ) : (
            <OpenShift />
          )
        ) : (
          <NotReady />
        )}
      </main>
    </div>
  );
}

/** Why the till cannot sell: loading, not attached, not set up, offline, tenant gone. */
function NotReady() {
  const { state, controller } = usePos();
  const waiting = state.outbox.length;
  const keptSales =
    waiting > 0 ? ` ${waiting} sales stored on this device are kept and sync once it can.` : '';

  switch (state.phase) {
    case 'starting':
      return (
        <div className="grid flex-1 grid-cols-2 gap-3 p-4 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <Skeleton key={n} className="h-28 rounded-xl" />
          ))}
        </div>
      );
    case 'not_assigned':
      return (
        <Blocked title="You are not attached to this POS" action={<SwitchPosButton />}>
          Ask an Owner to attach you to this gate’s POS on the event’s Gates &amp; POS page, or sign
          in as one of its cashiers.{keptSales}
        </Blocked>
      );
    case 'not_set_up':
      return (
        <Blocked title="This gate’s POS is not set up">
          An Owner sets it up on the event’s Gates &amp; POS page: tickets, bands, opening cash and
          who sells here.
        </Blocked>
      );
    case 'needs_network':
      return (
        <Blocked
          title="Connect to set up this till"
          action={
            <Button variant="outline" onClick={() => void controller.tick()}>
              <WifiOff />
              Try again
            </Button>
          }
        >
          The till needs the internet once to load its tickets. After that it keeps selling offline.
        </Blocked>
      );
    case 'suspended':
      return (
        <Blocked title="This organisation is suspended">
          Raveable has paused this organisation, so the till cannot sell or sync.{keptSales} Contact
          Raveable support.
        </Blocked>
      );
    case 'deleted':
      return (
        <Blocked title="This organisation was deleted">
          Raveable deleted this organisation, so the till cannot sell or sync.{keptSales} Contact
          Raveable support.
        </Blocked>
      );
    case 'staff_account':
      return (
        <Blocked title="Staff accounts cannot sell">
          This is a Raveable staff account. Sign in as one of the organisation’s cashiers to use the
          till.
        </Blocked>
      );
    case 'ready':
      return null;
  }
}
