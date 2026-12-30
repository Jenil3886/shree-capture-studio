import './accessPermissions.css';
import { useId, useState } from 'react';
import { accessActions, scopeLabels, type AccessDirectory, type AccessGrant, type AccessGrants } from '../accessRoles';
import { Button, Checkbox, Input } from '../../../components/ui/controls/Fields';
import { Select, Option } from '../../../components/ui/controls';
import AccessScopeSelector from './AccessScopeSelector';
import WorkspaceIcon, { iconForLabel } from '../../../components/ui/WorkspaceIcon';
import { enabled, AccessPreview } from './AccessPreview';
import { actionLabel, finance, sensitiveAction, exportLabel, selectedActions, externalRequirement, personalWork, allows } from './accessActions';

export type Module = AccessDirectory['inventory'][number];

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

export { AccessChanges, AccessPreview } from './AccessPreview';

export { actionLabel, sensitiveAction } from './accessActions';
