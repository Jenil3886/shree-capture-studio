import type { FormEvent } from 'react';
import { Combobox, Option } from '../../../components/ui/controls';
import {
  Button,
  Input,
  Textarea,
} from '../../../components/ui/controls/Fields';
import { Dialog, DialogActions, Field } from '../../../components/ui/ui';
import type { AccessDirectory, AccessGrants } from '../accessRoles';
import type { AccessRoleDraft } from '../accessRoleTypes';
import { PermissionMatrix } from './AccessPermissions';

type Source = {
  value: string;
  name: string;
  description: string;
  grants: AccessGrants;
};

export function AccessRoleEditor({
  draft,
  initial,
  inventory,
  sources,
  source,
  changeSource,
  change,
  close,
  submit,
  reviewing,
  reviewError,
  unavailable,
}: {
  draft: AccessRoleDraft;
  initial?: AccessRoleDraft;
  inventory: AccessDirectory['inventory'];
  sources: Source[];
  source: string;
  changeSource: (value: string) => void;
  change: (draft: AccessRoleDraft) => void;
  close: () => void;
  submit: (event: FormEvent<HTMLFormElement>) => void;
  reviewing: boolean;
  reviewError: string;
  unavailable: boolean;
}) {
  const applied = sources.find(({ value }) => value === source);
  return (
    <Dialog
      size="workspace"
      title={draft._id ? 'Edit ' + draft.kind : 'New ' + draft.kind}
      dirty={JSON.stringify(draft) !== JSON.stringify(initial)}
      onClose={close}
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
                onChange={(e) => change({ ...draft, name: e.target.value })}
              />
            </Field>
            <Field label="Description">
              <Textarea
                maxLength={300}
                value={draft.description}
                onChange={(e) =>
                  change({ ...draft, description: e.target.value })
                }
              />
            </Field>
          </div>
          {!!sources.length && (
            <Field label="Apply preset or template">
              <Combobox
                value={source}
                onValueChange={(value) => {
                  const selected = sources.find((item) => item.value === value);
                  changeSource(value);
                  if (selected)
                    change({
                      ...draft,
                      grants: selected.grants,
                      name: draft.name || selected.name,
                      description: draft.description || selected.description,
                    });
                }}
              >
                <Option value="">Choose a template or preset</Option>
                {sources.map((item) => (
                  <Option key={item.value} value={item.value}>
                    {item.name}
                  </Option>
                ))}
              </Combobox>
            </Field>
          )}
          <PermissionMatrix
            inventory={inventory}
            grants={draft.grants}
            defaults={applied?.grants ?? initial?.grants}
            change={(grants) => change({ ...draft, grants })}
            reset={() =>
              change({
                ...draft,
                grants: applied?.grants ?? initial?.grants ?? {},
              })
            }
          />
          <DialogActions>
            <Button
              type="submit"
              className="btn primary"
              disabled={unavailable}
            >
              Review &amp; Save
            </Button>
          </DialogActions>
        </fieldset>
      </form>
    </Dialog>
  );
}
