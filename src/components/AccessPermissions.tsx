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
import { Select, Option } from './controls';
import AccessScopeSelector from './AccessScopeSelector';
import WorkspaceIcon, { iconForLabel } from './WorkspaceIcon';

type Module = AccessDirectory['inventory'][number];
const emptyGrant: AccessGrant = { scope: 'none', export: false };
const moduleGroups = [
  ['Overview', 'dashboard'],
  ['Website', 'media'],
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
const finance = [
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
function enabled(m: Module, g: AccessGrants) {
  const grant = g[m.key];
  if (!grant || grant.scope === 'none') return [];
  return [
    ...(m.actions ?? []).filter(
      (a) => grant[a.key] && !externalRequirement(m, a, g),
    ),
    ...(grant.export && exportLabel(m)
      ? [{ key: 'export' as const, label: exportLabel(m)! }]
      : []),
  ];
}
export function AccessChanges({
  inventory,
  before,
  after,
}: {
  inventory: Module[];
  before: AccessGrants;
  after: AccessGrants;
}) {
  const rows = inventory.flatMap((m) => {
    const from = before[m.key]?.scope ?? 'none',
      to = after[m.key]?.scope ?? 'none';
    const prev = enabled(m, before).map((a) => actionLabel(a.label)),
      next = enabled(m, after).map((a) => actionLabel(a.label));
    const added = next.filter((a) => !prev.includes(a)),
      removed = prev.filter((a) => !next.includes(a));
    if (from === to && !added.length && !removed.length) return [];
    return [
      <li key={m.key} className="border-t border-line py-2">
        <strong>{m.label}</strong> ·{' '}
        {from !== to && <>{scopeLabels[from]} → </>}
        {scopeLabels[to]}
        {added.length > 0 && <p>Added · {added.join(', ')}</p>}
        {removed.length > 0 && <p>Removed · {removed.join(', ')}</p>}
      </li>,
    ];
  });
  return rows.length ? (
    <details open={rows.length <= 4}>
      <summary>Permission changes ({rows.length})</summary>
      <ul className="text-sm">{rows}</ul>
    </details>
  ) : null;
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
  sourceFor?: (key: string, action?: AccessAction | 'export') => string;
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
    <div className="iam-summary">
      <section aria-label="Module access">
        <details>
          <summary>
            Accessible modules <b>{allowed.length}</b>
          </summary>
          {allowed.map((m) => {
            const grant = grants![m.key],
              actions = enabled(m, grants!);
            const blocked =
              m.actions?.filter(
                (a) => grant[a.key] && externalRequirement(m, a, grants!),
              ) ?? [];
            return (
              <details key={m.key} className="iam-sub">
                <summary>
                  {m.label} · {scopeLabels[grant.scope]}{' '}
                  <span className="text-muted">
                    ·{' '}
                    {actions.length
                      ? actions.length +
                        (actions.length === 1 ? ' action' : ' actions')
                      : 'View only'}
                  </span>
                </summary>
                <p>
                  {hasNativeAccess(grants, nativeModulePath(m.key))
                    ? 'View in Studio'
                    : 'View summaries'}{' '}
                  {sourceFor && '· ' + sourceFor(m.key)}
                </p>
                <ul>
                  {actions.map((a) => (
                    <li key={a.key} title={a.label}>
                      {actionLabel(a.label)}{' '}
                      <span className="text-muted">
                        {sourceFor && '· ' + sourceFor(m.key, a.key)}
                      </span>
                    </li>
                  ))}
                </ul>
                {blocked.map((a) => (
                  <p key={a.key}>
                    {actionLabel(a.label)} ·{' '}
                    {externalRequirement(m, a, grants!)}
                  </p>
                ))}
              </details>
            );
          })}
          <p className="py-2 text-muted">
            Personal settings are always available.
          </p>
        </details>
        <details>
          <summary>
            Restricted modules <b>{denied.length + 3}</b>
          </summary>
          <div className="flex flex-wrap gap-1 py-2">
            {[
              ...denied.map((m) => m.label),
              'Team & Access',
              'Backup & Recovery',
              'Owner security and business settings',
            ].map((name) => (
              <span className="iam-tag" key={name}>
                {name}
              </span>
            ))}
          </div>
        </details>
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
    <section aria-label="Sidebar preview" className="iam-summary">
      <details>
        <summary>Studio sidebar preview</summary>
        {sidebar.map(({ label, links }) => (
          <div key={label} className="py-2">
            <h4 className="eyebrow">{label}</h4>
            <ul className="mt-1 flex flex-wrap gap-1">
              {links.map(([title, path]) => (
                <li className="iam-tag" key={path}>
                  {title}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </details>
    </section>
  );
}

export function PermissionMatrix({
  embedded = false,
  direct = embedded,
  defaults = {},
  customized,
  restore,
  inventory,
  grants,
  change,
  reset,
}: {
  inventory: Module[];
  grants: AccessGrants;
  change: (grants: AccessGrants) => void;
  embedded?: boolean;
  direct?: boolean;
  defaults?: AccessGrants;
  customized?: string[];
  restore?: (key: string) => void;
  reset: () => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [preview, setPreview] = useState(false);
  const selected = inventory.filter(
    ({ key }) => grants[key] && grants[key].scope !== 'none',
  );
  const count = selected.reduce(
    (total, m) => total + 1 + enabled(m, grants).length,
    0,
  );
  function changed(key: string) {
    if (customized) return customized.includes(key);
    const a = grants[key] ?? emptyGrant,
      b = defaults[key] ?? emptyGrant;
    return (
      a.scope !== b.scope ||
      !!a.export !== !!b.export ||
      accessActions.some((k) => !!a[k] !== !!b[k])
    );
  }
  const matches = inventory.filter((m) => {
    const active = !!grants[m.key] && grants[m.key].scope !== 'none';
    return (
      [
        m.label,
        m.detail,
        ...(m.actions ?? []).flatMap((a) => [a.label, actionLabel(a.label)]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (filter === 'all' ||
        (filter === 'selected' && active) ||
        (filter === 'none' && !active) ||
        (filter === 'custom' && changed(m.key)) ||
        (filter === 'financial' && finance.includes(m.key)) ||
        (filter === 'sensitive' &&
          active &&
          (finance.includes(m.key) ||
            enabled(m, grants).some((a) => sensitiveAction(a.key)))))
    );
  });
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
          modules enabled
        </span>
        <span>
          {count} {count === 1 ? 'permission' : 'permissions'} selected
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {!embedded && (
          <>
            {' '}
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
          </>
        )}{' '}
        {!preview && (
          <details className="iam-bulk">
            <summary>Bulk actions</summary>
            <div className="flex flex-wrap gap-2 py-2">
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
                                    edit:
                                      selectedScopes.clients?.scope === 'all',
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
                {embedded ? 'Reset to role defaults' : 'Reset'}
              </Button>
            </div>
          </details>
        )}
      </div>
      {preview ? (
        <AccessPreview inventory={inventory} grants={grants} />
      ) : (
        <>
          <div className="iam-permission-tools">
            <Input
              aria-label="Search permissions"
              placeholder="Search modules or actions"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Select
              aria-label="Filter permissions"
              value={filter}
              onValueChange={setFilter}
            >
              <Option value="all">All modules</Option>
              <Option value="selected">Enabled</Option>
              <Option value="none">No access</Option>
              <Option value="custom">Customized</Option>
              <Option value="sensitive">Sensitive permissions</Option>
              <Option value="financial">Financial records</Option>
            </Select>
          </div>
          {!matches.length && <p role="status">No matching permissions.</p>}
          <div className={direct ? 'iam-groups' : 'stack'}>
            {groups.map(([title, ...keys]) => {
              const modules = matches.filter(({ key }) => keys.includes(key));
              if (!modules.length) return null;
              return (
                <section
                  key={title}
                  className="iam-module-group"
                  aria-label={title}
                >
                  <h3 className="eyebrow">{title}</h3>
                  <div className="iam-rows">
                    {modules.map((module) => (
                      <ModuleFields
                        key={module.key}
                        module={module}
                        custom={changed(module.key)}
                        individual={embedded}
                        direct={direct}
                        restore={() => {
                          if (restore) return restore(module.key);
                          const next = { ...grants };
                          if (defaults[module.key])
                            next[module.key] = defaults[module.key];
                          else delete next[module.key];
                          change(next);
                        }}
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
          </div>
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
  direct,
  custom,
  individual,
  restore,
  module,
  grant,
  grants,
  change,
}: {
  module: Module;
  custom: boolean;
  individual: boolean;
  direct: boolean;
  restore: () => void;
  grant: AccessGrant;
  grants: AccessGrants;
  change: (grant: AccessGrant) => void;
}) {
  const hintId = useId();
  const { scope } = grant;
  const label = exportLabel(module);
  const [open, toggle] = useState(false);
  const total = enabled(module, grants).length;
  const reasons = new Map<string, string[]>();
  const actions = module.actions?.map((action) => {
    const prerequisite = module.actions?.find(
      (a) =>
        a.key ===
        (personalWork(module, action.key, scope) ? 'details' : action.requires),
    );
    const reason = !allows(module, action, scope)
      ? 'Available for ' +
        (action.scopes ?? module.scopes).map((s) => scopeLabels[s]).join(' or ')
      : prerequisite && !grant[prerequisite.key]
        ? 'Requires ' + actionLabel(prerequisite.label)
        : externalRequirement(module, action, grants);
    if (reason)
      reasons.set(reason, [
        ...(reasons.get(reason) ?? []),
        actionLabel(action.label),
      ]);
    return { action, reason };
  });
  const heading = (
    <>
      {' '}
      <WorkspaceIcon
        className="size-4 shrink-0"
        name={iconForLabel(module.label) ?? 'shield'}
      />
      <span>
        {module.label}
        {(custom || individual) && (
          <small className={custom ? 'text-selected-ink' : 'text-muted'}>
            {custom ? 'Customized' : 'Inherited'}
          </small>
        )}
      </span>
      <span className="iam-count">
        {scope === 'none'
          ? '—'
          : total
            ? total + (total === 1 ? ' action' : ' actions')
            : 'View only'}
      </span>
    </>
  );
  const canAct = (module.actions?.length ?? 0) > 0 || !!label;
  return (
    <div
      className="iam-row"
      role="group"
      aria-label={module.label + ' permissions'}
    >
      <div className="iam-line">
        {direct ? (
          <div className="iam-module-title">{heading}</div>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => toggle(!open)}
            aria-label={'Actions for ' + module.label}
          >
            {heading} <span aria-hidden>{open ? '▴' : '▾'}</span>
          </button>
        )}
      </div>
      <AccessScopeSelector
        label={module.label + ' record scope'}
        scopes={module.scopes}
        value={scope}
        onChange={(scope) =>
          change({
            scope,
            export: scope !== 'none' && grant.export,
            ...selectedActions(module, scope, (key) => grant[key] === true),
          })
        }
      />
      {(direct ? custom || (scope !== 'none' && canAct) : open) && (
        <div className="iam-detail">
          {custom && (
            <Button
              type="button"
              aria-label={'Restore ' + module.label + ' defaults'}
              className={direct ? 'iam-link' : 'btn'}
              onClick={restore}
            >
              Restore defaults
            </Button>
          )}
          {scope === 'none' ? (
            direct ? null : (
              <p className="text-muted">
                Choose which records this person can see to enable actions.
              </p>
            )
          ) : (
            <>
              {!direct && <p className="text-muted">{module.detail}</p>}
              {canAct && (
                <Button
                  type="button"
                  className={direct ? 'iam-link' : 'justify-self-start'}
                  onClick={() =>
                    change({
                      scope,
                      export: !!label,
                      ...selectedActions(module, scope, (key) => {
                        const action = module.actions?.find(
                          (item) => item.key === key,
                        );
                        return (
                          !!action &&
                          !externalRequirement(module, action, grants)
                        );
                      }),
                    })
                  }
                >
                  {direct ? 'Select all actions' : 'Select all for this scope'}
                </Button>
              )}
              <div className="iam-checks">
                {label && (
                  <label className="iam-action">
                    <Checkbox
                      checked={grant.export}
                      onChange={(event) =>
                        change({ ...grant, export: event.target.checked })
                      }
                    />
                    <span>{label}</span>
                  </label>
                )}
                {actions?.map(({ action, reason: explanation }) => {
                  const descriptionId =
                    hintId + '-' + [...reasons.keys()].indexOf(explanation);
                  return (
                    <div key={action.key}>
                      <label className="iam-action">
                        <Checkbox
                          aria-describedby={
                            explanation ? descriptionId : undefined
                          }
                          checked={grant[action.key] === true}
                          disabled={!!explanation && !grant[action.key]}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            change({
                              ...grant,
                              ...selectedActions(module, scope, (key) =>
                                key === action.key
                                  ? checked
                                  : grant[key] === true,
                              ),
                            });
                          }}
                        />
                        <span title={action.label}>
                          {actionLabel(action.label)}
                          {direct && sensitiveAction(action.key) && (
                            <small className="iam-sensitive">Sensitive</small>
                          )}
                        </span>
                      </label>
                    </div>
                  );
                })}
              </div>
              {[...reasons].map(([reason, labels], i) => (
                <p
                  key={reason}
                  id={hintId + '-' + i}
                  className="text-xs text-muted"
                >
                  {reason} · {labels.join(', ')}
                </p>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
