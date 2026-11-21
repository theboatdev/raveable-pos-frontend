import { Badge } from '@/components/ui/badge';
import type { EventStatus } from '@/lib/api/types';
import { STATUS_LABELS } from '@/lib/format';

const VARIANTS = {
  draft: 'outline',
  on_sale: 'default',
  live: 'default',
  closed: 'secondary',
} as const;

export function StatusBadge({ status }: { status: EventStatus }) {
  return (
    <Badge variant={VARIANTS[status]} className={status === 'live' ? 'bg-emerald-600' : undefined}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}
