/* global document, getComputedStyle */
import assert from 'node:assert/strict';
import { env } from 'node:process';
import { join } from 'node:path';
import { URL } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const { STUDIO_TEST_CHROME: chrome, STUDIO_TEST_ARTIFACTS: output } = env;

test(
  'Studio access is responsive and preserves sign-in, recovery, and setup',
  { skip: !chrome },
  async (t) => {
    const vite = await createServer({
      server: { host: '127.0.0.1', port: 0, strictPort: true },
    });
    t.after(() => vite.close());
    await vite.listen();
    const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
    const browser = await chromium.launch({ executablePath: chrome });
    t.after(() => browser.close());
    const page = await browser.newPage({ colorScheme: 'light' });
    page.setDefaultTimeout(5000);
    let setupRequired = false;
    let signedIn = false;
    let mailUnavailable = false;
    const legacyPassword = 'x'.repeat(7);
    let minCharacters = 8;
    let passwordWrites = 0;
    let policyAvailable = true;
    const session = {
      authenticated: true,
      role: 'owner',
      email: 'owner@example.test',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    };
    await page.route('**/api/workspace/**', async (route) => {
      const path = new URL(route.request().url()).pathname.replace(
        '/api/workspace/',
        '',
      );
      if (path.startsWith('clients/options'))
        return route.fulfill({ json: { items: [], next: null } });
      if (path === 'session')
        return signedIn
          ? route.fulfill({ json: session })
          : route.fulfill({ status: 401, json: { error: 'Signed out' } });
      if (path === 'access/bootstrap-status')
        return route.fulfill({ json: { setupRequired } });
      if (path === 'access/password-policy')
        return policyAvailable
          ? route.fulfill({ json: { minCharacters, maxBytes: 256 } })
          : route.fulfill({ status: 404 });
      if (
        path.endsWith('/complete') ||
        path === 'access/invite/accept' ||
        path === 'password/change'
      ) {
        passwordWrites++;
        return route.fulfill({
          status: 422,
          json: { message: 'Server rejected this new password.' },
        });
      }
      if (path === 'login') {
        const { password } = route.request().postDataJSON();
        if (password !== legacyPassword)
          return route.fulfill({
            status: 401,
            json: { message: 'Invalid credentials' },
          });
        signedIn = true;
        return route.fulfill({ json: session });
      }
      if (path === 'access/reset/request')
        return mailUnavailable
          ? route.fulfill({
              status: 503,
              json: { message: 'Email unavailable' },
            })
          : route.fulfill({ json: { accepted: true } });
      if (path.endsWith('/verify'))
        return route.fulfill({ json: { role: 'editor' } });
      if (
        path.startsWith('operations/') ||
        path === 'records' ||
        path === 'sales/estimate'
      )
        return route.fulfill({
          json: {
            revision: 1,
            data: {
              settings: { packages: [], team: [] },
              clients: [],
              quotes: [],
              bookings: [],
              documents: [],
              leads: [],
              shoots: [],
              expenses: [],
              payments: [],
            },
          },
        });
      return route.fulfill({ status: 204 });
    });
    const heading = (name) =>
      page.getByRole('heading', { name, exact: true }).waitFor();
    const button = (name) => page.getByRole('button', { name, exact: true });
    const capture = async (name) => {
      if (output) await page.screenshot({ path: join(output, name + '.png') });
    };
    const fitAccess = async () => {
      for (const [width, height] of [
        ...[320, 360, 375, 390, 393, 414, 430, 480, 768, 820, 1024].map(
          (width) => [width, 844],
        ),
        [667, 375],
      ]) {
        await page.setViewportSize({ width, height });
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          width,
        );
      }
      await page.setViewportSize({ width: 360, height: 640 });
    };
    await page.goto(origin + '/studio/login');
    await heading('Welcome back');
    for (const [width, height] of [
      [1440, 900],
      [1920, 1080],
      [768, 900],
      [360, 640],
    ]) {
      await page.setViewportSize({ width, height });
      const card = page.getByRole('region', { name: 'Welcome back' });
      const box = await card.boundingBox();
      assert.ok(box.width <= 432);
      const photo = page.locator('.access-photography');
      const panel = await page.locator('.access-panel').boundingBox();
      assert.ok(
        Math.abs(box.x + box.width / 2 - (panel.x + panel.width / 2)) < 1,
      );
      if (width >= 1024) {
        const photoBox = await photo.boundingBox();
        assert.ok(Math.abs(photoBox.width / width - 0.53) < 0.001);
        assert.equal(photoBox.height, height);
        await photo.evaluate(async (node) => {
          const background = getComputedStyle(node).backgroundImage;
          const url = /url\("([^"]+)"\)/.exec(background)?.[1];
          if (!url) throw new Error('Studio portfolio photograph is missing');
          const image = document.createElement('img');
          image.src = url;
          await image.decode();
        });
      } else {
        assert.equal(await photo.isVisible(), false);
        assert.equal(panel.width, width);
      }
      assert.equal(
        (await page.getByLabel('Studio email address').boundingBox()).height,
        48,
      );
      assert.equal(
        await card.evaluate((node) => getComputedStyle(node).colorScheme),
        'light',
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      const logo = page.getByRole('img', { name: 'Shree Capture' });
      await logo.evaluate((img) => img.decode());
      assert.ok((await logo.boundingBox()).y < box.y);
      assert.ok(
        (
          await page
            .getByRole('link', { name: 'View public website' })
            .boundingBox()
        ).y >
          box.y + box.height,
      );
      await capture('auth-login-' + width);
    }

    await page.evaluate(() =>
      globalThis.localStorage.setItem('studio-appearance', 'dark'),
    );
    await page.reload();
    await heading('Welcome back');
    assert.equal(
      await page
        .getByRole('region', { name: 'Welcome back' })
        .evaluate((node) => getComputedStyle(node).colorScheme),
      'dark',
    );
    await fitAccess();
    const email = page.getByLabel('Studio email address');
    const password = page.getByLabel('Password', { exact: true });
    await email.fill('owner@example.test');
    await password.fill('wrong-password');
    await button('Show password').click();
    assert.equal(await password.getAttribute('type'), 'text');
    assert.equal(await password.inputValue(), 'wrong-password');
    await button('Hide password').click();
    assert.equal(await password.getAttribute('type'), 'password');
    await button('Sign in').click();
    await page
      .getByRole('alert')
      .filter({ hasText: 'Invalid credentials' })
      .waitFor();
    assert.equal(await password.inputValue(), '');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await heading('Forgot password?');
    await fitAccess();
    await capture('auth-forgot-password');
    await email.fill('owner@example.test');
    mailUnavailable = true;
    await button('Email reset link').click();
    await page.getByRole('alert').waitFor();
    assert.equal(await button('Email reset link').isEnabled(), true);
    assert.equal(await email.inputValue(), 'owner@example.test');
    assert.equal(await button('Sending link…').count(), 0);
    mailUnavailable = false;
    await button('Email reset link').click();
    await heading('Check your email');

    async function checkPasswordLimits(title) {
      const before = passwordWrites;
      const enter = async (value) => {
        await page.getByLabel('New password', { exact: true }).fill(value);
        await page.getByLabel('Confirm password', { exact: true }).fill(value);
        await button(title).click();
      };
      await page.getByText(/at least 8 characters/).waitFor();
      for (const value of [
        'x'.repeat(7),
        '𐐀'.repeat(7),
        '𐐀'.repeat(64) + 'x',
      ]) {
        await enter(value);
        await page
          .getByRole('alert')
          .filter({ hasText: /8 characters/ })
          .waitFor();
      }
      assert.equal(passwordWrites, before);
      // Keep the form open with a simulated server error after each valid submission.
      for (const value of ['a'.repeat(8), 'a'.repeat(10), '𐐀'.repeat(64)]) {
        await enter(value);
        await page.getByText('Server rejected this new password.').waitFor();
      }
      assert.equal(passwordWrites, before + 3);
    }

    for (const [path, title] of [
      ['reset-password', 'Reset password'],
      ['set-password', 'Set password'],
      ['invitations/accept', 'Activate Account'],
    ]) {
      await page.goto(origin + '/studio/' + path + '#token=fixture');
      await heading(title);
      await fitAccess();
      await checkPasswordLimits(title);
      await page
        .getByLabel('New password', { exact: true })
        .fill('test-password-long-enough');
      await page
        .getByLabel('Confirm password', { exact: true })
        .fill('mismatch');
      await button('Show passwords').click();
      assert.equal(
        await page
          .getByLabel('Confirm password', { exact: true })
          .getAttribute('type'),
        'text',
      );
      await button('Hide passwords').click();
      await button(title).click();
      await page
        .getByRole('alert')
        .filter({ hasText: 'The passwords do not match.' })
        .waitFor();
      await capture('auth-' + path.replace('/', '-'));
    }
    setupRequired = true;
    await page.goto(origin + '/studio/setup');
    await heading('Set up your Studio');
    await fitAccess();
    await button('Send setup link').waitFor();
    await capture('auth-account-setup');
    setupRequired = false;
    await page.goto(origin + '/studio/login?next=%2Festimates%2Fnew');
    await heading('Sign in to continue');
    await email.fill('owner@example.test');
    await password.fill(legacyPassword);
    await button('Sign in').click();
    await page.waitForURL(origin + '/estimates/new');
    await heading('Create Estimate');
    await page.goto(origin + '/settings/security');
    await page.getByText('Change password', { exact: true }).click();
    await page
      .getByLabel('Current password', { exact: true })
      .fill(legacyPassword);
    await checkPasswordLimits('Change password and sign out');

    // Verify that the server response controls both the hint and validation.
    const beforePolicyChange = passwordWrites;
    minCharacters = 9;
    await page.goto(origin + '/studio/reset-password#token=fixture');
    await page.getByText(/at least 9 characters/).waitFor();
    await page.getByLabel('New password', { exact: true }).fill('y'.repeat(8));
    await page
      .getByLabel('Confirm password', { exact: true })
      .fill('y'.repeat(8));
    await button('Reset password').click();
    await page
      .getByRole('alert')
      .filter({ hasText: /9 characters/ })
      .waitFor();
    assert.equal(passwordWrites, beforePolicyChange);

    // A previous backend version may lack the policy endpoint during rollout.
    policyAvailable = false;
    await page.reload();
    await page.getByLabel('New password', { exact: true }).fill(legacyPassword);
    await page
      .getByLabel('Confirm password', { exact: true })
      .fill(legacyPassword);
    await button('Reset password').click();
    await page.getByText('Server rejected this new password.').waitFor();
    assert.equal(passwordWrites, beforePolicyChange + 1);
  },
);
