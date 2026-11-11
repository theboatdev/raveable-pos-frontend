import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'Events' };

export default function Page() {
  return (
    <PagePlaceholder
      title="Events"
      description="All events, filterable by status: Draft, On sale, Live, Closed."
      milestone="M2"
    />
  );
}
