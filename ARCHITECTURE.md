# Studio architecture

Studio is a Vite and React application. `index.html` loads Theme V2 and the connection screen before React starts. `src/app/main.tsx` applies the saved appearance, starts service-worker support, initializes browser error reporting and mounts the router. The installed application uses the same router with the `/studio/app` basename.

```mermaid
flowchart TD
  HTML["index.html and Theme V2"] --> Main["app/main.tsx"]
  Main --> App["App and account boundaries"]
  Main --> PWA["Service worker and offline shell"]
  App --> Session["Auth session hooks"]
  App --> Router["Workspace routing and route feedback"]
  Router --> Layout["Workspace layout and navigation"]
  Router --> Features["Feature pages"]
  Features --> UI["Shared controls and feedback"]
  Features --> HTTP["HTTP transport"]
  Session --> HTTP
  HTTP --> API["Workspace and photos APIs"]
  Session --> Draft["Account-scoped draft recovery"]
```

## Routing and state

`app/routes/StudioEntry.tsx` handles entry, initial setup and protected access. `app/routes/workspacePages.tsx` owns the workspace route inventory and page loading. Its lazy page adapter retains resolved code and shares in-flight imports. `app/routes/Workspace.tsx` selects the current record source, supplies the workspace context and coordinates legacy writes and route authorization. `app/layouts` owns shared navigation, workspace chrome and the profile menu.

The current account comes from the server session. The IAM feature provides scope and action checks for rendering and navigation. The backend independently enforces access for each protected operation. Workspace record reads and feature-owned reads follow their existing scope. Keep transient form, filter and dialog state with its feature.

## Requests and recovery

Use the workspace or photos adapter in `src/services/http/api.ts` for those endpoints. `request.ts` handles credentials, cancellation, timeout, retry and session signaling. Preserve cancellation and stale-result guards when extracting calls from hooks. Pass existing command IDs and payment or estimate draft keys across a retry. Treat the server revision as authoritative and retain the current draft on write conflicts.

The auth feature owns account-scoped storage and session verification. Estimate recovery keeps its checkpoints and offline drafts in the estimates feature. Vite assembles the service worker and the offline entry shell using the theme and connection CSS paths. Keep those file references synchronized with the HTML head.

## CSS ownership

`styles/index.css` and `styles/workspace.css` encode the application cascade. Their imports bring owner styles into the same CSS bundle and precedence as the original application styles. A component stylesheet belongs with its component or its shared UI family. A feature sheet belongs with the feature page or component whose selectors it serves. Keep feature selectors scoped to the feature's existing classes. Keep responsive rules with their owner whenever the cascade permits.

`styles/themes/theme.css` is loaded before the app and supplies the light and dark theme variables. Document paper, watermarks and print pagination live with the documents, quotations and bookings owners. Keep named page rules and print precedence intact. Feature CSS that was already imported by a page continues to load through that page.

## Phase 2 feature boundaries

Feature pages own route parameters, request orchestration and coordination between views. The packages route composes library, editor and published detail components, and the request hooks handle transport and write feedback. The structured estimate screen composes estimate-specific field controls, catalogue selection, timing, crew, deliverables, pricing and policy components. Consumers import those concrete components or shared field primitives directly.

Editing has separate queue and job-detail screens, and other features use the job-links component without importing the editing page. The team ledger keeps filtering and pagination on the page and delegates entry forms and document rendering. Booking operations use separate owner and delegated views. IAM imports the team member form directly and team member components import the domain model directly.

The worker asset list is written after the production bundle is on disk. Vite can expose JavaScript stubs for CSS-only chunks while constructing its bundle. The worker keeps the existing cache policy and lists only files emitted by that build.
