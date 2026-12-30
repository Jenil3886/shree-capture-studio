export const connectionRetryDelays = [700, 1800] as const;
export const maxConnectionRetryWait = 10_000;
export const connectionTimeout = 8_000;
export const recoveryReloadKey = 'studio-recovery-reload';

export function readRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const wait = /^\d+$/.test(value)
    ? Number(value) * 1000
    : Math.max(0, Date.parse(value) - Date.now());
  return Number.isFinite(wait) ? wait : undefined;
}

/** The HTTP listener's readiness envelope differs from application 503 errors. */
export function isServiceStarting(
  status: number,
  retry: string | null,
  payload: unknown,
) {
  return (
    status === 503 &&
    !!retry &&
    payload !== null &&
    typeof payload === 'object' &&
    'status' in payload &&
    payload.status === 'unavailable' &&
    !('message' in payload)
  );
}
