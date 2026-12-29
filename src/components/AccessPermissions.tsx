import './accessPermissions.css';
import { useId, useState } from 'react';
import {
  accessActions,
  hasNativeAccess,
  nativeModulePath,
  scopeLabels,
  studioNavigation,
  type AccessAction,
  type AccessDirectory,
  type AccessGrant,
  type AccessGrants,
  type AccessScope,
} from '../data/accessRoles';
import { Button, Checkbox, Input } from './controls/Fields';
import { Field } from './ui';

type Module = AccessDirectory['inventory'][number];
const emptyGrant: AccessGrant = { scope: 'none', export: false };
const moduleGroups = [
  ['Workspace', 'dashboard', 'media'],
  ['Clients & bookings', 'enquiries', 'clients', 'estimates', 'bookings'],
  ['Shoot work', 'calendar', 'assignments', 'delivery', 'members'],
  [
    'Accounts',
    'payments',
    'documents',
    'team-payments',
    'expenses',
    'profit-loss',
  ],
  ['Administration', 'activity-log'],
];

function personalWork(module: Module, key: AccessAction, scope: AccessScope) {
  return (
    scope === 'all' &&
    key === 'edit' &&
    ['assignments', 'delivery'].includes(module.key)
  );
}
function allows(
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

function selectedActions(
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

function externalRequirement(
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

function exportLabel(module: Module) {
  if (module.nativeExport) return 'Export the financial report';
  if (module.summaryExport !== false) return 'Export authorized summaries';
}

export function AccessPreview({
  inventory,
  grants,
  role = 'custom',
  sourceFor,
}: {
  inventory: Module[];
  grants?: AccessGrants;
  role?: string;
  sourceFor?: (key: string, action?: AccessAction) => string;
}) {
  const sidebar = studioNavigation(role, grants);
  if (role !== 'custom') {
    const legacyDetails: Record<string, string> = {
      owner:
        'Full Studio administration, business operations, security and recovery.',
      manager:
        'Legacy Admin access includes studio operations, finance and delegated Team Member invitations. Use a role template for module-specific permissions.',
      editor:
        'View assigned shoots, view and submit assigned editing tasks, and manage personal settings.',
      'portfolio-editor':
        'View and publish website photo placements, open the connected portfolio editor, and manage personal settings.',
    };
    return (
      <div className="stack">
        <p>
          <strong>
            {
              (
                {
                  owner: 'Owner',
                  editor: 'Team Member',
                  manager: 'Admin',
                  'portfolio-editor': 'Portfolio Editor',
                } as Record<string, string>
              )[role]
            }
          </strong>{' '}
          · Built-in permissions
        </p>
        <p>{legacyDetails[role]}</p>
        <p className="text-sm text-muted">Individual changes · None</p>
        {role !== 'owner' && (
          <p className="text-sm text-muted">
            No access ·{' '}
            {[
              ...inventory
                .filter(
                  (m) =>
                    !sidebar.some((group) =>
                      group.links.some(
                        ([, path]) => path === nativeModulePath(m.key),
                      ),
                    ) && !(role === 'editor' && m.key === 'assignments'),
                )
                .map((m) => m.label),
              ...(role !== 'manager' ? ['Team & Access'] : []),
              'Owner security and recovery',
            ].join(', ')}
          </p>
        )}
        <SidebarPreview sidebar={sidebar} />
      </div>
    );
  }

  const allowed = inventory.filter(
    ({ key }) => grants?.[key] && grants[key].scope !== 'none',
  );
  const denied = inventory.filter(
    ({ key }) => !grants?.[key] || grants[key].scope === 'none',
  );
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[2fr_1fr]">
      <section
        className="iam-preview-card iam-preview-scroll stack"
        aria-label="Module access"
        tabIndex={0}
      >
        <h3>Effective module access</h3>
        {allowed.map((module) => {
          const grant = grants![module.key];
          const actions =
            module.actions
              ?.filter(
                (action) =>
                  grant[action.key] === true &&
                  !externalRequirement(module, action, grants ?? {}),
              )
              .map(({ label, key }) =>
                sourceFor
                  ? label + ' (' + sourceFor(module.key, key) + ')'
                  : label,
              ) ?? [];
          const summary = [
            hasNativeAccess(grants, nativeModulePath(module.key))
              ? 'View in Studio'
              : 'View authorized summaries',
            ...actions,
            ...(grant.export && exportLabel(module)
              ? [exportLabel(module)]
              : []),
          ];
          const unavailable =
            module.actions?.filter(
              (action) =>
                grant[action.key] &&
                externalRequirement(module, action, grants ?? {}),
            ) ?? [];
          return (
            <div key={module.key} className="border-b border-line pb-2">
              <strong>{module.label}</strong>
              <p className="text-sm text-muted">
                {scopeLabels[grant.scope]}
                {sourceFor && ' · ' + sourceFor(module.key)}
              </p>
              <p className="text-sm">{summary.join(' · ')}</p>
              {unavailable.map((action) => (
                <p key={action.key} className="text-sm text-muted">
                  {action.label} ·{' '}
                  {externalRequirement(module, action, grants ?? {})}
                </p>
              ))}
            </div>
          );
        })}
        <p className="text-sm">
          <strong>Personal Settings</strong> · Own account profile, appearance
          and password
        </p>
        <p className="text-sm text-muted">
          <strong>No access</strong> ·{' '}
          {[
            ...denied.map(({ label }) => label),
            'Team & Access',
            'Backup & Recovery',
            'Owner security and business settings',
          ].join(', ')}
        </p>
      </section>
      <SidebarPreview sidebar={sidebar} />
    </div>
  );
}

function SidebarPreview({
  sidebar,
}: {
  sidebar: ReturnType<typeof studioNavigation>;
}) {
  return (
    <section
      className="iam-preview-card stack"
      aria-label="Sidebar preview"
      tabIndex={0}
    >
      <h3>Studio sidebar preview</h3>
      {sidebar.map(({ label, links }) => (
        <div key={label}>
          <h4 className="eyebrow">{label}</h4>
          <ul className="mt-1 grid gap-1 text-sm">
            {links.map(([title, path]) => (
              <li key={path}>{title}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export function PermissionMatrix({
  inventory,
  grants,
  change,
  reset,
}: {
  inventory: Module[];
  grants: AccessGrants;
  change: (grants: AccessGrants) => void;
  reset: () => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [preview, setPreview] = useState(false);
  const selected = inventory.filter(
    ({ key }) => grants[key] && grants[key].scope !== 'none',
  );
  const count = selected.reduce(
    (total, { key }) =>
      total +
      1 +
      Number(grants[key].export) +
      accessActions.filter((action) => grants[key][action]).length,
    0,
  );
  const matches = inventory.filter(
    ({ key, label, detail, actions }) =>
      [label, detail, ...(actions ?? []).map((action) => action.label)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (filter === 'all' ||
        (filter === 'selected'
          ? selected.some((module) => module.key === key)
          : moduleGroups[3].includes(key))),
  );
  const known = moduleGroups.flatMap(([, ...keys]) => keys);
  const groups = [
    ...moduleGroups,
    [
      'Other modules',
      ...inventory
        .filter(({ key }) => !known.includes(key))
        .map(({ key }) => key),
    ],
  ];
  return (
    <div className="stack">
      <div className="iam-permission-stats" role="status">
        <span>
          <strong>
            {selected.length} / {inventory.length}
          </strong>{' '}
          configurable modules
        </span>
        <span>
          {count} {count === 1 ? 'permission' : 'permissions'} selected
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          aria-pressed={!preview}
          onClick={() => setPreview(false)}
        >
          Configure permissions
        </Button>
        <Button
          type="button"
          aria-pressed={preview}
          onClick={() => setPreview(true)}
        >
          Preview access
        </Button>
        {!preview && (
          <>
            <Button
              type="button"
              onClick={() => {
                const selectedScopes: AccessGrants = Object.fromEntries(
                  inventory.map((module) => [
                    module.key,
                    {
                      scope:
                        grants[module.key]?.scope &&
                        grants[module.key].scope !== 'none'
                          ? grants[module.key].scope
                          : module.scopes[0],
                      export: !!exportLabel(module),
                    },
                  ]),
                );
                change(
                  Object.fromEntries(
                    inventory.map((module) => {
                      const { scope, export: canExport } =
                        selectedScopes[module.key];
                      return [
                        module.key,
                        {
                          scope,
                          export: canExport,
                          ...selectedActions(module, scope, (key) => {
                            const action = module.actions?.find(
                              (item) => item.key === key,
                            );
                            return (
                              key !== 'refund' &&
                              !!action &&
                              !externalRequirement(module, action, {
                                ...selectedScopes,
                                clients: {
                                  ...selectedScopes.clients,
                                  edit: selectedScopes.clients?.scope === 'all',
                                },
                              })
                            );
                          }),
                        },
                      ];
                    }),
                  ),
                );
              }}
            >
              Select all modules
            </Button>
            <Button type="button" onClick={() => change({})}>
              Clear all
            </Button>
            <Button type="button" onClick={reset}>
              Reset
            </Button>
          </>
        )}
      </div>
      {preview ? (
        <AccessPreview inventory={inventory} grants={grants} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Search permissions">
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </Field>
            <Field label="Filter permissions">
              <select
                className="input"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="all">All modules</option>
                <option value="selected">Selected modules</option>
                <option value="financial">Financial records</option>
              </select>
            </Field>
          </div>
          {!matches.length && <p role="status">No matching permissions.</p>}
          {groups.map(([title, ...keys]) => {
            const modules = matches.filter(({ key }) => keys.includes(key));
            if (!modules.length) return null;
            return (
              <section
                key={title}
                className="iam-module-group grid gap-3"
                aria-label={title}
              >
                <h3 className="eyebrow">{title}</h3>
                <div className="grid items-start gap-3 lg:grid-cols-2">
                  {modules.map((module) => (
                    <ModuleFields
                      key={module.key}
                      module={module}
                      grants={grants}
                      grant={grants[module.key] ?? emptyGrant}
                      change={(grant) =>
                        change({ ...grants, [module.key]: grant })
                      }
                    />
                  ))}
                </div>
              </section>
            );
          })}
          <p className="text-sm text-muted">
            Personal Settings are available to all members. Team &amp; Access,
            security settings and Backup &amp; Recovery require Owner access.
          </p>
        </>
      )}
    </div>
  );
}

function ModuleFields({
  module,
  grant,
  grants,
  change,
}: {
  module: Module;
  grant: AccessGrant;
  grants: AccessGrants;
  change: (grant: AccessGrant) => void;
}) {
  const hintId = useId();
  const { scope } = grant;
  const label = exportLabel(module);
  return (
    <fieldset className="iam-preview-card grid gap-2">
      <legend className="px-1 font-semibold">{module.label}</legend>
      <p className="text-sm text-muted">{module.detail}</p>
      <Field label={module.label + ' record scope'}>
        <select
          className="input"
          value={scope}
          onChange={(event) => {
            const scope =
              (['none', ...module.scopes] as AccessScope[]).find(
                (value) => value === event.target.value,
              ) ?? 'none';
            change({
              scope,
              export: scope !== 'none' && grant.export,
              ...selectedActions(module, scope, (key) => grant[key] === true),
            });
          }}
        >
          {(['none', ...module.scopes] as const).map((value) => (
            <option key={value} value={value}>
              {scopeLabels[value]}
            </option>
          ))}
        </select>
      </Field>
      {((module.actions?.length ?? 0) > 0 || label) && (
        <Button
          type="button"
          className="justify-self-start"
          disabled={scope === 'none'}
          onClick={() =>
            change({
              scope,
              export: !!label,
              ...selectedActions(module, scope, (key) => {
                const action = module.actions?.find((item) => item.key === key);
                return !!action && !externalRequirement(module, action, grants);
              }),
            })
          }
        >
          Select all for this scope
        </Button>
      )}
      {label && (
        <label className="iam-action">
          <Checkbox
            disabled={scope === 'none'}
            checked={grant.export}
            onChange={(event) =>
              change({ ...grant, export: event.target.checked })
            }
          />
          <span>{label}</span>
        </label>
      )}
      {module.actions?.map((action) => {
        const prerequisite = module.actions?.find(
          ({ key }) =>
            key ===
            (personalWork(module, action.key, scope)
              ? 'details'
              : action.requires),
        );
        const explanation =
          scope === 'none'
            ? 'Choose a record scope.'
            : !allows(module, action, scope)
              ? 'Available for ' +
                (action.scopes ?? module.scopes)
                  .map((value) => scopeLabels[value])
                  .join(' or ') +
                '.'
              : prerequisite && !grant[prerequisite.key]
                ? 'Requires ' + prerequisite.label + '.'
                : externalRequirement(module, action, grants);
        const descriptionId = hintId + '-' + action.key;
        return (
          <div key={action.key}>
            <label className="iam-action">
              <Checkbox
                aria-describedby={explanation ? descriptionId : undefined}
                checked={grant[action.key] === true}
                disabled={!!explanation && !grant[action.key]}
                onChange={(event) => {
                  const checked = event.target.checked;
                  change({
                    ...grant,
                    ...selectedActions(module, scope, (key) =>
                      key === action.key ? checked : grant[key] === true,
                    ),
                  });
                }}
              />
              <span>{action.label}</span>
            </label>
            {explanation && (
              <p id={descriptionId} className="ml-6 text-xs text-muted">
                {explanation}
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
