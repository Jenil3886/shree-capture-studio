export const today = () => new Date().toLocaleDateString('en-CA');

export const dateLabel = (date: string) =>
  date
    ? new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(date + 'T00:00:00Z'))
    : 'TBC';
