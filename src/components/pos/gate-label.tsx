'use client';

import { useParams } from 'next/navigation';

/** Reads the gate id on the client so the POS shell stays prerenderable (and cacheable offline). */
export function GateLabel() {
  const { gateId } = useParams<{ gateId: string }>();
  return <span className="font-mono text-sm text-muted-foreground">Gate {gateId}</span>;
}
