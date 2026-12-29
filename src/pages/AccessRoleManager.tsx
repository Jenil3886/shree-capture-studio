import { useState, type FormEvent } from 'react';
import {
  Button,
  Checkbox,
  Input,
  Textarea,
} from '../components/controls/Fields';
import PasswordConfirmation from '../components/PasswordConfirmation';
import { Dialog, DialogActions, Field, Panel } from '../components/ui';
import { studioRequest } from '../data/api';
import {
  hasNativeAccess,
  useAccessDirectory,
  type AccessDefinition,
  type AccessDirectory,
  accessActions,
  type AccessGrants,
  type AccessScope,
} from '../data/accessRoles';

const labels: Record<AccessScope, string> = {
  none: 'No access',
  own: 'Own records',
  assigned: 'Assigned projects and work',
  all: 'All authorized records',
};
type PermissionModule = AccessDirectory['inventory'][number];
function actionAllowed(
  module: PermissionModule,
  scope: AccessScope,
  action: NonNullable<PermissionModule['actions']>[number],
) {
  return (action.scopes ?? [module.scopes[0]]).includes(scope);
}

const groups = [
  { title: 'Workspace', keys: ['dashboard', 'media'] },
  {
    title: 'Clients & bookings',
    keys: ['enquiries', 'clients', 'estimates', 'bookings'],
  },
  {
    title: 'Shoot work',
    keys: ['calendar', 'assignments', 'delivery', 'members'],
  },
  {
    title: 'Accounts',
    keys: ['payments', 'documents', 'team-payments', 'expenses', 'profit-loss'],
  },
  { title: 'Administration', keys: ['activity-log'] },
];
const builtInNames: Record<string, string> = {
  owner: 'Owner',
  manager: 'Admin',
  editor: 'Team Member',
  'portfolio-editor': 'Portfolio Editor',
};

type Draft = Pick<
  AccessDefinition,
  'name' | 'description' | 'kind' | 'grants'
> &
  Partial<Pick<AccessDefinition, '_id' | 'revision'>>;
const empty = (kind: Draft['kind']): Draft => ({
  kind,
  name: '',
  description: '',
  grants: {},
});

export function AssignAccessRole({
  email,
  current,
  done,
}: {
  email: string;
  current?: string;
  done: () => void;
}) {
  const directory = useAccessDirectory(true);
  const [selection, select] = useState(current ?? '');
  const [confirm, setConfirm] = useState(false);
  const roles =
    directory.data?.roles.filter(
      (role) => role.kind === 'role' && !role.archived,
    ) ?? [];
  return (
    <div className="stack">
      <Field label="Custom access role">
        <select
          className="input"
          value={selection}
          onChange={(event) => select(event.target.value)}
        >
          <option value="">
            {current ? 'Restore built-in Team Member access' : 'Choose a role'}
          </option>
          {roles.map((role) => (
            <option key={role._id} value={role._id}>
              {role.name}
            </option>
          ))}
        </select>
      </Field>
      {directory.error && <p role="alert">{directory.error}</p>}
      <Button
        type="button"
        className="btn"
        disabled={directory.loading || selection === (current ?? '')}
        onClick={() => setConfirm(true)}
      >
        Change access role
      </Button>
      {confirm && (
        <PasswordConfirmation
          title="Change access role and sign out this account"
          onClose={() => setConfirm(false)}
          onConfirm={async (currentPassword) => {
            await studioRequest(
              'team/access-roles/assign/' + encodeURIComponent(email),
              { currentPassword, roleId: selection || null },
            );
            done();
          }}
        />
      )}
    </div>
  );
}

