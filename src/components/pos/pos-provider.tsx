'use client';

import { useAuth, useUser } from '@clerk/nextjs';
import { useParams } from 'next/navigation';
import { createContext, use, useEffect, useState, useSyncExternalStore } from 'react';
import { PosController, type PosState } from '@/lib/pos/controller';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const PosContext = createContext<{ controller: PosController; state: PosState } | null>(null);

/**
 * Owns the POS engine for the gate in the URL. Reads the URL, so it renders inside
 * <Suspense>. Clerk supplies session tokens when it is loaded (it may not be offline).
 */
export function PosProvider({ children }: { children: React.ReactNode }) {
  const { gateId } = useParams<{ gateId: string }>();
  return (
    <GatePos key={gateId} gateId={gateId}>
      {children}
    </GatePos>
  );
}

function GatePos({ gateId, children }: { gateId: string; children: React.ReactNode }) {
  const [controller] = useState(() => new PosController(gateId, API_URL));
  const { getToken, userId } = useAuth();
  const { user } = useUser();

  useEffect(() => {
    controller.setTokenGetter(() => getToken());
  }, [controller, getToken]);

  useEffect(() => {
    if (userId) {
      controller.setCashier({
        userId,
        name: user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? null,
      });
    }
  }, [controller, userId, user]);

  useEffect(() => {
    void controller.start();
    return () => controller.stop();
  }, [controller]);

  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getServerSnapshot,
  );
  return <PosContext value={{ controller, state }}>{children}</PosContext>;
}

export function usePos() {
  const value = use(PosContext);
  if (!value) throw new Error('usePos must be used inside <PosProvider>');
  return value;
}
