import type { AccessDefinition } from './accessRoles';

export type AccessRoleDraft = Pick<
  AccessDefinition,
  'name' | 'description' | 'kind' | 'grants'
> &
  Partial<Pick<AccessDefinition, '_id' | 'revision'>>;
export type RoleImpact = {
  people: {
    id: string;
    email: string;
    name?: string;
    lost: string[];
    gained: string[];
    retained: string[];
    changed: boolean;
  }[];
  pending: string[];
  token: string;
};
