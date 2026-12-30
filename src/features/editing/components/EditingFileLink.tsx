import { useState } from 'react';
import { Field } from '../../../components/ui/ui';
import { Textarea, Button } from '../../../components/ui/controls/Fields';

export function FileLink({
  url,
  label,
  share = false,
}: {
  url: string;
  label: string;
  share?: boolean;
}) {
  const [copied, set] = useState(''),
    [message, edit] = useState(label + '\n' + url);
  return (
    <div className="my-2 flex flex-wrap items-center gap-2">
      <a
        className="font-medium text-accent underline"
        href={url}
        target="_blank"
        rel="noreferrer"
      >
        {label} ↗
      </a>
      <Button
        onClick={() =>
          navigator.clipboard.writeText(url).then(
            () => set('Copied'),
            () => set('Copy unavailable'),
          )
        }
      >
        {copied || 'Copy link'}
      </Button>
      {share && (
        <details>
          <summary className="cursor-pointer text-accent">
            Share via WhatsApp
          </summary>
          <Field label="Review link and choose the recipient in WhatsApp">
            <Textarea
              rows={3}
              value={message}
              onChange={(e) => edit(e.target.value)}
            />
          </Field>
          <a
            className="btn mt-2"
            target="_blank"
            rel="noreferrer"
            href={'https://wa.me/?text=' + encodeURIComponent(message)}
          >
            Open WhatsApp ↗
          </a>
        </details>
      )}
    </div>
  );
}
