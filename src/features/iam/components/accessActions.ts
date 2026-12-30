import { type AccessAction, type AccessGrant, type AccessGrants, type AccessScope } from '../accessRoles';
import { type Module } from './AccessPermissions';

export function personalWork(module: Module, key: AccessAction, scope: AccessScope) {
  return (
    scope === 'all' &&
    key === 'edit' &&
    ['assignments', 'delivery'].includes(module.key)
  );
}

export function allows(
  module: Module,
  action: NonNullable<Module['actions']>[number],
  scope: AccessScope,
): boolean {
  return (
    (personalWork(module, action.key, scope) ||
      (action.scopes ?? module.scopes).includes(scope)) &&
    (!action.requires ||
      module.actions!.some(
        (required) =>
          required.key === action.requires && allows(module, required, scope),
      ))
  );
}

export function selectedActions(
  module: Module,
  scope: AccessScope,
  selected: (key: AccessAction) => boolean,
): Partial<AccessGrant> {
  const enabled = (key: AccessAction): boolean =>
    !!module.actions?.some(
      (action) =>
        action.key === key &&
        selected(key) &&
        (!personalWork(module, key, scope) || enabled('details')) &&
        allows(module, action, scope) &&
        (!action.requires || enabled(action.requires)),
    );
  return Object.fromEntries(
    (module.actions ?? []).map(({ key }) => [key, enabled(key)]),
  );
}

export function externalRequirement(
  module: Module,
  action: NonNullable<Module['actions']>[number],
  grants: AccessGrants,
): string {
  if (action.requiresModule) {
    const required = grants[action.requiresModule];
    if (required?.scope !== 'all') return 'Requires all client records.';
    if (action.requiresModuleAction && !required[action.requiresModuleAction])
      return 'Requires permission to update estimate contacts.';
  }
  const prerequisite = module.actions?.find(
    ({ key }) => key === action.requires,
  );
  return prerequisite ? externalRequirement(module, prerequisite, grants) : '';
}

export function exportLabel(module: Module) {
  if (module.nativeExport) return 'Export the financial report';
  if (module.summaryExport !== false) return 'Export authorized summaries';
}

const shortLabels: Record<string, string> = {
  'View the native estimate list': 'View estimates',
  'Create legacy estimate drafts': 'Create estimates',
  'Issue an immutable legacy quotation': 'Issue quotation',
  'View legacy estimate details and prices': 'View estimate pricing',
  'Save legacy estimate revisions': 'Revise estimates',
  'Record acceptance of an issued legacy quotation':
    'Record quotation acceptance',
  'Access detailed proposals and their client snapshots':
    'View detailed proposals and client snapshots',
  'View the native booking list': 'View bookings',
  'View the native team ledger': 'View team ledger',
  'Open the native payments ledger and authorized balances':
    'View payments and balances',
  'Record a refund against an existing receipt': 'Refund a receipt',
  'Generate and rotate secure quotation links': 'Manage secure quotation links',
  'View the full work assignment schedule and operational plans':
    'View schedules and work plans',
  'Create a professional profile without granting Studio access':
    'Add profiles without login access',
  'Update the linked contact when saving an estimate':
    'Update contacts from estimates',
  'Create a booking from a recorded estimate acceptance':
    'Book an accepted estimate',
  'Create standalone editing jobs with authorized clients':
    'Create editing jobs',
  'View authorized professional profiles and contact details':
    'View profiles and contacts',
  'View contents of authorized document snapshots': 'View saved documents',
  'Download authorized PDFs or use the Studio print action':
    'Download or print PDFs',
};

export function actionLabel(label: string) {
  const brief = shortLabels[label] ?? label;
  return brief !== label && label.includes('legacy')
    ? brief + ' (classic)'
    : brief;
}

export const finance = [
  'payments',
  'documents',
  'team-payments',
  'expenses',
  'profit-loss',
];

export function sensitiveAction(key: string) {
  return ['refund', 'approve', 'cancel', 'pay', 'manage', 'export'].includes(
    key,
  );
}
