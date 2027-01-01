import type {
  BusinessContact,
  BusinessProfile,
  Settings,
} from '../../../types/model';
import { Input, Textarea } from '../../../components/ui/controls/Fields';
import { Field } from '../../../components/ui/ui';

type Editor = { draft: Settings; set: (fields: Partial<Settings>) => void };
type ToggleProps = {
  disabled?: boolean;
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
};

function Toggle({ label, checked, onChange, disabled }: ToggleProps) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

export function BusinessIdentityFields({ draft, set }: Editor) {
  const profile = draft.businessProfile ?? {};
  const update = (patch: Partial<BusinessProfile>) =>
    set({ businessProfile: { ...profile, ...patch } });
  return (
    <div className="grid min-w-0 gap-4">
      <Field label="Display business name">
        <Input
          required
          value={draft.name}
          onChange={(event) => set({ name: event.target.value })}
        />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        {(
          [
            ['legalName', 'Legal business name', 120],
            ['tagline', 'Tagline', 160],
            ['city', 'City', 100],
            ['serviceLocations', 'Service locations (comma separated)', 480],
            ['state', 'State', 100],
            ['country', 'Country', 100],
            ['postalCode', 'Postal code', 24],
            ['maps', 'Google Maps URL', 512],
          ] as const
        ).map(([key, label, limit]) => (
          <Field key={key} label={label}>
            <Input
              type={key === 'maps' ? 'url' : 'text'}
              maxLength={limit}
              value={profile[key] ?? ''}
              onChange={(event) => update({ [key]: event.target.value })}
            />
          </Field>
        ))}
        <Field label="Founding year">
          <Input
            type="number"
            min={1800}
            max={new Date().getFullYear()}
            value={profile.foundingYear ?? ''}
            onChange={(event) =>
              update({
                foundingYear: event.target.value
                  ? +event.target.value
                  : undefined,
              })
            }
          />
        </Field>
      </div>
      <Field label="Address">
        <Textarea
          value={draft.address}
          onChange={(event) => set({ address: event.target.value })}
        />
      </Field>
      <Field label="Short business description">
        <Textarea
          maxLength={600}
          value={profile.description ?? ''}
          onChange={(event) => update({ description: event.target.value })}
        />
      </Field>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {(
          [
            'address',
            'maps',
            'tagline',
            'description',
            'foundingYear',
            'serviceLocations',
          ] as const
        ).map((key) => (
          <Toggle
            key={key}
            label={`Show ${key === 'foundingYear' ? 'founding year' : key === 'serviceLocations' ? 'service locations' : key} on website`}
            checked={profile.disclosure?.[key] ?? false}
            onChange={(on) =>
              update({ disclosure: { ...profile.disclosure, [key]: on } })
            }
          />
        ))}
      </div>
    </div>
  );
}

