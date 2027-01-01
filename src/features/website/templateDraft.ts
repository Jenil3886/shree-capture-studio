import type { Body, Kind, Section } from './model';

export function templateDraft(kind: Kind, name: string): Body {
  if (!['service', 'story', 'category', 'gallery'].includes(kind))
    return { title: name, sections: [] };
  const base = (key: string, order: number) => ({ key, order, visible: true });
  const sections: Section[] = [
    { ...base('hero', 0), type: 'hero', heading: name, media: [], links: [] },
  ];
  if (kind === 'story')
    sections.push(
      {
        ...base('note', 1),
        type: 'text',
        heading: 'About this story',
        paragraphs: [],
        links: [],
      },
      {
        ...base('related', 2),
        type: 'hero',
        heading: 'More stories',
        media: [],
        links: [],
        contentIds: [],
      },
    );
  if (kind === 'service')
    sections.push(
      {
        ...base('planning', 1),
        type: 'text',
        heading: 'Planning your shoot',
        paragraphs: [],
        links: [],
      },
      {
        ...base('related', 2),
        type: 'hero',
        heading: 'Related services and stories',
        media: [],
        links: [],
        contentIds: [],
      },
    );
  if (kind === 'category' || kind === 'gallery')
    sections.push(
      {
        ...base('stories', 1),
        type: 'hero',
        heading: 'Stories',
        media: [],
        links: [],
        contentIds: [],
      },
      ...(kind === 'category'
        ? [
            {
              ...base('galleries', 2),
              type: 'hero' as const,
              heading: 'Galleries',
              media: [],
              links: [],
              contentIds: [],
            },
          ]
        : []),
    );
  return {
    title: name,
    heading: name,
    layoutVersion: 1,
    sections: sections.filter((section) => section.type !== 'text'),
    presentation: {
      ...((kind === 'category' || kind === 'gallery') && { standalone: true }),
    },
  };
}
