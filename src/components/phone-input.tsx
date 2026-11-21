'use client';

import { cn } from 'cn';
import { ChevronDownIcon } from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import {
  countries,
  countryByRegion,
  isInternational,
  regionForDialCode,
  splitE164,
  toE164,
} from '@/lib/phone';

/**
 * A phone number with its country calling code, so numbers from abroad can be entered.
 * The country defaults to the organisation's. A number typed with + or 00 keeps its
 * own code, and the picker follows it.
 *
 * With `name`, a hidden field carries the number in E.164 for a form. `onChange` gets
 * the E.164 number, or null while it is not a plausible one.
 */
export function PhoneInput({
  id,
  name,
  defaultValue,
  defaultDialCode,
  onChange,
  placeholder,
  size = 'default',
  disabled,
  invalid,
  className,
}: {
  id?: string;
  name?: string;
  defaultValue?: string | null;
  /** The organisation's calling code, without "+", for example "94". */
  defaultDialCode: string;
  onChange?: (e164: string | null, typed: string) => void;
  placeholder?: string;
  size?: 'default' | 'lg';
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}) {
  const [initial] = useState(() => splitE164(defaultValue, defaultDialCode));
  const [region, setRegion] = useState(initial.region);
  const [typed, setTyped] = useState(initial.national);

  const chosen = countryByRegion(region) ?? countryByRegion(regionForDialCode(defaultDialCode))!;
  const e164 = typed.trim() ? toE164(chosen.dialCode, typed) : null;
  // Typed with its own code: show that country in the picker.
  const shown =
    e164 && isInternational(typed)
      ? (countryByRegion(splitE164(e164, defaultDialCode).region) ?? chosen)
      : chosen;
  // For a form: the number in E.164, or as typed (with the code) so the API reports it.
  const submitted = !typed.trim()
    ? ''
    : (e164 ?? (isInternational(typed) ? typed.trim() : `+${chosen.dialCode} ${typed.trim()}`));

  const large = size === 'lg';
  return (
    <div className={cn('flex gap-2', className)}>
      <div
        className={cn(
          'relative flex shrink-0 items-center gap-1.5 rounded-lg border border-input px-2.5 text-sm transition-colors has-[select:disabled]:opacity-50 has-[select:focus-visible]:border-ring has-[select:focus-visible]:ring-3 has-[select:focus-visible]:ring-ring/50 dark:bg-input/30',
          large ? 'h-12 text-base' : 'h-8',
        )}
      >
        <span aria-hidden>{shown.flag}</span>
        <span aria-hidden className="tabular-nums">
          +{shown.dialCode}
        </span>
        <ChevronDownIcon aria-hidden className="size-4 text-muted-foreground" />
        <select
          aria-label="Country code"
          value={shown.region}
          disabled={disabled}
          onChange={(event) => {
            const next = countryByRegion(event.target.value)!;
            setRegion(next.region);
            // A code typed into the number gives way to the country picked.
            const national = isInternational(typed)
              ? e164
                ? splitE164(e164, defaultDialCode).national
                : ''
              : typed;
            setTyped(national);
            onChange?.(national.trim() ? toE164(next.dialCode, national) : null, national);
          }}
          className="absolute inset-0 cursor-pointer appearance-none opacity-0"
        >
          {countries().map((country) => (
            <option key={country.region} value={country.region}>
              {country.name} +{country.dialCode}
            </option>
          ))}
        </select>
      </div>
      <Input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={typed}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        placeholder={placeholder}
        className={large ? 'h-12 text-lg md:text-lg' : undefined}
        onChange={(event) => {
          setTyped(event.target.value);
          onChange?.(
            event.target.value.trim() ? toE164(chosen.dialCode, event.target.value) : null,
            event.target.value,
          );
        }}
      />
      {name ? <input type="hidden" name={name} value={submitted} /> : null}
    </div>
  );
}