export function ContactPolicyFields({
  contact,
  profile,
  set,
}: {
  contact: BusinessContact;
  profile: BusinessProfile;
  set: Editor['set'];
}) {
  const change = (patch: Partial<BusinessContact>) =>
    set({ businessContact: { ...contact, ...patch } });
  const backup = contact.backup;
  const editBackup = (
    patch: Partial<NonNullable<BusinessContact['backup']>>,
  ) => {
    change({
      backup: {
        approved: false,
        expiresAt: new Date(0).toISOString(),
        ...backup,
        ...patch,
      },
    });
  };
  return (
    <>
      <Toggle
        label="Use calling number for WhatsApp"
        checked={contact.useCallingForWhatsApp ?? false}
        onChange={(useCallingForWhatsApp) => change({ useCallingForWhatsApp })}
      />
      <Field label="Alternate calling number">
        <Input
          type="tel"
          value={contact.alternateCalling ?? ''}
          onChange={(event) => change({ alternateCalling: event.target.value })}
        />
      </Field>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {(['calling', 'email', 'whatsapp', 'alternateCalling'] as const).map(
          (key) => (
            <Toggle
              key={key}
              label={`Show ${key === 'alternateCalling' ? 'alternate phone' : key} on website`}
              checked={contact.disclosure?.[key] ?? key !== 'alternateCalling'}
              onChange={(on) =>
                change({ disclosure: { ...contact.disclosure, [key]: on } })
              }
            />
          ),
        )}
      </div>
      <h3 className="font-semibold">Social links</h3>
      {(['instagram', 'facebook', 'youtube'] as const).map((key) => (
        <div key={key}>
          <Field label={key[0].toUpperCase() + key.slice(1)}>
            <Input
              type="url"
              value={profile[key] ?? ''}
              onChange={(event) =>
                set({
                  businessProfile: { ...profile, [key]: event.target.value },
                })
              }
            />
          </Field>
          <Toggle
            label={`Show ${key} on website`}
            checked={profile.disclosure?.[key] ?? false}
            onChange={(on) =>
              set({
                businessProfile: {
                  ...profile,
                  disclosure: { ...profile.disclosure, [key]: on },
                },
              })
            }
          />
        </div>
      ))}
      <h3 className="font-semibold">Public backup contact</h3>
      <p className="text-sm text-muted">
        Use channels you control. A browser that is offline can keep previously
        approved links until their expiry.
      </p>
      <Field label="Backup phone">
        <Input
          type="tel"
          value={backup?.calling ?? ''}
          onChange={(event) =>
            editBackup({
              calling: event.target.value || undefined,
              approved: false,
            })
          }
        />
      </Field>
      <Field label="Backup email">
        <Input
          type="email"
          value={backup?.email ?? ''}
          onChange={(event) =>
            editBackup({
              email: event.target.value || undefined,
              approved: false,
            })
          }
        />
      </Field>
      <Field label="Backup expires (UTC)">
        <Input
          type="date"
          value={backup?.expiresAt.slice(0, 10) ?? ''}
          onChange={(event) =>
            editBackup({
              expiresAt: event.target.value
                ? new Date(event.target.value).toISOString()
                : new Date(0).toISOString(),
              approved: false,
            })
          }
        />
      </Field>
      <Toggle
        label="Approve backup channels for public use"
        checked={backup?.approved ?? false}
        onChange={(approved) => editBackup({ approved })}
      />
      <section className="min-w-0 break-words text-sm">
        <h3 className="font-semibold">Website contact preview</h3>
        {contact.disclosure?.calling !== false && <p>{contact.calling}</p>}
        {contact.disclosure?.email !== false && <p>{contact.email}</p>}
        {contact.disclosure?.whatsapp !== false && (
          <p>
            WhatsApp ·{' '}
            {contact.useCallingForWhatsApp ? contact.calling : contact.whatsapp}
          </p>
        )}
      </section>
    </>
  );
}

export function DocumentIdentityFields({
  draft,
  set,
  canUseBusinessDetails,
}: Editor & { canUseBusinessDetails: boolean }) {
  const profile = draft.businessProfile ?? {};
  return (
    <section className="grid min-w-0 gap-4">
      <Toggle
        label="Use business contact details"
        disabled={!canUseBusinessDetails}
        checked={profile.useBusinessContactOnDocuments ?? false}
        onChange={(on) =>
          set({
            businessProfile: { ...profile, useBusinessContactOnDocuments: on },
          })
        }
      />
      <p className="text-sm text-muted">
        {profile.useBusinessContactOnDocuments
          ? 'Future documents use the business phone and email. Website visibility is controlled separately. Issued documents stay unchanged.'
          : 'Custom document contacts are active. These details are used on future documents and do not appear on the website.'}
        {!canUseBusinessDetails &&
          ' Business contact details must be available before changing this option.'}
      </p>
      {!profile.useBusinessContactOnDocuments && (
        <>
          <Field label="Document contacts">
            <Input
              value={draft.contacts}
              onChange={(event) => set({ contacts: event.target.value })}
            />
          </Field>
          <Field label="Document email">
            <Input
              type="email"
              value={draft.email}
              onChange={(event) => set({ email: event.target.value })}
            />
          </Field>
        </>
      )}
      <div className="break-words text-sm">
        <strong>Document identity preview</strong>
        <p>{draft.name}</p>
        <p>{draft.address}</p>
        <p>
          {profile.useBusinessContactOnDocuments
            ? draft.businessContact?.calling
              ? '+' + draft.businessContact.calling
              : draft.contacts
            : draft.contacts}
        </p>
        <p>
          {profile.useBusinessContactOnDocuments
            ? draft.businessContact?.email || draft.email
            : draft.email}
        </p>
      </div>
    </section>
  );
}
