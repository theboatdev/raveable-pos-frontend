import type { ExpenseCategory } from '@/lib/api/types';

/** How expense categories are named on screens and in reports (EXPENSES.md). */
export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  supplies: 'Supplies',
  transport: 'Transport',
  staff: 'Staff',
  food_drink: 'Food & drink',
  repairs: 'Repairs',
  other: 'Other',
};

export const EXPENSE_CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABEL) as ExpenseCategory[];
