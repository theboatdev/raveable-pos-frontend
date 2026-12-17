'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { saveDiscountPresets } from '@/lib/actions/events';
import type { DiscountPreset } from '@/lib/api/types';
import { minorToInput, parseMoney } from '@/lib/format';

interface Row {
  key: string;
  id?: string;
  name: string;
  type: 'percent' | 'fixed';
  /** As typed: a percentage, or an amount in major units. */
  value: string;
  active: boolean;
}

let nextKey = 0;
const newKey = () => `row-${nextKey++}`;

/** Predefined discounts cashiers can apply at the POS. */
export function DiscountPresetsEditor({
  eventId,
  presets,
  currency,
  canEdit,
}: {
  eventId: string;
  presets: DiscountPreset[];
  currency: string;
  canEdit: boolean;
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    presets.map((preset) => ({
      key: newKey(),
      id: preset.id,
      name: preset.name,
      type: preset.type,
      value: preset.type === 'fixed' ? minorToInput(preset.value, currency) : String(preset.value),
      active: preset.active,
    })),
  );
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const update = (key: string, patch: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const save = () => {
    const payload: (Omit<DiscountPreset, 'id'> & { id?: string })[] = [];
    for (const row of rows) {
      const value =
        row.type === 'fixed' ? parseMoney(row.value, currency) : Number(row.value.trim() || 'NaN');
      if (value === null || Number.isNaN(value) || value <= 0) {
        setMessage({ ok: false, text: `Enter a positive value for “${row.name || 'unnamed'}”.` });
        return;
      }
      payload.push({
        id: row.id,
        name: row.name.trim(),
        type: row.type,
        value,
        active: row.active,
      });
    }
    setMessage(null);
    startTransition(async () => {
      const result = await saveDiscountPresets(eventId, payload);
      setMessage({
        ok: result.ok,
        text: result.message ?? (result.ok ? 'Saved.' : 'Could not save.'),
      });
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No discount presets.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((row) => (
            <fieldset
              key={row.key}
              disabled={!canEdit || pending}
              className="grid items-center gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_9rem_8rem_auto_auto] sm:rounded-none sm:border-0 sm:p-0"
            >
              <Input
                aria-label="Preset name"
                placeholder="Early bird"
                value={row.name}
                maxLength={60}
                onChange={(event) => update(row.key, { name: event.target.value })}
              />
              <NativeSelect
                aria-label="Discount type"
                value={row.type}
                className="w-full"
                onChange={(event) => update(row.key, { type: event.target.value as Row['type'] })}
              >
                <NativeSelectOption value="percent">Percent off</NativeSelectOption>
                <NativeSelectOption value="fixed">{currency} off</NativeSelectOption>
              </NativeSelect>
              <Input
                aria-label={row.type === 'percent' ? 'Percent' : `Amount in ${currency}`}
                inputMode="decimal"
                value={row.value}
                onChange={(event) => update(row.key, { value: event.target.value })}
              />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={row.active}
                  onCheckedChange={(checked) => update(row.key, { active: checked === true })}
                />
                Active
              </label>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${row.name || 'preset'}`}
                onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
              >
                <Trash2 />
              </Button>
            </fieldset>
          ))}
        </div>
      )}
      {canEdit ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            disabled={pending || rows.length >= 50}
            onClick={() =>
              setRows((current) => [
                ...current,
                { key: newKey(), name: '', type: 'percent', value: '', active: true },
              ])
            }
          >
            <Plus />
            Add preset
          </Button>
          <Button onClick={save} disabled={pending}>
            Save presets
          </Button>
          {message ? (
            <span
              className={`text-sm ${message.ok ? 'text-muted-foreground' : 'text-destructive'}`}
            >
              {message.text}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
