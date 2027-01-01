import type { BusinessContact } from '../../../types/model';

const sample = {
  customerName: 'Aarav Shah',
  eventType: 'Wedding',
  location: 'Surat',
  eventDate: '20 November 2031',
};

export function previewMessage(template: string) {
  return template
    .trim()
    .replace(
      /\{(customerName|eventType|location|eventDate)\}/g,
      (_, field: keyof typeof sample) => sample[field],
    );
}

export function validPhone(value: string) {
  if (typeof value !== 'string') return false;
  return (
    /^\+?[0-9 ()-]+$/.test(value.trim()) &&
    /^[1-9]\d{7,14}$/.test(value.replace(/\D/g, ''))
  );
}

export function hasEditableContactShape(
  value: BusinessContact | undefined,
): value is BusinessContact {
  if (!value || typeof value !== 'object') return false;
  const backup = value.backup;
  return (
    typeof value.calling === 'string' &&
    typeof value.whatsapp === 'string' &&
    typeof value.email === 'string' &&
    typeof value.template === 'string' &&
    typeof value.followUp === 'boolean' &&
    (backup === undefined ||
      (backup !== null &&
        typeof backup.expiresAt === 'string' &&
        typeof backup.approved === 'boolean' &&
        (backup.calling === undefined || typeof backup.calling === 'string') &&
        (backup.email === undefined || typeof backup.email === 'string')))
  );
}

export function validContact(contact: BusinessContact) {
  return (
    validPhone(contact.calling) &&
    validPhone(contact.whatsapp) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim()) &&
    typeof contact.template === 'string' &&
    !!contact.template.trim() &&
    !/[{}]/.test(previewMessage(contact.template))
  );
}
