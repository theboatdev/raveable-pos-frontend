import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'Gates & POS' };

export default function Page() {
  return (
    <PagePlaceholder
      title="Gates & POS"
      description="Add gates, set up and pair POS devices, see device status (online, last sync, cashier on shift) and revoke devices."
      milestone="M2 · M3"
    />
  );
}
