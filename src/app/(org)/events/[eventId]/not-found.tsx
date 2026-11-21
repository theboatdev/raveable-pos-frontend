import Link from 'next/link';
import { PageBody, PageHeader } from '@/components/page-header';

export default function EventNotFound() {
  return (
    <PageBody>
      <PageHeader
        title="Event not found"
        description="It may have been deleted, or you are not assigned to it."
      />
      <Link href="/events" className="text-sm underline">
        Back to events
      </Link>
    </PageBody>
  );
}
