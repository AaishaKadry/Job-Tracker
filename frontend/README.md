# JobTrack Frontend

The frontend is a React + TypeScript single-page application built with Vite
and Tailwind CSS v4. React Router handles in-app navigation. The UI foundation
uses local, typed components in the shadcn/ui composition style; these
components are owned by this project and can be extended in small steps.

The application includes registration and login, protected app routes, a
responsive shell, reusable UI primitives, API-backed business modules, a
drag-and-drop Kanban board, and a real dashboard/analytics view. Business
records are loaded from the FastAPI API; the UI does not use mock records or
hardcoded statistics.

## Requirements and setup

- Node.js 20.19+ or 22.12+ (a current Node.js LTS release)
- npm
- PowerShell on Windows

From the repository root:

```powershell
Set-Location .\frontend
npm.cmd install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

The default `VITE_API_BASE_URL` is empty: the browser calls relative `/api`
paths, which Vite proxies to `http://127.0.0.1:8000` during development and
Vercel proxies to Render in production. Do not set a secret or database URL
in any `VITE_` variable; Vite exposes those values to browser code.

## Start the frontend

From the `frontend` directory:

```powershell
npm.cmd run dev -- --host 127.0.0.1
```

Open the URL Vite prints (normally <http://127.0.0.1:5173>). Vite watches
source files and uses Hot Module Replacement to update the page during
development.

## Verify the app

```powershell
npm.cmd run build
npm.cmd run lint
```

The production bundle is written to `dist/`.
Frontend regression tests run with `npm.cmd test`.

## Vercel deployment

Set the Vercel project root directory to `frontend`, install with `npm ci`,
build with `npm run build`, and publish `dist`. Keep `VITE_API_BASE_URL` unset
or empty so API calls stay same-origin. Update the Render hostname in
`frontend/vercel.json` if the service uses a different URL. Set the exact
Vercel origin in Render's `CORS_ORIGINS`; do not use wildcard origins.

## Project structure

- `src/App.tsx`: application routes and the shared layout boundary.
- `src/components/layout/`: responsive sidebar, top bar, shell, and page
  header.
- `src/components/ui/`: reusable buttons, cards, badges, form fields, and
  table primitives.
- `src/components/feedback/`: consistent empty, loading, and error states.
- `src/components/auth/`: session bootstrap, auth state, and route guards.
- `src/pages/AuthPage.tsx`: login and registration forms.
- `src/pages/`: dashboard, analytics, application, company, interview, and
  reminder pages, plus remaining feature placeholders.
- `src/components/dashboard/`: reusable dashboard statistic, chart, and summary
  list components.
- `src/pages/KanbanBoardPage.tsx`: paginated application loading, status
  columns, optimistic drag-and-drop, and API error rollback.
- `src/lib/api/applications.ts`: shared application/status types and
  pagination-aware application fetch helpers.
- `src/hooks/useDashboardData.ts`: one cancellable dashboard-summary request
  shared by the dashboard and analytics pages.
- `src/lib/api/dashboard.ts`: typed response contract for dashboard and
  analytics data.
- `src/config/navigation.ts`: one navigation definition used by the sidebar.
- `src/lib/api/client.ts`: typed `fetch` wrapper and shared API error type.
- `src/lib/api/auth.ts`: login, registration, and current-session calls.
- `src/index.css`: Tailwind v4 import and semantic design tokens.
- `components.json`: shadcn/ui-compatible project style and component aliases.

## Routing and pages

The public routes are `/login` and `/register`; every workspace route is
protected. The app checks `/api/auth/me` on startup, preserves the requested
route through login, and returns to login after the API reports an expired or
revoked session. The sidebar links to Dashboard, Applications, Kanban Board, Companies,
Interviews, Reminders, Analytics, and Settings. Dashboard and Analytics call
`GET /api/analytics/dashboard`; application listing and detail routes use their
corresponding API endpoints. Company directory/detail/edit pages use the
companies API and display each company's associated applications. The
interview page supports scheduling, editing, outcomes, deletion, and upcoming
versus past grouping. The reminder page supports creation, editing,
completion/reopening, deletion, and upcoming/overdue/completed grouping.
Both event pages link records to their applications and submit local form
times as timezone-aware ISO timestamps. The Kanban board loads all pages of the same
`GET /api/applications` collection and persists a drop through
`PATCH /api/applications/{id}/status`. Settings remains a scoped placeholder.

The board uses dnd-kit pointer and keyboard sensors. Drag a card by its handle;
keyboard users can focus that handle, press Space or Enter to pick it up, use an
arrow key to choose an adjacent status, and press Space or Enter to drop. The
board moves optimistically and restores the previous column if the API request
fails.

## API client

Import `apiClient` from `src/lib/api/client.ts` when a feature is ready to use
the backend:

```typescript
import { apiClient } from './lib/api/client'

interface ApiResponse<T> {
  data: T
}

const response = await apiClient.get<ApiResponse<Company[]>>('/api/companies')
```

The client uses the environment-provided base URL, sends browser credentials
for the HttpOnly JWT cookie, attaches the in-memory CSRF token to state-changing
requests, serializes JSON request bodies, and
throws `ApiError` with a stable code, HTTP status, message, and optional
validation details. Network failures are surfaced as `NETWORK_ERROR`.
Callers should catch `ApiError` and render the shared error state or
field-specific validation messages; the client never converts failures into
success-shaped data.

## Dashboard and charts

The dashboard requests one aggregate response rather than making separate
requests for each card or chart. Recharts renders the twelve-month
application-date trend and status distribution inside responsive containers.
The underlying chart values are also included as screen-reader text. Conversion
metrics use the counts returned by the API; a `null` rate is shown as "Not
enough data" when there are no applications that reached Applied.

## UI foundation

Components are intentionally small and typed. `Button` supports semantic
variants and sizes; `Card`, `Badge`, form controls, and table primitives share
the design tokens from `src/index.css`. `cn()` combines conditional classes
and resolves Tailwind class conflicts. `FormField` connects labels, hints,
and validation messages to native form controls.
