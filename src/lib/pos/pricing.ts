/**
 * Order totals in minor units. Mirrors backend src/domain/pricing.js expression for
 * expression: the API recomputes the total and refuses a sale that differs.
 */

export interface PricedLine {
  unitPriceMinor: number;
  quantity: number;
}

export interface Discount {
  type: 'percent' | 'fixed';
  value: number;
}

export interface TaxRule {
  ratePercent: number;
  pricesIncludeTax: boolean;
}

export interface Totals {
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
}

export function computeTotals({
  lines,
  discount,
  tax,
}: {
  lines: PricedLine[];
  discount: Discount | null;
  tax: TaxRule;
}): Totals {
  const subtotalMinor = lines.reduce((sum, line) => sum + line.unitPriceMinor * line.quantity, 0);

  let discountMinor = 0;
  if (discount) {
    discountMinor =
      discount.type === 'percent'
        ? Math.round((subtotalMinor * discount.value) / 100)
        : Math.min(discount.value, subtotalMinor);
  }
  const netMinor = subtotalMinor - discountMinor;

  const rate = tax.ratePercent;
  let taxMinor = 0;
  let totalMinor = netMinor;
  if (rate > 0 && tax.pricesIncludeTax) {
    taxMinor = netMinor - Math.round((netMinor * 100) / (100 + rate));
  } else if (rate > 0) {
    taxMinor = Math.round((netMinor * rate) / 100);
    totalMinor = netMinor + taxMinor;
  }

  return { subtotalMinor, discountMinor, taxMinor, totalMinor };
}
