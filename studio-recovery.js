/* global window, document, navigator, fetch, AbortController, AbortSignal, connectionCopy, connectionRetryDelays, connectionTimeout, maxConnectionRetryWait, readRetryAfter, isServiceStarting, recoveryReloadKey */
(() => {
  const view = document.querySelector('.connection-screen');
  const title = document.querySelector('#connection-title');
  const detail = document.querySelector('.connection-description');
  const retry = document.querySelector('button.connection-retry');
  const label = retry.querySelector('span');
  const initial = view.dataset.state;
  let active;

  function show(state, busy = false) {
    view.dataset.state = state;
    view.dataset.busy = String(busy);
    title.textContent = connectionCopy[state].title;
    detail.textContent = connectionCopy[state].description;
    retry.disabled = busy;
    label.textContent = busy ? 'Checking connection…' : 'Try again';
  }

  function wait(ms, signal) {
    return new Promise((resolve) => {
      if (signal.aborted) {
        resolve();
        return;
      }
      const stop = () => {
        window.clearTimeout(timer);
        signal.removeEventListener('abort', stop);
        resolve();
      };
      const timer = window.setTimeout(stop, ms);
      signal.addEventListener('abort', stop, { once: true });
    });
  }

  async function recover(initialWait = 0) {
    if (active) return;
    const controller = new AbortController();
    active = controller;
    const { signal } = controller;
    let state = initialWait ? view.dataset.state : 'opening';
    show(state, true);
    try {
      await wait(initialWait, signal);
      for (const delay of [...connectionRetryDelays, null]) {
        if (signal.aborted) return;
        let retryAfter = 0;
        try {
          const response = await fetch(window.location.href, {
            cache: 'no-store',
            signal: AbortSignal.any([
              signal,
              AbortSignal.timeout(connectionTimeout),
            ]),
          });
          if (
            response.ok &&
            response.headers.get('Content-Type')?.startsWith('text/html')
          ) {
            await response.text();
            if (signal.aborted) return;
            try {
              window.sessionStorage.setItem(
                recoveryReloadKey,
                String(Date.now()),
              );
            } catch {
              // A blocked storage policy does not prevent retrying the page.
            }
            show('reachable', true);
            window.location.reload();
            return;
          }
          const hint = response.headers.get('Retry-After');
          retryAfter = readRetryAfter(hint) ?? 0;
          if (
            response.status === 503 &&
            hint &&
            response.headers.get('Content-Type')?.startsWith('application/json')
          ) {
            const payload = await response.json().catch(() => null);
            state = isServiceStarting(response.status, hint, payload)
              ? 'initializing'
              : 'unavailable';
          } else {
            void response.body?.cancel().catch(() => {});
            if (response.status === 401 || response.status === 403) {
              state = response.status === 401 ? 'sign-in' : 'forbidden';
              break;
            }
            state = [429, 502, 503, 504].includes(response.status)
              ? 'unavailable'
              : 'network';
          }
        } catch (error) {
          if (signal.aborted) return;
          state =
            error?.name === 'TimeoutError'
              ? 'timeout'
              : navigator.onLine === false
                ? 'offline'
                : 'network';
        }
        if (delay === null || retryAfter > maxConnectionRetryWait) break;
        show(state, true);
        await wait(Math.max(delay, retryAfter), signal);
      }
      if (!signal.aborted) show(state);
    } finally {
      if (active === controller && view.dataset.state !== 'reachable')
        active = undefined;
    }
  }

  retry.addEventListener('click', () => void recover());
  window.addEventListener('online', () => void recover());
  // A network fallback means the worker already failed a real navigation.
  // Retry the shell even when the OS cannot see the public internet.
  if (initial === 'network' && navigator.onLine === false) show('offline');
  if (!['initializing', 'network', 'unavailable', 'timeout'].includes(initial))
    return;

  // A failed navigation after a successful probe returns to manual recovery.
  try {
    const previous = Number(window.sessionStorage.getItem(recoveryReloadKey));
    if (previous > Date.now() - 45_000) return;
  } catch {
    // Without storage, avoid a reload loop and leave the retry control available.
    return;
  }
  const initialWait = Math.max(
    connectionRetryDelays[0],
    Number(view.dataset.retryDelay),
  );
  if (initialWait <= maxConnectionRetryWait) void recover(initialWait);
})();
