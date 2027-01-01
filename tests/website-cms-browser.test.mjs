/* global fetch, URL, crypto, performance, document, innerWidth, localStorage */
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { env } from 'node:process';
import { join } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright-core';

const origin = env.STUDIO_TEST_CMS_ORIGIN;
const exe = env.STUDIO_TEST_CHROME;
const output = env.STUDIO_TEST_CMS_ARTIFACTS;
const cms = '/api/workspace/website';
const password = 'Local-Phase3B-Review-Only!';
const targets = [
  '/website',
  '/website/pages',
  '/website/portfolio',
  '/website/services',
  '/website/stories',
  '/website/review',
  '/website/import',
];

test(
  'Owner CMS workflow with real production Studio and isolated MongoDB',
  { skip: !origin || !exe, timeout: 240000 },
  async (t) => {
    assert.match(origin, /^http:\/\/127\.0\.0\.1:519[34]$/);
    if (output) await mkdir(output, { recursive: true });
    const browser = await chromium.launch({ executablePath: exe });
    t.after(() => browser.close());
    const context = await browser.newContext({
      serviceWorkers: 'block',
      viewport: { width: 1440, height: 1000 },
    });
    await context.addInitScript(() =>
      localStorage.setItem('studio-appearance', 'system'),
    );
    const owner = await context.newPage();
    const faults = [];
    const measurements = [];
    const matrix = [];
    let tracking = [];
    owner.on('pageerror', (error) => faults.push(error.message));
    owner.on('response', async (response) => {
      if (response.url().startsWith(origin + cms)) {
        try {
          tracking.push({
            url: new URL(response.url()).pathname,
            bytes: (await response.body()).length,
            status: response.status(),
          });
        } catch {
          /* Interrupted reads are tracked in the UI. */
        }
      }
    });
    async function signIn(page, user) {
      await page.goto(origin + '/website');
      await page
        .getByLabel(/Studio email address/i)
        .fill(user + '@cms.example.test');
      await page.getByLabel('Password', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await page.waitForURL(
        (url) =>
          !url.pathname.includes('login') && !url.pathname.includes('sign-in'),
      );
    }
    await signIn(owner, 'owner');
    await owner
      .getByRole('heading', { name: 'Website Overview', exact: true })
      .waitFor();
    const api = async (path) => {
      const response = await context.request.get(origin + cms + path);
      assert.equal(response.status(), 200, await response.text());
      return response.json();
    };
    const command = async (value) => {
      const response = await context.request.post(origin + cms + '/commands', {
        headers: { Origin: origin },
        data: { requestId: crypto.randomUUID(), command: value },
      });
      assert.equal(response.status(), 200, await response.text());
      return response.json();
    };
    const checked = (name) => owner.getByRole('heading', { name, exact: true });
    const pages = await api('/editor/overview');
    const id = (kind) => pages.system.find((row) => row.kind === kind)._id;
    const suffix = crypto
      .randomUUID()
      .slice(0, 6)
      .replace(/\d/g, (digit) => String.fromCharCode(97 + Number(digit)));
    const newHeading = 'A photograph worth remembering ' + suffix;
    const editor = '/website/editor/' + id('home');
    const navigate = async (path) => {
      await owner.goto(origin + path);
      await owner.locator('.cms-page-title').waitFor();
    };
    await navigate('/website/import');
    await checked('Review source content').waitFor();
    await owner.getByText(/17 public routes · 22 extracted records/).waitFor();
    await owner.getByRole('link', { name: /Existing draft/ }).waitFor();
    const firstPublic = await fetch(origin + '/portfolio/', {
      headers: { Accept: 'text/html' },
    }).then((res) => res.text());
    if (!pages.activeRelease) {
      const all = [];
      for (let next = ''; ;) {
        const { items, next: cursor } = await api(
          '/content?limit=10' + (next ? '&after=' + next : ''),
        );
        all.push(...items.filter(({ status }) => status === 'draft'));
        if (!cursor) break;
        next = cursor;
      }
      const imported = all.filter(
        ({ slug }) => !slug.startsWith('phase3b-load-'),
      );
      const prep = await command({
        action: 'prepare',
        include: imported.map(({ _id, revision }) => ({ id: _id, revision })),
        remove: [],
      });
      const receipt = await api('/releases/' + prep.id + '/local-artifact');
      assert.equal(
        (
          await command({
            action: 'activate-local',
            release: prep.id,
            artifact: receipt.artifact,
          })
        ).status,
        'activated-local',
      );
    }
    const priorRelease = (await api('/editor/overview')).activeRelease._id;
    await navigate('/website');
    await owner
      .getByRole('link', { name: 'Edit Homepage', exact: true })
      .click();
    await owner.getByLabel('Page heading', { exact: true }).waitFor();
    const homeHeading = owner.getByLabel('Page heading', { exact: true });
    await homeHeading.fill(newHeading);
    const mediaInput = owner.getByLabel('Approved image 1', { exact: true });
    await mediaInput.waitFor();
    await mediaInput.fill('placement:home:collection:portrait');
    await owner.getByRole('button', { name: 'Preview', exact: true }).click();
    await owner.getByRole('button', { name: 'Mobile', exact: true }).click();
    await owner.locator('.cms-ivory[data-preview-size=mobile]').waitFor();
    await owner.getByRole('button', { name: 'Desktop', exact: true }).click();
    await owner.getByRole('button', { name: 'Edit', exact: true }).click();
    const saveStart = performance.now();
    await owner
      .getByRole('button', { name: 'Save Draft', exact: true })
      .click();
    await owner.getByText(/Draft saved/).waitFor();
    measurements.push({
      operation: 'save-home',
      ms: performance.now() - saveStart,
    });
    assert.equal(
      (await api('/content/' + id('home'))).selected.body.sections[0].media[0]
        .id,
      'home:collection:portrait',
    );
    await owner.reload();
    await homeHeading.waitFor();
    assert.equal(await homeHeading.inputValue(), newHeading);
    assert.equal(
      (await api('/editor/overview')).activeRelease._id,
      priorRelease,
    );

    const competitor = await api('/content/' + id('home'));
    await homeHeading.fill('My unsaved comparison ' + newHeading);
    await command({
      action: 'save',
      id: id('home'),
      revision: competitor.head.revision,
      name: competitor.head.name,
      body: { ...competitor.selected.body, heading: 'Concurrent Owner edit' },
    });
    await owner
      .getByRole('button', { name: 'Save Draft', exact: true })
      .click();
    await checked('Compare conflicting drafts').waitFor();
    assert.match(await homeHeading.inputValue(), /My unsaved comparison/);
    if (output)
      await owner.screenshot({
        path: join(output, 'conflict.png'),
        fullPage: true,
      });
    await owner
      .getByRole('button', { name: 'Keep my edits for review' })
      .click();
    await owner
      .getByRole('button', { name: 'Save Draft', exact: true })
      .click();
    await owner.getByText(/Draft saved/).waitFor();

    await navigate('/website/editor/' + id('about'));
    await owner
      .getByRole('button', { name: 'Founder profiles', exact: true })
      .click();
    const founder = owner
      .getByLabel('Founder introduction', { exact: true })
      .first();
    await founder.fill('Portraits shaped by careful light and timing.');
    await owner
      .getByRole('button', { name: 'Save Draft', exact: true })
      .click();
    await owner.getByText(/Draft saved/).waitFor();
    await navigate('/website/editor/' + id('enquiry'));
    await owner
      .getByLabel('Success heading', { exact: true })
      .fill('Thanks for sharing your plans');
    await owner
      .getByRole('button', { name: 'Save Draft', exact: true })
      .click();
    await owner.getByText(/Draft saved/).waitFor();
    await navigate('/website/editor/' + id('footer'));
    await owner
      .getByLabel('Copyright text', { exact: true })
      .fill('All photographs reserved.');
    await owner
      .getByRole('button', { name: 'Save Draft', exact: true })
      .click();
    await owner.getByText(/Draft saved/).waitFor();
    await navigate('/website/editor/' + id('navigation'));
    await owner
      .getByRole('button', { name: 'Move link 2 up', exact: true })
      .click();
    await owner
      .getByRole('button', { name: 'Save Draft', exact: true })
      .click();
    await owner.getByText(/Draft saved/).waitFor();
    await navigate(editor + '?history=1');
    await checked('Revision history').waitFor();
    const restore = owner
      .getByRole('button', { name: /^Restore revision / })
      .last();
    await restore.click();
    await owner
      .getByRole('button', { name: 'Restore revision', exact: true })
      .click();
    await owner.getByText(/Previous revision restored/).waitFor();

    await navigate('/website/stories');
    await owner.getByRole('button', { name: 'New draft', exact: true }).click();
    await owner
      .getByLabel('Draft name', { exact: true })
      .fill('Fixture draft ' + suffix);
    await owner
      .getByLabel('URL slug', { exact: true })
      .fill('fixture-draft-' + suffix);
    await owner
      .getByRole('button', { name: 'Create draft', exact: true })
      .click();
    await owner.getByLabel('Page title', { exact: true }).waitFor();
    const unready = owner.url().split('/').at(-1);
    const invalid = await api('/content/' + unready);
    const invalidResult = await context.request.post(
      origin + cms + '/commands',
      {
        headers: { Origin: origin },
        data: {
          requestId: crypto.randomUUID(),
          command: {
            action: 'prepare',
            include: [{ id: unready, revision: invalid.head.revision }],
            remove: [],
          },
        },
      },
    );
    assert.equal(invalidResult.status(), 422);
    const home = (await api('/content/' + id('home'))).head.name;
    const overviewEndpoint = '**/api/workspace/website/editor/overview';
    const hostedOverview = async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        json: { ...(await response.json()), localSimulation: false },
      });
    };
    await owner.route(overviewEndpoint, hostedOverview);
    await navigate('/website/review');
    await owner.getByLabel('Search revisions', { exact: true }).fill(home);
    await owner.getByRole('button', { name: 'Find revisions', exact: true }).click();
    await owner.getByLabel(home, { exact: true }).check();
    await owner.getByRole('button', { name: 'Prepare Release', exact: true }).click();
    await owner.getByRole('button', { name: 'Approve snapshot', exact: true }).click();
    await owner.waitForURL((url) => Boolean(url.searchParams.get('release')));
    assert.equal(await owner.getByRole('button', { name: 'Verify Locally' }).count(), 0);
    assert.equal(await owner.getByRole('button', { name: 'Queue local publication' }).count(), 0);
    assert.equal((await api('/editor/overview')).activeRelease._id, priorRelease);
    await owner.unroute(overviewEndpoint, hostedOverview);
    await navigate('/website/review');
    await owner.getByLabel('Search revisions', { exact: true }).fill(home);
    await owner.getByRole('button', { name: 'Find revisions', exact: true }).click();
    await owner.getByLabel(home, { exact: true }).check();
    await owner
      .getByRole('button', { name: 'Prepare Local Release', exact: true })
      .click();
    await owner
      .getByRole('button', { name: 'Verify Locally', exact: true })
      .click();
    await owner
      .getByRole('button', { name: 'Verify Locally', exact: true })
      .waitFor({ state: 'hidden' });
    const after = (await api('/editor/overview')).activeRelease;
    assert.notEqual(after._id, priorRelease);
    await navigate('/website/review?release=' + priorRelease);
    await owner
      .getByRole('button', { name: 'Prepare rollback', exact: true })
      .click();
    await owner
      .getByRole('button', { name: 'Prepare rollback', exact: true })
      .last()
      .click();
    await owner
      .getByRole('button', { name: 'Verify Locally', exact: true })
      .click();
    await owner
      .getByRole('button', { name: 'Verify Locally', exact: true })
      .waitFor({ state: 'hidden' });
    assert.equal(
      (await api('/editor/overview')).activeRelease.rollbackOf,
      priorRelease,
    );
    assert.equal(
      await fetch(origin + '/portfolio/', {
        headers: { Accept: 'text/html' },
      }).then((res) => res.text()),
      firstPublic,
    );

    for (const role of ['employee', 'story-editor', 'portfolio-editor']) {
      const guest = await browser.newContext({ serviceWorkers: 'block' });
      const page = await guest.newPage();
      await signIn(page, role);
      const direct = await guest.request.get(origin + cms + '/editor/overview');
      assert.equal(direct.status(), role === 'story-editor' ? 200 : 403);
      if (role === 'story-editor') {
        await page.goto(origin + '/website/stories');
        await page
          .getByRole('heading', { name: 'Stories', exact: true })
          .waitFor();
        const story = (
          await guest.request
            .get(origin + cms + '/editor/list?group=stories')
            .then((response) => response.json())
        ).items[0];
        await page.goto(origin + '/website/editor/' + story._id);
        await page
          .getByLabel('Page heading', { exact: true })
          .fill('Delegated story edit');
        await page
          .getByRole('button', { name: 'Save Draft', exact: true })
          .click();
        await page.getByText(/Draft saved/).waitFor();
        const forbidden = await guest.request.post(origin + cms + '/commands', {
          headers: { Origin: origin },
          data: {
            requestId: crypto.randomUUID(),
            command: {
              action: 'prepare',
              include: [{ id: story._id, revision: story.revision + 1 }],
              remove: [],
            },
          },
        });
        assert.equal(forbidden.status(), 403);
      }
      await guest.close();
    }
    for (const theme of ['Light', 'Dark']) {
      await owner.emulateMedia({ colorScheme: theme.toLowerCase() });
      for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
        const height = width === 430 ? 320 : 900;
        await owner.setViewportSize({ width, height });
        for (const path of [...targets, editor]) {
          tracking = [];
          const start = performance.now();
          await navigate(path);
          await owner.waitForFunction(
            () => !document.querySelector('.cms-root .loading-skeleton'),
          );
          const overflow = await owner.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          matrix.push({ theme, width, height, path, overflow });
          assert.ok(overflow <= 1, JSON.stringify(matrix.at(-1)));
          if (width === 1440)
            measurements.push({
              operation: path,
              theme,
              ms: performance.now() - start,
              api: tracking,
            });
        }
        if (output && [390, 1440].includes(width)) {
          await navigate(editor);
          await owner
            .getByRole('button', { name: 'Preview', exact: true })
            .click();
          await owner
            .getByRole('button', {
              name: width === 390 ? 'Mobile' : 'Desktop',
              exact: true,
            })
            .click();
          await owner.screenshot({
            path: join(
              output,
              'preview-' + theme.toLowerCase() + '-' + width + '.png',
            ),
            fullPage: true,
          });
          await owner
            .getByRole('button', { name: 'Edit', exact: true })
            .click();
          await owner.screenshot({
            path: join(
              output,
              'editor-' + theme.toLowerCase() + '-' + width + '.png',
            ),
            fullPage: true,
          });
        }
      }
    }
    assert.deepEqual(faults, []);
    if (output)
      await writeFile(
        join(output, 'browser-report.json'),
        JSON.stringify({ matrix, measurements }, null, 2),
      );
  },
);
