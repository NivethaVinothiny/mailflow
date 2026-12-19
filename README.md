# MailFlow

MailFlow is a MERN bulk-mail application for an administrator. It provides JWT authentication, recipient validation, Resend delivery, and MongoDB email history.

## Prerequisites

- Node.js 20.19+ or 22.12+
- MongoDB running locally or an Atlas connection
- A Resend account and authorized sender for real delivery

## Setup

```powershell
cd server
npm install
Copy-Item .env.example .env
cd ../client
npm install
```

Fill `server/.env` with `MONGO_URI`, `JWT_SECRET`, and the admin credentials, then create the admin:

```powershell
cd ../server
npm run create-admin
```

For real Resend delivery, set `RESEND_API_KEY` and `RESEND_FROM` in `server/.env`. Do not commit or share either value. `RESEND_FROM` must use a sender address authorized for the Resend account.

## Run

Use two terminals:

```powershell
cd server
npm start
```

```powershell
cd client
npm run dev
```

Open `http://localhost:5173`. The API runs at `http://localhost:5050`.

## Resend setup

1. Create or sign in to a Resend account.
2. Create an API key with permission to send email.
3. For production delivery, verify a sending domain and use a sender address on that domain.
4. Put the key only in `server/.env`:
   `RESEND_API_KEY=re_...`
5. Put the authorized sender in `server/.env`, for example:
   `RESEND_FROM="MailFlow <mail@example.com>"`
6. Restart the backend, then send a test to an address Resend permits for the account.

Resend's API accepting a message (`Success`) means the provider accepted it for processing. It does not prove inbox placement. Final inbox delivery should be verified separately.

## Tests

With MongoDB running:

```powershell
cd server
npm test
```

Tests use `mailflow_test` and a throwaway local HTTP provider. They validate application and provider-error handling; they do not send real email and must not be used as evidence of real delivery.

## Environment

See `server/.env.example`. Never commit `server/.env`. The JWT secret should be at least 32 random characters.

## Security

- Passwords are bcrypt hashes.
- API routes are protected with short-lived signed JWTs.
- Login attempts are rate limited.
- Input is validated and the JSON payload is size limited.
- The frontend stores the JWT in `sessionStorage` for the current tab.
- Resend credentials remain on the backend and are never returned to the frontend.

## API

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | No | Admin login |
| POST | `/api/mail/send` | Bearer | Send to recipients and record history |
| GET | `/api/mail/history` | Bearer | List latest 100 attempts |

`recipients` may be a comma-separated string or array of up to 100 addresses.

## Deployment (MongoDB Atlas + Render + Netlify)

| Part | Service | Config file |
| --- | --- | --- |
| Database | MongoDB Atlas (free M0 cluster) | none |
| Backend API | Render web service | `render.yaml` |
| Frontend | Netlify | `netlify.toml` |

**Backend environment variables (Render dashboard):** `MONGO_URI` (Atlas connection string ending in `/mailflow`), `CLIENT_URL` (the Netlify address, no path; several addresses can be separated by commas), `RESEND_API_KEY`, `RESEND_FROM`. `JWT_SECRET`, `JWT_EXPIRES_IN`, `TRUST_PROXY` and `NODE_VERSION` are set by `render.yaml`.

**Frontend environment variable (Netlify dashboard):** `VITE_API_URL`, the Render address such as `https://mailflow-api.onrender.com`. It is read when the site is built, so redeploy after changing it.

**Atlas notes:** under Network Access, allow `0.0.0.0/0`, because Render's free plan has no fixed IP address. The database user's password protects the data, so make it long and random.

**Admin account:** run this once on your own computer, with the Atlas address in your shell only (never in a committed file):

```bash
cd server
MONGO_URI="your-atlas-string" ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="your-password" npm run create-admin
```

**Resend notes:** `RESEND_FROM` must use a sender or domain verified in Resend. Without a verified domain, Resend only delivers test messages to your own account email.

**Check the backend:** open `https://your-backend/api/health`. It should show `"status":"ok"` and `"database":"connected"`. On Render's free plan the service sleeps when idle, so the first request after a pause can take about a minute.

## Demo admin for reviewers

Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in the Render dashboard for the backend service. These values must be kept out of Git and should not be placed in README examples or source files. On startup, the backend seeds the account only when it does not already exist and never overwrites an existing password.

To seed manually, set the variables for the server process and run:

```bash
cd server
npm run seed-admin
```

To verify a deployment without sending email, set `API_URL`, `FRONTEND_URL`, `VERIFY_EMAIL`, and `VERIFY_PASSWORD` in the shell environment and run:

```bash
cd server
npm run verify
```

The verification script checks health, frontend pages, CORS, login and protected history access. It never calls the send-mail endpoint.

