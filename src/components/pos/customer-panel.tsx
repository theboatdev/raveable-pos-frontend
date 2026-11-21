'use client';

import { CloudOff, LoaderCircle, UserCheck, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PhoneInput } from '@/components/phone-input';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SaleDraft } from '@/lib/pos/controller';
import type { PosCustomer } from '@/lib/pos/types';
import { usePos } from './pos-provider';

/** The customer for the sale being rung up. */
export interface CustomerDraft {
  /** The number in E.164 once it is a plausible one, else null. */
  phone: string | null;
  /** The number as typed, to tell "nothing typed" from "not a full number yet". */
  typed: string;
  name: string;
  email: string;
  marketingConsent: boolean;
  /** The CRM's record for this number, when the lookup found one. */
  found: PosCustomer | null;
}

export const EMPTY_CUSTOMER: CustomerDraft = {
  phone: null,
  typed: '',
  name: '',
  email: '',
  marketingConsent: false,
  found: null,
};

/**
 * What the sale sends about the customer: null for a walk-in, or 'invalid' when a
 * number was typed that is not one. The API finds the customer by number, or creates
 * them (backend src/data/orders.js).
 */
export function customerForSale(draft: CustomerDraft): SaleDraft['customer'] | 'invalid' {
  if (draft.typed.trim() && !draft.phone) return 'invalid';
  if (!draft.phone && !draft.name.trim() && !draft.email.trim()) return null;
  return {
    phone: draft.phone ?? '',
    name: draft.name.trim(),
    email: draft.email.trim(),
    marketingConsent: draft.marketingConsent && !draft.found?.marketingConsent,
  };
}

type Outcome =
  | { kind: 'found'; customer: PosCustomer }
  | { kind: 'new' }
  | { kind: 'offline'; message: string }
  | { kind: 'error'; message: string };

/**
 * The customer's mobile number, with its country code. A number already in the CRM
 * brings back the customer; a new one is added to the CRM by the sale.
 */
export function CustomerPanel({
  draft,
  resetKey,
  onChange,
  onFound,
}: {
  draft: CustomerDraft;
  /** Changes when the sale is cleared, to empty the number field. */
  resetKey: number;
  onChange: (patch: Partial<CustomerDraft>) => void;
  /** The lookup's answer for `phone`: the CRM's customer, or null for a new number. */
  onFound: (phone: string, customer: PosCustomer | null) => void;
}) {
  const { state, controller } = usePos();
  const dialCode = state.session!.organisation.phoneCountryCode;
  const [result, setResult] = useState<{ phone: string; outcome: Outcome } | null>(null);
  const onFoundRef = useRef(onFound);
  useEffect(() => {
    onFoundRef.current = onFound;
  });

  // Look the number up once the cashier stops typing.
  useEffect(() => {
    const phone = draft.phone;
    if (!phone) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void controller.lookupCustomer(phone).then((answer) => {
        if (cancelled) return;
        if (answer.ok) {
          setResult({
            phone,
            outcome: answer.customer
              ? { kind: 'found', customer: answer.customer }
              : { kind: 'new' },
          });
          onFoundRef.current(phone, answer.customer);
        } else {
          setResult({
            phone,
            outcome: { kind: answer.offline ? 'offline' : 'error', message: answer.message },
          });
        }
      });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [draft.phone, controller]);

  const outcome = draft.phone && result?.phone === draft.phone ? result.outcome : null;
  const searching = Boolean(draft.phone) && outcome === null;
  const partial = draft.typed.trim() !== '' && !draft.phone;
  const consentOnFile = draft.found?.marketingConsent === true;

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <Label htmlFor="pos-phone" className="text-sm font-semibold">
        Customer mobile number (CRM)
      </Label>
      <PhoneInput
        key={resetKey}
        id="pos-phone"
        size="lg"
        defaultDialCode={dialCode}
        placeholder="e.g. 077 123 4567"
        onChange={(phone, typed) => onChange({ phone, typed })}
      />

      <p className="flex min-h-5 items-center gap-2 text-sm" aria-live="polite">
        {!draft.typed.trim() ? (
          <span className="text-muted-foreground">
            Optional. Blank means a walk-in sale with no CRM profile. Pick the country for numbers
            from abroad.
          </span>
        ) : partial ? (
          <span className="text-muted-foreground">Not a full mobile number yet.</span>
        ) : searching ? (
          <>
            <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
            <span className="text-muted-foreground">Looking up the CRM…</span>
          </>
        ) : outcome?.kind === 'found' ? (
          <>
            <UserCheck className="size-4 shrink-0" />
            <span>
              <span className="font-semibold">{outcome.customer.name ?? 'Returning customer'}</span>
              <span className="text-muted-foreground">
                {' '}
                · returning customer · {outcome.customer.orderCount}{' '}
                {outcome.customer.orderCount === 1 ? 'order' : 'orders'} at{' '}
                {outcome.customer.eventCount}{' '}
                {outcome.customer.eventCount === 1 ? 'event' : 'events'}
              </span>
            </span>
          </>
        ) : outcome?.kind === 'new' ? (
          <>
            <UserPlus className="size-4 shrink-0" />
            <span>
              <span className="font-semibold">New customer.</span>{' '}
              <span className="text-muted-foreground">
                They are added to the CRM with this sale.
              </span>
            </span>
          </>
        ) : outcome?.kind === 'offline' ? (
          <>
            <CloudOff className="size-4 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">{outcome.message}</span>
          </>
        ) : outcome?.kind === 'error' ? (
          <span className="text-destructive">{outcome.message}</span>
        ) : null}
      </p>

      {draft.phone ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pos-customer-name">Name</Label>
            <Input
              id="pos-customer-name"
              className="h-11"
              maxLength={120}
              placeholder="Optional"
              value={draft.name}
              onChange={(event) => onChange({ name: event.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pos-customer-email">Email</Label>
            <Input
              id="pos-customer-email"
              type="email"
              className="h-11"
              placeholder={
                draft.found?.emailHint ? `On file: ${draft.found.emailHint}` : 'Optional'
              }
              value={draft.email}
              onChange={(event) => onChange({ email: event.target.value })}
            />
          </div>
        </div>
      ) : null}

      <label className="flex items-center gap-3 text-sm">
        <Checkbox
          className="size-5"
          checked={consentOnFile || draft.marketingConsent}
          disabled={consentOnFile || (!draft.phone && !draft.email.trim())}
          onCheckedChange={(checked) => onChange({ marketingConsent: checked === true })}
        />
        <span>
          Customer agrees to receive event news by SMS or email
          {consentOnFile ? <span className="text-muted-foreground"> (already agreed)</span> : null}
        </span>
      </label>
    </section>
  );
}
