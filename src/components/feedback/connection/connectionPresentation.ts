export const connectionCopy = {
  startup: {
    title: 'Opening Studio',
    description: 'Checking access to your workspace.',
  },
  setup: {
    title: 'Checking Studio setup',
    description: 'Preparing the right sign-in or setup screen.',
  },
  initializing: {
    title: 'Studio isn’t ready yet',
    description: 'The service has reported that it isn’t ready to respond.',
  },
  offline: {
    title: 'Studio is offline',
    description:
      'Studio couldn’t reach the service. Check your connection or try again.',
  },
  reconnecting: {
    title: 'Reconnecting to Studio',
    description: 'Verifying your session before reopening the workspace.',
  },
  opening: {
    title: 'Reconnecting to Studio',
    description: 'Checking whether Studio can be reached.',
  },
  restored: {
    title: 'Connection restored',
    description: 'Your session is verified and Studio is ready.',
  },
  reachable: {
    title: 'Connection restored',
    description: 'Reopening Studio to check your access.',
  },
  timeout: {
    title: 'Studio connection timed out',
    description: 'The service did not respond in time. Try again shortly.',
  },
  unavailable: {
    title: 'Studio is temporarily unavailable',
    description:
      'The service is taking too long or is temporarily unable to respond. Try again shortly.',
  },
  network: {
    title: 'Could not reach Studio',
    description:
      'Studio didn’t receive a response. Check your connection or try again.',
  },
  forbidden: {
    title: 'Access could not be verified',
    description:
      'The service denied the request. Check that you’re using your configured Studio address.',
  },
  error: {
    title: 'Could not verify Studio access',
    description:
      'Studio received an unexpected response. Try again to check your access.',
  },
  'sign-in': {
    title: 'Sign in to continue',
    description: 'Verify your identity to open the requested Studio page.',
  },
  expired: {
    title: 'Session expired',
    description: 'Sign in again to return to your Studio workspace.',
  },
} as const;

export type ConnectionView = keyof typeof connectionCopy;

export const openDraftNote =
  'Keep this tab open to preserve unsaved edits. Studio marks a change as saved after the server confirms it.';
export const offlineLaunchNote =
  'If another Studio tab has unsaved edits, leave it open. Check Studio for your last confirmed save after reconnecting.';

export const connectionArtwork = {
  frame:
    'M26 57h68a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H26a8 8 0 0 1-8-8V65a8 8 0 0 1 8-8ZM30 72h3m9 0h3m9 0h3M32 87v5m56-5v5',
  signal:
    'M39 34a30 30 0 0 1 42 0M46 41a20 20 0 0 1 28 0m-21 8a10 10 0 0 1 14 0',
  marks: {
    offline: 'm95 62 14 14m0-14L95 76',
    wait: 'M102 61v8l5 4',
    restored: 'm95 69 5 5 10-11',
    unavailable: 'M102 61v9m0 5v.1',
    auth: 'M97 68v-3a5 5 0 0 1 10 0v3m-12 0h14v10H95z',
  },
} as const;
