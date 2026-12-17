/** How much of an event's capacity the ticket type quotas use. */
export function CapacityBar({ allocated, capacity }: { allocated: number; capacity: number }) {
  const percent = capacity > 0 ? Math.min(100, Math.round((allocated / capacity) * 100)) : 0;
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:min-w-64">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">Allocated to ticket types</span>
        <span className="tabular-nums">
          {allocated.toLocaleString()} / {capacity.toLocaleString()}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label="Capacity allocated"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={allocated}
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
