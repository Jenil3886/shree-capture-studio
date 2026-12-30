import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {
  connectionArtwork,
  connectionCopy,
  offlineLaunchNote,
} from './src/components/feedback/connection/connectionPresentation.ts';
import {
  connectionRetryDelays,
  connectionTimeout,
  isServiceStarting,
  maxConnectionRetryWait,
  readRetryAfter,
  recoveryReloadKey,
} from './src/services/http/connectionProtocol.ts';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'studio-worker',
      apply: 'build',
      writeBundle({ dir }, bundle) {
        if (!dir)
          this.error('The Studio worker requires a build output directory.');
        // Some CSS-only chunks appear in the bundle hook as JavaScript stubs.
        // Precache only assets that the build actually wrote.

        const source = readFileSync(
          new URL('./studio-worker.js', import.meta.url),
          'utf8',
        );
        const theme = readFileSync(
          new URL('./src/styles/themes/theme.css', import.meta.url),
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
          new URL(
            './src/components/feedback/connection/connection.css',
            import.meta.url,
          ),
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
          .filter(
            (name) =>
              /^assets\/[^/]+-[\w-]{8}\.(js|css|woff2)$/.test(name) &&
              existsSync(resolve(dir, name)),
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
        const workerPath = resolve(dir, 'studio/app/sw.js');
        mkdirSync(dirname(workerPath), { recursive: true });
        writeFileSync(
          workerPath,
          [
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
        );
      },
    },
    {
      name: 'studio-release-info',
      apply: 'build',
      generateBundle() {
        const commit = process.env.RENDER_GIT_COMMIT;
        if (commit && /^[0-9a-f]{40}$/.test(commit))
          this.emitFile({
            type: 'asset',
            fileName: 'build-info.json',
            source: JSON.stringify({ studioCommit: commit }),
          });
      },
    },
  ],
  server: { port: 5181, strictPort: true },
  preview: { port: 5181, strictPort: true },
});
