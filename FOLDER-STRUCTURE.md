# Folder structure

## Before

- `src/`
- `src/components/`
- `src/components/controls/`
- `src/data/`
- `src/pages/`

## Now

- `src/app/`
- `src/components/`
- `src/features/`
- `src/config/`
- `src/hooks/`
- `src/services/`
- `src/store/`
- `src/styles/`
- `src/types/`
- `src/utils/`
- `src/vite-env.d.ts`

`src/app` contains `layouts`, `providers`, `routes`.

`src/components` contains `feedback`, `forms`, `navigation`, `ui`.

`src/features` contains `activity-log`, `assignments`, `auth`, `bookings`, `calendar`, `clients`, `documents`, `editing`, `estimates`, `finance`, `iam`, `media`, `packages`, `quotations`, `reports`, `sales`, `settings`, `team-members`, `team-payments`, `workspace`.

`src/services` contains `http`.

## Original source locations

The map points to the primary replacement for each original source. See the refactor report for files split across several responsibilities.

| Original | Current |
| --- | --- |
| `src/App.tsx` | `src/app/App.tsx` |
| `src/components/AccessField.tsx` | `src/features/iam/components/AccessField.tsx` |
| `src/components/AccessPermissions.tsx` | `src/features/iam/components/AccessPermissions.tsx` |
| `src/components/AccessScopeSelector.tsx` | `src/features/iam/components/AccessScopeSelector.tsx` |
| `src/components/ConfirmationDialog.tsx` | `src/components/feedback/ConfirmationDialog.tsx` |
| `src/components/ConfirmationProvider.tsx` | `src/app/providers/ConfirmationProvider.tsx` |
| `src/components/ConnectionScreen.tsx` | `src/components/feedback/connection/ConnectionScreen.tsx` |
| `src/components/ContextIcon.tsx` | `src/components/ui/ContextIcon.tsx` |
| `src/components/DeliverablesEditor.tsx` | `src/features/packages/components/DeliverablesEditor.tsx` |
| `src/components/DeliverablesGrid.tsx` | `src/features/packages/components/DeliverablesGrid.tsx` |
| `src/components/DocumentHeader.tsx` | `src/features/documents/components/DocumentHeader.tsx` |
| `src/components/DocumentPaper.tsx` | `src/features/documents/components/DocumentPaper.tsx` |
| `src/components/DocumentViewport.tsx` | `src/features/documents/components/DocumentViewport.tsx` |
| `src/components/EstimateDeliverables.tsx` | `src/features/estimates/components/EstimateDeliverables.tsx` |
| `src/components/EstimateNavigation.tsx` | `src/features/estimates/components/EstimateNavigation.tsx` |
| `src/components/EstimateRowActions.tsx` | `src/features/estimates/components/EstimateRowActions.tsx` |
| `src/components/EstimateStandard.tsx` | `src/features/estimates/components/EstimateStandard.tsx` |
| `src/components/EventCrew.tsx` | `src/features/bookings/components/EventCrew.tsx` |
| `src/components/FilterBar.tsx` | `src/components/navigation/FilterBar.tsx` |
| `src/components/FilterDrawer.tsx` | `src/components/navigation/FilterDrawer.tsx` |
| `src/components/IndividualAccess.tsx` | `src/features/iam/components/IndividualAccess.tsx` |
| `src/components/Layout.tsx` | `src/app/layouts/Layout.tsx` |
| `src/components/MemberRoles.tsx` | `src/features/iam/components/MemberRoles.tsx` |
| `src/components/PackageDeliverables.tsx` | `src/features/packages/components/PackageDeliverables.tsx` |
| `src/components/PackageReadiness.tsx` | `src/features/packages/components/PackageReadiness.tsx` |
| `src/components/PackageTransfer.tsx` | `src/features/packages/components/PackageTransfer.tsx` |
| `src/components/PasswordConfirmation.tsx` | `src/components/forms/PasswordConfirmation.tsx` |
| `src/components/PaymentDialog.tsx` | `src/features/finance/components/PaymentDialog.tsx` |
| `src/components/PersonalWork.tsx` | `src/features/assignments/components/PersonalWork.tsx` |
| `src/components/PolicyText.tsx` | `src/features/estimates/components/PolicyText.tsx` |
| `src/components/ProfileMenu.tsx` | `src/app/layouts/ProfileMenu.tsx` |
| `src/components/ProjectPicker.tsx` | `src/components/forms/ProjectPicker.tsx` |
| `src/components/ProposalFields.tsx` | `src/features/estimates/components/ProposalFields.tsx` |
| `src/components/Staffing.tsx` | `src/features/assignments/components/Staffing.tsx` |
| `src/components/StructuredScope.tsx` | `src/features/estimates/components/StructuredScope.tsx` |
| `src/components/StudioWordmark.tsx` | `src/components/ui/StudioWordmark.tsx` |
| `src/components/WorkspaceIcon.tsx` | `src/components/ui/WorkspaceIcon.tsx` |
| `src/components/accessPermissions.css` | `src/features/iam/components/accessPermissions.css` |
| `src/components/connection.css` | `src/components/feedback/connection/connection.css` |
| `src/components/connectionPresentation.ts` | `src/components/feedback/connection/connectionPresentation.ts` |
| `src/components/controls/DateRangePicker.tsx` | `src/components/ui/controls/DateRangePicker.tsx` |
| `src/components/controls/Fields.tsx` | `src/components/ui/controls/Fields.tsx` |
| `src/components/controls/NumberInput.tsx` | `src/components/ui/controls/NumberInput.tsx` |
| `src/components/controls/Pickers.tsx` | `src/components/ui/controls/Pickers.tsx` |
| `src/components/controls/Popup.tsx` | `src/components/ui/controls/Popup.tsx` |
| `src/components/controls/Select.tsx` | `src/components/ui/controls/Select.tsx` |
| `src/components/controls/index.ts` | `src/components/ui/controls/index.ts` |
| `src/components/controls/overlay.ts` | `src/components/ui/controls/overlay.ts` |
| `src/components/controls/value.tsx` | `src/components/ui/controls/value.tsx` |
| `src/components/filters.css` | `src/components/navigation/filters.css` |
| `src/components/studio-context.css` | `src/app/layouts/studio-context.css` |
| `src/components/studioContext.ts` | `src/app/layouts/studioContext.ts` |
| `src/components/ui.tsx` | `src/components/ui/ui.tsx` |
| `src/data/accessRoles.ts` | `src/features/iam/accessRoles.ts` |
| `src/data/account.ts` | `src/features/auth/account.ts` |
| `src/data/api.ts` | `src/services/http/api.ts` |
| `src/data/appearance.ts` | `src/app/providers/appearance.ts` |
| `src/data/browserErrors.ts` | `src/services/http/browserErrors.ts` |
| `src/data/calendar.ts` | `src/features/calendar/calendar.ts` |
| `src/data/confirmation.ts` | `src/app/providers/confirmation.ts` |
| `src/data/connection.ts` | `src/services/http/connection.ts` |
| `src/data/connectionProtocol.ts` | `src/services/http/connectionProtocol.ts` |
| `src/data/crew.ts` | `src/features/bookings/crew.ts` |
| `src/data/deliverables.ts` | `src/features/packages/deliverables.ts` |
| `src/data/directory.ts` | `src/hooks/useQuery.ts`, `src/utils/businessDay.ts`, `src/features/team-members/professions.ts` |
| `src/data/documentPages.ts` | `src/features/documents/documentPages.ts` |
| `src/data/documentPrint.ts` | `src/features/documents/documentPrint.ts` |
| `src/data/documentRows.ts` | `src/features/documents/documentRows.ts` |
| `src/data/estimateDraft.ts` | `src/features/estimates/estimateDraft.ts` |
| `src/data/fixtures.ts` | `src/features/workspace/fixtures.ts` |
| `src/data/model.ts` | `src/types/model.ts` |
| `src/data/numericInput.ts` | `src/utils/numericInput.ts` |
| `src/data/passwordPolicy.ts` | `src/features/auth/passwordPolicy.ts` |
| `src/data/portfolioReturn.ts` | `src/features/media/portfolioReturn.ts` |
| `src/data/privateSession.ts` | `src/features/auth/privateSession.ts` |
| `src/data/profilePhoto.ts` | `src/features/auth/profilePhoto.ts` |
| `src/data/reporting.ts` | `src/features/reports/reporting.ts` |
| `src/data/request.ts` | `src/services/http/request.ts` |
| `src/data/sales.tsx` | `src/features/sales/sales.tsx` |
| `src/data/samplePackages.ts` | `src/features/packages/samplePackages.ts` |
| `src/data/store.ts` | `src/store/store.ts` |
| `src/data/structuredEstimate.ts` | `src/features/estimates/structuredEstimate.ts` |
| `src/data/timeInput.ts` | `src/utils/timeInput.ts` |
| `src/data/useEstimateCheckpoint.ts` | `src/features/estimates/useEstimateCheckpoint.ts` |
| `src/data/useOwnerSession.ts` | `src/features/auth/useOwnerSession.ts` |
| `src/data/useSession.ts` | `src/features/auth/useSession.ts` |
| `src/data/work.ts` | `src/features/workspace/work.ts` |
| `src/main.tsx` | `src/app/main.tsx` |
| `src/pages/AccessRoleManager.tsx` | `src/features/iam/pages/AccessRoleManager.tsx` |
| `src/pages/ActivityLog.tsx` | `src/features/activity-log/pages/ActivityLog.tsx` |
| `src/pages/ApplicationSettings.tsx` | `src/features/settings/pages/ApplicationSettings.tsx` |
| `src/pages/Assignments.tsx` | `src/features/assignments/pages/Assignments.tsx` |
| `src/pages/Backups.tsx` | `src/features/settings/pages/Backups.tsx` |
| `src/pages/Billing.tsx` | `src/features/finance/pages/Billing.tsx` |
| `src/pages/Booking.tsx` | `src/features/bookings/pages/Booking.tsx` |
| `src/pages/BookingOperations.tsx` | `src/features/bookings/pages/BookingOperations.tsx` |
| `src/pages/BusinessSettings.tsx` | `src/features/settings/pages/BusinessSettings.tsx` |
| `src/pages/Calendar.tsx` | `src/features/calendar/pages/Calendar.tsx` |
| `src/pages/ClientProfile.tsx` | `src/features/clients/pages/ClientProfile.tsx` |
| `src/pages/Clients.tsx` | `src/features/clients/pages/Clients.tsx` |
| `src/pages/Directory.tsx` | `src/features/sales/pages/Directory.tsx` |
| `src/pages/DocumentRegister.tsx` | `src/features/documents/pages/DocumentRegister.tsx` |
| `src/pages/Documents.tsx` | `src/features/documents/pages/Documents.tsx` |
| `src/pages/Editing.tsx` | `src/features/editing/pages/Editing.tsx` |
| `src/pages/EstimateCatalog.tsx` | `src/features/estimates/pages/EstimateCatalog.tsx` |
| `src/pages/EstimateDefaults.tsx` | `src/features/estimates/pages/EstimateDefaults.tsx` |
| `src/pages/Estimates.tsx` | `src/features/estimates/pages/Estimates.tsx` |
| `src/pages/Finance.tsx` | `src/features/finance/pages/Finance.tsx` |
| `src/pages/FinanceOptions.tsx` | `src/features/finance/pages/FinanceOptions.tsx` |
| `src/pages/FinancialChart.tsx` | `src/features/finance/pages/FinancialChart.tsx` |
| `src/pages/Media.tsx` | `src/features/media/pages/Media.tsx` |
| `src/pages/MemberProfessional.tsx` | `src/features/team-members/pages/MemberProfessional.tsx` |
| `src/pages/MyShoots.tsx` | `src/features/calendar/pages/MyShoots.tsx` |
| `src/pages/Operations.tsx` | `src/features/bookings/pages/Operations.tsx` |
| `src/pages/PasswordAccess.tsx` | `src/features/auth/pages/PasswordAccess.tsx` |
| `src/pages/PersonalProfile.tsx` | `src/features/settings/pages/PersonalProfile.tsx` |
| `src/pages/QuotationManagement.tsx` | `src/features/quotations/pages/QuotationManagement.tsx` |
| `src/pages/QuotationSetup.tsx` | `src/features/quotations/pages/QuotationSetup.tsx` |
| `src/pages/RateCard.tsx` | `src/features/packages/pages/RateCard.tsx` |
| `src/pages/Reports.tsx` | `src/features/reports/pages/Reports.tsx` |
| `src/pages/SamplePackages.tsx` | `src/features/packages/pages/SamplePackages.tsx` |
| `src/pages/SettingsFooter.tsx` | `src/features/settings/pages/SettingsFooter.tsx` |
| `src/pages/SettingsTools.tsx` | `src/features/settings/pages/SettingsTools.tsx` |
| `src/pages/ShootMonth.tsx` | `src/features/calendar/pages/ShootMonth.tsx` |
| `src/pages/SignIn.tsx` | `src/features/auth/pages/SignIn.tsx` |
| `src/pages/StructuredEstimates.tsx` | `src/features/estimates/pages/StructuredEstimates.tsx` |
| `src/pages/SystemHealth.tsx` | `src/features/settings/pages/SystemHealth.tsx` |
| `src/pages/TeamAccess.tsx` | `src/features/iam/pages/TeamAccess.tsx` |
| `src/pages/TeamLedger.tsx` | `src/features/team-payments/pages/TeamLedger.tsx` |
| `src/pages/TeamMembers.tsx` | `src/features/team-members/pages/TeamMembers.tsx` |
| `src/pages/TeamPayments.tsx` | `src/features/team-payments/pages/TeamPayments.tsx` |
| `src/pages/Workspace.tsx` | `src/features/workspace/pages/Workspace.tsx` |
| `src/pages/activity.css` | `src/features/activity-log/pages/activity.css` |
| `src/pages/assignments.css` | `src/features/assignments/pages/assignments.css` |
| `src/pages/backups.css` | `src/features/settings/pages/backups.css` |
| `src/pages/booking-operations.css` | `src/features/bookings/pages/booking-operations.css` |
| `src/pages/editing.css` | `src/features/editing/pages/editing.css` |
| `src/pages/estimate-editor.css` | `src/features/estimates/pages/estimate-editor.css` |
| `src/pages/members.css` | `src/features/team-members/pages/members.css` |
| `src/pages/reports.css` | `src/features/reports/pages/reports.css` |
| `src/pages/sample-packages.css` | `src/features/packages/pages/sample-packages.css` |
| `src/pages/settings.css` | `src/features/settings/pages/settings.css` |
| `src/pages/shoot-month.css` | `src/features/calendar/pages/shoot-month.css` |
| `src/pages/structured-estimate.css` | `src/features/estimates/pages/structured-estimate.css` |
| `src/pages/systemHealth.css` | `src/features/settings/pages/systemHealth.css` |
| `src/pages/teamAccess.css` | `src/features/iam/pages/teamAccess.css` |
| `src/pages/teamPayments.css` | `src/features/team-payments/pages/teamPayments.css` |
| `src/pages/usePendingSettings.ts` | `src/features/settings/pages/usePendingSettings.ts` |
| `src/pwa.tsx` | `src/app/pwa.tsx` |
| `src/studio-refinement.css` | `src/styles/workspace.css` and its ordered imports |
| `src/styles.css` | `src/styles/index.css` and its ordered imports |
| `src/theme.css` | `src/styles/themes/theme.css` |
| `src/vite-env.d.ts` | `src/vite-env.d.ts` |

