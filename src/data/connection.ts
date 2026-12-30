import { ApiConnectionError, ApiError } from './request';

export type ConnectionFailure =
  | 'offline'
  | 'network'
  | 'timeout'
  | 'initializing'
  | 'unavailable'
  | 'forbidden'
  | 'error';

export function connectionFailure(error: unknown): ConnectionFailure {
  if (error instanceof ApiConnectionError) {
    // Only use the browser hint to describe a failed transport. Local APIs
    // can be reachable even when the OS reports no internet connection.
    if (error.kind === 'network')
      return navigator.onLine === false ? 'offline' : 'network';
    if (error.kind === 'timeout') return 'timeout';
  }
  if (error instanceof ApiError) {
    if (error.serviceNotReady) return 'initializing';
    if (error.status === 403) return 'forbidden';
    if (error.status === 429 || error.status >= 500) return 'unavailable';
  }
  return 'error';
}

export function isConnectionInterruption(failure: ConnectionFailure) {
  return failure !== 'forbidden' && failure !== 'error';
}
