/* global AbortController */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cachedCatalogue,
  cachedClientPreview,
  rememberClientPreview,
  workspaceReadGeneration,
  clearWorkspaceReads,
  invalidateWorkspaceReadCaching,
  shareWorkspaceRead,
} from '../src/services/http/workspaceReads.ts';

test('concurrent reads share transport within one account and cancel independently', async () => {
  const first = new AbortController();
  const second = new AbortController();
  const different = new AbortController();
  let calls = 0;
  let finish;
  const read = (signal) =>
    new Promise((resolve) => {
      assert.equal(signal.aborted, false);
      calls++;
      finish = resolve;
    });
  const a = shareWorkspaceRead('owner', 'clients', first.signal, read);
  const b = shareWorkspaceRead('owner', 'clients', second.signal, read);
  const c = shareWorkspaceRead(
    'manager',
    'clients',
    different.signal,
    async () => {
      calls++;
      return 'manager';
    },
  );
  first.abort();
  await assert.rejects(a, { name: 'AbortError' });
  finish('owner');
  assert.deepEqual(await Promise.all([b, c]), ['owner', 'manager']);
  assert.equal(calls, 2);
});

test('only the current account can reuse catalogue data, and writes and logout invalidate it', async () => {
  const path = 'members/catalogue';
  const signal = new AbortController().signal;
  await shareWorkspaceRead('owner', path, signal, async () => ['Skill']);
  assert.deepEqual(cachedCatalogue('owner', path), ['Skill']);
  assert.equal(cachedCatalogue('manager', path), undefined);
  assert.equal(cachedCatalogue('owner', 'billing'), undefined);

  let finish;
  const earlier = shareWorkspaceRead(
    'owner',
    path,
    signal,
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await Promise.resolve();
  invalidateWorkspaceReadCaching();
  assert.equal(cachedCatalogue('owner', path), undefined);
  const newer = shareWorkspaceRead('owner', path, signal, async () => [
    'Updated',
  ]);
  await newer;
  finish(['Old snapshot']);
  await earlier;
  assert.deepEqual(cachedCatalogue('owner', path), ['Updated']);
  clearWorkspaceReads();
  assert.equal(cachedCatalogue('owner', path), undefined);
});

test('client previews strip contacts and balances and cannot survive a write or scope change', () => {
  const generation = workspaceReadGeneration();
  const path = 'clients?';
  const page = {
    items: [
      {
        id: 'one',
        name: 'Client One',
        phone: 'private',
        outstandingPaise: 500,
      },
    ],
    next: null,
  };
  rememberClientPreview('owner', path, generation, page);
  assert.deepEqual(cachedClientPreview('owner', path), {
    items: [{ id: 'one', name: 'Client One' }],
    next: null,
  });
  assert.equal(cachedClientPreview('manager', path), undefined);
  assert.equal(cachedClientPreview('owner', 'clients?q=another'), undefined);
  invalidateWorkspaceReadCaching();
  rememberClientPreview('owner', path, generation, page);
  assert.equal(cachedClientPreview('owner', path), undefined);
  rememberClientPreview('owner', path, workspaceReadGeneration(), page);
  clearWorkspaceReads();
  assert.equal(cachedClientPreview('owner', path), undefined);
});
