import { useQuery } from '../../hooks/useQuery';

export type AccessScope = 'none' | 'own' | 'assigned' | 'all';
export const accessActions = [
  'edit',
  'contact',
  'refund',
  'plan',
  'allocate',
  'approve',
  'release',
  'deliver',
  'pay',
  'download',
  'manage',
  'resources',
  'recordEvent',
  'create',
  'details',
  'followup',
  'list',
  'link',
  'revise',
  'structured',
  'share',
  'issue',
  'accept',
  'convert',
  'schedule',
  'coverage',
  'cancel',
  'complete',
  'drafts',
  'preview',
  'pages',
  'portfolio',
  'services',
  'stories',
  'navigation',
  'seo',
  'upload',
  'metadata',
  'collections',
  'crop',
  'replace',
] as const;
export type AccessAction = (typeof accessActions)[number];
export type AccessGrant = { scope: AccessScope; export: boolean } & Partial<
  Record<AccessAction, boolean>
>;
export type AccessGrants = Record<string, AccessGrant>;

export type AccessDefinition = {
  _id: string;
  name: string;
  description: string;
  kind: 'role' | 'preset';
  grants: AccessGrants;
  revision: number;
  archived: boolean;
  assigned: number;
  protected?: boolean;
  personal?: {
    liveId?: string;
    baseId?: string;
    decisions?: Record<
      string,
      { fixedScope: boolean; actions: Record<string, boolean> }
    >;
    base?: { name: string; grants: AccessGrants };
    templates: string[];
    overrides: AccessGrants;
  };
};

export type AccessTemplate = Pick<
  AccessDefinition,
  'name' | 'description' | 'grants'
> & { id: string };
export type AccessDirectory = {
  templates: AccessTemplate[];
  roles: AccessDefinition[];
  builtIns: { id: string; permissions: string[] }[];
  inventory: {
    key: string;
    label: string;
    scopes: AccessScope[];
    detail: string;
    summaryExport?: boolean;
    nativeExport?: boolean;
    nativeScopes?: AccessScope[];
    actions?: {
      key: AccessAction;
      label: string;
      scopes?: AccessScope[];
      requires?: AccessAction;
      requiresModule?: string;
      requiresModuleAction?: AccessAction;
    }[];
  }[];
};

export function useAccessDirectory(enabled: boolean) {
  return useQuery<AccessDirectory>(enabled ? 'team/access-roles' : '');
}

export function hasNativeAccess(
  grants: AccessGrants | undefined,
  path: string,
) {
  const module = path.split('/')[1]?.toLowerCase();
  switch (module) {
    case 'estimates': {
      const grant = grants?.estimates;
      if (!grant || grant.scope === 'none') return false;
      if (path === '/estimates') return grant.list === true;
      if (!grant.details) return false;
      if (path.startsWith('/estimates/structured/')) {
        if (
          grant.scope !== 'all' ||
          !grant.structured ||
          grants?.clients?.scope !== 'all'
        )
          return false;
        return path === '/estimates/structured/new'
          ? grant.create === true
          : /^\/estimates\/structured\/[^/]+$/.test(path);
      }
      if (path === '/estimates/new')
        return (
          grant.scope === 'all' &&
          grant.create === true &&
          grants?.clients?.scope === 'all'
        );
      if (/^\/estimates\/[^/]+\/edit$/.test(path))
        return (
          grant.scope === 'all' &&
          grant.revise === true &&
          grants?.clients?.scope === 'all' &&
          grants.clients.edit === true
        );
      return (
        /^\/estimates\/[^/]+$/.test(path) && path !== '/estimates/packages'
      );
    }
    case 'bookings': {
      const grant = grants?.bookings;
      if (!grant || grant.scope === 'none') return false;
      return path === '/bookings'
        ? grant.list === true
        : grant.details === true;
    }
    case 'enquiries':
      return (
        grants?.enquiries?.details === true &&
        ['assigned', 'all'].includes(grants.enquiries.scope)
      );
    case 'delivery':
      return (
        grants?.delivery?.scope === 'assigned' ||
        (grants?.delivery?.scope === 'all' && grants.delivery.details === true)
      );
    case 'payments':
      return (
        grants?.payments?.details === true &&
        ['own', 'assigned', 'all'].includes(grants.payments.scope)
      );
    case 'team-payments':
      return (
        (path === '/team-payments' ||
          grants?.['team-payments']?.download === true) &&
        grants?.['team-payments']?.details === true &&
        ['own', 'all'].includes(grants['team-payments'].scope)
      );
    case 'team-members':
      return (
        grants?.members?.details === true &&
        ['own', 'all'].includes(grants.members.scope)
      );
    case 'activity-log':
      return grants?.['activity-log']?.scope === 'own';
    case 'assignments':
      return (
        grants?.assignments?.scope === 'own' ||
        (grants?.assignments?.scope === 'all' &&
          grants.assignments.details === true)
      );
    case 'expenses':
      return ['assigned', 'all'].includes(grants?.expenses?.scope ?? '');
    case 'website': {
      const subsection = path.split('/')[2];
      const media = grants?.['editorial-media']?.scope === 'all';
      if (subsection === 'media-library') return media;
      if (!subsection && media) return true;
      const grant = grants?.website;
      if (grant?.scope !== 'all') return false;
      const area = path.split('/')[2];
      if (!area) return true;
      if (area === 'editor') return grant.drafts === true;
      if (area === 'pages')
        return (
          grant.drafts === true &&
          (grant.pages === true || grant.navigation === true)
        );
      return (
        grant.drafts === true &&
        ['portfolio', 'services', 'stories'].includes(area) &&
        grant[area as 'portfolio' | 'services' | 'stories'] === true
      );
    }
    case 'media':
    case 'profit-loss':
      return grants?.[module]?.scope === 'all';
    case 'documents':
      return (
        ['assigned', 'all'].includes(grants?.documents?.scope ?? '') &&
        (path === '/documents' ||
          grants?.documents?.details === true ||
          grants?.documents?.download === true)
      );
    case 'dashboard':
    case 'clients':
    case 'calendar':
      return ['assigned', 'all'].includes(grants?.[module]?.scope ?? '');
    default:
      return false;
  }
}

