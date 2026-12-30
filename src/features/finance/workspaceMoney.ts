import { type Payment, type Split, type StudioData, type QuoteVersion, type Expense, type Booking } from '../../types/model';
import { toPaise } from '../../utils/currency';

export function splits(p: Payment): Split[] {
  return (
    p.splits ??
    (p.bookingId
      ? [
          {
            project: p.bookingId,
            milestone: p.milestoneId,
            paise: toPaise(p.amount),
          },
        ]
      : [])
  );
}

export function paymentRows(data: StudioData, id: string) {
  return data.payments.flatMap((p) =>
    splits(p)
      .filter((s) => s.project === id)
      .map((s) => ({
        ...p,
        bookingId: id,
        milestoneId: s.milestone || '',
        amount: s.paise / 100,
      })),
  );
}

const sumMoney = (values: number[]) =>
  values.reduce((total, value) => total + toPaise(value), 0) / 100;

export const quoteTotal = (v: QuoteVersion) =>
  sumMoney([v.price, v.extras, -v.discount]);

export const netReceived = (data: StudioData, id: string) =>
  sumMoney(paymentRows(data, id).map((p) => p.amount));

export const expensesPaid = (expense: Expense) =>
  sumMoney(expense.transactions.map((p) => p.amount));

export const expensesFor = (data: StudioData, id: string) =>
  sumMoney(data.expenses.filter((e) => e.bookingId === id).map((e) => e.total));

export const outstanding = (data: StudioData, booking: Booking) =>
  booking.status === 'Cancelled'
    ? 0
    : sumMoney([booking.total, -netReceived(data, booking.id)]);

export const onMilestone = (data: StudioData, bookingId: string, id: string) =>
  sumMoney(
    paymentRows(data, bookingId)
      .filter((p) => p.milestoneId === id)
      .map((p) => p.amount),
  );
