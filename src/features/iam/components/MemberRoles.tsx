import { useState } from 'react';
import { Popup } from '../../../components/ui/controls/Popup';
import {
  builtInRoleNames,
  type AccessDirectory,
  type AccessTemplate,
} from '../accessRoles';
import {
  compose,
  IndividualAccess,
  initialPersonal,
  type Personal,
} from './IndividualAccess';
import {
  AccessChanges,
  AccessPreview,
  PermissionMatrix,
} from './AccessPermissions';
import { Button, Checkbox, Input } from '../../../components/ui/controls/Fields';
import { Field } from '../../../components/ui/ui';

export type Plan = { templates: string[]; roleId?: string };
export type Choice = Personal & {
  legacy?: string;
  draft?: Omit<AccessTemplate, 'id'>;
};
export const blank: Choice = { templates: [], overrides: {} };

export function existing(
  d: AccessDirectory,
  account?: { role: string; accessRoleId?: string },
  plan?: Plan,
): Choice {
  if (account && account.role !== 'custom')
    return { ...blank, legacy: account.role };
  const id = account ? account.accessRoleId : plan?.roleId;
  const role = d.roles.find((r) => r._id === id);
  if (!account)
    return {
      ...blank,
      templates: plan?.templates ?? [],
      baseId: id,
      revision: role?.revision,
    };
  if (!role) return { ...blank, baseId: id ?? 'missing' };
  const template =
    role.protected &&
    !role.personal &&
    d.templates?.find((t) => t.name === role.name);
  return initialPersonal(template || role);
}
function base(d: AccessDirectory, c: Choice) {
  return d.roles.find((r) => r._id === c.baseId);
}
export function valid(d: AccessDirectory | undefined, c: Choice) {
  if (!d) return false;
  if (c.legacy) return true;
  if (c.draft) return !!c.draft.name.trim();
  const role = base(d, c);
  if (c.baseId && (!role || role.archived || role.revision !== c.revision))
    return false;
  return (
    !!(c.templates.length || (role?.personal ? role.personal.base : role)) &&
    c.templates.every((id) => d.templates?.some((t) => t.id === id))
  );
}
export function plan(c: Choice): Plan {
  return { templates: c.templates, roleId: c.baseId };
}
export function selection(c: Choice, d: AccessDirectory, assign = false) {
  if (c.legacy) return assign ? { roleId: null } : { role: c.legacy };
  if (c.draft) return { roleDraft: c.draft };
  if (!Object.keys(c.overrides).length) {
    if (!c.baseId && c.templates.length === 1)
      return { templateId: c.templates[0] };
    if (c.baseId && !c.templates.length && !base(d, c)?.personal)
      return assign
        ? { roleId: c.baseId, roleRevision: c.revision }
        : { accessRoleId: c.baseId, accessRoleRevision: c.revision };
  }
  return { personal: c };
}
export function accessRoleInput(c: Choice, d: AccessDirectory) {
  return { role: 'custom', ...selection(c, d) };
}

