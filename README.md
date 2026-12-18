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
