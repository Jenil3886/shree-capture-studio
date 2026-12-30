import { useState } from 'react';
import { Field } from '../../../components/ui/ui';
import { Textarea } from '../../../components/ui/controls/Fields';

export function Share({ message }: { message: string }) {
  const [text, edit] = useState(message);
  return (
    <div className="mt-2 grid gap-2">
      <Field label="Check dates and recipient before sharing">
        <Textarea
          rows={4}
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
      </Field>
      <a
        className="btn"
        rel="noreferrer"
        target="_blank"
        href={'https://wa.me/?text=' + encodeURIComponent(text)}
      >
        Choose recipient in WhatsApp ↗
      </a>
    </div>
  );
}
