# Studio refactor report

Branch `refactor/code-structure` starts at `bf3dc27f6a020fad650424920ed5d7975c091c69`. The public website checkout was outside the implementation scope.

## What moved

The original root `App.tsx` and the flat `pages`, `data` and `components` directories became an app shell, feature folders, shared UI, HTTP services, hooks, store contracts and general formatting utilities. Static public assets still use their original URLs. The [path map](FOLDER-STRUCTURE.md) covers every original Studio source file.

| Original file | Main replacement | Extracted responsibilities |
| --- | --- | --- |
| `App.tsx` · 1,173 lines | `app/App.tsx` · 200 lines | Entry and recovery, workspace routing, lazy page loading, route feedback, and route URL helpers |
| `Estimates.tsx` · 2,438 | `features/estimates/pages/Estimates.tsx` · 558 | Estimate form, mobile save flow, review, payments and preview |
| `StructuredEstimates.tsx` · 1,249 | `features/estimates/pages/StructuredEstimates.tsx` · 141 | Authoring, outline, cost plan, staff preview and request hooks |
| `TeamMembers.tsx` · 1,719 | `features/team-members/pages/TeamMembers.tsx` · 536 | Member editing, access, account linking, responsibilities, portrait and availability |
| `Billing.tsx` · 1,639 | `features/finance/pages/Billing.tsx` · 755 | Posting form, ledger types, allocation previews and totals |
| `Editing.tsx` · 1,883 | `features/editing/pages/Editing.tsx` · 924 | Editing dialog, scope, file link presentation and editing data |
| `AccessRoleManager.tsx` · 378 | `features/iam/pages/AccessRoleManager.tsx` · 280 | Role editor, typed impact and save requests, and shared permission previews |
| `model.ts` and `store.ts` | `types/model.ts` and `store/store.ts` | Currency, dates, schedule, ledger arithmetic, branding and command contracts |

Booking detail views and booking operations forms, owner finance reports, and security, appearance and install settings also moved into dedicated feature files. IAM permissions now have separate presentation and action helpers. The generic query hook and business-day formatter moved out of the sales directory, and that unused directory facade was removed.

## Styles and request contracts

The two root application stylesheets became ordered entry points and CSS owned by controls, dialogs, layout, documents, and individual features. Studio has 63 CSS source files compared with 22 at staging. The 17 emitted CSS assets match staging byte for byte under equivalent clean build settings. Theme V2 bootstrap and the service worker use the relocated source paths. Existing motion preferences, responsive selectors and print page rules retain their cascade.

Shared HTTP policies and the workspace and photos adapters live under `services/http`. Session verification and account-scoped draft storage live with auth. Existing payment replay, revision checks and estimates checkpoint behavior use the same request payloads and IDs. No dependency versions changed.

## Verification

| Check | Staging baseline | Refactored clean build |
| --- | --- | --- |
| Node 24.24.0 clean install, production build, typecheck and ESLint | Baseline build, typecheck and lint passed | Clean install, build, typecheck and lint passed |
| Existing regressions, including all Playwright suites | 33 passed, 4 failed, 1 cancelled in the concurrent baseline run | 38 passed |
| Static runtime import cycles | 0 | 0 |
| Produced JavaScript and gzip totals | 1,080,808 bytes and 339,810 bytes | 1,081,041 bytes and 340,004 bytes |
| Produced CSS | 179,929 bytes, 17 assets | 179,929 bytes, same SHA-256 digest set |
| Main screenshot navigation median | 705 ms | 702 ms |
| Main screenshot API requests | 316 | 316 |
| Main screenshot median observed browser heap | 18.40 MB | 18.52 MB |

The browser fixture compared 540 screen pairs across light and dark and all nine requested widths. 531 pairs were pixel-identical in that sweep. The supplemental fixtures compared 252 more screen pairs, with 250 identical. Nine route-sweep pairs showed differences, including four in the desktop sign-in photograph, which was recaptured with full image decoding at each viewport. With full decoding, 17 of 18 sign-in pairs matched pixel for pixel. The remaining light-theme photograph difference at 1920 px disappeared with Chrome software rendering, where both themes matched exactly. The source photo and CSS were byte-identical. The other differing screen pairs show small raster differences. Ten print PDFs produced 18 matching rasterized pages, including the long quotation, numbered booking order, invoices and receipts.

The supplemental fixture suite made 142 API requests in each build. Per-route API request multisets matched in both screenshot runs. Navigation timings include the browser's network-idle wait. The PWA regression compared baseline and final startup using the same local fixture. Cold standard dashboard ready time measured 164 ms and 172 ms in the final run. The warm sample moved from 54 ms to 126 ms, while a separate run moved from 71 ms to 62 ms. Both runs recorded ten static requests for the standard dashboard. These are individual browser samples.

The project and evidence share a workspace. See the screenshot and performance evidence in the local workspace (`output/code-structure-refactor/README.md`).

## Remaining technical debt

The estimate authoring form, sample package page, structured scope, team ledger and some nested workflow forms remain substantial. The changes split responsibilities at existing boundaries, so several transaction-like UI workflows still use a single coordinator. Theme V2 still has intentionally ordered selector overrides. The duplicate declaration scan found no identical declaration or rule pairs within the audited blocks, and the compiled CSS parity check guarded against deleting an override with a different effect.

