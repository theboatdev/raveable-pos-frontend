import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'Orders' };

export default function Page() {
  return (
    <PagePlaceholder
      title="Orders"
      description="Sales for this event, plus voids and refunds with their approvals."
      milestone="M3"
    />
  );
}
