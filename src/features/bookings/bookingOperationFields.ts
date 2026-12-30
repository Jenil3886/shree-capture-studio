import { type OperationField } from './components/BookingOperationForm';

export const reason: OperationField = [
    'reason',
    'Reason or evidence reference',
  ],
  date: OperationField = ['date', 'Actual date', 'date'],
  paise = (v: string) => Math.round(Number(v) * 100);

export const dependency = (a: string) =>
  ['approval', 'selections', 'dependency'].includes(a);

export type OperationsProps = {
  quoteId: string;
  version: number;
  eventId?: string;
  editing?: boolean;
  changed?: () => void;
};
