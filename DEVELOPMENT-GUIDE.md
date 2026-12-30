# Studio development guide

Use a supported Node.js release and install the lockfile with `npm ci`. This refactor was verified with Node 24.24.0. Start Vite with `npm run dev`. Set `VITE_API_BASE_URL` to your local backend or use a local same-origin fixture. Copy only development settings from `.env.example` and keep test requests on loopback.

## Add a module or component

1. Add the route page under `src/features/<feature>/pages`. Keep page orchestration there and put substantial forms, tables and dialogs under the feature's `components`.
2. Add the route to the existing workspace route inventory where applicable. Use the existing lazy route adapter and access guards. Add or adjust authorization in the backend alongside the endpoint.
3. Keep feature request parameters, response types and validation with the feature. Reuse the HTTP transport and pass the current abort signal and request identifiers where the endpoint supports them.
4. Add a stylesheet beside its owner. Use the Theme V2 tokens and keep dark mode, mobile layouts and print layout in scope. Use the ordered styles entry point when selectors interact with the existing global cascade.
5. Put reusable controls in `src/components/ui` when they have multiple feature callers. Import concrete files from other features only when the dependency reflects their domain ownership.

## Local verification

```sh
npm ci
npm run typecheck
npm run lint
npm run build
npm test
```

Set `STUDIO_TEST_CHROME` to a local Chromium or Chrome executable to enable Playwright regressions. Set `STUDIO_TEST_ARTIFACTS` to an existing output directory for screenshots. Use `VITE_API_BASE_URL=/api` for the browser fixtures that intercept same-origin API requests. The backend repo contains the cross-application IAM, booking, documents and session integration fixtures.

When changing document styles, verify both the on-screen preview and paginated print output. When changing request or storage code, verify the user can reload offline, reconnect and resume an existing draft with the same account. Run the cold-start and service worker browser suites after changing startup markup, recovery UI or the build asset manifest.

## Clean-copy and production checks

Use a source copy built from tracked files plus every new, nonignored file when reviewing a restructuring with unstaged moves. Exclude deleted paths, local environment files, existing dependencies and build output. Install from the lockfile and build before the browser suite. For a PWA comparison, set `PWA_BASELINE` to the earlier build's `dist` directory. The PWA regression checks every worker asset entry against the emitted files before opening Chrome.

CSS aggregates preserve cascade order when page selectors share overrides or responsive conditions. Keep unrelated feature pages from importing one another for a form, a domain type or a hook. Import the owner directly and confirm the resulting production CSS and worker manifest with a clean build.
