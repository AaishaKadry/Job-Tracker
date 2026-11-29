# JobTrack

**Project description:** A privacy-focused job application tracker for organizing opportunities, interviews, follow-ups, and job-search progress.

JobTrack is a portfolio web application for students, graduates, and professionals managing a job search. It provides one place to track application details, move opportunities through a Kanban workflow, prepare for interviews, set reminders, and review analytics.

> **Project status:** Portfolio project. Authentication and owner-scoped records are implemented. Production deployment configuration is prepared, but the live Vercel, Render, and managed PostgreSQL services have not been provisioned or verified yet.

## Screenshots

Screenshots will be added after the public deployment is configured.

| Dashboard | Applications | Kanban |
|---|---|---|
| _Screenshot pending_ | _Screenshot pending_ | _Screenshot pending_ |

## Features

- Email/password registration and login with Argon2id password hashing.
- Short-lived JWT session in an HttpOnly, SameSite cookie, revocable server-side sessions, and CSRF protection for mutations.
- User-scoped company and job application records.
- Application CRUD, search, status filtering, sorting, and pagination.
- Keyboard- and pointer-accessible Kanban board with persisted status updates.
- Interview scheduling, notes, outcomes, and upcoming/past grouping.
- Follow-up reminders with overdue and completion views.
- Dashboard statistics, recent activity, applications-over-time and status charts, and conversion metrics.
- Responsive layouts, field validation, loading/error/empty states, and delete confirmation dialogs.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, dnd-kit |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy 2.0 |
| Database | PostgreSQL |
| Migrations | Alembic |
| Authentication | Argon2id password hashes, HS256 JWTs, HttpOnly cookie, CSRF token |
| Testing | pytest, Vitest, Testing Library, Oxlint, TypeScript |
| No-cost deployment target | Vercel Hobby frontend, Render Free API, Neon Free PostgreSQL |

## Architecture

The browser sends same-origin `/api` requests. Vercel forwards them to the
Render API in production; Vite proxies them to the local API in development.
FastAPI validates requests, authenticates the user, applies owner-scoped
business logic, and accesses PostgreSQL through SQLAlchemy.

```mermaid
flowchart LR
    Browser["Browser<br/>React + TypeScript"]
    Vercel["Vercel<br/>static frontend + /api rewrite"]
    Render["Render<br/>FastAPI + SQLAlchemy"]
    PostgreSQL["Neon Free PostgreSQL"]
    Alembic["Alembic migrations<br/>manual one-time/release command"]

    Browser -->|"HTTPS, same-origin /api, cookie + CSRF"| Vercel
    Vercel -->|"HTTPS /api/*"| Render
    Render -->|"SQL over TLS"| PostgreSQL
    Alembic -->|"Apply schema changes before release"| PostgreSQL
```

### Database ER diagram

Every business record has an owning user. Composite foreign keys ensure that
an application can reference only its owner's company and that interviews,
reminders, and status history belong to an application for the same owner.

```mermaid
erDiagram
    USERS {
        uuid id PK
        string email UK
        string password_hash
        string preferred_timezone
        datetime created_at
        datetime updated_at
    }
    AUTH_SESSIONS {
        uuid id PK
        uuid user_id FK
        datetime expires_at
        datetime revoked_at
        datetime created_at
    }
    COMPANIES {
        uuid id PK
        uuid user_id FK
        string name
        string website
        string industry
        string location
        datetime created_at
        datetime updated_at
    }
    JOB_APPLICATIONS {
        uuid id PK
        uuid user_id FK
        uuid company_id FK
        string job_title
        string status
        date application_date
        datetime created_at
        datetime updated_at
    }
    INTERVIEWS {
        uuid id PK
        uuid user_id FK
        uuid application_id FK
        datetime scheduled_at
        string interview_type
        string outcome
    }
    REMINDERS {
        uuid id PK
        uuid user_id FK
        uuid application_id FK
        datetime due_at
        boolean is_completed
    }
    APPLICATION_STATUS_HISTORY {
        uuid id PK
        uuid user_id FK
        uuid application_id FK
        string status
        datetime changed_at
    }

    USERS ||--o{ AUTH_SESSIONS : authenticates
    USERS ||--o{ COMPANIES : owns
    USERS ||--o{ JOB_APPLICATIONS : owns
    COMPANIES ||--o{ JOB_APPLICATIONS : groups
    JOB_APPLICATIONS ||--o{ INTERVIEWS : schedules
    JOB_APPLICATIONS ||--o{ REMINDERS : tracks
    JOB_APPLICATIONS ||--o{ APPLICATION_STATUS_HISTORY : records
```

