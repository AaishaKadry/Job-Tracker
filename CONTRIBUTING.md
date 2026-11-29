# Contributing to JobTrack

Thanks for your interest in improving JobTrack. The project is educational and
prioritizes readable, reviewable changes over large rewrites.

## Development setup

Follow the [README installation instructions](./README.md#local-installation).
Use your own local PostgreSQL database and local `.env` files. Never commit
credentials, access tokens, database dumps, or production data.

## Making a change

1. Create a focused branch from the current default branch.
2. Keep the change scoped and follow the existing React/TypeScript and
   FastAPI/SQLAlchemy patterns.
3. Add or update tests for behavior changes and bug fixes.
4. For database model changes, create and review an Alembic migration; do not
   modify a deployed database manually.
5. Update user or deployment documentation when behavior or setup changes.
6. Do not commit generated secrets, `.env` files, local databases, `node_modules`,
   virtual environments, or build output.

## Checks before opening a pull request

From `backend`:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m compileall -q app migrations tests
```

From `frontend`:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

## Pull requests

- Describe the problem, the approach, and relevant trade-offs.
- Include screenshots for visual changes when practical.
- List the exact tests and checks run, including anything not run.
- Call out migrations, environment-variable changes, and deployment impacts.
- Keep each pull request reviewable; avoid unrelated formatting or refactoring.

## Security reports

Do not include credentials or personal user records in an issue. For a
potential security vulnerability, contact the project maintainer privately
instead of publishing exploit details.
