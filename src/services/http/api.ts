import { invalidateWorkspaceReadCaching } from './workspaceReads';
import { postJson, requestJson } from './request';
import type { AccessGrants } from '../../features/iam/accessRoles';

export {
  announceSessionChange,
  ApiConnectionError,
  ApiError as StudioRequestError,
  readWithRetry,
  sessionChangeKey,
  sessionCheckEvent,
  watchSession,
} from './request';

export function studioRequest<T>(
  path: string,
  body?: object,
  signal?: AbortSignal,
  method = 'POST',
): Promise<T> {
  const checkSession =
    !['session', 'login'].includes(path) && !path.startsWith('access/');
  if (body) invalidateWorkspaceReadCaching();
  const request = requestJson<T>(
    '/workspace/' + path,
    { ...(body && postJson(body, method)), signal },
    {
      checkSession,
      // The workspace reader retries transient failures itself. Keep 401 checks on every request.
      recheckOnFailure:
        checkSession &&
        path !== 'records' &&
        !path.startsWith('sales/') &&
        !path.endsWith('?view=preview'),
      timeout:
        path.endsWith('/request') ||
        (body &&
          (path.startsWith('team/invitations') ||
            /^members\/[^/]+\/access$/.test(path)))
          ? 45_000
          : 8_000,
    },
  );
  return body ? request.finally(invalidateWorkspaceReadCaching) : request;
}

export function photoRequest<T>(path = '', options?: RequestInit): Promise<T> {
  return requestJson<T>('/photos' + path, options, {
    checkSession: options?.method === 'PUT',
    timeout: options?.method === 'PUT' ? 45_000 : 8_000,
  });
}

export interface OwnerSession {
  memberId?: string;
  profile?: {
    firstName: string;
    lastName?: string;
    mobile?: string;
    designation?: string;
    about?: string;
  };
  authenticated: true;
  email: string;
  draftOwner?: string;
  name?: string;
  photo?: string;
  role: 'owner' | 'manager' | 'editor' | 'portfolio-editor' | 'custom';
  access?: AccessGrants;
  roleName?: string;
  permissions?: string[];
  expiresAt: string;
}
