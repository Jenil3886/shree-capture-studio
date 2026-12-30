# Refactor checklist

Branch `refactor/code-structure` was created from fetched `origin/staging` at `bf3dc27f6a020fad650424920ed5d7975c091c69`. The starting working tree was clean.

## Architecture

- Before. Flat `src/pages`, `src/components` and `src/data` trees, with two application-wide stylesheets.
- Target. Feature-owned pages and components, a separate application shell and HTTP layer, and an ordered CSS entry point.

## Milestones

- [x] Fetch and verify the staging base and isolate all application edits on the refactor branch.
- [x] Archive the staging source and start baseline type, lint, build and regression runs on Node 24.24.0.
- [x] Inventory source ownership, dependencies and oversized modules.
- [x] Reorganize source paths, update consumers and verify module resolution.
- [x] Extract substantial responsibilities from high-coupling modules.
- [x] Audit style ownership and verify cascade and visuals.
- [x] Run production builds, existing local regression suites and clean installs.
- [x] Compare baseline and final measurements and finish developer documentation.

## Source audit and milestones

- Inventory. The original 131 TypeScript and TSX files and 22 stylesheets were included in the path and dependency inventories. The main concentrations were the estimate and package editors, structured scope, team profile, booking operations, billing, and the application shell.
- Boundaries. The feature move and app-shell split passed type checking before CSS work. The first CSS production build passed with the original selectors, order and declaration values. Generated CSS hashes match by asset content.
- Shared code. HTTP credential and retry policies stay with the existing transport. Session recovery, query lifecycle, calendar scheduling, shared currency and replay contracts have explicit owners. The source review kept timestamp helpers with different timezone semantics independent.
- Styling. Theme tokens, PWA recovery CSS, responsive workspace shell, dialog and control styling, document view and print rules were traced from entry point to owner. The existing Tailwind processing stays in the build. No equivalent adjacent CSS definitions were found in the declaration scan.
- Dependency review. The initial and final runtime-import graphs have no static cycles. Production and development dependency versions remain as pinned in the original lockfile.
- Verification checkpoint. Clean installation, lint, typecheck and production build passed. The first full browser comparison used the local portfolio origin in one build. The matched verification run uses clean builds, fixed-time synthetic browser fixtures and the same API configuration.

## Final checkpoint

38 passed in the clean Studio run.

Working branch `refactor/code-structure` at `bf3dc27f6a020fad650424920ed5d7975c091c69`. The application edits and documentation were uncommitted at that checkpoint. See [the report](REFACTOR-REPORT.md) for evidence and recorded scope.

## Phase 2

- [x] Preserve the existing working tree and branch.
- [x] Review the remaining large workflows and split independent feature responsibilities.
- [x] Review CSS ownership and preserve the compiled cascade.
- [x] Verify the final production worker uses emitted assets and add the manifest regression check.
- [x] Record final clean-copy regression outcomes and visual comparison.

38 tests passed, the worker manifest and final builds passed, 792 screen pairs were compared and all 18 print pages matched.
