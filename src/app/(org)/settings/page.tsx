import { Suspense } from 'react';
import { PageBody, PageHeader } from '@/components/page-header';
import { SettingsForm } from '@/components/settings/settings-form';
import { Skeleton } from '@/components/ui/skeleton';
import { getMe } from '@/lib/api/server';
import { can } from '@/lib/permissions';
import { timezoneOptions } from '@/lib/settings';

export const metadata = { title: 'Settings' };

export default function Page() {
  return (
    <PageBody>
      <PageHeader
        title="Settings"
        description="Organisation profile, currency, timezone, tax and who can see customers."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Settings />
      </Suspense>
    </PageBody>
  );
}

async function Settings() {
  const me = await getMe();
  return (
    <SettingsForm
      organisation={me.organisation}
      timezones={timezoneOptions(me.organisation.settings.timezone)}
      canEdit={can(me, 'organisation.update')}
    />
  );
}
