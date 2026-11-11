import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'Overview' };

export default function Page() {
  return (
    <PagePlaceholder
      title="Overview"
      description="Live sales against capacity, by ticket type, gate, cashier and payment method, plus gate and device status."
      milestone="M6"
    />
  );
}
