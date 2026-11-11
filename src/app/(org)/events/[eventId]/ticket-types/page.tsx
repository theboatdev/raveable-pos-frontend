import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'Ticket types' };

export default function Page() {
  return (
    <PagePlaceholder
      title="Ticket types"
      description="Name, price, quota, sales window and valid gates. Total quotas cannot exceed event capacity."
      milestone="M2"
    />
  );
}
