import { useState } from 'react';
import { Link } from 'react-router-dom';
import source from '../import-source.json';
import { useWebsiteRead } from '../api';
import { Feedback, PageTitle } from '../components/Shell';
import { names, routeFor, type Kind } from '../model';

type Conflict = {
  _id: string;
  kind: Kind;
  slug: string;
  name: string;
  revision: number;
};
export default function ImportReview() {
  const [selected, setSelected] = useState(0);
  const read = useWebsiteRead<Conflict[]>(
    '/editor/import-conflicts?keys=' +
      encodeURIComponent(
        source.records.map(({ kind, slug }) => kind + ':' + slug).join(','),
      ),
  );
  const record = source.records[selected];
  const path = routeFor(record.kind as Kind, record.slug);
  const evidence = source.evidence.find(({ path: route }) => route === path);
  const conflict = read.data?.find(
    ({ kind, slug }) => kind === record.kind && slug === record.slug,
  );
  const media = record.body.sections.flatMap((section) =>
    'media' in section && section.media ? section.media : [],
  );
  const issues = [
    ...(!record.body.heading && path ? ['Page heading missing'] : []),
    ...(!record.body.seo && path ? ['SEO title or description missing'] : []),
    ...(!record.body.sections.length ? ['Editorial sections missing'] : []),
  ];
  return (
    <>
      <PageTitle
        title="Review source content"
        detail={
          source.evidence.length +
          ' public routes · ' +
          source.records.length +
          ' extracted records'
        }
      />
      <p className="text-muted">
        This inventory is read-only. Existing drafts and the public website stay
        in place.
      </p>
      <label className="cms-field cms-self">
        <span>Source record</span>
        <select
          className="field"
          value={selected}
          onChange={(event) => setSelected(Number(event.target.value))}
        >
          {source.records.map(({ kind, slug, name }, index) => (
            <option value={index} key={kind + ':' + slug}>
              {name} · {names[kind as Kind]}
            </option>
          ))}
        </select>
      </label>
      <section className="cms-panel cms-stack">
        <h2 className="cms-subhead">{record.name}</h2>
        <p>{evidence?.canonical ?? path ?? 'Shared website content'}</p>
        <Feedback read={read}>
          <p>
            {conflict ? (
              <Link
                className="text-accent underline"
                to={'/website/editor/' + conflict._id}
              >
                Existing draft · Revision {conflict.revision}
              </Link>
            ) : (
              'No existing draft for this content.'
            )}
          </p>
        </Feedback>
        <p role="status">
          {issues.length
            ? issues.join(' · ')
            : 'Required source fields present.'}
        </p>
        {record.body.description && <p>{record.body.description}</p>}
        {record.body.sections.map((section) => (
          <details className="cms-fieldset" key={section.key}>
            <summary>
              {('heading' in section && section.heading) || section.type}
            </summary>
            {'paragraphs' in section &&
              section.paragraphs?.map((copy, i) => <p key={i}>{copy}</p>)}
            {'links' in section &&
              section.links?.map((link) => (
                <p key={link.to}>
                  {link.label} · {link.to}
                </p>
              ))}
            {'people' in section &&
              section.people?.map((person) => (
                <p key={person.name}>
                  {person.name} · {person.role}
                </p>
              ))}
          </details>
        ))}
        {media.length > 0 && (
          <div className="cms-stack">
            <h3>Image references</h3>
            <ul className="cms-simple-list">
              {media.map(({ id, alt }, i) => (
                <li key={id + ':' + i}>
                  <span>{alt}</span>
                  <code>{id}</code>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
