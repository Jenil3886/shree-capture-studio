/* global self, caches, Response, URL, fetch, ASSET_LIST, BUILD_ID, THEME_CSS, APPEARANCE_SCRIPT, APPEARANCE_HASH, AbortSignal, CONNECTION_TIMEOUT, RECOVERY_CSS, RECOVERY_SCRIPT, RECOVERY_HASH, RECOVERY_COPY, RECOVERY_ART, RECOVERY_NOTE, RECOVERY_LOGOS, readRetryAfter, isServiceStarting */
const prefix = 'shree-studio-static-';
const version = prefix + BUILD_ID;
const allowed = new Set(ASSET_LIST);
const scope = new URL(self.registration.scope);

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== version)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'apply-update') event.waitUntil(self.skipWaiting());
});

async function staticFile(url) {
  const cache = await caches.open(version).catch(() => null);
  const cached = await cache?.match(url.href).catch(() => undefined);
  if (cached) return cached;
  const response = await fetch(url.href, {
    credentials: 'omit',
    redirect: 'error',
  });
  const type = response.headers.get('Content-Type') || '';
  const expected = url.pathname.endsWith('.js')
    ? /^(application|text)\/javascript\b/i
    : url.pathname.endsWith('.css')
      ? /^text\/css\b/i
      : /^font\/woff2\b/i;
  if (
    response.status === 200 &&
    expected.test(type) &&
    !/no-store|private/i.test(response.headers.get('Cache-Control') || '') &&
    !response.headers.has('Content-Disposition')
  ) {
    await cache?.put(url.href, response.clone()).catch(() => {});
  }
  return response;
}

function recoveryScreen(state, failedResponse) {
  const { title, description } = RECOVERY_COPY[state];
  const hint = failedResponse?.headers.get('Retry-After') ?? null;
  const retryDelay = readRetryAfter(hint) ?? 0;
  const marks = Object.entries(RECOVERY_ART.marks)
    .map(
      ([mark, path]) =>
        `<path class="connection-mark" data-mark="${mark}" d="${path}"/>`,
    )
    .join('');
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <title>Shree Capture Studio</title><script>${APPEARANCE_SCRIPT}</script><style>
  ${THEME_CSS}
  body{margin:0;font:14px/1.5 system-ui,sans-serif}
  ${RECOVERY_CSS}
  </style></head><body>
  <main class="connection-screen" data-state="${state}" data-retry-delay="${retryDelay}">
    <div class="connection-content">
      <span class="studio-wordmark">
        <img class="studio-logo-dark" src="${RECOVERY_LOGOS.dark}" width="900" height="251" alt="Shree Capture">
        <img class="studio-logo-light" src="${RECOVERY_LOGOS.light}" width="900" height="255" alt="Shree Capture">
      </span>
      <svg class="connection-art" viewBox="0 0 128 112" fill="none" aria-hidden="true">
        <path class="connection-frame" d="${RECOVERY_ART.frame}"/>
        <path class="connection-signal" d="${RECOVERY_ART.signal}"/>
        <circle class="connection-badge" cx="102" cy="69" r="16"/>
        ${marks}
      </svg>
      <section class="connection-message" aria-labelledby="connection-title">
        <div role="status" aria-atomic="true">
          <h1 id="connection-title">${title}</h1>
          <p class="connection-description">${description}</p>
        </div>
        <button class="connection-retry" type="button">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6M4 14a8 8 0 0 0 14 3l3-3m0 6v-6h-6"/></svg>
          <span>Try again</span>
        </button>
        <noscript><a class="connection-retry" href="">Reload Studio</a></noscript>
      </section>
      <p class="connection-note">${RECOVERY_NOTE}</p>
    </div>
  </main><script>${RECOVERY_SCRIPT}</script></body></html>`,
    {
      status: failedResponse?.status ?? 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        ...(hint ? { 'Retry-After': hint } : {}),
        'Content-Security-Policy': `default-src 'none'; script-src 'sha256-${APPEARANCE_HASH}' 'sha256-${RECOVERY_HASH}'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'`,
      },
    },
  );
}

async function navigate(request) {
  const deadline = AbortSignal.timeout(CONNECTION_TIMEOUT);
  try {
    const response = await fetch(request, {
      signal: AbortSignal.any([request.signal, deadline]),
    });
    if (![502, 503, 504].includes(response.status)) return response;
    let state = 'unavailable';
    const hint = response.headers.get('Retry-After');
    if (
      response.status === 503 &&
      hint &&
      response.headers.get('Content-Type')?.startsWith('application/json')
    ) {
      const payload = await response.json().catch(() => null);
      if (isServiceStarting(response.status, hint, payload))
        state = 'initializing';
    } else {
      void response.body?.cancel().catch(() => {});
    }
    return recoveryScreen(state, response);
  } catch {
    return recoveryScreen(deadline.aborted ? 'unavailable' : 'network');
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (
    request.method !== 'GET' ||
    request.headers.has('Authorization') ||
    request.headers.has('Range')
  )
    return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  if (
    request.mode === 'navigate' &&
    url.pathname.startsWith(scope.pathname) &&
    !url.pathname.includes('.')
  ) {
    event.respondWith(navigate(request));
  } else if (
    !url.search &&
    allowed.has(url.pathname) &&
    ['script', 'style', 'font'].includes(request.destination) &&
    request.cache !== 'no-store'
  ) {
    event.respondWith(staticFile(url));
  }
});
