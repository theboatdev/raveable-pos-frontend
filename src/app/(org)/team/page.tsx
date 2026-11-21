import { Suspense } from 'react';
import { NoAccess } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { InvitationsTable } from '@/components/team/invitations-table';
import { InviteForm } from '@/components/team/invite-form';
import { MembersTable } from '@/components/team/members-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getMe } from '@/lib/api/server';
import type { Invitation, Member } from '@/lib/api/types';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Team' };

export default function Page() {
  return (
    <PageBody>
      <PageHeader
        title="Team"
        description="Invite staff and set their roles. Owners and Event Managers void and refund with a PIN an Owner sets here. Assign people to events and gates in each event’s settings."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Team />
      </Suspense>
    </PageBody>
  );
}

async function Team() {
  const me = await getMe();
  if (!can(me, 'team.read')) return <NoAccess />;
  const canManage = can(me, 'team.manage');

  const [{ members }, invitations] = await Promise.all([
    api<{ members: Member[] }>('/v1/team/members'),
    canManage
      ? api<{ invitations: Invitation[] }>('/v1/team/invitations').then((r) => r.invitations)
      : Promise.resolve(null),
  ]);

  return (
    <>
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Invite someone</CardTitle>
            <CardDescription>
              They get an email from Clerk and join this organisation in the role you choose.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InviteForm />
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
          <CardDescription>
            {members.length} {members.length === 1 ? 'person' : 'people'} in this organisation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MembersTable members={members} canManage={canManage} />
        </CardContent>
      </Card>
      {invitations ? (
        <Card>
          <CardHeader>
            <CardTitle>Pending invitations</CardTitle>
          </CardHeader>
          <CardContent>
            <InvitationsTable invitations={invitations} />
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}
