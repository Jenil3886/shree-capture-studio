import { hasNativeAccess, nativeModulePath, scopeLabels, studioNavigation, type AccessAction, type AccessGrants } from '../accessRoles';
import { type Module } from './AccessPermissions';
import { externalRequirement, exportLabel, actionLabel } from './accessActions';

export function enabled(m: Module, g: AccessGrants) {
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
