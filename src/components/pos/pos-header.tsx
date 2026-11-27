'use client';

import { UserMenu } from '@/components/clerk-widgets';
import { cn } from 'cn';
import { ArrowLeftRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ROLE_LABELS } from '@/lib/format';
import type { Role } from '@/lib/api/types';
import type { MyPos } from '@/lib/pos/types';
import { usePos } from './pos-provider';
import { SyncStatus } from './sync-status';

export type PosTab = 'sell' | 'orders' | 'expenses' | 'close';

const TABS: { id: PosTab; label: string }[] = [
  { id: 'sell', label: 'Sell' },
  { id: 'orders', label: 'Orders' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'close', label: 'End shift' },
];

const time = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone }).format(new Date(iso));

/**
 * The till's top bar: the event, who is selling at which gate and since when, the
 * Sell / Orders / Expenses / End shift tabs, and whether the till is online and synced.
 */
export function PosHeader({
  tab,
  onTab,
  showTabs,
}: {
  tab: PosTab;
  onTab: (tab: PosTab) => void;
  showTabs: boolean;
}) {
  const { state, controller } = usePos();
  const session = state.session;
  const cashier = session ? controller.cashier() : null;
  const role = session?.user.role as Role | undefined;
  const details = session
    ? [
        session.gate.name,
        `${cashier?.name ?? 'You'}${role && ROLE_LABELS[role] ? ` (${ROLE_LABELS[role]})` : ''}`,
        state.shift
          ? `your drawer opened ${time(state.shift.openedAt, session.organisation.timezone)}`
          : state.ended
            ? 'shift ended, tray to count'
            : 'no drawer open',
      ].join(' · ')
    : null;

  return (
    <header className="grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 border-b px-4 py-2.5 md:grid-cols-[1fr_auto_1fr] print:hidden">
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0">
          <p className="truncate text-lg leading-tight font-semibold">
            {session?.event.name ?? 'Raveable POS'}
          </p>
          {details ? <p className="truncate text-sm text-muted-foreground">{details}</p> : null}
        </div>
        <SwitchPos />
      </div>

      {showTabs ? (
        <nav
          aria-label="Till"
          role="tablist"
          className="col-span-2 row-start-2 flex gap-1 md:col-span-1 md:row-start-1"
        >
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => onTab(item.id)}
              className={cn(
                'h-10 flex-1 rounded-lg px-4 text-sm font-semibold transition-colors md:flex-none md:px-5',
                tab === item.id
                  ? 'bg-muted text-foreground ring-1 ring-border'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>
      ) : (
        <span className="hidden md:block" />
      )}

      <div className="flex items-center justify-end gap-3">
        <SyncStatus />
        <UserMenu />
      </div>
    </header>
  );
}

/** For people attached to several gates' POS: switch to another one. */
function SwitchPos() {
  const { state, controller } = usePos();
  const [mine, setMine] = useState<MyPos[]>([]);
  const online = state.online;

  useEffect(() => {
    if (!online) return;
    let cancelled = false;
    void controller.myPos().then((list) => {
      if (!cancelled) setMine(list);
    });
    return () => {
      cancelled = true;
    };
  }, [controller, online]);

  if (mine.length < 2) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label="Switch POS">
          <ArrowLeftRight />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuLabel>Your POS terminals</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {mine.map((pos) => (
          <DropdownMenuItem key={pos.id} asChild disabled={pos.id === controller.gateId}>
            <Link href={`/pos/${pos.id}`}>
              <span className="flex flex-col">
                <span className="font-medium">
                  {pos.name} · {pos.eventName}
                </span>
                <span className="text-xs text-muted-foreground">
                  {pos.id === controller.gateId
                    ? 'This POS'
                    : pos.drawerOpen
                      ? 'Your drawer is open'
                      : 'No drawer open'}
                </span>
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