function summary(d: AccessDirectory, c: Choice) {
  const role = base(d, c);
  const source = role ?? d.templates?.find((t) => t.id === c.templates[0]);
  if (!source)
    return {
      name: c.legacy
        ? builtInRoleNames[c.legacy]
        : c.draft?.name || 'No Studio access',
      grants: c.draft?.grants ?? {},
    };
  const { roles, grants } = compose(d, source, c);
  return { name: roles.map((r) => r.name).join(' + '), grants };
}
export function ReviewRoles({
  directory,
  previous = blank,
  next,
}: {
  directory: AccessDirectory;
  previous?: Choice;
  next: Choice;
}) {
  const from = summary(directory, previous),
    to = summary(directory, next);
  return (
    <div className="iam-summary">
      <p>Current · {from.name}</p>
      <p>
        <strong>New · {to.name}</strong>
      </p>
      {previous.legacy || next.legacy ? (
        <>
          <details>
            <summary>Current permissions</summary>
            <AccessPreview
              inventory={directory.inventory}
              role={previous.legacy}
              grants={from.grants}
            />
          </details>
          <details>
            <summary>New permissions</summary>
            <AccessPreview
              inventory={directory.inventory}
              role={next.legacy}
              grants={to.grants}
            />
          </details>
        </>
      ) : (
        <AccessChanges
          inventory={directory.inventory}
          before={from.grants}
          after={to.grants}
        />
      )}
    </div>
  );
}
export function MemberRoles({
  directory: d,
  choice: c,
  change,
  preview = true,
  readOnly = false,
  accountRole,
}: {
  directory: AccessDirectory;
  choice: Choice;
  change: (value: Choice) => void;
  preview?: boolean;
  readOnly?: boolean;
  accountRole?: string;
}) {
  const role = base(d, c);
  const saved = d.roles.filter(
    (r) => !r.archived && !r.protected && r.kind === 'role',
  );
  const templates = (d.templates ?? []).filter((t) => t.id !== 'custom');
  const source = role ?? templates.find((t) => t.id === c.templates[0]);
  const snapshot = role?.personal;
  const baseName = snapshot ? snapshot.base?.name : role?.name;
  const active = snapshot ? snapshot.liveId : c.baseId;
  const reconnect =
    snapshot?.base && !active && saved.find((r) => r._id === snapshot.baseId);
  const chips: { name: string; remove: () => void }[] = [];
  if (c.legacy)
    chips.push({
      name: builtInRoleNames[c.legacy],
      remove: () => change(blank),
    });
  if (c.draft) chips.push({ name: 'Custom Role', remove: () => change(blank) });
  if (baseName || (c.baseId && !role))
    chips.push({
      name: baseName ?? 'Unavailable role',
      remove: () => change({ ...c, baseId: undefined, revision: undefined }),
    });
  for (const id of c.templates)
    chips.push({
      name: templates.find((t) => t.id === id)?.name ?? 'Unavailable template',
      remove: () =>
        change({ ...c, templates: c.templates.filter((t) => t !== id) }),
    });
  const exclusive = !!(c.legacy || c.draft);
  const options = accountRole
    ? accountRole === 'custom'
      ? ['editor']
      : []
    : ['editor', 'manager', 'portfolio-editor'];
  const [query, search] = useState('');
  const matches = (text: string) =>
    text.toLowerCase().includes(query.trim().toLowerCase());
  const filtered = templates.filter((t) => matches(t.name));
  const shared = saved.filter((r) => matches(r.name));
  const standalone =
    preview &&
    (!chips.length || exclusive) &&
    !Object.keys(c.overrides).length &&
    options.length > 0;
  const builtIns = standalone
    ? options.filter((id) => matches(builtInRoleNames[id]))
    : [];
  const custom =
    standalone &&
    !accountRole &&
    matches('Custom Role') &&
    d.templates?.some((t) => t.id === 'custom');
  return (
    <div className="iam-roles grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <strong>
          {readOnly ? 'Assigned Roles' : 'Roles & Responsibilities'}
        </strong>
        {!chips.length && readOnly && <span className="text-muted">None</span>}
        {chips.map(({ name, remove }, i) =>
          readOnly ? (
            <span
              key={i}
              className="rounded-md bg-selected px-2 py-1 text-sm text-selected-ink"
            >
              {name}
            </span>
          ) : (
            <button
              type="button"
              key={i}
              aria-label={'Remove role ' + name}
              className="min-h-8 rounded-md bg-selected px-2 text-sm text-selected-ink"
              onClick={remove}
            >
              {name} ×
            </button>
          ),
        )}
      </div>
      {!readOnly && (
        <>
          <Popup
            aria-label="Choose roles"
            onOpen={() => search('')}
            trigger={
              <>
                <span>{chips.length ? 'Change roles' : 'Choose roles'}</span>
                <span aria-hidden>▾</span>
              </>
            }
          >
            {(close) => (
              <div
                className="iam-picker"
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    e.target instanceof HTMLInputElement
                  ) {
                    e.preventDefault();
                    if (e.target.type === 'checkbox') e.target.click();
                    else
                      e.currentTarget
                        .querySelector<HTMLInputElement>(
                          'input[type=checkbox]:enabled',
                        )
                        ?.click();
                  }
                  if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
                    e.preventDefault();
                    const items = Array.from(
                      e.currentTarget.querySelectorAll<HTMLInputElement>(
                        'input:enabled',
                      ),
                    );
                    const index = items.indexOf(e.target as HTMLInputElement);
                    items[
                      (index +
                        (e.key === 'ArrowDown' ? 1 : -1) +
                        items.length) %
                        items.length
                    ]?.focus();
                  }
                }}
              >
                <Input
                  className="input"
                  data-initial-focus
                  aria-label="Search roles"
                  placeholder="Search roles"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {exclusive && (
                  <p className="p-2 text-muted">
                    Remove the standalone role to combine responsibilities.
                  </p>
                )}
                {filtered.map((t) => (
                  <label key={t.id}>
                    <Checkbox
                      aria-label={t.name}
                      checked={c.templates.includes(t.id)}
                      disabled={exclusive}
                      onChange={(e) =>
                        change({
                          ...c,
                          templates: e.target.checked
                            ? [...c.templates, t.id]
                            : c.templates.filter((id) => id !== t.id),
                        })
                      }
                    />
                    <span>
                      {t.name}
                      <small>{t.description}</small>
                    </span>
                  </label>
                ))}
                {!!shared.length && (
                  <>
                    <p className="eyebrow p-2">Shared roles · Choose one</p>
                    {shared.map((r) => (
                      <label key={r._id}>
                        <Checkbox
                          aria-label={r.name}
                          disabled={
                            exclusive || (!!baseName && active !== r._id)
                          }
                          checked={active === r._id}
                          onChange={(e) =>
                            change({
                              ...c,
                              baseId: e.target.checked ? r._id : undefined,
                              revision: e.target.checked
                                ? r.revision
                                : undefined,
                            })
                          }
                        />
                        <span>
                          {r.name}
                          <small>{r.description}</small>
                        </span>
                      </label>
                    ))}
                  </>
                )}
                {!filtered.length &&
                  !shared.length &&
                  !builtIns.length &&
                  !custom && (
                    <p className="p-2 text-muted">
                      No matching responsibilities
                    </p>
                  )}
                {(!!builtIns.length || custom) && (
                  <>
                    <p className="eyebrow p-2">Standalone access</p>
                    {builtIns.map((id) => (
                      <label key={id}>
                        <Checkbox
                          checked={c.legacy === id}
                          onChange={(e) =>
                            change(
                              e.target.checked
                                ? { ...blank, legacy: id }
                                : blank,
                            )
                          }
                        />
                        {builtInRoleNames[id]}
                        {id === 'portfolio-editor' ? ' (legacy)' : ''}
                      </label>
                    ))}
                    {custom && (
                      <label>
                        <Checkbox
                          checked={!!c.draft}
                          onChange={(e) =>
                            change(
                              e.target.checked
                                ? {
                                    ...blank,
                                    draft: {
                                      name: '',
                                      description: '',
                                      grants: {},
                                    },
                                  }
                                : blank,
                            )
                          }
                        />
                        Custom Role
                      </label>
                    )}
                  </>
                )}
                <Button
                  type="button"
                  className="btn primary w-full"
                  onClick={close}
                >
                  Done
                </Button>
              </div>
            )}
          </Popup>
          {reconnect && (
            <Button
              type="button"
              onClick={() =>
                change({
                  ...c,
                  baseId: reconnect._id,
                  revision: reconnect.revision,
                })
              }
            >
              Review shared role with existing individual choices
            </Button>
          )}
        </>
      )}
      {c.baseId && (!role || role.archived || role.revision !== c.revision) && (
        <p role="alert">
          Role unavailable or changed. Reload and review access.
        </p>
      )}
      {preview &&
        (c.draft ? (
          <>
            <Field label="Custom role name">
              <Input
                required
                maxLength={80}
                value={c.draft.name}
                onChange={(e) =>
                  change({ ...c, draft: { ...c.draft!, name: e.target.value } })
                }
              />
            </Field>
            <PermissionMatrix
              direct
              inventory={d.inventory}
              grants={c.draft.grants}
              change={(grants) =>
                change({ ...c, draft: { ...c.draft!, grants } })
              }
              reset={() => change({ ...c, draft: { ...c.draft!, grants: {} } })}
            />
          </>
        ) : c.legacy ? (
          <details open={!readOnly}>
            <summary>Effective Permissions</summary>
            {c.legacy === 'owner' && (
              <p>
                Includes studio management and video editing. Another manager
                reviews your work.
              </p>
            )}
            <AccessPreview inventory={d.inventory} role={c.legacy} />
          </details>
        ) : source && valid(d, c) ? (
          <IndividualAccess
            source={source}
            directory={d}
            value={c}
            change={change}
            readOnly={readOnly}
          />
        ) : null)}
    </div>
  );
}
