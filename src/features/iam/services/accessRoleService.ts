import { studioRequest } from '../../../services/http/api';
import type { AccessDefinition } from '../accessRoles';
import type { AccessRoleDraft, RoleImpact } from '../accessRoleTypes';

const rolesPath = 'team/access-roles/';

export function reviewAccessRole({ _id, ...fields }: AccessRoleDraft) {
  return studioRequest<RoleImpact>(rolesPath + _id + '/impact', fields);
}

export function saveAccessRole(
  { _id, ...fields }: AccessRoleDraft,
  currentPassword: string,
  reviewToken?: string,
) {
  return studioRequest(
    rolesPath + (_id || 'new'),
    { ...fields, currentPassword, reviewToken },
    undefined,
    'PUT',
  );
}

export function archiveAccessRole(
  { _id, revision }: AccessDefinition,
  currentPassword: string,
) {
  return studioRequest(rolesPath + _id + '/archive', {
    currentPassword,
    revision,
  });
}
