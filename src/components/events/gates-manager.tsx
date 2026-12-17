'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useActionState, useState } from 'react';
import { ConfirmAction } from '@/components/confirm-action';
import { FormStatus } from '@/components/form-status';
import { SubmitButton } from '@/components/submit-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { deleteGate, saveGate } from '@/lib/actions/gates';
import { initialActionState, type ActionState } from '@/lib/api/errors';
import type { Gate } from '@/lib/api/types';
import { Badge } from '@/components/ui/badge';

/** Gates of one event: add, rename and delete. Each gate's POS is set up on Gates & POS. */
export function GatesManager({
  eventId,
  gates,
  cashierNames,
  canEdit,
}: {
  eventId: string;
  gates: Gate[];
  /** userId → name, to show who sells at each gate. */
  cashierNames: Record<string, string>;
  canEdit: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      {canEdit ? <AddGateForm eventId={eventId} /> : null}
      {gates.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No gates yet. Add one for each entry point where tickets are sold.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Gate</TableHead>
              <TableHead>POS</TableHead>
              <TableHead>Sells here</TableHead>
              {canEdit ? (
                <TableHead className="sticky right-0 w-20 bg-background shadow-[-8px_0_8px_-8px_rgb(0_0_0/0.15)] md:static md:shadow-none" />
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {gates.map((gate) => (
              <TableRow key={gate.id}>
                <TableCell className="font-medium">{gate.name}</TableCell>
                <TableCell>
                  {gate.pos ? (
                    <Badge variant="outline">Set up</Badge>
                  ) : (
                    <Badge variant="secondary">Not set up</Badge>
                  )}
                </TableCell>
                <TableCell className="text-sm">
                  {gate.cashierIds.length === 0 ? (
                    <span className="text-muted-foreground">Nobody yet</span>
                  ) : (
                    gate.cashierIds.map((id) => cashierNames[id] ?? 'A member').join(', ')
                  )}
                </TableCell>
                {canEdit ? (
                  <TableCell className="sticky right-0 bg-background shadow-[-8px_0_8px_-8px_rgb(0_0_0/0.15)] md:static md:shadow-none">
                    <div className="flex justify-end gap-1">
                      <RenameGate eventId={eventId} gate={gate} />
                      <ConfirmAction
                        trigger={
                          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${gate.name}`}>
                            <Trash2 />
                          </Button>
                        }
                        title={`Delete ${gate.name}?`}
                        description="Its POS set-up and allocations go with it. Sales keep the gate's name. A gate whose cash drawer is open cannot be deleted."
                        confirmLabel="Delete"
                        action={() => deleteGate(eventId, gate.id)}
                      />
                    </div>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

function AddGateForm({ eventId }: { eventId: string }) {
  const [state, action] = useActionState(saveGate, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-2" key={state.at}>
      <input type="hidden" name="eventId" value={eventId} />
      <Label htmlFor="gate-name">New gate</Label>
      <div className="flex max-w-md gap-2">
        <Input id="gate-name" name="name" required maxLength={60} placeholder="North entrance" />
        <SubmitButton>Add gate</SubmitButton>
      </div>
      {state.ok ? null : <FormStatus state={state} />}
    </form>
  );
}

function RenameGate({ eventId, gate }: { eventId: string; gate: Gate }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(async (previous: ActionState, form: FormData) => {
    const result = await saveGate(previous, form);
    if (result.ok) setOpen(false);
    return result;
  }, initialActionState);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Rename ${gate.name}`}>
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename gate</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="gateId" value={gate.id} />
          <Input
            name="name"
            defaultValue={gate.name}
            required
            maxLength={60}
            aria-label="Gate name"
          />
          {state.ok ? null : <FormStatus state={state} />}
          <div>
            <SubmitButton>Save</SubmitButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
