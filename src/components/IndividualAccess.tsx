import {
  type AccessDefinition,
  type AccessDirectory,
  type AccessGrants,
  type AccessTemplate,
  scopeLabels,
} from '../data/accessRoles';
import { AccessPreview, PermissionMatrix } from './AccessPermissions';
import { Checkbox, Button } from './controls/Fields';

export type Personal = {
  templates: string[];
  baseId?: string;
  revision?: number;
  overrides: AccessGrants;
};
type Source = AccessTemplate | AccessDefinition;
export function initialPersonal(source: Source): Personal {
  if ('id' in source) return { templates: [source.id], overrides: {} };
  return {
    baseId: source._id,
    revision: source.revision,
    templates: source.personal?.templates ?? [],
    overrides: source.personal?.overrides ?? {},
  };
}

export function IndividualAccess({
  source,
  directory,
  value,
  change,
}: {
  source: Source;
  directory: AccessDirectory;
  value?: Personal;
  change: (next: Personal) => void;
}) {
  const saved = 'personal' in source ? source.personal : undefined;
  const personal = value ?? initialPersonal(source);
  const { templates, overrides } = personal;
  const base =
    'id' in source
      ? undefined
      : source.personal
        ? source.personal.base
        : source;
  const choices = directory.templates.filter(
    (t) =>
      t.id !== 'custom' &&
      !(
        'protected' in source &&
        source.protected &&
        !source.personal &&
        source.name === t.name
      ),
  );
  const roles = [
    ...(base ? [base] : []),
    ...templates.flatMap((id) => choices.filter((t) => t.id === id)),
  ];
  const inherited: AccessGrants = {};
  for (const role of roles)
    for (const [key, g] of Object.entries(role.grants)) {
      if (g.scope === 'none') continue;
      const old = inherited[key];
      if (!old) {
        inherited[key] = { ...g };
        continue;
      }
      const wider = old.scope === 'all' ? old : g;
      const other = wider === old ? g : old;
      const next = { ...wider };
      if (other.scope === wider.scope) {
        for (const [action, on] of Object.entries(other))
          if (on === true) Object.assign(next, { [action]: true });
      } else if (other.edit && ['assignments', 'delivery'].includes(key))
        next.edit = true;
      inherited[key] = next;
    }
  const grants = { ...inherited, ...overrides };
  const { inventory } = directory;
  const changes: string[] = [];
  const sensitive: string[] = [];
  for (const m of inventory) {
    const g = grants[m.key],
      prior = inherited[m.key];
    if (overrides[m.key]) {
      if (g.scope !== prior?.scope)
        changes.push(m.label + ' · ' + scopeLabels[g.scope]);
      for (const a of [
        ...(m.actions ?? []),
        { key: 'export' as const, label: 'Export' },
      ]) {
        if (
          Boolean(g[a.key]) !== Boolean(prior?.[a.key]) ||
          saved?.decisions?.[m.key]?.actions[a.key] === Boolean(g[a.key])
        )
          changes.push(
            (g[a.key] ? 'Added · ' : 'Restricted · ') +
              m.label +
              ' · ' +
              a.label,
          );
      }
    }
    if (!g || g.scope === 'none') continue;
    if (
      [
        'payments',
        'team-payments',
        'expenses',
        'profit-loss',
        'documents',
      ].includes(m.key)
    )
      sensitive.push(m.label + ' · ' + scopeLabels[g.scope]);
    if (g.export) sensitive.push(m.label + ' · Export');
    for (const a of m.actions ?? [])
      if (
        g[a.key] &&
        ['refund', 'approve', 'cancel', 'pay', 'manage'].includes(a.key)
      )
        sensitive.push(m.label + ' · ' + a.label);
  }
  return (
    <div className="stack min-w-0">
      <fieldset className="iam-preview-card stack">
        <legend className="font-semibold">Additional responsibilities</legend>
        <p className="text-sm">
          Assigned roles · {roles.map((r) => r.name).join(' + ')}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {choices
            .filter((t) => base || t.id !== templates[0])
            .map((t) => (
              <label key={t.id} className="iam-action">
                <Checkbox
                  checked={templates.includes(t.id)}
                  onChange={(e) =>
                    change({
                      ...personal,
                      templates: e.target.checked
                        ? [...templates, t.id]
                        : templates.filter((id) => id !== t.id),
                    })
                  }
                />
                {t.name}
              </label>
            ))}
        </div>
        <p className="text-sm text-muted">
          Only this person changes. Starting and submitting work always requires
          their own assignment. Another manager must review it. Members cannot
          approve or pay their own compensation.
        </p>
      </fieldset>
      <details className="iam-preview-card">
        <summary className="cursor-pointer font-semibold">
          Customize individual permissions
        </summary>
        <p className="my-2 text-sm">
          {saved?.base && !saved.liveId
            ? 'Earlier personal copy. Shared changes do not apply. Select the shared role again and review all restrictions before switching.'
            : base
              ? 'Shared role updates apply automatically. Individual restrictions take priority.'
              : 'Responsibilities use built-in templates.'}{' '}
          Reset restores role defaults for this person.
        </p>
        <PermissionMatrix
          inventory={inventory}
          grants={grants}
          reset={() => change({ ...personal, overrides: {} })}
          change={(next) => {
            const edits = { ...overrides };
            for (const { key } of inventory) {
              if (next[key] === grants[key]) continue;
              edits[key] = next[key] ?? { scope: 'none', export: false };
            }
            change({ ...personal, overrides: edits });
          }}
        />
      </details>
      <details open className="iam-preview-card">
        <summary className="cursor-pointer font-semibold">
          Review effective access
        </summary>
        <div className="stack mt-3 text-sm">
          <p>
            <strong>Individual additions & restrictions</strong> ·{' '}
            {changes.join(' • ') || 'None'}
          </p>
          <details>
            <summary className="cursor-pointer font-semibold">
              Sensitive permissions ({sensitive.length})
            </summary>
            <ul className="grid gap-1 sm:grid-cols-2">
              {sensitive.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </details>
          {Object.keys(overrides).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {inventory
                .filter((m) => overrides[m.key])
                .map((m) => (
                  <Button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      const edits = { ...overrides };
                      delete edits[m.key];
                      change({ ...personal, overrides: edits });
                    }}
                  >
                    Restore {m.label} defaults
                  </Button>
                ))}
            </div>
          )}
          <AccessPreview
            grants={grants}
            inventory={inventory}
            sourceFor={(key, action) =>
              overrides[key] &&
              (action
                ? Boolean(grants[key][action]) !==
                    Boolean(inherited[key]?.[action]) ||
                  saved?.decisions?.[key]?.actions[action]
                : grants[key].scope !== inherited[key]?.scope ||
                  saved?.decisions?.[key]?.fixedScope)
                ? 'Individual choice'
                : roles
                    .filter((r) => {
                      const g = r.grants[key];
                      return (
                        g &&
                        (g.scope === grants[key].scope ||
                          (action === 'edit' &&
                            ['assignments', 'delivery'].includes(key))) &&
                        (!action || g[action])
                      );
                    })
                    .map((r) => r.name)
                    .join(' + ')
            }
          />
        </div>
      </details>
    </div>
  );
}
