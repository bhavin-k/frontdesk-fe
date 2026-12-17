# Frontdesk

Frontdesk connects opening creation, bulk uploads, match review, and screening in one recruiting workspace. FastAPI owns signup, sign-in, session validation, and PostgreSQL access. Next.js uses the backend API.

## Run with Docker

Use the private `.env.docker` file for each checkout. Start the backend first so its Compose project creates the shared app network. From `frontdesk-be`, run:

```powershell
docker compose --env-file .env.docker -f compose.yml up -d --build --wait
```

Then run the same command from `frontdesk-fe`. Open [Frontdesk signup](http://127.0.0.1:3100/signup) and create an organization. Use the origin set in your environment if it differs.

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
| `vendor/` | [LobbyStack UI provenance](vendor/lobbystack-ui.json) and [MIT notice](vendor/LobbyStack-MIT.txt) |

The browser sends an HttpOnly session cookie to Next.js. Next.js forwards the validated session to allowlisted FastAPI endpoints. FastAPI enforces business membership and database row-level security. Keep database credentials, provider secrets, and bearer tokens on the server.

## Google sign-in and Gmail

Configure the Google OAuth web client in FastAPI and enable the Google button with `FRONTDESK_GOOGLE_SIGN_IN=true`. Register `/api/auth/callback/google` at the frontend's app origin as a Google OAuth redirect URI.

Workspace admins connect their recruiting mailbox under **Settings → Integrations → Connect Gmail**. That authorization goes through Composio and may use a different Google account from the one used to sign in to Frontdesk.

## Verify changes

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```
