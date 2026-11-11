import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'Attendees' };

export default function Page() {
  return (
    <PagePlaceholder
      title="Attendees"
      description="The organisation CRM filtered to this event. Same records, not a copy."
      milestone="M5"
    />
  );
}
