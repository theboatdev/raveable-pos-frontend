import Link from 'next/link';
import { Button } from '@/components/ui/button';

/** Previous / next links that keep the current filters. */
export function Pager({
  path,
  params,
  page,
  pageSize,
  total,
}: {
  path: string;
  params: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (target: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
    if (target > 1) search.set('page', String(target));
    const query = search.toString();
    return query ? `${path}?${query}` : path;
  };
  return (
    <div className="flex items-center justify-between text-sm text-muted-foreground">
      <span>
        {total.toLocaleString()} {total === 1 ? 'customer' : 'customers'}
        {pages > 1 ? ` · page ${page} of ${pages}` : ''}
      </span>
      {pages > 1 ? (
        <span className="flex gap-2">
          <Button asChild variant="outline" size="sm" aria-disabled={page <= 1}>
            <Link
              href={href(Math.max(1, page - 1))}
              className={page <= 1 ? 'pointer-events-none opacity-50' : ''}
            >
              Previous
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" aria-disabled={page >= pages}>
            <Link
              href={href(Math.min(pages, page + 1))}
              className={page >= pages ? 'pointer-events-none opacity-50' : ''}
            >
              Next
            </Link>
          </Button>
        </span>
      ) : null}
    </div>
  );
}
