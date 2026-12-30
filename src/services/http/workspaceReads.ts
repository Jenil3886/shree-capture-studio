type PendingRead = {
  controller: AbortController;
  promise: Promise<unknown>;
  subscribers: number;
};
type Catalogue = { scope: string; expires: number; value: unknown };

const inFlight = new Map<string, PendingRead>();
let catalogue: Catalogue | undefined;
let readRevision = 0;

type ClientPreview = {
  items: { id: string; name: string }[];
  next: string | null;
};
const clientPreviews = new Map<
  string,
  { value: ClientPreview; expires: number }
>();

export function workspaceReadGeneration() {
  return readRevision;
}

export function cachedClientPreview(scope: string, path: string) {
  const entry = clientPreviews.get(JSON.stringify([scope, path]));
  return entry && entry.expires > Date.now() ? entry.value : undefined;
}

export function rememberClientPreview(
  scope: string,
  path: string,
  generation: number,
  { items, next }: ClientPreview,
) {
  if (generation !== readRevision) return;
  const key = JSON.stringify([scope, path]);
  clientPreviews.delete(key);
  clientPreviews.set(key, {
    value: { items: items.map(({ id, name }) => ({ id, name })), next },
    expires: Date.now() + 20_000,
  });
  if (clientPreviews.size > 8)
    clientPreviews.delete(clientPreviews.keys().next().value!);
}

export function invalidateWorkspaceReadCaching() {
  catalogue = undefined;
  clientPreviews.clear();
  readRevision++;
}

export function clearWorkspaceReads() {
  invalidateWorkspaceReadCaching();
  for (const read of inFlight.values()) read.controller.abort();
  inFlight.clear();
}

export function cachedCatalogue<T>(scope: string, path: string): T | undefined {
  if (
    path === 'members/catalogue' &&
    catalogue?.scope === scope &&
    catalogue.expires > Date.now()
  )
    return catalogue.value as T;
}

export function shareWorkspaceRead<T>(
  scope: string,
  path: string,
  caller: AbortSignal,
  read: (signal: AbortSignal) => Promise<T>,
) {
  caller.throwIfAborted();
  const isCatalogue = path === 'members/catalogue';
  const revision = readRevision;
  const key = JSON.stringify([scope, path, revision]);
  let entry = inFlight.get(key);
  if (!entry) {
    const controller = new AbortController();
    const promise = Promise.resolve()
      .then(() => {
        controller.signal.throwIfAborted();
        return read(controller.signal);
      })
      .then((value) => {
        if (
          isCatalogue &&
          !controller.signal.aborted &&
          revision === readRevision
        )
          catalogue = { scope, value, expires: Date.now() + 12_000 };
        return value;
      })
      .finally(() => {
        if (inFlight.get(key) === entry) inFlight.delete(key);
      });
    entry = { controller, promise, subscribers: 0 };
    inFlight.set(key, entry);
  }
  const current = entry;
  current.subscribers++;
  return new Promise<T>((resolve, reject) => {
    function release() {
      caller.removeEventListener('abort', abort);
      current.subscribers--;
      if (!current.subscribers)
        queueMicrotask(() => {
          if (!current.subscribers && inFlight.get(key) === current) {
            inFlight.delete(key);
            current.controller.abort();
          }
        });
    }
    function abort() {
      release();
      reject(caller.reason);
    }
    caller.addEventListener('abort', abort, { once: true });
    current.promise.then(
      (value) => {
        if (caller.aborted) return;
        release();
        resolve(value as T);
      },
      (error) => {
        if (caller.aborted) return;
        release();
        reject(error);
      },
    );
  });
}
