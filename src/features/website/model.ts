import type { AccessGrant } from '../iam/accessRoles';
export const kinds = [
  'home',
  'about',
  'enquiry',
  'packages',
  'page',
  'navigation',
  'footer',
  'portfolio',
  'category',
  'gallery',
  'service',
  'story',
] as const;
export type Kind = (typeof kinds)[number];
export type Area = 'pages' | 'portfolio' | 'services' | 'stories';
export const groups: Record<Area, readonly Kind[]> = {
  pages: kinds.slice(0, 7),
  portfolio: ['portfolio', 'category', 'gallery'],
  services: ['service'],
  stories: ['story'],
};
export const names: Record<Kind, string> = {
  home: 'Homepage',
  about: 'About Us',
  enquiry: 'Contact & Enquiry',
  packages: 'Packages landing page',
  page: 'Page',
  navigation: 'Navigation',
  footer: 'Footer',
  portfolio: 'Portfolio presentation',
  category: 'Portfolio category',
  gallery: 'Portfolio gallery',
  service: 'Service',
  story: 'Story',
};
export const fixed: Partial<Record<Kind, string>> = {
  home: 'home',
  about: 'about',
  enquiry: 'enquiry',
  packages: 'packages',
  navigation: 'navigation',
  footer: 'footer',
  portfolio: 'work',
};
const family: Record<
  Kind,
  'pages' | 'portfolio' | 'services' | 'stories' | 'navigation'
> = {
  home: 'pages',
  about: 'pages',
  enquiry: 'pages',
  packages: 'pages',
  page: 'pages',
  navigation: 'navigation',
  footer: 'navigation',
  portfolio: 'portfolio',
  category: 'portfolio',
  gallery: 'portfolio',
  service: 'services',
  story: 'stories',
};
export function access(
  owner: boolean,
  grant: AccessGrant | undefined,
  ability: 'drafts' | 'edit' | 'create' | 'seo' | 'preview',
  kind: Kind,
) {
  return (
    owner ||
    (grant?.scope === 'all' &&
      grant.drafts === true &&
      grant[ability] === true &&
      grant[family[kind]] === true)
  );
}
export const destinations = [
  '/',
  '/about',
  '/#about',
  '/enquiry',
  '/work',
  '/packages',
  '/stories',
  '/services/wedding-photography',
  '/services/portrait-photography',
  '/work?category=wedding',
  '/work?category=portrait',
  '/work?category=travel',
];
export const destinationPattern =
  /^\/(?:pages|services|story|work\/(?:category|gallery))\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
export type Channel = 'call' | 'email' | 'instagram' | 'enquiry';
export type Media = {
  source: 'placement' | 'branding' | 'editorial';
  decorative?: boolean;
  slot?: string;
  target?: string;
  id: string;
  alt: string;
  caption?: string;
};
export type MediaChoice = {
  source: Media['source'];
  id: string;
  label: string;
  url: string;
};
export type Cta = { label: string; to: string; hidden?: boolean };
type Base = {
  key: string;
  order: number;
  visible: boolean;
  eyebrow?: string;
  accent?: string;
  supporting?: string;
  contentIds?: string[];
};
export type Section = Base &
  (
    | {
        type: 'hero';
        heading: string;
        subheading?: string;
        media: Media[];
        links: Cta[];
      }
    | { type: 'text'; heading?: string; paragraphs: string[]; links: Cta[] }
    | { type: 'gallery'; heading?: string; media: Media[] }
    | {
        type: 'founders';
        heading?: string;
        people: {
          name: string;
          id?: 'prince' | 'darshan' | 'jenil';
          role: string;
          experience?: string;
          biography?: string;
          image?: Media;
        }[];
      }
    | { type: 'links'; heading?: string; links: Cta[] }
    | {
        type: 'business-contact';
        heading: string;
        description?: string;
        channels: Channel[];
      }
  );
export type Body = {
  title: string;
  layoutVersion?: 1;
  presentation?: {
    label?: string;
    location?: string;
    occasion?: string;
    category?: string;
    frame?: 'portrait' | 'wide' | 'landscape' | 'standard';
    standalone?: boolean;
  };
  heading?: string;
  description?: string;
  sections: Section[];
  seo?: {
    title: string;
    description: string;
    socialTitle?: string;
    socialDescription?: string;
    noindex?: boolean;
    routeSlug?: string;
    image?: Media;
  };
  enquiryCopy?: {
    instructions?: string;
    button?: string;
    successHeading?: string;
    successMessage?: string;
  };
  copyright?: string;
};
export type Head = {
  _id: string;
  name: string;
  slug: string;
  kind: Kind;
  revision: number;
  updatedAt: string;
  status: 'draft' | 'unpublished' | 'archived';
};
export type Draft = {
  fixedUrl?: boolean;
  head: Head;
  selected: { revision: number; body: Body; createdAt: string };
  publishedRevision: number | null;
  published: { body: Body; path?: string } | null;
};
export type Revision = {
  revision: number;
  createdAt: string;
  restoredFrom?: number;
};
export type State = 'changed' | 'verified' | 'unpublished' | 'archived';
export const states: Record<State, string> = {
  changed: 'Draft changes',
  verified: 'Verified locally',
  unpublished: 'Unpublished',
  archived: 'Archived',
};
export type Row = Head & {
  path: string | null;
  protected: boolean;
  publishedRevision: number | null;
  editorialState: State;
};
export type Release = {
  _id: string;
  status: 'prepared' | 'activated-local' | 'failed';
  checksum: string;
  previous: string | null;
  createdAt: string;
  activatedAt?: string;
  routeCount: number;
  contentCount: number;
  failure?: string;
  rollbackOf?: string;
};
export type Overview = {
  managedPages?: number;
  issues?: { id: string; name: string }[];
  counts: Partial<Record<State, number>>;
  recent: Head[];
  system: Head[];
  activeRelease: Release | null;
  releases: Release[];
  canPrepareRelease?: boolean;
  localSimulation: boolean;
};
export type Receipt = {
  id: string;
  revision?: number;
  status: string;
  failure?: string;
};
export type EditorValue = { name: string; body: Body };
export function routeFor(kind: Kind, slug: string) {
  if (kind === 'home') return '/';
  if (kind === 'navigation' || kind === 'footer') return null;
  if (fixed[kind] || (kind === 'page' && slug === 'stories')) return '/' + slug;
  const prefixes = {
    page: 'pages',
    category: 'work/category',
    gallery: 'work/gallery',
    service: 'services',
    story: 'story',
  };
  return '/' + prefixes[kind as keyof typeof prefixes] + '/' + slug;
}
export function showDate(date: string) {
  return new Date(date).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