export default function AccessRoleManager({ kind }: { kind: Draft['kind'] }) {
  const directory = useAccessDirectory(true);
  const [draft, setDraft] = useState<Draft>();
  const [initial, setInitial] = useState<Draft>();
  const [query, setQuery] = useState('');
  const [permissionFilter, setPermissionFilter] = useState('all');
  const [confirmation, setConfirmation] = useState<{
    title: string;
    run: (password: string) => Promise<void>;
  }>();
  const inventory = directory.data?.inventory ?? [];
  const definitions =
    directory.data?.roles.filter((entry) => entry.kind === kind) ?? [];
  const presets =
    directory.data?.roles.filter(
      (entry) => entry.kind === 'preset' && !entry.archived,
    ) ?? [];
  const title = kind === 'role' ? 'Roles' : 'Permission presets';
  function open(item: Draft) {
    setQuery('');
    setPermissionFilter('all');
    setInitial(item);
    setDraft(item);
  }
  function update(grants: AccessGrants) {
    setDraft((current) => current && { ...current, grants });
  }
  const selectedCount = Object.values(draft?.grants ?? {}).reduce(
    (total, grant) =>
      total +
      (grant.scope === 'none'
        ? 0
        : 1 +
          Number(grant.export) +
          accessActions.filter((key) => grant[key] === true).length),
    0,
  );
  const term = query.trim().toLowerCase();
  const matches = inventory.filter(
    (module) =>
      [
        module.label,
        module.detail,
        ...(module.actions ?? []).map((action) => action.label),
      ]
        .join(' ')
        .toLowerCase()
        .includes(term) &&
      (permissionFilter !== 'selected' ||
        (draft?.grants[module.key]?.scope ?? 'none') !== 'none') &&
      (permissionFilter !== 'financial' ||
        ['expenses', 'payments', 'team-payments', 'profit-loss'].includes(
          module.key,
        )),
  );
  const grouped = groups.map(({ title, keys }) => ({
    title,
    modules: matches.filter((module) => keys.includes(module.key)),
  }));
  const otherModules = matches.filter(
    (module) => !groups.some(({ keys }) => keys.includes(module.key)),
  );
  if (otherModules.length)
    grouped.push({ title: 'Other modules', modules: otherModules });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    setConfirmation({
      title:
        draft._id && draft.kind === 'role'
          ? 'Save role and sign out its members'
          : 'Save access definition',
      run: async (currentPassword) => {
        const { _id, ...definition } = draft;
        await studioRequest(
          'team/access-roles/' + (_id || 'new'),
          { ...definition, currentPassword },
          undefined,
          'PUT',
        );
        setDraft(undefined);
        directory.reload();
      },
    });
  }
  return (
    <Panel title={title}>
      {directory.loading && <p role="status">Loading access definitions…</p>}
      {directory.error && <p role="alert">{directory.error}</p>}
      {kind === 'role' && (
        <details className="border-b border-line pb-3">
          <summary>Protected built-in roles</summary>
          <ul>
            {directory.data?.builtIns.map(({ id, permissions }) => (
              <li key={id}>
                <strong>{builtInNames[id] ?? id}</strong>
                {' · '}
                {permissions.includes('*')
                  ? 'Full Owner access'
                  : permissions.join(', ')}
              </li>
            ))}
          </ul>
        </details>
      )}
      <Button
        type="button"
        className="btn primary"
        onClick={() => open(empty(kind))}
      >
        New {kind}
      </Button>
      <ul className="divide-y divide-line">
        {definitions.map((role) => {
          const definition = {
            name: role.name,
            description: role.description,
            kind: role.kind,
            grants: role.grants,
          };
          return (
            <li
              key={role._id}
              className="flex flex-wrap justify-between gap-3 py-3"
            >
              <div className="min-w-0 break-words">
                <strong>{role.name}</strong>
                <p>{role.description}</p>
                <p className="text-sm text-muted">
                  {role.archived
                    ? 'Archived'
                    : kind === 'role'
                      ? role.assigned + ' assigned accounts'
                      : 'Reusable permission set'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!role.archived && (
                  <Button
                    type="button"
                    onClick={() =>
                      open({
                        ...definition,
                        _id: role._id,
                        revision: role.revision,
                      })
                    }
                  >
                    Edit
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={() =>
                    open({
                      ...definition,
                      name: ('Copy of ' + role.name).slice(0, 80),
                    })
                  }
                >
                  Duplicate
                </Button>
                {!role.archived && (
                  <Button
                    type="button"
                    disabled={role.assigned > 0}
                    onClick={() =>
                      setConfirmation({
                        title: 'Archive ' + role.name,
                        run: async (currentPassword) => {
                          await studioRequest(
                            'team/access-roles/' + role._id + '/archive',
                            { currentPassword, revision: role.revision },
                          );
                          directory.reload();
                        },
                      })
                    }
                  >
                    Archive
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {draft && (
        <Dialog
          size="workspace"
          title={draft._id ? 'Edit ' + kind : 'New ' + kind}
          dirty={JSON.stringify(draft) !== JSON.stringify(initial)}
          onClose={() => setDraft(undefined)}
        >
          <form className="stack" onSubmit={submit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <Input
                  required
                  maxLength={80}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </Field>
              <Field label="Description">
                <Textarea
                  maxLength={300}
                  value={draft.description}
                  onChange={(e) =>
                    setDraft({ ...draft, description: e.target.value })
                  }
                />
              </Field>
            </div>
            {presets.length > 0 && (
              <Field label="Apply preset">
                <select
                  className="input"
                  value=""
                  onChange={(event) => {
                    const preset = presets.find(
                      (item) => item._id === event.target.value,
                    );
                    if (preset) update(preset.grants);
                  }}
                >
                  <option value="">Choose a preset</option>
                  {presets.map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() =>
                  update(
                    Object.fromEntries(
                      inventory.map((module) => {
                        const current = draft.grants[module.key]?.scope;
                        const scope =
                          current && current !== 'none'
                            ? current
                            : module.scopes[0];
                        return [
                          module.key,
                          {
                            scope,
                            export:
                              module.summaryExport !== false ||
                              module.nativeExport === true,
                            ...Object.fromEntries(
                              (module.actions ?? [])
                                .filter((action) =>
                                  actionAllowed(module, scope, action),
                                )
                                .map((action) => [action.key, true]),
                            ),
                          },
                        ];
                      }),
                    ),
                  )
                }
              >
                Select all modules
              </Button>
              <Button type="button" onClick={() => update({})}>
                Clear all
              </Button>
              <Button
                type="button"
                onClick={() => {
                  if (initial) setDraft(initial);
                }}
              >
                Reset
              </Button>
              <p className="self-center text-sm text-muted" role="status">
                {selectedCount}{' '}
                {selectedCount === 1 ? 'permission' : 'permissions'} selected
              </p>
            </div>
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
                  value={permissionFilter}
                  onChange={(event) => setPermissionFilter(event.target.value)}
                >
                  <option value="all">All permissions</option>
                  <option value="selected">Selected modules</option>
                  <option value="financial">Financial records</option>
                </select>
              </Field>
            </div>
            {!matches.length && <p role="status">No matching permissions.</p>}
            {grouped
              .filter(({ modules }) => modules.length)
              .map(({ title: section, modules }) => (
                <section
                  key={section}
                  className="grid gap-3"
                  aria-label={section}
                >
                  <h3 className="text-sm font-semibold text-muted">
                    {section}
                  </h3>
                  <div className="grid items-start gap-3 md:grid-cols-2">
                    {modules.map((module) => {
                      const current = draft.grants[module.key] ?? {
                        scope: 'none',
                        export: false,
                      };
                      const set = (grant: AccessGrants[string]) =>
                        update({ ...draft.grants, [module.key]: grant });
                      return (
                        <fieldset
                          key={module.key}
                          className="grid gap-2 rounded-md border border-line p-3"
                        >
                          <legend className="px-1 font-semibold">
                            {module.label}
                          </legend>
                          <p className="text-sm text-muted">{module.detail}</p>
                          {current.scope !== 'none' && (
                            <p className="text-xs text-muted">
                              {hasNativeAccess(
                                draft.grants,
                                '/' +
                                  (module.key === 'members'
                                    ? 'team-members'
                                    : module.key),
                              )
                                ? 'Available in the Studio module'
                                : 'Native module access requires its view permission'}
                            </p>
                          )}
                          <label className="flex items-center gap-2">
                            <Checkbox
                              checked={current.scope !== 'none'}
                              onChange={(e) =>
                                set({
                                  scope: e.target.checked
                                    ? module.scopes[0]
                                    : 'none',
                                  export: false,
                                })
                              }
                            />
                            View
                          </label>
                          <Field label={module.label + ' record scope'}>
                            <select
                              className="input"
                              value={current.scope}
                              onChange={(e) => {
                                const scope =
                                  (
                                    ['none', ...module.scopes] as AccessScope[]
                                  ).find((value) => value === e.target.value) ??
                                  'none';
                                set({
                                  scope,
                                  export: scope !== 'none' && current.export,
                                  ...Object.fromEntries(
                                    (module.actions ?? [])
                                      .filter(
                                        (action) =>
                                          current[action.key] &&
                                          actionAllowed(module, scope, action),
                                      )
                                      .map((action) => [action.key, true]),
                                  ),
                                });
                              }}
                            >
                              <option value="none">{labels.none}</option>
                              {module.scopes.map((scope) => (
                                <option key={scope} value={scope}>
                                  {labels[scope]}
                                </option>
                              ))}
                            </select>
                          </Field>
                          {(module.summaryExport !== false ||
                            module.nativeExport) && (
                            <label className="flex items-center gap-2">
                              <Checkbox
                                disabled={current.scope === 'none'}
                                checked={current.export}
                                onChange={(e) =>
                                  set({ ...current, export: e.target.checked })
                                }
                              />
                              {module.nativeExport
                                ? 'Export the financial report'
                                : 'Export authorized summaries'}
                            </label>
                          )}
                          {module.actions?.map((action) => (
                            <label
                              key={action.key}
                              className="flex items-center gap-2"
                            >
                              <Checkbox
                                disabled={
                                  !actionAllowed(
                                    module,
                                    current.scope,
                                    action,
                                  ) ||
                                  (!!action.requires &&
                                    current[action.requires] !== true)
                                }
                                checked={current[action.key] === true}
                                onChange={(e) => {
                                  const enabled = e.target.checked;
                                  const dependent = enabled
                                    ? []
                                    : (module.actions ?? [])
                                        .filter(
                                          (item) =>
                                            item.requires === action.key,
                                        )
                                        .map((item) => [item.key, false]);
                                  set({
                                    ...current,
                                    [action.key]: enabled,
                                    ...Object.fromEntries(dependent),
                                  });
                                }}
                              />
                              {action.label}
                            </label>
                          ))}
                        </fieldset>
                      );
                    })}
                  </div>
                </section>
              ))}
            <DialogActions>
              <Button
                type="submit"
                className="btn primary"
                disabled={directory.loading || !!directory.error}
              >
                Save {kind}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {confirmation && (
        <PasswordConfirmation
          title={confirmation.title}
          onClose={() => setConfirmation(undefined)}
          onConfirm={confirmation.run}
        />
      )}
    </Panel>
  );
}
