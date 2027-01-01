import { businessDay } from '../../utils/businessDay';

export function operationsPath(path: string, search: string) {
  const [, name, id] = path.split('/');
  switch (name?.toLowerCase()) {
    case 'dashboard':
      return 'operations/dashboard';
    case 'calendar': {
      const date = new URLSearchParams(search).get('date') || businessDay();
      return (
        'operations/calendar?' +
        new URLSearchParams(id ? { id } : { month: date.slice(0, 7) })
      );
    }
    case 'delivery':
    case 'assignments': {
      const module = name.toLowerCase();
      const params = new URLSearchParams(search),
        query = new URLSearchParams();
      const key = params.get(module === 'delivery' ? 'clientId' : 'projectId');
      if (key) query.set('id', key);
      const booking = params.get('bookingId');
      if (module === 'delivery' && booking) query.set('booking', booking);
      return 'operations/' + module + (query.size ? '?' + query : '');
    }
    case 'expenses': {
      const params = new URLSearchParams(search),
        q = new URLSearchParams({ view: 'expenses' });
      for (const k of ['q', 'tab', 'from', 'to', 'page']) {
        const value = params.get(k);
        if (value) q.set(k, value);
      }
      return 'billing?' + q;
    }
    case 'settings':
      return [
        'details',
        'business',
        'branding',
        'documents',
        'packages',
      ].includes(id)
        ? 'operations/inventory'
        : '';
    default:
      return '';
  }
}

export function returnPath(search: string) {
  const target = new URLSearchParams(search).get('next');
  if (
    !target?.startsWith('/') ||
    target.startsWith('//') ||
    target.includes('\\')
  )
    return '/dashboard';
  const parsed = new URL(target, window.location.origin);
  if (
    parsed.origin !== window.location.origin ||
    parsed.pathname.startsWith('//') ||
    /^\/studio\/login\/?$/i.test(parsed.pathname)
  )
    return '/dashboard';
  return parsed.pathname + parsed.search + parsed.hash;
}
