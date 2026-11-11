'use client';

import { Wifi, WifiOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { Badge } from '@/components/ui/badge';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/**
 * Browser connectivity only. Milestone 4 extends this into the sync indicator
 * (pending outbox count, last successful sync) described in docs/07-offline-sync.md.
 */
export function ConnectionStatus() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );

  return online ? (
    <Badge variant="secondary" className="gap-1">
      <Wifi aria-hidden /> Online
    </Badge>
  ) : (
    <Badge variant="destructive" className="gap-1">
      <WifiOff aria-hidden /> Offline
    </Badge>
  );
}
