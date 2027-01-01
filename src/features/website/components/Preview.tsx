import { useEffect, useState } from 'react';
import { apiUrl, requestJson } from '../../../services/http/request';
import { type Body, type Media, type MediaChoice } from '../model';

const sizes = { Desktop: 1000, Tablet: 768, Mobile: 390 };
export function Preview({ body, media }: { body: Body; media: MediaChoice[] }) {
  const [size, setSize] = useState<keyof typeof sizes>('Desktop');
  const [brand, setBrand] = useState<{ name?: string; logo?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    void requestJson<{ name?: string; logo?: string }>(
      '/enquiries/contact',
      { signal: controller.signal },
      { anonymous: true },
    )
      .then((brand) => {
        if (!controller.signal.aborted) setBrand(brand);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const portfolio = (
    import.meta.env.VITE_PORTFOLIO_URL || '/portfolio'
  ).replace(/\/$/, '');
  const image = (url: string) =>
    url.startsWith('/api/') ? apiUrl(url.slice(4)) : portfolio + url;
  function photo(value: Media, key: string) {
    const option = media.find(
      ({ source, id }) => source === value.source && id === value.id,
    );
    const source =
      value.source === 'editorial'
        ? apiUrl(
            '/workspace/editorial-media/preview/' + value.id + '/composition',
          )
        : option
          ? image(option.url)
          : null;
    return source ? (
      <figure key={key}>
        <img src={source} alt={value.alt} loading="lazy" />
        {value.caption && <figcaption>{value.caption}</figcaption>}
      </figure>
    ) : null;
  }
  const visible = body.sections.filter(({ visible }) => visible);
  const hero = visible.find((section) => section.type === 'hero');
  const lead =
    hero?.media.find(({ slot }) => slot === size.toLowerCase() + '-hero') ??
    hero?.media.find(({ slot }) => !slot) ??
    hero?.media[0];
  return (
    <aside className="cms-preview" aria-label="Responsive layout preview">
      <div className="cms-row cms-preview-toolbar">
        <h2>Layout preview</h2>
        <div role="group" aria-label="Preview width" className="cms-segmented">
          {(Object.keys(sizes) as (keyof typeof sizes)[]).map((choice) => (
            <button
              className="btn"
              key={choice}
              type="button"
              aria-pressed={size === choice}
              onClick={() => setSize(choice)}
            >
              {choice}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-muted">
        Local preview · Forms and links are inactive.
      </p>
      <div
        className="cms-ivory"
        data-preview-size={size.toLowerCase()}
        style={{ maxWidth: sizes[size] }}
      >
        <div className="cms-preview-brand">
          {brand?.logo ? (
            <img src={image(brand.logo)} alt={brand.name || 'Shree Capture'} />
          ) : (
            brand?.name || 'Shree Capture'
          )}
        </div>
        {lead && photo(lead, 'lead')}
        <div className="cms-preview-copy">
          <h3>{body.heading || hero?.heading || body.title}</h3>
          {body.description && <p>{body.description}</p>}
          {visible.map((section) => (
            <section key={section.key}>
              {'heading' in section &&
                section.heading &&
                section.heading !== body.heading &&
                section.heading !== body.title && <h4>{section.heading}</h4>}
              {section.type === 'hero' && section.subheading && (
                <p>{section.subheading}</p>
              )}
              {section.type === 'text' &&
                section.paragraphs.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              {'media' in section && (
                <div className="cms-preview-gallery">
                  {section.media
                    .filter(
                      (item) =>
                        section !== hero ||
                        (item !== lead && !item.slot?.endsWith('-hero')),
                    )
                    .map((value, i) => photo(value, i.toString()))}
                </div>
              )}
              {section.type === 'founders' && (
                <div className="cms-preview-gallery">
                  {section.people.map((person, i) => (
                    <div key={i}>
                      {person.image && photo(person.image, 'founder')}
                      <h4>{person.name}</h4>
                      <p>{person.role}</p>
                      <p>{person.biography}</p>
                    </div>
                  ))}
                </div>
              )}
              {'links' in section && (
                <div className="cms-row">
                  {section.links
                    .filter(({ hidden }) => !hidden)
                    .map(({ label }, i) => (
                      <span className="cms-ivory-link" key={i}>
                        {label}
                      </span>
                    ))}
                </div>
              )}
              {section.type === 'business-contact' && (
                <>
                  <p>{section.description}</p>
                  <p>
                    {section.channels
                      .map(
                        (channel) =>
                          ({
                            call: 'Call us',
                            email: 'Email us',
                            instagram: 'Instagram',
                            enquiry: 'Send an enquiry',
                          })[channel],
                      )
                      .join(' · ')}
                  </p>
                </>
              )}
            </section>
          ))}
          {body.enquiryCopy && (
            <section>
              <p>{body.enquiryCopy.instructions}</p>
              <span className="cms-ivory-link">
                {body.enquiryCopy.button || 'Send Enquiry'}
              </span>
              <h4>{body.enquiryCopy.successHeading}</h4>
              <p>{body.enquiryCopy.successMessage}</p>
            </section>
          )}
        </div>
        {body.copyright && (
          <div className="cms-preview-brand">{body.copyright}</div>
        )}
      </div>
    </aside>
  );
}