export function customHome(grants: AccessGrants | undefined) {
  return (
    [
      '/dashboard',
      '/enquiries',
      '/estimates',
      '/bookings',
      '/calendar',
      '/assignments',
      '/delivery',
      '/team-members',
      '/payments',
      '/team-payments',
      '/expenses',
      '/profit-loss',
      '/clients',
      '/documents',
      '/website',
      '/media',
      '/activity-log',
    ].find((path) => hasNativeAccess(grants, path)) ?? '/settings'
  );
}

export const studioNavigationGroups = [
  { label: 'Overview', links: [['Dashboard', '/dashboard']] },
  {
    label: 'Website',
    links: [
      ['Website Management', '/website'],
      ['Website photos', '/media'],
    ],
  },
  {
    label: 'Clients & bookings',
    links: [
      ['Enquiries', '/enquiries'],
      ['Clients', '/clients'],
      ['Estimates', '/estimates'],
      ['Bookings', '/bookings'],
    ],
  },
  {
    label: 'Shoot work',
    links: [
      ['Calendar', '/calendar'],
      ['Work Assignments', '/assignments'],
      ['Editing & Delivery', '/delivery'],
      ['Team Members', '/team-members'],
    ],
  },
  {
    label: 'Accounts',
    links: [
      ['Payments', '/payments'],
      ['Document register', '/documents'],
      ['Team Payments', '/team-payments'],
      ['Expenses', '/expenses'],
      ['Profit & Loss', '/profit-loss'],
    ],
  },
  {
    label: 'Administration',
    links: [
      ['Team & Access', '/team'],
      ['Activity Log', '/activity-log'],
      ['Settings', '/settings'],
    ],
  },
];

export const builtInRoleNames: Record<string, string> = {
  owner: 'Owner',
  manager: 'Admin',
  editor: 'Team Member',
  'portfolio-editor': 'Portfolio Editor',
  custom: 'Custom Role',
};

export function studioNavigation(
  role: string,
  access?: AccessGrants,
  linked = true,
) {
  const groups = studioNavigationGroups;
  if (role === 'owner') return groups;
  const sections =
    role === 'custom'
      ? groups.map((group) => ({
          ...group,
          links: group.links.filter(([, path]) =>
            hasNativeAccess(access, path),
          ),
        }))
      : role === 'editor'
        ? [
            {
              label: 'Shoot work',
              links: [
                ...(linked ? [['My shoots', '/my-shoots']] : []),
                ['Editing & Delivery', '/delivery'],
              ],
            },
          ]
        : role === 'portfolio-editor'
          ? groups
              .filter((group) => group.label === 'Website')
              .map((group) => ({
                ...group,
                links: group.links.filter(([, path]) => path === '/media'),
              }))
          : groups
              .filter((group) => group.label !== 'Website')
              .map((group) => ({
                ...group,
                links: group.links.filter(
                  ([, path]) =>
                    !['/team-payments', '/activity-log', '/settings'].includes(
                      path,
                    ),
                ),
              }));
  return [
    ...sections.filter(({ links }) => links.length),
    { label: 'Account', links: [['Settings', '/settings']] },
  ];
}

export const scopeLabels: Record<AccessScope, string> = {
  none: 'No access',
  own: 'My records',
  assigned: 'Assigned work',
  all: 'All records',
};

export function nativeModulePath(key: string) {
  return '/' + (key === 'members' ? 'team-members' : key);
}