## Repository layout

```text
backend/
  app/                 FastAPI routers, schemas, models, services
  migrations/          Alembic migration history
  tests/               pytest API and database tests
  requirements.txt
frontend/
  src/                 React application, pages, components, API client
  public/
  vercel.json          Production API proxy and SPA route rewrites
docs/                  Requirements, architecture, flows, roadmap
render.yaml            Render API service and release health check
```

## Local installation

Prerequisites: Python 3.10+, Node.js 20.19+ or 22.12+, npm, and PostgreSQL.

### 1. Configure the backend

From the repository root in PowerShell:

```powershell
Set-Location .\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `backend\.env` and set `DATABASE_URL` to your PostgreSQL connection
string, for example:

```text
DATABASE_URL=postgresql+pg8000://jobtrack:your-local-password@127.0.0.1:5432/jobtrack
DATABASE_SSL=false
```

Generate a signing key locally without putting it in source control:

```powershell
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

Copy it into the ignored `backend\.env` as `JWT_SECRET_KEY`. Keep
`AUTH_COOKIE_SECURE=false` for local HTTP; production must use HTTPS and
`AUTH_COOKIE_SECURE=true`.

### 2. Configure and migrate PostgreSQL

```powershell
Set-Location .\backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

### 3. Start the API and frontend

In the first PowerShell terminal:

```powershell
Set-Location .\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In another terminal:

```powershell
Set-Location .\frontend
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev -- --host 127.0.0.1
```

