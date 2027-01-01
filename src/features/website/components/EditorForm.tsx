import { Link } from 'react-router-dom';
import { Text, MediaField } from './Fields';
import { Sections } from './Sections';
import {
  type Body,
  type EditorValue,
  type Kind,
  type MediaChoice,
} from '../model';

const contactFields = [
  ['instructions', 'Enquiry instructions', 500],
  ['button', 'Enquiry button label', 80],
  ['successHeading', 'Success heading', 160],
  ['successMessage', 'Success confirmation', 500],
] as const;
export function EditorForm({
  value,
  set,
  kind,
  media,
  seo,
  owner,
}: {
  value: EditorValue;
  set: (next: EditorValue) => void;
  kind: Kind;
  media: MediaChoice[];
  seo: boolean;
  owner: boolean;
}) {
  const { name, body } = value;
  const patch = (change: Partial<Body>) =>
    set({ name, body: { ...body, ...change } });
  return (
    <div className="cms-stack">
      <div className="cms-columns">
        <Text
          label="Internal page name"
          value={name}
          required
          max={120}
          onChange={(name) => set({ name, body })}
        />
        <Text
          label="Page title"
          value={body.title}
          required
          onChange={(title) => patch({ title })}
        />
      </div>
      {kind !== 'navigation' && kind !== 'footer' && (
        <>
          <Text
            label="Page heading"
            value={body.heading}
            onChange={(heading) =>
              patch({
                heading: heading || undefined,
                ...(body.layoutVersion === 1 &&
                  heading && {
                    sections: body.sections.map((item) =>
                      item.type === 'hero' && item.key === 'hero'
                        ? { ...item, heading }
                        : item,
                    ),
                  }),
              })
            }
          />
          {((kind !== 'home' && kind !== 'about') || !body.layoutVersion) && (
            <Text
              label="Supporting introduction"
              value={body.description}
              max={500}
              multiline
              onChange={(description) =>
                patch({ description: description || undefined })
              }
            />
          )}
        </>
      )}
      {body.layoutVersion &&
        ['story', 'service', 'category', 'gallery'].includes(kind) && (
          <fieldset className="cms-fieldset cms-stack">
            <legend>Website presentation</legend>
            {(
              [
                ['label', 'Card label', 100],
                ['location', 'Approved location', 100],
                ['occasion', 'Public occasion', 100],
                ['category', 'Category slug', 80],
              ] as const
            ).map(([key, label, max]) => (
              <Text
                key={key}
                label={label}
                value={body.presentation?.[key]}
                max={max}
                onChange={(text) =>
                  patch({
                    presentation: {
                      ...body.presentation,
                      [key]: text || undefined,
                    },
                  })
                }
              />
            ))}
            {(kind === 'category' || kind === 'gallery') && (
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(body.presentation?.standalone)}
                  onChange={(event) =>
                    patch({
                      presentation: {
                        ...body.presentation,
                        standalone: event.target.checked,
                      },
                    })
                  }
                />{' '}
                Include a dedicated public page
              </label>
            )}
          </fieldset>
        )}
      {kind === 'about' && owner && (
        <p className="text-sm text-muted">
          The founding year comes from{' '}
          <Link className="text-accent underline" to="/settings/details">
            Business Information
          </Link>
          .
        </p>
      )}
      <Sections
        items={body.sections}
        kind={kind}
        exact={body.layoutVersion === 1}
        media={media}
        onChange={(sections) => patch({ sections })}
      />
      {kind === 'enquiry' && (
        <fieldset className="cms-fieldset">
          <legend>Enquiry form presentation</legend>
          {owner && (
            <Link className="text-accent underline" to="/settings/business">
              Contact &amp; Social Links
            </Link>
          )}
          {contactFields.map(([key, label, max]) => (
            <Text
              key={key}
              label={label}
              value={body.enquiryCopy?.[key]}
              max={max}
              multiline={max > 160}
              onChange={(text) =>
                patch({
                  enquiryCopy: {
                    ...body.enquiryCopy,
                    [key]: text || undefined,
                  },
                })
              }
            />
          ))}
        </fieldset>
      )}
      {kind === 'footer' && (
        <Text
          label="Copyright text"
          value={body.copyright}
          max={180}
          onChange={(copyright) => patch({ copyright: copyright || undefined })}
        />
      )}
      {seo && kind !== 'navigation' && kind !== 'footer' && (
        <details className="cms-fieldset" open={!body.seo}>
          <summary>Search preview</summary>
          <div className="cms-stack">
            <Text
              label="SEO title"
              value={body.seo?.title}
              max={100}
              onChange={(title) =>
                patch({ seo: { description: '', ...body.seo, title } })
              }
            />
            <Text
              label="SEO description"
              value={body.seo?.description}
              max={320}
              multiline
              onChange={(description) =>
                patch({ seo: { title: '', ...body.seo, description } })
              }
            />
            <Text
              label="Social sharing title"
              value={body.seo?.socialTitle}
              onChange={(value) =>
                patch({
                  seo: {
                    title: '',
                    description: '',
                    ...body.seo,
                    socialTitle: value || undefined,
                  },
                })
              }
            />
            <Text
              label="Social sharing description"
              multiline
              max={500}
              value={body.seo?.socialDescription}
              onChange={(value) =>
                patch({
                  seo: {
                    title: '',
                    description: '',
                    ...body.seo,
                    socialDescription: value || undefined,
                  },
                })
              }
            />
            <MediaField
              label="Social sharing image"
              choices={media}
              value={body.seo?.image}
              onChange={(image) =>
                patch({
                  seo: { title: '', description: '', ...body.seo, image },
                })
              }
            />
          </div>
        </details>
      )}
    </div>
  );
}
