import {
  IndividualAccess,
  type Personal,
} from '../components/IndividualAccess';
import { useState, type FormEvent } from 'react';
import { Button, Input, Textarea } from '../components/controls/Fields';
import PasswordConfirmation from '../components/PasswordConfirmation';
import { Dialog, DialogActions, Field, Panel } from '../components/ui';
import { studioRequest } from '../data/api';
import {
  builtInRoleNames,
  useAccessDirectory,
  type AccessDefinition,
} from '../data/accessRoles';
import {
  AccessPreview,
  PermissionMatrix,
} from '../components/AccessPermissions';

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
  currentRole,
  done,
}: {
  email: string;
  current?: string;
  currentRole: string;
  done: () => void;
}) {
  const directory = useAccessDirectory(true);
  const [personal, customize] = useState<Personal>();
  const [selection, select] = useState(current ?? '');
  const [confirm, setConfirm] = useState(false);
  const roles =
    directory.data?.roles.filter(
      (role) =>
        role.kind === 'role' &&
        !role.archived &&
        (!role.protected || role._id === current),
    ) ?? [];
  const templates =
    directory.data?.templates?.filter(({ id }) => id !== 'custom') ?? [];
  const selectedRole = roles.find(({ _id }) => _id === selection);
  const selectedTemplate = templates.find(
    ({ id }) => 'template/' + id === selection,
  );
  const snapshot = selectedRole?.personal;
  const reconnect =
    snapshot?.base && !snapshot.liveId
      ? roles.find((r) => !r.protected && r._id === snapshot.baseId)
      : undefined;
  const source = selectedRole ?? selectedTemplate;
  return (
    <div className="stack">
      <Field label="Access role or template">
        <select
          className="input"
          value={selection}
          onChange={(event) => {
            customize(undefined);
            select(event.target.value);
          }}
        >
          <option value="">
            {current ? 'Restore built-in Team Member access' : 'Choose a role'}
          </option>
          {templates.map((template) => (
            <option key={template.id} value={'template/' + template.id}>
              {template.name} template
            </option>
          ))}
          {roles.map((role) => (
            <option key={role._id} value={role._id}>
              {role.name}
            </option>
          ))}
        </select>
      </Field>
      {directory.error && <p role="alert">{directory.error}</p>}
      {reconnect && snapshot && (
        <Button
          type="button"
          onClick={() => {
            select(reconnect._id);
            customize({
              baseId: reconnect._id,
              revision: reconnect.revision,
              templates: snapshot.templates,
              overrides: snapshot.overrides,
            });
          }}
        >
          Review shared role with existing individual choices
        </Button>
      )}
      {source && directory.data && (
        <IndividualAccess
          key={selection}
          source={source}
          directory={directory.data}
          value={personal}
          change={customize}
        />
      )}
      {!selection && (
        <AccessPreview
          inventory={directory.data?.inventory ?? []}
          role={current ? 'editor' : currentRole}
        />
      )}
      <Button
        type="button"
        className="btn"
        disabled={
          directory.loading ||
          !!directory.error ||
          (!personal && selection === (current ?? ''))
        }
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
              {
                currentPassword,
                ...(personal
                  ? { personal }
                  : selectedTemplate
                    ? { templateId: selectedTemplate.id }
                    : {
                        roleId: selection || null,
                        roleRevision: selectedRole?.revision,
                      }),
              },
            );
            done();
          }}
        />
      )}
    </div>
  );
}

