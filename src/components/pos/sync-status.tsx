'use client';

import { cn } from 'cn';
import { usePos } from './pos-provider';
import { useNow } from './use-now';

function ago(iso: string, now: number) {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} h ago` : new Date(iso).toLocaleDateString();
}

/**
 * Online or offline (by actual API results, not navigator.onLine) and what is waiting to
 * sync, as one pill. Tapping it syncs now.
 */
export function SyncStatus() {
  const { state, controller } = usePos();
  const now = useNow();
  const waiting = state.outbox.length;
  const label = state.online
    ? waiting > 0
      ? `Online · ${waiting} to sync`
      : state.lastSyncAt
        ? 'Online · synced'
        : 'Online'
    : waiting > 0
      ? `Offline · ${waiting} to sync`
      : 'Offline';

  return (
    <button
      type="button"
      onClick={() => void controller.tick()}
      aria-live="polite"
      title={
        state.lastSyncAt && now
          ? `Last synced ${ago(state.lastSyncAt, now)}. Tap to sync now.`
          : 'Tap to sync now.'
      }
      className={cn(
        'flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-muted',
        !state.online && 'border-destructive/40 text-destructive',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-2.5 rounded-full',
          !state.online ? 'bg-destructive' : waiting > 0 ? 'bg-amber-500' : 'bg-emerald-500',
        )}
      />
      {label}
    </button>
  );
}
