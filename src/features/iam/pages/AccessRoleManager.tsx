import { Select, Option } from '../../../components/ui/controls';
import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/ui/controls/Fields';
import PasswordConfirmation from '../../../components/forms/PasswordConfirmation';
import { Field, Panel } from '../../../components/ui/ui';
import {
  archiveAccessRole,
  reviewAccessRole,
  saveAccessRole,
} from '../services/accessRoleService';
import type { AccessRoleDraft, RoleImpact } from '../accessRoleTypes';
import { AccessRoleEditor } from '../components/AccessRoleEditor';
import { builtInRoleNames, useAccessDirectory } from '../accessRoles';
import { AccessPreview, AccessChanges } from '../components/AccessPermissions';

const empty = (kind: AccessRoleDraft['kind']): AccessRoleDraft => ({
  kind,
  name: '',
  description: '',
  grants: {},
});

export default function AccessRoleManager({
  kind,
}: {
  kind: AccessRoleDraft['kind'];
}) {
  const directory = useAccessDirectory(true);
  const [draft, setDraft] = useState<AccessRoleDraft>();
  const [initial, setInitial] = useState<AccessRoleDraft>();
  const [source, setSource] = useState('');
  const [builtIn, setBuiltIn] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    impact?: RoleImpact;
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
  function open(item: AccessRoleDraft) {
    setReviewError('');
    setSource('');
    setInitial(item);
    setDraft(item);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || reviewing) return;
    let impact: RoleImpact | undefined;
    setReviewError('');
    if (draft._id && draft.kind === 'role') {
      setReviewing(true);
      try {
        impact = await reviewAccessRole(draft);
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
        await saveAccessRole(draft, currentPassword, impact?.token);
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
              <Select
                value={builtIn}
                onValueChange={(value) => setBuiltIn(value)}
              >
                <Option value="">Choose a built-in role</Option>
                {directory.data?.builtIns.map(({ id }) => (
                  <Option key={id} value={id}>
                    {builtInRoleNames[id]}
                  </Option>
                ))}
              </Select>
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
                          await archiveAccessRole(role, currentPassword);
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
        <AccessRoleEditor
          draft={draft}
          initial={initial}
          inventory={inventory}
          sources={sources}
          source={source}
          changeSource={setSource}
          change={setDraft}
          close={() => setDraft(undefined)}
          submit={submit}
          reviewing={reviewing}
          reviewError={reviewError}
          unavailable={directory.loading || !!directory.error}
        />
      )}
      {confirmation && (
        <PasswordConfirmation
          title={confirmation.title}
          onClose={() => setConfirmation(undefined)}
          onConfirm={confirmation.run}
        >
          {draft && (
            <AccessChanges
              inventory={inventory}
              before={initial?.grants ?? {}}
              after={draft.grants}
            />
          )}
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
