# i1b-gaming

Next.js (npm) version of the i1b-gaming site. All screens load at one path, `/`, with in-app routes such as `/#/dashboard` and `/#/admin`. There are no static `.html` pages.

## Requirements

- Node.js 20.9 or newer
- npm
- MemeHub OAuth application
- Upstash Redis (or Vercel KV) for announcements, accounts and registration requests on Vercel

## Local setup

```bash
npm install
cp .env.example .env.local
# Fill in the values in .env.local
npm run dev
```

Open `http://localhost:3000`.

For local OAuth login, set `SITE_URL=http://localhost:3000` in `.env.local` and add `http://localhost:3000/api/memehub-callback` as a redirect URI in MemeHub. Without Redis, local development stores data in `.data/store.json`. On Vercel, persistent storage is required for saving; set the Upstash Redis environment variables.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `SITE_URL` | Recommended | Public origin, default `https://i1g-spsei.vercel.app`. Used for OAuth redirect URI and CSRF origin checks. |
| `SESSION_SECRET` | Yes | Random string with at least 32 characters. Signs session and OAuth state cookies. Generate with `openssl rand -hex 32`. |
| `MEMEHUB_CLIENT_ID` | Yes | MemeHub OAuth client ID. |
| `MEMEHUB_CLIENT_SECRET` | Yes | MemeHub OAuth client secret. |
| `ADMIN_SUBS` | Recommended | Comma-separated MemeHub user IDs (`sub`) that always have the admin role. |
| `FIREBASE_API_KEY` | Optional | Firebase Web API key. Enables e-mail/password login. |
| `FIREBASE_ADMIN_EMAILS` | Optional | Comma-separated e-mail addresses that get the admin role when logging in with Firebase. |
| `ALLOWED_ORIGINS` | Optional | Extra trusted origins for CSRF checks, separated by commas. Use for custom domains or preview proxies. Not normally needed on Vercel. |
| `UPSTASH_REDIS_REST_URL` | On Vercel | Upstash Redis REST URL. |
| `UPSTASH_REDIS_REST_TOKEN` | On Vercel | Upstash Redis REST token. |
| `KV_REST_API_URL` | Alternative | Vercel KV REST URL. |
| `KV_REST_API_TOKEN` | Alternative | Vercel KV REST token. |

In MemeHub, set the OAuth redirect URI to:

```
https://i1g-spsei.vercel.app/api/memehub-callback
```

`SITE_URL` must match the deployed site origin. All values belong in Vercel Project Settings → Environment Variables. Do not put secrets in the repository.

## Deploy on Vercel

1. Import the project and use the default Next.js settings (`npm run build`). The included `vercel.json` forces the Next.js framework preset so Vercel does not look for a `dist` folder.
2. Add the environment variables above for Production.
3. Deploy.
4. Log in with MemeHub using an account whose `sub` is in `ADMIN_SUBS`. Other accounts can be given a role in the Admin Panel.

## Routes

- `/` — the only page path. Screens use hashes: `#/login`, `#/register`, `#/dashboard`, `#/admin`, `#/settings`, `#/collaborators`.
- Old `.html` addresses redirect to `/` or the matching hash route.
- `/api/memehub-login`, `/api/memehub-callback`, `/api/memehub-me` — MemeHub OAuth and session.
- `/api/auth/logout`, `/api/feed`, `/api/register`, `/api/admin` — session, feed, registration and admin APIs.

## Security changes

- Removed default local accounts and hardcoded passwords from the browser code.
- Removed client-side login, client-side role storage and hardcoded Firebase settings. A user cannot become an admin by editing localStorage.
- Login uses MemeHub OAuth on the server. The session is a signed HttpOnly, Secure, SameSite=Lax cookie with a 7-day lifetime.
- Admin APIs verify the signed session and current role on every request. Admin changes are stored on the server.
- Added same-origin checks and JSON content-type checks on state-changing requests.
- Added input validation, size limits and registration rate limiting.
- Registration uses a server endpoint instead of sending data to FormSubmit. Requests are reviewed in the Admin Panel.
- Added a nonce-based Content Security Policy and security headers (frame protection, MIME sniffing protection, referrer policy, permissions policy, HSTS).

## Scripts

```bash
npm run dev
npm run typecheck
npm run build
npm run start
```
