import { Check } from 'lucide-react';
import Link from 'next/link';

export const WIZARD_STEPS = [
  { key: 'details', title: 'Details' },
  { key: 'ticket-types', title: 'Ticket types' },
  { key: 'gates', title: 'Gates' },
  { key: 'review', title: 'Review' },
] as const;

export type WizardStep = (typeof WIZARD_STEPS)[number]['key'];

/** Step indicator. Steps after Details link only once the Draft exists. */
export function WizardSteps({ current, eventId }: { current: WizardStep; eventId?: string }) {
  const currentIndex = WIZARD_STEPS.findIndex((step) => step.key === current);
  return (
    <ol className="flex flex-wrap items-center gap-2 text-sm" aria-label="New event steps">
      {WIZARD_STEPS.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        const label = (
          <span className="flex items-center gap-2">
            <span
              className={`flex size-6 items-center justify-center rounded-full border text-xs ${
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : done
                    ? 'border-primary'
                    : ''
              }`}
            >
              {done ? <Check className="size-3.5" /> : index + 1}
            </span>
            <span className={active ? 'font-medium' : 'text-muted-foreground'}>{step.title}</span>
          </span>
        );
        return (
          <li
            key={step.key}
            className="flex items-center gap-2"
            aria-current={active ? 'step' : undefined}
          >
            {eventId && !active ? (
              <Link
                href={`/events/new?eventId=${eventId}&step=${step.key}`}
                className="hover:underline"
              >
                {label}
              </Link>
            ) : (
              label
            )}
            {index < WIZARD_STEPS.length - 1 ? (
              <span className="text-muted-foreground">›</span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
