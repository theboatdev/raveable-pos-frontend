'use client';

import { MonitorSmartphone, Settings2 } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { FormField } from '@/components/form-field';
import { FormStatus } from '@/components/form-status';
import { SubmitButton } from '@/components/submit-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { setUpGatePos } from '@/lib/actions/gates';
import { initialActionState } from '@/lib/api/errors';
import type { Gate, Member, TicketType } from '@/lib/api/types';
import { formatMoney, minorToInput } from '@/lib/format';

const ROLE_LABELS: Record<Member['role'], string> = {
  owner: 'Owner',
  event_manager: 'Event Manager',
  cashier: 'Cashier',
};

/**
 * Each gate's POS (backend ADR-0012): its ticket allocations, wristbands, opening cash
 * and the people who sell there. Owners set it up; others see it.
 */
export function GatePosList({
  eventId,
  gates,
  ticketTypes,
  members,
  currency,
  me,
  canSetUp,
}: {
  eventId: string;
  gates: Gate[];
  ticketTypes: TicketType[];
  members: Member[];
  currency: string;
  /** The signed-in user, to offer "Open POS" where they are attached. */
  me: string;
  canSetUp: boolean;
}) {
  const names = Object.fromEntries(members.map((m) => [m.userId, m.name]));
  if (gates.length === 0) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {gates.map((gate) => (
        <Card key={gate.id}>
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div className="flex flex-col gap-1">
              <CardTitle className="flex items-center gap-2">
                {gate.name}
                {gate.pos ? null : <Badge variant="secondary">Not set up</Badge>}
              </CardTitle>
              <CardDescription>
                {gate.pos
                  ? `Drawer opens with ${formatMoney(gate.pos.openingFloatMinor, currency)}`
                  : 'Nobody can sell here until an Owner sets up the POS.'}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              {gate.pos && gate.cashierIds.includes(me) ? (
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/pos/${gate.id}`}>
                    <MonitorSmartphone />
                    Open POS
                  </Link>
                </Button>
              ) : null}
              {canSetUp ? (
                <PosDialog
                  eventId={eventId}
                  gate={gate}
                  gates={gates}
                  ticketTypes={ticketTypes}
                  members={members}
                  currency={currency}
                />
              ) : null}
            </div>
          </CardHeader>
          {gate.pos ? (
            <CardContent className="flex flex-col gap-3 text-sm">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="font-normal">Ticket type</th>
                    <th className="text-right font-normal">Sold / allocated</th>
                  </tr>
                </thead>
                <tbody>
                  {gate.pos.allocations
                    .filter((a) => a.quantity > 0 || a.sold > 0)
                    .map((allocation) => (
                      <tr key={allocation.ticketTypeId}>
                        <td>
                          {ticketTypes.find((t) => t.id === allocation.ticketTypeId)?.name ??
                            'Deleted type'}
                        </td>
                        <td
                          className={`text-right tabular-nums ${allocation.sold > allocation.quantity ? 'text-destructive' : ''}`}
                        >
                          {allocation.sold} / {allocation.quantity}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              <p>
                Bands: {gate.pos.bandsUsed} used of {gate.pos.bandsIssued}
                {gate.pos.bandsLeft < 0 ? (
                  <span className="text-destructive"> ({-gate.pos.bandsLeft} over)</span>
                ) : (
                  ` (${gate.pos.bandsLeft} left)`
                )}
              </p>
              <p>
                Sells here:{' '}
                {gate.cashierIds.length === 0 ? (
                  <span className="text-muted-foreground">nobody yet</span>
                ) : (
                  gate.cashierIds.map((id) => names[id] ?? 'A member').join(', ')
                )}
              </p>
            </CardContent>
          ) : null}
        </Card>
      ))}
    </div>
  );
}

function PosDialog({
  eventId,
  gate,
  gates,
  ticketTypes,
  members,
  currency,
}: {
  eventId: string;
  gate: Gate;
  gates: Gate[];
  ticketTypes: TicketType[];
  members: Member[];
  currency: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={gate.pos ? 'outline' : 'default'}>
          <Settings2 />
          {gate.pos ? 'Edit POS' : 'Set up POS'}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {gate.pos ? `${gate.name} POS` : `Set up the POS at ${gate.name}`}
          </DialogTitle>
          <DialogDescription>
            What this gate may sell, the wristbands it holds (one per ticket), the cash its drawer
            opens with, and who sells here. Only the people you attach can use it, on any device
            they sign in to.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <PosForm
            eventId={eventId}
            gate={gate}
            gates={gates}
            ticketTypes={ticketTypes}
            members={members}
            currency={currency}
            onSaved={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PosForm({
  eventId,
  gate,
  gates,
  ticketTypes,
  members,
  currency,
  onSaved,
}: {
  eventId: string;
  gate: Gate;
  gates: Gate[];
  ticketTypes: TicketType[];
  members: Member[];
  currency: string;
  onSaved: () => void;
}) {
  const [state, action] = useActionState(
    async (previous: Parameters<typeof setUpGatePos>[2], form: FormData) => {
      const result = await setUpGatePos(eventId, gate.id, previous, form);
      if (result.ok) onSaved();
      return result;
    },
    initialActionState,
  );
  const errors = state.fieldErrors ?? {};
  const allocation = (typeId: string) =>
    gate.pos?.allocations.find((a) => a.ticketTypeId === typeId);
  /** Already allocated to the event's other gates, per ticket type. */
  const elsewhere = (typeId: string) =>
    gates
      .filter((other) => other.id !== gate.id)
      .reduce(
        (sum, other) =>
          sum + (other.pos?.allocations.find((a) => a.ticketTypeId === typeId)?.quantity ?? 0),
        0,
      );
  const attached = new Set(gate.cashierIds);

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="currency" value={currency} />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">Tickets this gate may sell</legend>
        {ticketTypes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add ticket types to the event first.</p>
        ) : (
          ticketTypes.map((type, index) => {
            const sold = allocation(type.id)?.sold ?? 0;
            const free = type.quota - elsewhere(type.id);
            return (
              <FormField
                key={type.id}
                label={type.name}
                htmlFor={`alloc-${type.id}`}
                error={errors[`allocations.${index}.quantity`]}
                hint={`Up to ${Math.max(0, free)} (quota ${type.quota}, ${elsewhere(type.id)} at other gates)${sold ? `; ${sold} sold here` : ''}`}
              >
                <Input
                  id={`alloc-${type.id}`}
                  name={`alloc:${type.id}`}
                  type="number"
                  min={sold}
                  max={Math.max(sold, free)}
                  step={1}
                  required
                  defaultValue={allocation(type.id)?.quantity ?? 0}
                />
              </FormField>
            );
          })
        )}
        {errors.allocations ? (
          <p className="text-sm text-destructive">{errors.allocations}</p>
        ) : null}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Bands issued"
          htmlFor="pos-bands"
          error={errors.bandsIssued}
          hint={gate.pos ? `${gate.pos.bandsUsed} used so far` : 'One goes with each ticket'}
        >
          <Input
            id="pos-bands"
            name="bandsIssued"
            type="number"
            min={gate.pos?.bandsUsed ?? 0}
            step={1}
            required
            defaultValue={gate.pos?.bandsIssued ?? 0}
          />
        </FormField>
        <FormField
          label={`Opening cash (${currency})`}
          htmlFor="pos-float"
          error={errors.openingFloatMinor}
          hint="The float each drawer starts with; the cashier counts it when opening"
        >
          <Input
            id="pos-float"
            name="openingFloat"
            inputMode="decimal"
            required
            defaultValue={minorToInput(gate.pos?.openingFloatMinor ?? 0, currency)}
          />
        </FormField>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Who sells here</legend>
        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">Invite your team first.</p>
        ) : (
          members.map((member) => (
            <div key={member.userId} className="flex items-center gap-2">
              <Checkbox
                id={`pos-person-${member.userId}`}
                name="cashierIds"
                value={member.userId}
                defaultChecked={attached.has(member.userId)}
              />
              <Label htmlFor={`pos-person-${member.userId}`}>
                {member.name}{' '}
                <span className="text-muted-foreground">{ROLE_LABELS[member.role]}</span>
              </Label>
            </div>
          ))
        )}
      </fieldset>

      <FormStatus state={state.ok ? { ok: false } : state} />
      <div>
        <SubmitButton>{gate.pos ? 'Save POS' : 'Set up POS'}</SubmitButton>
      </div>
    </form>
  );
}
