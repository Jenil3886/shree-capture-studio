import { money } from '../../utils/currency';
import { type Split } from '../../types/model';
import { type Ledger, type Receipt, type Project } from './billingTypes';

export function remainingSplits(ledger: Ledger, receipt: Receipt) {
  if (receipt.remainingSplits) return receipt.remainingSplits;
  const balances = new Map<string, Split>();
  for (const row of [
    receipt,
    ...ledger.payments.filter((t) => t.reverses === receipt.id),
  ]) {
    for (const split of row.splits) {
      const key = JSON.stringify([split.project, split.milestone ?? null]);
      balances.set(key, {
        ...split,
        milestone: split.milestone ?? undefined,
        paise: (balances.get(key)?.paise ?? 0) + split.paise,
      });
    }
  }
  return [...balances.values()].filter((s) => s.paise > 0);
}

export const price = (n: number | null) =>
  n == null ? 'Pending' : money(n / 100);

export const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

export const titles = {
  collect: 'Record payment',
  timing: 'Approve timing exception',
  allocate: 'Apply advance',
  reverse: 'Reverse payment',
  release: 'Return to advance',
  statement: 'Client statement',
  draft: 'Prepare invoice',
  issue: 'Issue invoice',
  agreement: 'Set pricing',
  adjust: 'Approve adjustment',
  void: 'Void invoice',
  settle: 'Cancellation settlement',
};

export const path = (p: Project) =>
  p.kind === 'Photography'
    ? '/bookings/' + p.id + '?tab=payments'
    : '/delivery/' + p.id + '?tab=Billing';
