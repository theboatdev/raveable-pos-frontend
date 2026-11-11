import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'Customers' };

export default function Page() {
  return (
    <PagePlaceholder
      title="Customers"
      description="One profile per person across all events. Filter by event, tag or segment, and export to CSV."
      milestone="M5"
    />
  );
}