At the end of Phase 1, the dedicated cross-repository HTTPS script still used an obsolete outage assertion. Phase 2 verifies it alongside the Studio reliability and PWA tests.

## Phase 1 Git checkpoint

At the Phase 1 checkpoint, `git status --porcelain=v1 --untracked-files=all` reported 11 modified tracked files, 152 deleted tracked paths, and 246 untracked files. Moves appear as deleted and untracked paths in this unstaged working tree. The branch tip, local staging, and fetched origin/staging all pointed to `bf3dc27f6a020fad650424920ed5d7975c091c69`. The index was clean at that checkpoint.

## Phase 2 architecture cleanup

The package route now composes the library, editor and details views. The structured scope composes independent event, deliverable, timing, pricing, policy and catalogue controls. The estimate editor delegates review, payment terms and draft preview. Editing separates the queue from job details, and other features import job links without loading the queue. Billing delegates its tables while keeping scope and filters with route state. Team member profiles, team-payment dialogs and print documents, quotation settings, and owner and delegated booking views each have dedicated modules.

The package and estimate stylesheets are now ordered feature entry points importing component-owned styles. The shared base, Theme V2, responsive overrides, and print rules keep their original order. A declaration scan found no exact duplicate declarations in a single rule or consecutive identical rules. The production check also exposed a CSS-only JavaScript stub in the worker precache list. The worker now includes only files emitted to the portable build output, and the PWA test verifies each URL exists.

### Remaining substantial Studio files

| File | Why the remaining code belongs together |
| --- | --- |
| `EstimateForm.tsx` | Steps share one draft, validation, save, and recovery lifecycle. |
| `EstimateCatalogEditor.tsx` | Catalogue types share revision state, field variants, and one guarded save. |
| `Documents.tsx` | Document kind, preview, watermark, pagination, and printing share the same rendering contract. |
| `Reports.tsx` | Report filters, cohort selection, drill-down, and exports use one report snapshot. |
| `PackageDetailsView.tsx` | The selected publication revision drives readiness, review, share and history actions. |
| `PackageEditor.tsx` | Draft sections share save state, validation, navigation blocking and preview. |
| `Backups.tsx` | Inventory, evidence, confirmation, and download state belong to one recovery workflow. |
| `PackageDeliverables.tsx` | Product choices, output timing, and catalogue fields share one deliverable draft. |
| `TeamPaymentDialog.tsx` | Each action uses the same member ledger revision and submission contract. |
| `MemberEditor.tsx` | Profile, role and approval edits share a dirty state and staged submission. |
| `TeamAccess.tsx` | Account searches, invitation actions and confirmations coordinate on one access directory. |
| `BillingEditor.tsx` | Financial actions share allocation context, current revision and one posting flow. |
| `RateCard.tsx` | Draft rates, selection, review and save actions use one catalogue revision. |
| `Billing.tsx` | Scope, filters, permissions and command feedback still coordinate the extracted tables. |
| `QuotationManagement.tsx` | Published state determines issue, share, accept, decline, and archive actions. |
| `StructuredEstimateForm.tsx` | Scope, checkpoint and revision state coordinate a single estimate draft. |
| `EditingDialog.tsx` | Editing operations share one job revision, validation and submit lifecycle. |
| `OwnerBookingOperations.tsx` | Approval, equipment and acceptance controls operate on one booking snapshot. |
| `EstimateDefaults.tsx` | Policy, contact and payment defaults share approval and revision checks. |
| `TeamLedger.tsx` | Ledger filters, selected member, pagination and actions share one view state. |
| `Pickers.tsx` | Date and time picker variants share selection helpers and overlay behavior. |
| `Calendar.tsx` | Selected date, filters and event navigation depend on a common schedule. |
| `EditingDetail.tsx` | Job, deliverables, status and dialogs share the same scoped load. |
| `Estimates.tsx` | Issued versions, preview, acceptance and booking navigation follow the selected estimate. |
| `Directory.tsx` | Enquiry, booking and estimate lists share the sales records contract. |
| `Workspace.tsx` | Access gates, workspace loading, writes and navigation share the verified session. |
| `ui.tsx` | Primitive-level rendering contracts are reused across routes. The source audit found no feature ownership in this file. |

### Phase 2 verification

The isolated clean checkout passed npm installation, TypeScript, ESLint and production build. All 38 Studio regressions passed with zero skips or cancellations. The production worker lists 67 emitted assets, verified for the default and alternate output directories. All 17 emitted CSS files and all 16 font files match the Phase 1 clean build byte for byte. The static import audit resolved all 1,293 checked references. The runtime graph has zero cycles.

Before the release commit, the cumulative branch was at `bf3dc27f6a020fad650424920ed5d7975c091c69`. The proposed source export included 357 Git-visible files. All 152 deleted tracked paths have existing replacements or documented CSS consolidations. The working tree had 12 tracked modifications, 152 tracked deletions and 304 new untracked files. The index was clean at that checkpoint.

The two visual runs compared 792 paired screenshots at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px in both themes. 784 were pixel-identical. Eight had small raster differences, covering at most 6 pixels per image. All ten print PDFs produced the same 18 pages pixel for pixel. Per-route API request multisets matched, with 316 requests in the main sweep and 142 in the supplemental sweep for each build. Verification evidence in the local workspace (`output/code-structure-phase2/README.md`).
