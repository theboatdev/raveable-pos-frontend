import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'New event' };

export default function Page() {
  return (
    <PagePlaceholder
      title="New event"
      description="Wizard: details → ticket types → gates → review. Saved as Draft so it can be finished later."
      milestone="M2"
    />
  );
}