## Phase 2 split locations

| Phase 1 file | Current owners |
| --- | --- |
| `features/packages/pages/SamplePackages.tsx` | Route and navigation remain on the page. Package editor, library, actions and detail components are under `features/packages/components`. Requests are under `features/packages/hooks`. |
| `features/estimates/components/StructuredScope.tsx` | Composite scope stays in place. Structured fields, catalogue picker, event, deliverable, timing, price, policy and commercial summary components are beside it. Row transforms are in `features/estimates/scopeRows.ts`. |
| `features/estimates/components/EstimateForm.tsx` | Editor state stays in the form. Review, payment terms and preview moved into sibling components. |
| `features/editing/pages/Editing.tsx` | Queue remains on the page. Job detail moved to `features/editing/pages/EditingDetail.tsx`. Other features import `features/editing/components/JobLinks.tsx`. |
| `features/finance/pages/Billing.tsx` | Page owns filters, data scope and actions. Tables and document links are in `features/finance/components/BillingTables.tsx`. |
| `features/team-members/pages/TeamMembers.tsx` | Directory stays on the page. Member profile and its query hook have their own files. |
| `features/team-payments/pages/TeamLedger.tsx` | Ledger view, payment dialog, ledger model and print documents have separate owners. |
| `features/bookings/pages/BookingOperations.tsx` | The entry selects the delegated or owner operations component. Both share operation fields with the existing operation forms. |
| `features/quotations/pages/QuotationManagement.tsx` | Separate quotation configuration, publication status hooks, model and historical review. |
| `features/assignments/pages/Assignments.tsx` | Extracted detail route, plan, crew, profile label, project loader, share UI and save hook. |
| `features/estimates/pages/EstimateCatalog.tsx` | Page owns catalogue navigation and the editor owns revision forms and review. |
| `features/packages/pages/sample-packages.css` and `features/estimates/pages/estimate-editor.css` | Ordered CSS entries import the respective component-owned sheets. |
