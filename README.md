# Frontdesk

Frontdesk connects opening creation, bulk uploads, match review, and screening in one recruiting workspace. FastAPI owns signup, sign-in, session validation, and PostgreSQL access. Next.js uses the backend API.

## Run with Docker

Use the private `.env.docker` file for each checkout. Start the backend first so its Compose project creates the shared app network. From `frontdesk-be`, run:

```powershell
docker compose --env-file .env.docker -f compose.yml up -d --build --wait
```

Then run the same command from `frontdesk-fe`. Open [Frontdesk signup](http://127.0.0.1:3100/signup) and create an organization. Use the origin set in your environment if it differs.

For production, copy `.env.docker.production.example` to `.env.docker` and set `APP_BASE_URL` to the public HTTPS origin. The backend's `scripts/configure_docker.py` writes the shared `FRONTDESK_PROXY_SECRET`; see the backend Production checklist.

For native frontend development, copy `.env.example` to `.env.local`, set the API URL, and run `npm ci` followed by `npm run dev`.

## Folder structure

| Path | Contents |
| --- | --- |
| `src/app/` | Next.js pages, layouts, auth and API route handlers |
| `src/features/` | Dashboard, openings, candidate review, and intake UI |
| `src/components/` | Shared UI primitives, layout, and tables |
| `src/hooks/` | Shared React hooks |
| `src/lib/` | Auth, allowlisted FastAPI forwarding, and utilities |
| `public/locales/en/` | English interface text |
| `tests/` | Frontend unit tests |

The browser sends an HttpOnly session cookie to Next.js. Next.js forwards the validated session to allowlisted FastAPI endpoints. FastAPI enforces business membership and database row-level security. Keep database credentials, provider secrets, and bearer tokens on the server.

## Sign-in and Gmail

Users sign in with email and password only.

Workspace admins connect their recruiting mailbox under **Settings → Integrations → Connect Gmail**. That authorization goes through Composio.

## Verify changes

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

CI (`.github/workflows/ci.yml`) runs these steps in `node:26-bookworm-slim` with `npm ci --ignore-scripts` on pushes and pull requests to `development` and `main`. The security guard runs the base branch's `tools/check_no_autorun.py` on pull requests; keep branch protection requiring code owner review so a pull request cannot change the workflow unreviewed.
