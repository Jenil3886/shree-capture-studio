export const states = [
  'Vacant',
  'Planned',
  'Confirmed',
  'In progress',
  'Submitted',
  'Completed',
  'Cancelled',
  'Replaced',
];

export const views = [
  'All work',
  'Today',
  'Upcoming',
  'In progress',
  'Overdue',
  'Completed',
  'Unassigned',
];

export type Context = { projectId?: string; eventId?: string };

export type Mode =
  'create' | 'assign' | 'replace' | 'cancel' | 'edit' | 'return' | 'confirm';
