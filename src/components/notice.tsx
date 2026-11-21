import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** A message in place of content: no access, nothing yet, or coming later. */
export function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {children ? <CardDescription>{children}</CardDescription> : null}
      </CardHeader>
    </Card>
  );
}

export function NoAccess() {
  return (
    <Notice title="You don’t have access to this page">
      Ask an Owner of your organisation if you need it.
    </Notice>
  );
}
