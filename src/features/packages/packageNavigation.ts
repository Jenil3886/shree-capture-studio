export const editorSections = [
  ['details', 'Package Details & Photography Team'],
  ['deliverables', 'Deliverables'],
  ['pricing', 'Pricing & Terms'],
] as const;

export type EditorSection = (typeof editorSections)[number][0];

export type PackageView = 'share' | 'website' | 'history';

export type PackageActionRecord = {
  id: string;
  version: number;
  revision: number;
  name: string;
  totalPaise?: number;
  archived?: boolean;
};

export const packagePath = (id: string, extra = '') => '?id=' + id + extra;

export const estimatePath = (id: string, version: number) =>
  '/estimates/structured/new?package=' + id + '&packageVersion=' + version;
