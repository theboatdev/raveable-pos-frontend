'use client';

import { useEffect } from 'react';

/**
 * Registers public/sw.js for the POS, which caches the till so it opens offline.
 * Production only: in development the cache would serve stale code.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/pos' }).catch(() => {
      // Without it the till still works online.
    });
  }, []);
  return null;
}
