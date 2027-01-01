import { useState } from 'react';
import { ContentSelection } from './ContentSelection';
import type { Kind, Media, MediaChoice, Section } from '../model';
import {
  collection,
  LinkFields,
  MediaField,
  moveItem,
  Order,
  Text,
} from './Fields';

const labels: Record<Section['type'], string> = {
  hero: 'Hero photograph & heading',
  text: 'Editorial text',
  gallery: 'Photo gallery',
  links: 'Links',
  founders: 'Founder profiles',
  'business-contact': 'Contact presentation',
};
function createSection(type: Section['type'], order: number): Section {
  const base = { key: 'section-' + crypto.randomUUID(), order, visible: true };
  switch (type) {
    case 'hero':
      return { ...base, type, heading: '', media: [], links: [] };
    case 'text':
      return { ...base, type, paragraphs: [''], links: [] };
    case 'gallery':
      return { ...base, type, media: [] };
    case 'links':
      return { ...base, type, links: [{ label: '', to: '/' }] };
    case 'founders':
      return { ...base, type, people: [{ name: '', role: '' }] };
    case 'business-contact':
      return { ...base, type, heading: '', channels: ['enquiry'] };
  }
}
export function Sections({
  items,
  kind,
  media,
  onChange,
  exact,
}: {
  items: Section[];
  kind: Kind;
  media: MediaChoice[];
  onChange: (items: Section[]) => void;
  exact?: boolean;
}) {
  const [opened, setOpened] = useState<string | undefined>(items[0]?.key);
  const types: Section['type'][] =
    kind === 'navigation'
      ? ['links']
      : kind === 'footer'
        ? ['text', 'links', 'business-contact']
        : [
            'hero',
            'text',
            'gallery',
            'links',
            ...(kind === 'about' ? ['founders' as const] : []),
            ...(kind === 'enquiry' || kind === 'about'
              ? ['business-contact' as const]
              : []),
          ];
  const [type, setType] = useState<Section['type']>(types[0]);
  const update = (next: Section[]) =>
    onChange(next.map((item, order) => ({ ...item, order })));
  const additions: {
    key: string;
    label: string;
    type: 'text' | 'gallery' | 'hero';
  }[] =
    kind === 'story'
      ? [
          { key: 'cover', label: 'Story card cover', type: 'gallery' },
          { key: 'gallery', label: 'Story gallery', type: 'gallery' },
          { key: 'note', label: 'Story content', type: 'text' },
          { key: 'enquiry', label: 'Enquiry', type: 'hero' },
        ]
      : kind === 'service'
        ? [
            { key: 'gallery', label: 'Service gallery', type: 'gallery' },
            { key: 'planning', label: 'Planning', type: 'text' },
            { key: 'details', label: 'Service details', type: 'text' },
          ]
        : kind === 'packages'
          ? [{ key: 'explanation', label: 'Package guidance', type: 'text' }]
          : kind === 'portfolio' ||
              kind === 'category' ||
              kind === 'gallery' ||
              kind === 'page'
            ? [{ key: 'gallery', label: 'Photographs', type: 'gallery' }]
            : [];
  return (
    <div className="cms-stack">
      <h2 className="cms-subhead">Page sections</h2>
      {items.map((section, index) => (
        <section className="cms-section" key={section.key}>
          <div className="cms-section-bar">
            <button
              type="button"
              className="cms-section-toggle"
              aria-expanded={opened === section.key}
              onClick={() =>
                setOpened(opened === section.key ? undefined : section.key)
              }
            >
              {'heading' in section && section.heading
                ? section.heading
                : labels[section.type]}
              {!section.visible && (
                <span className="text-muted"> · Hidden</span>
              )}
            </button>
            {(!exact || kind === 'home') && (
              <Order
                index={index}
                length={items.length}
                label={labels[section.type]}
                move={(a, b) => update(moveItem(items, a, b))}
              />
            )}
          </div>
          {opened === section.key && (
            <div className="cms-stack cms-section-body">
              {(!exact ||
                (section.key !== 'hero' && section.key !== 'links')) && (
                <label>
                  <input
                    type="checkbox"
                    checked={section.visible}
                    onChange={(event) =>
                      update(
                        collection(items, index, {
                          ...section,
                          visible: event.target.checked,
                        }),
                      )
                    }
                  />{' '}
                  Show section
                </label>
              )}
              <SectionContent
                kind={kind}
                section={section}
                media={media}
                shell={kind === 'navigation' || kind === 'footer'}
                exact={exact}
                onChange={(value) => update(collection(items, index, value))}
              />
              {!exact && (
                <button
                  type="button"
                  className="btn cms-self"
                  onClick={() => update(collection(items, index, undefined))}
                >
                  Remove section
                </button>
              )}
            </div>
          )}
        </section>
      ))}
      {exact &&
        additions
          .filter(({ key }) => !items.some((item) => item.key === key))
          .map(({ key, label, type }) => (
            <button
              className="btn cms-self"
              type="button"
              key={key}
              onClick={() => {
                const next = {
                  ...createSection(type, items.length),
                  key,
                  heading: label,
                };
                update([...items, next]);
                setOpened(key);
              }}
            >
              Add {label.toLowerCase()}
            </button>
          ))}
      {exact &&
        kind === 'about' &&
        !items.some(({ key }) => key === 'behind-scenes') && (
          <button
            type="button"
            className="btn cms-self"
            onClick={() => {
              update([
                ...items,
                {
                  key: 'behind-scenes',
                  order: items.length,
                  visible: true,
                  type: 'gallery',
                  heading: 'Behind the scenes',
                  media: [],
                },
              ]);
              setOpened('behind-scenes');
            }}
          >
            Add behind-the-scenes photos
          </button>
        )}
      {!exact && (
        <div className="cms-row">
          <label className="cms-field">
            <span>Section type</span>
            <select
              className="field"
              value={type}
              onChange={(event) =>
                setType(event.target.value as Section['type'])
              }
            >
              {types.map((option) => (
                <option key={option} value={option}>
                  {labels[option]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn"
            disabled={items.length >= 24}
            onClick={() => {
              const next = createSection(type, items.length);
              update([...items, next]);
              setOpened(next.key);
            }}
          >
            Add section
          </button>
        </div>
      )}
    </div>
  );
}

function SectionContent({
  section,
  kind,
  media,
  shell,
  exact,
  onChange,
}: {
  section: Section;
  kind: Kind;
  media: MediaChoice[];
  shell: boolean;
  exact?: boolean;
  onChange: (section: Section) => void;
}) {
  const [adding, setAdding] = useState(false);
  const title = 'heading' in section ? section.heading : undefined;
  const imageList = 'media' in section ? section.media : undefined;
  const relatedKinds: Kind[] =
    section.key === 'services' && kind === 'home'
      ? ['service']
      : section.key === 'collections'
        ? ['category']
        : section.key === 'galleries'
          ? ['gallery']
          : section.key === 'related' && kind === 'service'
            ? ['service', 'story']
            : ['stories', 'featured', 'moments', 'related'].includes(
                  section.key,
                )
              ? ['story']
              : [];
  function setMedia(items: Media[]) {
    if ('media' in section) onChange({ ...section, media: items });
  }
  return (
    <>
      {exact && relatedKinds.length > 0 && (
        <ContentSelection
          allowed={relatedKinds}
          value={section.contentIds}
          onChange={(contentIds) => onChange({ ...section, contentIds })}
        />
      )}
      {(!exact || section.key !== 'hero') && (
        <Text
          label={section.type === 'hero' ? 'Hero heading' : 'Section heading'}
          value={title}
          required={
            section.type === 'hero' || section.type === 'business-contact'
          }
          onChange={(heading) => {
            if (section.type === 'hero' || section.type === 'business-contact')
              onChange({ ...section, heading });
            else onChange({ ...section, heading: heading || undefined });
          }}
        />
      )}
      {(
        [
          ['eyebrow', 'Overline', 120],
          ['accent', 'Emphasized heading text', 120],
          ['supporting', 'Section description', 500],
        ] as const
      ).map(([key, label, max]) => (
        <Text
          key={key}
          label={label}
          max={max}
          value={section[key]}
          multiline={key === 'supporting'}
          onChange={(value) =>
            onChange({ ...section, [key]: value || undefined })
          }
        />
      ))}
      {section.type === 'hero' && (
        <Text
          label="Hero supporting text"
          value={section.subheading}
          max={240}
          onChange={(subheading) =>
            onChange({ ...section, subheading: subheading || undefined })
          }
        />
      )}
      {section.type === 'text' && (
        <div className="cms-stack">
          {section.paragraphs.map((paragraph, i) => (
            <div key={i} className="cms-stack">
              <Text
                label={'Paragraph ' + (i + 1)}
                value={paragraph}
                max={1800}
                multiline
                required
                onChange={(value) =>
                  onChange({
                    ...section,
                    paragraphs: collection(section.paragraphs, i, value),
                  })
                }
              />
              {section.paragraphs.length > 1 && (
                <button
                  type="button"
                  className="btn cms-self"
                  onClick={() =>
                    onChange({
                      ...section,
                      paragraphs: collection(section.paragraphs, i, undefined),
                    })
                  }
                >
                  Remove paragraph
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="btn cms-self"
            disabled={section.paragraphs.length >= 10}
            onClick={() =>
              onChange({ ...section, paragraphs: [...section.paragraphs, ''] })
            }
          >
            Add paragraph
          </button>
        </div>
      )}
      {'links' in section && (
        <LinkFields
          links={section.links}
          limit={section.type === 'hero' ? 3 : section.type === 'text' ? 5 : 20}
          visibility={shell}
          onChange={(links) => onChange({ ...section, links })}
        />
      )}
      {imageList && (
        <div className="cms-stack">
          {imageList.map((value, i) => (
            <fieldset key={i} className="cms-fieldset">
              <legend>
                {value.target
                  ? 'Image · ' + value.target.replaceAll('-', ' ')
                  : 'Image ' + (i + 1)}
              </legend>
              <Text
                label="Template image placement"
                value={value.target}
                max={80}
                onChange={(target) =>
                  setMedia(
                    collection(imageList, i, {
                      ...value,
                      target: target || undefined,
                    }),
                  )
                }
              />
              <MediaField
                label={'Approved image ' + (i + 1)}
                value={value}
                choices={media}
                onChange={(next) => setMedia(collection(imageList, i, next))}
              />
              <Order
                index={i}
                length={imageList.length}
                label={'image ' + (i + 1)}
                move={(a, b) => setMedia(moveItem(imageList, a, b))}
              />
            </fieldset>
          ))}
          {adding ? (
            <MediaField
              label="Add approved image"
              choices={media}
              onChange={(value) => {
                if (value) setMedia([...imageList, value]);
                setAdding(false);
              }}
            />
          ) : (
            <button
              type="button"
              className="btn cms-self"
              disabled={imageList.length >= (section.type === 'hero' ? 8 : 30)}
              onClick={() => setAdding(true)}
            >
              Add image
            </button>
          )}
        </div>
      )}
      {section.type === 'founders' && (
        <div className="cms-stack">
          {section.people.map((person, i) => (
            <fieldset key={i} className="cms-fieldset">
              <legend>{person.name || 'Founder ' + (i + 1)}</legend>
              <div className="cms-columns">
                <Text
                  label="Founder name"
                  max={80}
                  value={person.name}
                  required
                  onChange={(name) =>
                    onChange({
                      ...section,
                      people: collection(section.people, i, {
                        ...person,
                        name,
                      }),
                    })
                  }
                />
                <Text
                  label="Founder role"
                  value={person.role}
                  max={120}
                  required
                  onChange={(role) =>
                    onChange({
                      ...section,
                      people: collection(section.people, i, {
                        ...person,
                        role,
                      }),
                    })
                  }
                />
              </div>
              <Text
                label="Experience"
                max={160}
                value={person.experience}
                onChange={(experience) =>
                  onChange({
                    ...section,
                    people: collection(section.people, i, {
                      ...person,
                      experience: experience || undefined,
                    }),
                  })
                }
              />
              <Text
                label="Founder introduction"
                max={600}
                multiline
                value={person.biography}
                onChange={(biography) =>
                  onChange({
                    ...section,
                    people: collection(section.people, i, {
                      ...person,
                      biography: biography || undefined,
                    }),
                  })
                }
              />
              <MediaField
                label="Founder photograph"
                choices={media}
                value={person.image}
                onChange={(image) =>
                  onChange({
                    ...section,
                    people: collection(section.people, i, { ...person, image }),
                  })
                }
              />
              <button
                className="btn cms-self"
                type="button"
                disabled={section.people.length === 1}
                onClick={() =>
                  onChange({
                    ...section,
                    people: collection(section.people, i, undefined),
                  })
                }
              >
                Remove profile
              </button>
            </fieldset>
          ))}
          <button
            className="btn cms-self"
            type="button"
            disabled={section.people.length >= 8}
            onClick={() =>
              onChange({
                ...section,
                people: [...section.people, { name: '', role: '' }],
              })
            }
          >
            Add profile
          </button>
        </div>
      )}
      {section.type === 'business-contact' && (
        <>
          <Text
            label="Contact card text"
            value={section.description}
            max={300}
            onChange={(description) =>
              onChange({ ...section, description: description || undefined })
            }
          />
          {(['call', 'email', 'instagram', 'enquiry'] as const).map(
            (channel) => (
              <label key={channel}>
                <input
                  type="checkbox"
                  checked={section.channels.includes(channel)}
                  onChange={(event) => {
                    onChange({
                      ...section,
                      channels: event.target.checked
                        ? [...section.channels, channel]
                        : section.channels.filter((value) => value !== channel),
                    });
                  }}
                />{' '}
                {channel}
              </label>
            ),
          )}
        </>
      )}
    </>
  );
}
