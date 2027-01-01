import { postJson, requestJson } from '../../services/http/request';
import { routeFor, type Kind, type Receipt } from './model';

export function localSiteOrigin() {
  const origin = document.querySelector<HTMLMetaElement>(
    'meta[name="shree-local-site"]',
  )?.content;
  return origin &&
    /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) &&
    window.location.hostname === '127.0.0.1'
    ? origin
    : undefined;
}

export const exactPreviewPaths: Partial<Record<Kind, string>> = {
  home: '/',
  about: '/about',
  enquiry: '/enquiry',
  navigation: '/',
  footer: '/',
  packages: '/packages',
  portfolio: '/work',
};
export function exactPath(kind: Kind, slug: string) {
  if (exactPreviewPaths[kind]) return exactPreviewPaths[kind];
  if (
    ['story', 'service', 'category', 'gallery'].includes(kind) ||
    (kind === 'page' && slug === 'stories')
  )
    return routeFor(kind, slug) ?? undefined;
}

export async function verifyLocalSite(release: string) {
  let receipt = await requestJson<Receipt>(
    '/workspace/website-local/build',
    postJson({ release }),
    {
      checkSession: true,
      includeErrorDetails: true,
    },
  );
  const deadline = Date.now() + 100_000;
  while (
    receipt.status === 'building locally' ||
    receipt.status === 'verifying'
  ) {
    if (Date.now() > deadline)
      throw new Error(
        'Local verification is still running. Open Review Changes to check the release.',
      );
    await new Promise<void>((resolve) => setTimeout(resolve, 500));
    receipt = await requestJson<Receipt>(
      '/workspace/website-local/status/' + release,
      undefined,
      {
        checkSession: true,
      },
    );
  }
  if (receipt.status === 'idle')
    throw new Error(
      'The local verifier restarted. Verify the prepared release again.',
    );
  return receipt;
}

// CMS activation selects the local snapshot. Only a verified publishing job
// establishes that its public HTML was independently checked.
export function hasLocalPublisher() {
  return Boolean(
    localSiteOrigin() &&
    document.querySelector('meta[name="shree-local-publisher"]'),
  );
}
export function localSnapshotLabel() {
  return hasLocalPublisher() ? 'Local snapshot' : 'Verified locally';
}