type Impact = {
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
export default function AccessRoleManager({ kind }: { kind: Draft['kind'] }) {
  const directory = useAccessDirectory(true);
  const [draft, setDraft] = useState<Draft>();
  const [initial, setInitial] = useState<Draft>();
  const [source, setSource] = useState('');
  const [builtIn, setBuiltIn] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    impact?: Impact;
    title: string;
    run: (password: string) => Promise<void>;
  }>();
  const inventory = directory.data?.inventory ?? [];
  const definitions =
    directory.data?.roles.filter(
      (entry) => entry.kind === kind && !entry.personal,
    ) ?? [];
  const presets =
    directory.data?.roles.filter(
      (entry) => entry.kind === 'preset' && !entry.archived,
    ) ?? [];
  const title = kind === 'role' ? 'Roles' : 'Permission presets';
  const templates = directory.data?.templates ?? [];
  const sources = [
    ...templates.map((template) => ({
      ...template,
      value: 'template/' + template.id,
    })),
    ...presets.map((preset) => ({ ...preset, value: 'preset/' + preset._id })),
  ];
  function open(item: Draft) {
    setReviewError('');
    setSource('');
    setInitial(item);
    setDraft(item);
  }
  const applied = sources.find(({ value }) => value === source);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || reviewing) return;
    let impact: Impact | undefined;
    setReviewError('');
    if (draft._id && draft.kind === 'role') {
      setReviewing(true);
      const { _id, ...fields } = draft;
      try {
        impact = await studioRequest<Impact>(
          'team/access-roles/' + _id + '/impact',
          fields,
        );
      } catch (e) {
        setReviewError(
          e instanceof Error ? e.message : 'Could not review this role.',
        );
        return;
      } finally {
        setReviewing(false);
      }
    }
    setConfirmation({
      impact,
      title:
        draft._id && draft.kind === 'role'
          ? 'Review shared role changes'
          : 'Save access definition',
      run: async (currentPassword) => {
        const { _id, ...definition } = draft;
        await studioRequest(
          'team/access-roles/' + (_id || 'new'),
          { ...definition, currentPassword, reviewToken: impact?.token },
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
        <div className="iam-preview-card stack">
          <h3>Role templates</h3>
          <div className="flex flex-wrap gap-2">
            {templates.map((template) => (
              <Button
                type="button"
                key={template.id}
                onClick={() => {
                  open({
                    kind,
                    name: template.name,
                    description: template.description,
                    grants: template.grants,
                  });
                  setSource('template/' + template.id);
                }}
              >
                {template.name}
              </Button>
            ))}
          </div>
          <details>
            <summary>Protected built-in roles</summary>
            <Field label="Review built-in role">
              <select
                className="input"
                value={builtIn}
                onChange={(event) => setBuiltIn(event.target.value)}
              >
                <option value="">Choose a built-in role</option>
                {directory.data?.builtIns.map(({ id }) => (
                  <option key={id} value={id}>
                    {builtInRoleNames[id]}
                  </option>
                ))}
              </select>
            </Field>
            {builtIn && <AccessPreview inventory={inventory} role={builtIn} />}
          </details>
        </div>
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
                      ? role.assigned +
                        ' assigned accounts' +
                        (role.protected ? ' · Built-in template' : '')
                      : 'Reusable permission set'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!role.archived && !role.protected && (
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
                {!role.archived && !role.protected && (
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
            {reviewError && <p role="alert">{reviewError}</p>}
            <fieldset disabled={reviewing} className="stack min-w-0">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name">
                  <Input
                    required
                    maxLength={80}
                    value={draft.name}
                    onChange={(e) =>
                      setDraft({ ...draft, name: e.target.value })
                    }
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
              {!!sources.length && (
                <Field label="Apply preset or template">
                  <select
                    className="input"
                    value={source}
                    onChange={(event) => {
                      const value = event.target.value;
                      const selected = sources.find(
                        (item) => item.value === value,
                      );
                      setSource(value);
                      if (selected)
                        setDraft({
                          ...draft,
                          grants: selected.grants,
                          name: draft.name || selected.name,
                          description:
                            draft.description || selected.description,
                        });
                    }}
                  >
                    <option value="">Choose a template or preset</option>
                    {sources.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <PermissionMatrix
                inventory={inventory}
                grants={draft.grants}
                change={(grants) => setDraft({ ...draft, grants })}
                reset={() =>
                  setDraft({
                    ...draft,
                    grants: applied?.grants ?? initial?.grants ?? {},
                  })
                }
              />
              <DialogActions>
                <Button
                  type="submit"
                  className="btn primary"
                  disabled={directory.loading || !!directory.error}
                >
                  Save {kind}
                </Button>
              </DialogActions>
            </fieldset>
          </form>
        </Dialog>
      )}
      {confirmation && (
        <PasswordConfirmation
          title={confirmation.title}
          onClose={() => setConfirmation(undefined)}
          onConfirm={confirmation.run}
        >
          {confirmation.impact && (
            <section className="stack text-sm [overflow-wrap:anywhere]">
              <strong>
                Employees using this role ({confirmation.impact.people.length})
              </strong>
              {confirmation.impact.people.map((p) => (
                <article className="iam-preview-card" key={p.id}>
                  <strong>{p.name || p.email}</strong>
                  {p.name && ' (' + p.email + ')'} ·{' '}
                  {p.changed ? 'Will be signed out' : 'Access unchanged'}
                  {p.lost.length > 0 && <p>Removed · {p.lost.join(', ')}</p>}
                  {p.gained.length > 0 && <p>Added · {p.gained.join(', ')}</p>}
                  {p.retained.length > 0 && (
                    <p>Kept through other access · {p.retained.join(', ')}</p>
                  )}
                </article>
              ))}
              {confirmation.impact.pending.length > 0 && (
                <p>
                  Invitations to reissue ·{' '}
                  {confirmation.impact.pending.join(', ')}
                </p>
              )}
            </section>
          )}
        </PasswordConfirmation>
      )}
    </Panel>
  );
}
