import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { Segment } from '@/lib/api/types';

export const SEGMENT_LABELS: Record<Segment, string> = {
  repeat: 'Repeat buyers (2+ events)',
  one_time: 'One event only',
  consented: 'Agreed to marketing',
  not_consented: 'No marketing consent',
};

/** Search and filters as a GET form: the URL holds them, so results can be shared. */
export function CustomerFilters({
  action,
  values,
  tags,
  events,
}: {
  action: string;
  values: { q?: string; segment?: string; tag?: string; eventId?: string };
  tags: { tag: string; count: number }[];
  events?: { id: string; name: string }[];
}) {
  return (
    <Form action={action} className="flex flex-wrap items-end gap-2">
      <Input
        name="q"
        defaultValue={values.q}
        placeholder="Name, phone or email"
        aria-label="Search"
        className="w-full sm:w-64"
      />
      <NativeSelect name="segment" defaultValue={values.segment ?? ''} aria-label="Segment">
        <NativeSelectOption value="">All customers</NativeSelectOption>
        {Object.entries(SEGMENT_LABELS).map(([key, label]) => (
          <NativeSelectOption key={key} value={key}>
            {label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {tags.length > 0 ? (
        <NativeSelect name="tag" defaultValue={values.tag ?? ''} aria-label="Tag">
          <NativeSelectOption value="">Any tag</NativeSelectOption>
          {tags.map(({ tag, count }) => (
            <NativeSelectOption key={tag} value={tag}>
              {tag} ({count})
            </NativeSelectOption>
          ))}
        </NativeSelect>
      ) : null}
      {events ? (
        <NativeSelect name="eventId" defaultValue={values.eventId ?? ''} aria-label="Event">
          <NativeSelectOption value="">Any event</NativeSelectOption>
          {events.map((event) => (
            <NativeSelectOption key={event.id} value={event.id}>
              {event.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      ) : null}
      <Button type="submit" variant="secondary">
        Filter
      </Button>
    </Form>
  );
}
