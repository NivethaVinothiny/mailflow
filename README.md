# MailFlow – Full Stack Bulk Mail Application

MailFlow is a MERN stack web application in which an admin logs in, writes one email, sends it to many recipients and reviews the sending history.

## Objectives

- Build a complete MERN application with a React frontend and an Express REST API.
- Secure the admin area with bcrypt password hashing and JWT authentication.
- Send email through SMTP with Nodemailer and record the outcome in MongoDB.

## Features

- Admin login with protected pages and protected API routes
- Up to 100 comma-separated recipients, with duplicates removed
- A separate email per recipient, so addresses are never shared
- Validation in both the browser and the server
- Success, Partial and Failed statuses, with the error for each failed address
- History of the latest 100 sending attempts
- Login rate limiting (10 failed attempts per 15 minutes)
- Responsive layout for desktop and mobile

## Technology stack

React, Vite, React Router, CSS, Node.js, Express, MongoDB, Mongoose, Nodemailer, JSON Web Tokens, bcrypt.

## Folder structure

```
mailflow/
├── client/                 React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── components/     Navbar, Notification, ProtectedRoute
│   │   ├── pages/          Login, ComposeMail, EmailHistory
│   │   ├── services/       API calls and validation
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/                 Express API
│   ├── config/             Environment check, database, mail transport
│   ├── controllers/
│   ├── middleware/         JWT check, error handling
│   ├── models/             Admin, EmailHistory
│   ├── routes/
│   ├── scripts/            createAdmin.js
│   ├── tests/              API tests
│   ├── utils/              Input validation
│   ├── app.js              Express app
│   ├── server.js           Startup
│   ├── package.json
│   └── .env.example
├── docs/screenshots/
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js 22.12 or newer (20.19+ also works)
- MongoDB, installed locally or through a free MongoDB Atlas cluster
- An SMTP account for testing, such as Ethereal Email

## Installation

From the `mailflow` folder:

```bash
cd server
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env

cd ../client
npm install
```

## MongoDB configuration

Choose one option and set `MONGO_URI` in `server/.env`.

**Local MongoDB:** install [MongoDB Community Server](https://www.mongodb.com/try/download/community), make sure the service is running, and keep the default:

```
MONGO_URI=mongodb://127.0.0.1:27017/mailflow
```

If you have Docker instead: `docker run -d --name mailflow-mongo -p 27017:27017 mongo:8`

**MongoDB Atlas:** create a free cluster and a database user, allow your IP address under Network Access, then copy the connection string and add `/mailflow` before the `?`:

```
MONGO_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/mailflow?retryWrites=true&w=majority
```

## SMTP configuration (Ethereal)

Ethereal is a test service. It accepts messages but never delivers them to real inboxes.

1. Open <https://ethereal.email/create> and create a test account.
2. Put the username and password it shows into `server/.env`:

```
SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=the-ethereal-username
SMTP_PASS=the-ethereal-password
MAIL_FROM="MailFlow <the-ethereal-username>"
```

For real delivery, use your provider's SMTP settings (with Gmail this needs an App Password). Providers limit how many messages you may send. Only email people who agreed to hear from you.

The automated tests use a temporary local SMTP server and do not use or verify these provider credentials. To test real delivery, configure your provider's values in `server/.env` and send a message from the application.

## Environment variables

All of these go in `server/.env`. The frontend needs none.

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (default 5050; the Vite proxy expects this) |
| `CLIENT_URL` | Frontend origin allowed by CORS |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Random string of at least 32 characters |
| `JWT_EXPIRES_IN` | Login lifetime (default `2h`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Mail server |
| `SMTP_USER`, `SMTP_PASS` | Mail server login |
| `MAIL_FROM` | Sender shown on emails |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used only when creating the admin |

Generate a JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Admin account setup

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (8 to 72 characters) in `server/.env`, then run:

```bash
cd server
npm run create-admin
```

Only the bcrypt hash is stored. You can then delete the two lines from `.env`. Run the command again to reset the password.

## Running the application

Terminal 1, backend:

```bash
cd server
npm run dev       # or: npm start
```

Terminal 2, frontend:

```bash
cd client
npm run dev
```

Open <http://localhost:5173> and log in.

## API endpoints

| Method | Endpoint | Auth | Body |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | No | `{ "email", "password" }` |
| POST | `/api/mail/send` | Bearer token | `{ "recipients", "subject", "body" }` |
| GET | `/api/mail/history` | Bearer token | none |

`recipients` may be a comma-separated string or an array.

| Code | Meaning |
| --- | --- |
| 200 | OK; for sending, `status` is `Success` or `Partial` |
| 400 | Invalid input |
| 401 | Wrong login, or missing or expired token |
| 429 | Too many failed logins |
| 500 | Server or database error |
| 502 | The mail server accepted no messages |

**About "Success":** it means the SMTP server accepted the message. It does not guarantee that the message reaches an inbox. It may still bounce or be marked as spam.

## Testing

### Automated tests

With MongoDB running:

```bash
cd server
npm test
```

The tests use the `mailflow_test` database (which they erase) and a temporary local mail server, so no real email is sent. To use another database, set `TEST_MONGO_URI` in your shell; its name must end in `_test`.

### Manual test

1. Log in with the admin account.
2. Send a message to `one@example.com, two@example.com`.
3. On Ethereal, a preview link appears after sending. You can also read messages at <https://ethereal.email/messages>.
4. Open **Email History** and check the record.
5. Put a wrong `SMTP_PASS` in `.env`, restart the backend and send again. It should be recorded as Failed.

## Security notes

- The login token is kept in `sessionStorage`, which is cleared when the tab closes. Scripts on the page could read it, so a production system might use an HttpOnly cookie instead.
- Logging out removes the token from the browser; the token itself stays valid until it expires.
- `.env` is listed in `.gitignore`. Never commit it.
- For deployment, serve both parts over HTTPS and route `/api` to the backend (the Vite proxy works only in development).

## Screenshots

These screenshots are illustrative UI captures with sample data and temporary in-memory storage; they do not demonstrate MongoDB persistence. The API tests described above verify persistence using a real MongoDB test database.

![Login](docs/screenshots/login.png)
![Compose Mail](docs/screenshots/compose.png)
![Email History](docs/screenshots/history.png)
