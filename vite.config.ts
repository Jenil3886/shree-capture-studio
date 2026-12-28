import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {
  connectionArtwork,
  connectionCopy,
  offlineLaunchNote,
} from './src/components/connectionPresentation.ts';
import {
  connectionRetryDelays,
  connectionTimeout,
  isServiceStarting,
  maxConnectionRetryWait,
  readRetryAfter,
  recoveryReloadKey,
} from './src/data/connectionProtocol.ts';
const proxy = { '/api': 'http://127.0.0.1:3001' };

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'studio-worker',
      apply: 'build',
      generateBundle(_, bundle) {
        if (
          process.env.RENDER_EXTERNAL_HOSTNAME ===
          'studio-shreecapture.onrender.com'
        )
          return;
        const source = readFileSync(
          new URL('./studio-worker.js', import.meta.url),
          'utf8',
        );
        const theme = readFileSync(
          new URL('./src/theme.css', import.meta.url),
          'utf8',
        );
        const index = readFileSync(
          new URL('./index.html', import.meta.url),
          'utf8',
        );
        const appearance =
          /<script id="studio-appearance">([\s\S]*?)<\/script>/.exec(
            index,
          )?.[1];
        if (appearance === undefined)
          this.error('The Studio appearance bootstrap is missing.');
        const appearanceHash = createHash('sha256')
          .update(appearance)
          .digest('base64');
        const recoveryCss = readFileSync(
          new URL('./src/components/connection.css', import.meta.url),
          'utf8',
        );
        const recovery = [
          `const connectionCopy = ${JSON.stringify(connectionCopy)};`,
          `const connectionRetryDelays = ${JSON.stringify(connectionRetryDelays)};`,
          `const maxConnectionRetryWait = ${maxConnectionRetryWait};`,
          `const connectionTimeout = ${connectionTimeout};`,
          `const recoveryReloadKey = ${JSON.stringify(recoveryReloadKey)};`,
          `const readRetryAfter = ${readRetryAfter.toString()};`,
          `const isServiceStarting = ${isServiceStarting.toString()};`,
          readFileSync(
            new URL('./studio-recovery.js', import.meta.url),
            'utf8',
          ),
        ].join('\n');
        const recoveryHash = createHash('sha256')
          .update(recovery)
          .digest('base64');
        const logo = (variant: 'dark' | 'light') =>
          'data:image/png;base64,' +
          readFileSync(
            new URL(
              `./public/brand/shree-capture-${variant}.png`,
              import.meta.url,
            ),
          ).toString('base64');
        const logos = { dark: logo('dark'), light: logo('light') };
        const files = Object.keys(bundle)
          .filter((name) =>
            /^assets\/[^/]+-[\w-]{8}\.(js|css|woff2)$/.test(name),
          )
          .sort()
          .map((name) => '/' + name);
        const assets = JSON.stringify(files);
        const version = createHash('sha256')
          .update(source)
          .update(theme)
          .update(appearance)
          .update(recovery)
          .update(recoveryCss)
          .update(
            JSON.stringify({ connectionArtwork, offlineLaunchNote, logos }),
          )
          .update(assets)
          .digest('hex')
          .slice(0, 16);
        this.emitFile({
          type: 'asset',
          fileName: 'studio/app/sw.js',
          source: [
            `const BUILD_ID = "${version}";`,
            `const ASSET_LIST = ${assets};`,
            `const THEME_CSS = ${JSON.stringify(theme)};`,
            `const APPEARANCE_SCRIPT = ${JSON.stringify(appearance)};`,
            `const APPEARANCE_HASH = ${JSON.stringify(appearanceHash)};`,
            `const CONNECTION_TIMEOUT = ${connectionTimeout};`,
            `const RECOVERY_CSS = ${JSON.stringify(recoveryCss)};`,
            `const RECOVERY_SCRIPT = ${JSON.stringify(recovery)};`,
            `const RECOVERY_HASH = ${JSON.stringify(recoveryHash)};`,
            `const RECOVERY_COPY = ${JSON.stringify(connectionCopy)};`,
            `const RECOVERY_ART = ${JSON.stringify(connectionArtwork)};`,
            `const RECOVERY_NOTE = ${JSON.stringify(offlineLaunchNote)};`,
            `const RECOVERY_LOGOS = ${JSON.stringify(logos)};`,
            `const readRetryAfter = ${readRetryAfter.toString()};`,
            `const isServiceStarting = ${isServiceStarting.toString()};`,
            source,
          ].join('\n'),
        });
      },
    },
    {
      name: 'legacy-studio-handoff',
      apply: 'build',
      generateBundle() {
        if (
          process.env.RENDER_EXTERNAL_HOSTNAME !==
          'studio-shreecapture.onrender.com'
        )
          return;
        const commit = process.env.RENDER_GIT_COMMIT;
        if (!commit || !/^[0-9a-f]{40}$/.test(commit)) {
          this.error('Render must supply the Studio handoff commit SHA.');
        }
        this.emitFile({
          type: 'asset',
          fileName: 'build-info.json',
          source: JSON.stringify({ studioCommit: commit }),
        });
      },
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          if (
            process.env.RENDER_EXTERNAL_HOSTNAME !==
            'studio-shreecapture.onrender.com'
          )
            return html;
          return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>Shree Capture Studio</title>
<script>
  const target = new URL('https://shree-capture-api.onrender.com');
  target.pathname = location.pathname;
  target.search = location.search;
  target.hash = location.hash;
  location.replace(target.href);
</script>
<a href="https://shree-capture-api.onrender.com/studio/login">Open Shree Capture Studio</a>
</html>`;
        },
      },
    },
  ],
  server: { port: 5181, strictPort: true, proxy },
  preview: { port: 5181, strictPort: true, proxy },
});
