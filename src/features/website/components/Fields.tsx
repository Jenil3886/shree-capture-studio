import { lazy, Suspense, useState, useId, type ReactNode } from 'react';
import { destinations, type Cta, type Media, type MediaChoice } from '../model';

const Picker = lazy(() => import('../../editorial-media/Picker'));

export function Text({
  label,
  value = '',
  onChange,
  max = 160,
  multiline = false,
  required = false,
}: {
  label: string;
  value?: string;
  onChange: (v: string) => void;
  max?: number;
  multiline?: boolean;
  required?: boolean;
}) {
  const props = {
    className: 'field w-full',
    value,
    maxLength: max,
    required,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };
  return (
    <label className="cms-field">
      <span>{label}</span>
      {multiline ? <textarea {...props} rows={3} /> : <input {...props} />}
    </label>
  );
}
export function Order({
  index,
  length,
  move,
  label,
}: {
  index: number;
  length: number;
  move: (from: number, to: number) => void;
  label: string;
}) {
  return (
    <span className="cms-row">
      <button
        type="button"
        className="btn"
        aria-label={'Move ' + label + ' up'}
        disabled={index === 0}
        onClick={() => move(index, index - 1)}
      >
        ↑
      </button>
      <button
        type="button"
        className="btn"
        aria-label={'Move ' + label + ' down'}
        disabled={index === length - 1}
        onClick={() => move(index, index + 1)}
      >
        ↓
      </button>
    </span>
  );
}
export function moveItem<T>(list: T[], from: number, to: number) {
  const moved = [...list];
  const [item] = moved.splice(from, 1);
  moved.splice(to, 0, item);
  return moved;
}
export function collection<T>(items: T[], index: number, value: T | undefined) {
  return value === undefined
    ? items.filter((_, i) => i !== index)
    : items.map((item, i) => (i === index ? value : item));
}
export function MediaField({
  value,
  choices,
  onChange,
  label = 'Approved image',
}: {
  value?: Media;
  choices: MediaChoice[];
  onChange: (value: Media | undefined) => void;
  label?: string;
}) {
  const id = useId();
  const [picker, setPicker] = useState(false);
  const selected = choices.find(
    (item) => item.id === value?.id && item.source === value?.source,
  );
  const key = (item: MediaChoice) => item.source + ':' + item.id;
  return (
    <div className="cms-stack">
      <label className="cms-field">
        <span>{label}</span>
        <input
          className="field w-full"
          list={id}
          key={value?.id ?? 'empty'}
          defaultValue={
            selected
              ? key(selected)
              : value
                ? value.source + ':' + value.id
                : ''
          }
          placeholder="Search approved images"
          onChange={(event) => {
            const match = choices.find(
              (item) => key(item) === event.target.value,
            );
            if (match)
              onChange({
                source: match.source,
                id: match.id,
                alt: match.label.slice(0, 220),
                ...(value?.caption && { caption: value.caption }),
                ...(value?.target && { target: value.target }),
              });
          }}
        />
        <datalist id={id}>
          {choices.map((item) => (
            <option value={key(item)} key={key(item)} label={item.label} />
          ))}
        </datalist>
      </label>
      <button
        type="button"
        className="btn cms-self"
        onClick={() => setPicker(!picker)}
        aria-expanded={picker}
      >
        Choose from Media Library
      </button>
      {picker && (
        <Suspense fallback={<p role="status">Opening Media Library…</p>}>
          <Picker
            onSelect={(next) =>
              onChange({
                ...next,
                ...(value?.target && { target: value.target }),
                ...(value?.alt && !next.decorative && { alt: value.alt }),
                ...(value?.caption && { caption: value.caption }),
              })
            }
            onClose={() => setPicker(false)}
          />
        </Suspense>
      )}
      {value && (
        <>
          <Text
            label="Alternative text"
            value={value.alt}
            max={220}
            onChange={(alt) => onChange({ ...value, alt })}
          />
          {value.source === 'editorial' && (
            <div>
              <p className="cms-muted">
                Describe the photograph in context before publishing, or mark it
                as decorative.
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(value.decorative)}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      decorative: e.target.checked || undefined,
                      alt: e.target.checked ? '' : value.alt,
                    })
                  }
                />{' '}
                Decorative image
              </label>
            </div>
          )}
          {value.source !== 'branding' && (
            <Text
              label="Caption"
              value={value.caption}
              max={300}
              onChange={(caption) =>
                onChange({ ...value, caption: caption || undefined })
              }
            />
          )}
          <button
            className="btn cms-self"
            type="button"
            onClick={() => onChange(undefined)}
          >
            Remove image
          </button>
        </>
      )}
    </div>
  );
}
export function LinkFields({
  links,
  onChange,
  limit,
  visibility = false,
}: {
  links: Cta[];
  onChange: (links: Cta[]) => void;
  limit: number;
  visibility?: boolean;
}) {
  const suggestions = useId();
  return (
    <div className="cms-stack">
      <datalist id={suggestions}>
        {destinations.map((to) => (
          <option value={to} key={to} />
        ))}
      </datalist>
      {links.map((link, i) => (
        <fieldset className="cms-fieldset" key={i}>
          <legend>Link {i + 1}</legend>
          <div className="cms-columns">
            <Text
              label="Link label"
              value={link.label}
              max={80}
              required
              onChange={(label) =>
                onChange(collection(links, i, { ...link, label }))
              }
            />
            <label className="cms-field">
              <span>Internal destination</span>
              <input
                className="field w-full"
                list={suggestions}
                value={link.to}
                required
                maxLength={120}
                onChange={(event) =>
                  onChange(
                    collection(links, i, { ...link, to: event.target.value }),
                  )
                }
              />
            </label>
          </div>
          <div className="cms-row">
            {visibility && (
              <label>
                <input
                  type="checkbox"
                  checked={!link.hidden}
                  onChange={(event) =>
                    onChange(
                      collection(links, i, {
                        ...link,
                        hidden: !event.target.checked || undefined,
                      }),
                    )
                  }
                />{' '}
                Visible
              </label>
            )}
            <Order
              index={i}
              length={links.length}
              label={'link ' + (i + 1)}
              move={(a, b) => onChange(moveItem(links, a, b))}
            />
            <button
              className="btn"
              type="button"
              onClick={() => onChange(collection(links, i, undefined))}
            >
              Remove link
            </button>
          </div>
        </fieldset>
      ))}
      <button
        className="btn cms-self"
        type="button"
        disabled={links.length >= limit}
        onClick={() => onChange([...links, { label: '', to: '/' }])}
      >
        Add link
      </button>
    </div>
  );
}
export function Status({ children }: { children: ReactNode }) {
  return <span className="cms-status">{children}</span>;
}
