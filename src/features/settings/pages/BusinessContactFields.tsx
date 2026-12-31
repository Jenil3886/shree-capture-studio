import type { BusinessContact } from '../../../types/model';
import { Input, Textarea } from '../../../components/ui/controls/Fields';
import { Field } from '../../../components/ui/ui';
import { previewMessage, validPhone } from './businessContact';

export default function BusinessContactFields({
  contact,
  change,
}: {
  contact: BusinessContact;
  change: (value: BusinessContact) => void;
}) {
  const preview = previewMessage(contact.template);
  return (
    <section
      className="grid min-w-0 gap-4"
      aria-labelledby="business-contact-title"
    >
      <h3 id="business-contact-title" className="font-semibold">
        Business Contact Information
      </h3>
      <div className="grid gap-4 md:grid-cols-2">
        {(
          [
            ['whatsapp', 'Primary WhatsApp number'],
            ['calling', 'Primary calling number'],
          ] as const
        ).map(([key, label]) => (
          <div key={key}>
            <Field label={label}>
              <Input
                required
                type="tel"
                maxLength={30}
                value={contact[key]}
                aria-invalid={!validPhone(contact[key])}
                onChange={(e) => change({ ...contact, [key]: e.target.value })}
              />
            </Field>
            {!validPhone(contact[key]) && (
              <span className="text-xs text-danger">
                Enter 8–15 digits including the country code.
              </span>
            )}
          </div>
        ))}
      </div>
      <p className="text-sm text-muted">
        Include the country code, for example +91. Changes apply to the website
        only. Existing documents stay unchanged.
      </p>
      <Field label="Business email">
        <Input
          type="email"
          required
          maxLength={254}
          value={contact.email}
          onChange={(e) => change({ ...contact, email: e.target.value })}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={contact.followUp}
          onChange={(e) => change({ ...contact, followUp: e.target.checked })}
        />
        Show WhatsApp follow-up after enquiry submission
      </label>
      <Field label="WhatsApp enquiry message template">
        <Textarea
          rows={11}
          required
          maxLength={1200}
          className="min-h-64"
          value={contact.template}
          onChange={(e) => change({ ...contact, template: e.target.value })}
        />
      </Field>
      <p className="text-sm text-muted">
        {
          'Use {customerName}, {eventType}, {location} and {eventDate}. Put optional fields on their own lines. Lines with missing fields are omitted.'
        }
      </p>
      {(!preview || /[{}]/.test(preview)) && (
        <p role="alert" className="text-sm text-danger">
          Enter a message using only the supported fields.
        </p>
      )}
      <div className="rounded-lg border border-line bg-surface p-4">
        <h4 className="mb-2 text-sm font-semibold">
          Message preview · Sample enquiry
        </h4>
        <p className="whitespace-pre-wrap break-words text-sm">{preview}</p>
      </div>
    </section>
  );
}
