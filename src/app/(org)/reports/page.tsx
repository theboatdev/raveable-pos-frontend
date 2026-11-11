import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'Reports' };

export default function Page() {
  return (
    <PagePlaceholder
      title="Reports"
      description="Sales by event and period, shift and cash-up reports, and the audit log."
      milestone="M6"
    />
  );
}
