import { PagePlaceholder } from '@/components/page-placeholder';

export const metadata = { title: 'Dashboard' };

export default function Page() {
  return (
    <PagePlaceholder
      title="Dashboard"
      description="Totals across all events, live and upcoming event cards, and the onboarding checklist for new organisations."
      milestone="M1 · M6"
    />
  );
}
