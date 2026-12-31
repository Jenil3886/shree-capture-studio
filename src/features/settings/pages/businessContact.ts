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
  return (
    /^\+?[0-9 ()-]+$/.test(value.trim()) &&
    /^[1-9]\d{7,14}$/.test(value.replace(/\D/g, ''))
  );
}

export function validContact(contact: BusinessContact) {
  return (
    validPhone(contact.calling) &&
    validPhone(contact.whatsapp) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim()) &&
    !!contact.template.trim() &&
    !/[{}]/.test(previewMessage(contact.template))
  );
}