The frontend uses relative `/api` requests. Vite forwards them to
`http://127.0.0.1:8000`; no API URL needs to be embedded in the frontend.
Open the Vite URL (normally <http://127.0.0.1:5173>), then register at
`/register`.

## Environment variables

Never commit `.env` files, database credentials, JWT signing keys, or other
secrets. The root [.env.example](./.env.example) is a deployment reference;
local processes use [backend/.env.example](./backend/.env.example) and
[frontend/.env.example](./frontend/.env.example).

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | Render secret environment variable / backend `.env` | PostgreSQL connection string accepted by SQLAlchemy and pg8000. |
| `DATABASE_SSL` | Render `true`; local `false` | Enable TLS with system certificate validation for PostgreSQL connections. |
| `JWT_SECRET_KEY` | Render generated secret / backend `.env` | At least 32 characters; sign and validate access JWTs. Never expose to Vite. |
| `CORS_ORIGINS` | Render environment variable / backend `.env` | Comma-separated exact browser origins; no wildcard. |
| `AUTH_COOKIE_SECURE` | Render `true`; local `false` | Restrict auth cookies to HTTPS in production. |
| `APP_ENV` | Render `production` | Runtime environment. |
| `DATABASE_ECHO` | Render `false` | Avoid verbose SQL output in production. |
| `VITE_API_BASE_URL` | Vercel unset or empty; local `.env` empty | Keep relative same-origin API requests; do not put secrets here. |
| `PORT` | Set by Render | Uvicorn listens on this port. |

Copy Neon's standard connection string into Render's `DATABASE_URL` secret.
The backend converts the standard `postgresql://` scheme to the installed
pg8000 SQLAlchemy driver and removes `sslmode` and `channel_binding` query
options that pg8000 does not accept directly. With `DATABASE_SSL=true`, it
establishes TLS using the system certificate store and hostname verification.
Keep the full URL private, and percent-encode special characters in URL
usernames/passwords as required by Neon.

## API documentation

The backend exposes interactive OpenAPI documentation at `/docs` and
`/openapi.json`. The API endpoint inventory:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Process liveness |
| `GET` | `/api/health/ready` | Readiness including PostgreSQL connectivity |
| `POST` | `/api/auth/register` | Register and create a session |
| `POST` | `/api/auth/login` | Authenticate and create a session |
| `GET` | `/api/auth/me` | Verify session and obtain CSRF token |
| `POST` | `/api/auth/logout` | Revoke session |
| `GET/POST` | `/api/companies` | List or create companies |
| `GET/PUT/DELETE` | `/api/companies/{company_id}` | Retrieve, replace, or delete an unused company |
| `GET/POST` | `/api/applications` | Paginated list or create applications |
| `GET/PUT/DELETE` | `/api/applications/{application_id}` | Retrieve, replace, or delete |
| `PATCH` | `/api/applications/{application_id}/status` | Change status and record history |
| `GET/POST` | `/api/interviews` | List or create interviews |
| `PUT/DELETE` | `/api/interviews/{interview_id}` | Update or delete an interview |
| `GET/POST` | `/api/reminders` | List or create reminders |
| `PATCH/DELETE` | `/api/reminders/{reminder_id}` | Update or delete a reminder |
| `GET` | `/api/analytics/dashboard` | Owner-scoped dashboard and analytics |

Protected API operations require a valid session cookie. Mutations also
require the CSRF token returned by login, registration, or `/api/auth/me`.
Every business-data query is scoped to the authenticated user. Missing and
other-owner records return the same `404` response.

## Testing and quality checks

Run backend tests from `backend` (PostgreSQL must be configured):

```powershell
Set-Location .\backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m compileall -q app migrations tests
```

Run frontend tests and checks from `frontend`:

```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

## Production deployment preparation

The checked-in configuration is a template and is **not a live deployment**.
It targets Vercel Hobby for static assets, Render Free for FastAPI, and Neon
Free for PostgreSQL. Provision accounts/services and verify the actual URLs
before treating production auth or user isolation as live-tested. These free
tiers are suitable for a portfolio demo, not an uptime-guaranteed production
service.

### Render backend

1. Provision the Neon PostgreSQL database first. Render's free Postgres
   expires after 30 days, so it is not appropriate for this demo's data.
2. Create the Render service from `render.yaml` (blueprint root is the
   repository root). It builds from `backend`, starts Uvicorn on Render's
   `$PORT`, and checks `/api/health/ready`.
3. Configure `DATABASE_URL` with Neon's standard connection string, copied
   without sharing it. The blueprint sets `DATABASE_SSL=true`; the app
   normalizes Neon-only URL options for pg8000 and connects with TLS.
   Render generates `JWT_SECRET_KEY`; do not copy it into GitHub or Vercel.
4. Set `CORS_ORIGINS` to the exact deployed frontend origin, such as
   `https://jobtrack.vercel.app` (replace this example with the actual domain).
   Leave `AUTH_COOKIE_SECURE=true`, `APP_ENV=production`, and
   `DATABASE_ECHO=false`.
5. Apply Alembic migrations manually from a trusted local terminal after
   configuring the Neon URL; free Render does not support a pre-deploy
   command. Do not put migrations in `startCommand`.

### Vercel frontend

1. Import the repository into Vercel and set the project root directory to
   `frontend`. Use `npm ci` for install, `npm run build` for build, and `dist`
   for output.
2. The API rewrite in [frontend/vercel.json](./frontend/vercel.json) targets
   `https://jobtrack-api-612t.onrender.com`. Replace it if Render assigns a
   different service hostname.
3. Leave `VITE_API_BASE_URL` unset or empty. The browser then calls the
   same-origin `/api` route, which Vercel rewrites to Render. This keeps the
   HttpOnly `SameSite=Lax` cookie first-party in the browser; calling the
   default `onrender.com` URL directly from a `vercel.app` site can be blocked
   as a cross-site cookie.
4. Set Render `CORS_ORIGINS` to the precise Vercel production URL and any
   separately approved preview/custom domains. Do not allow arbitrary preview
   origins or `*`.
5. Assign a custom domain only after verifying the Vercel rewrite, HTTPS,
   cookie, and exact-origin configuration.

### Verify the live deployment

From PowerShell, check liveness and readiness (replace the hostname):

```powershell
Invoke-RestMethod https://jobtrack-api-612t.onrender.com/api/health
Invoke-RestMethod https://jobtrack-api-612t.onrender.com/api/health/ready
Invoke-WebRequest -UseBasicParsing -Method Head https://jobtrack.vercel.app/
```

Then test registration, login, `/api/auth/me`, logout, and sign-in again
through the deployed Vercel site. Create records under two separate accounts
and confirm each account can only see its own companies, applications,
interviews, reminders, and analytics. Review browser Network responses,
Render logs, and cookie attributes without copying secrets into tickets or
console output. A local pass cannot substitute for this live verification.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for local setup, branch, test, and
pull-request guidance.

## Future improvements

- Password reset and verified-email flow.
- Configurable user time zones and notification preferences.
- Export and backup of user-owned records.
- Rate limiting and abuse monitoring for authentication endpoints.
- Browser-level end-to-end testing against isolated test services.
- Accessibility review with assistive technology and broader device coverage.
- Observability, database backup/restore drills, and deployment rollback tests.

## License

No license has been added yet. See the license choice requested before a
`LICENSE` file is created.
