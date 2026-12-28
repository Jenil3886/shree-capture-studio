import { ApiConnectionError, ApiError } from './request';

export type ConnectionFailure =
  | 'offline'
  | 'network'
  | 'initializing'
  | 'unavailable'
  | 'forbidden'
  | 'error';

export function connectionFailure(error: unknown): ConnectionFailure {
  if (!navigator.onLine) return 'offline';
  if (error instanceof ApiConnectionError) {
    if (error.kind === 'network') return 'network';
    if (error.kind === 'timeout') return 'unavailable';
  }
  if (error instanceof ApiError) {
    if (error.serviceNotReady) return 'initializing';
    if (error.status === 403) return 'forbidden';
    if ([429, 502, 503, 504].includes(error.status)) return 'unavailable';
  }
  return 'error';
}

export function isConnectionInterruption(failure: ConnectionFailure) {
  return failure !== 'forbidden' && failure !== 'error';
}
