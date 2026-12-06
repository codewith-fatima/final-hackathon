# Sahulat: services platform (MERN + Socket.IO)

Sahulat is a Pakistani "super app" prototype. Customers book home services, providers manage jobs in real time, and admins run the marketplace. Every sensitive action is checked **on the server** by role and ownership.

Built for FemHack 2026 x Sahulat, MWAD Final level (individual).

## Features (core tasks)

| # | Task | What is implemented |
|---|------|---------------------|
| 1 | Auth and RBAC | JWT login, bcrypt hashing, roles `customer` / `provider` / `admin`. Admin sign-up needs an invite code. Express middleware (`protect`, `requireRole`) plus ownership checks on every protected route. The user is reloaded from the DB on each request, so the role in the token is never trusted. |
| 2 | Provider management | Provider applies with documents (Multer, memory storage, PDF/JPG/PNG, max 5 files of 5 MB). Files go to Cloudinary, or to local `uploads/` if no keys are set. Admin verifies or rejects (reason required). Customers see a Verified badge. |
| 3 | Booking lifecycle | Tracking number `SH-2026-0001` from an atomic counter. Statuses: Requested, Accepted, On the way, In Progress, Completed, Cancelled. A server-side state machine decides who may make each move. Status history is append-only (schema hooks block edits) and there is no edit/delete route. |
| 4 | Real-time | Socket.IO with JWT handshake, one private room per user. Customers see live status changes, providers get new-job alerts. Notifications are stored in MongoDB with unread count, mark-as-read and read-all. |
| 5 | Wallet payment | Simulated wallet balance. Payment requires an `Idempotency-Key` header. A unique index on `(user, idempotencyKey)` means a retry never charges twice. Receipt page per booking. Cancelling a paid booking refunds the wallet exactly once (the booking is claimed `paid` to `refunded` atomically, and a `refund` transaction is stored). |
| 6 | Admin dashboard | Bookings by status, category and area, simulated revenue (payments minus refunds), search, filters (status, area, category, date range), pagination, provider review queue. |

Stretch goals done: QR code on the receipt that opens a public tracking page (limited info only), CSV export of filtered bookings.
Not done: reviews with rating aggregation, PDF export, provider availability calendar.

## Tech stack
- **Client:** React 19, Vite, Tailwind CSS 4, React Router, Context API, Axios, React Hook Form, socket.io-client, qrcode.react
- **Server:** Node.js, Express 5, Mongoose, JWT, bcryptjs, Socket.IO, Multer, Cloudinary, helmet, express-rate-limit
- **Database:** MongoDB Atlas

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React + Vite client]
  end
  UI -- "REST /api (Axios, Bearer JWT)" --> API[Express API]
  UI -- "WebSocket (JWT in handshake)" --> IO[Socket.IO server]
  API --- IO
  API --> DB[(MongoDB Atlas)]
  IO --> DB
  API -- "provider documents" --> FS[Cloudinary / local uploads]
```

## Project structure
```
hackathon-project/
  client/   React app (src/pages, src/components, src/context)
  server/
    data/            services.csv, providers.json, pack/ (clean Data Pack CSVs)
    src/
      models/        User, Service, ProviderProfile, Booking, Transaction, Notification, Counter
      routes/        auth, services, providers, bookings, wallet, notifications, track, admin
      middleware/    auth (protect, requireRole), upload (Multer), error
      utils/         socket, notify, token, tracking, storage
      seed.js        small demo seed
      importPack.js  full Data Pack import
```

## Run it locally

**Prerequisites:** Node.js 20+, a MongoDB Atlas cluster (or local MongoDB).

### 1. Server
```bash
cd server
cp .env.example .env      # Windows: copy .env.example .env  (then fill in the values)
npm install
npm run import            # loads the Data Pack (see "Data" below). WIPES existing data.
npm run dev               # http://localhost:5001
```
In Atlas, add your IP under **Network Access**, otherwise the connection times out.

### 2. Client
```bash
cd client
cp .env.example .env
npm install
npm run dev               # prints the URL, usually http://localhost:5173
```

### Environment variables

`server/.env`

| Variable | Required | Meaning |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | Long random string used to sign tokens |
| `PORT` | no | API port (default 5000; we use 5001) |
| `CLIENT_URL` | no | Comma-separated extra allowed origins (localhost and LAN IPs are always allowed) |
| `ADMIN_INVITE_CODE` | yes for admin sign-up | Without it, admin registration is refused |
| `SERVER_URL` | no | Public URL of the API, used to build links to locally stored uploads |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | no | If all three are set, documents go to Cloudinary, otherwise to `server/uploads/` |

`client/.env`

| Variable | Meaning |
|---|---|
| `VITE_API_URL` | API base URL, e.g. `http://localhost:5001` |
| `VITE_PUBLIC_URL` | Base URL encoded in the receipt QR code (use your laptop's address if scanning from a phone) |

Real secrets live only in `.env` files, which are git-ignored. Never commit them.

## Demo accounts (seeded)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@sahulat.test` | `Admin@12345` |
| Customer (wallet PKR 25,000) | `customer@sahulat.test` | `Customer@123` |
| Provider (verified, Electrician) | `provider@sahulat.test` | `Provider@123` |
| Provider (pending review) | `pending@sahulat.test` | `Provider@123` |

Data Pack users: providers log in as `p0001@sahulat.test` ... `p0180@sahulat.test` (`Provider@123`). Customers log in with their email from `customers.csv` (for example `areeba.memon1@example.pk`) and `Customer@123`.

## Data
All data is synthetic (Sahulat Data Pack, clean version). `npm run import` loads 17 services, 180 providers, 1,200 customers, 8,073 bookings and 5,088 payments.

Mapping rules: pack status `Pending` becomes `Requested`, `No-show` becomes `Cancelled` (note "No-show"). Each booking gets a generated status history. Payments flagged as fraud in the pack are stored as `failed` and the booking stays unpaid. `npm run seed` is a lighter alternative (20 providers, 14 demo bookings).

## API overview

Base path `/api`. All routes except `auth`, `services` and `track` need `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Services | `GET /services` |
| Providers | `POST /providers/apply` (multipart, provider), `GET /providers/me`, `GET /providers` (verified only) |
| Bookings | `POST /bookings` (customer), `GET /bookings`, `GET /bookings/:id`, `PATCH /bookings/:id/status`, `POST /bookings/:id/pay` (needs `Idempotency-Key`), `GET /bookings/:id/receipt` |
| Wallet | `GET /wallet`, `POST /wallet/topup` (customer, simulated) |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| Public tracking | `GET /track/:trackingNumber` (limited info, no personal data) |
| Admin | `GET /admin/stats`, `GET /admin/bookings`, `GET /admin/export/bookings.csv`, `GET /admin/providers`, `PATCH /admin/providers/:id/review` |

**Who can change status** (enforced in `server/src/constants.js`):
Requested to Accepted (provider); Accepted to On the way (provider); On the way to In Progress (provider); In Progress to Completed (provider). Cancel: customer (Requested, Accepted), provider (up to On the way), admin (until Completed). A provider can only accept an open job in their own service and area, and only one provider can win a simultaneous accept.

**Socket events:** `notification:new` (every stored notification, pushed live), `booking:status` (status change, sent to customer and provider).

## Security notes
- Passwords hashed with bcrypt; password field is `select: false`.
- Role is re-read from the database, never taken from the token.
- Ownership checks on bookings, receipts, notifications and wallet.
- Sockets without a valid JWT are rejected; each user only joins their own room.
- Login input is cast to string (blocks NoSQL operator injection); auth routes are rate-limited; helmet is enabled.
- Upload filter: PDF/JPG/PNG only, size and count limits.

## AI tools declaration
AI coding assistants were used during this project, as allowed by the rules:
- **Claude (Anthropic):** code assistance, code review against the task paper, the data import script and this README.
- **GitHub Copilot:** project setup steps (copying data files, installing dependencies).

I reviewed the code and can explain it.

## Known issues and limitations
Reported honestly, as the rules ask:
- **Idempotency edge cases:** a payment that failed (for example, insufficient balance) keeps its key, so retrying with the same key replays the failure; the client generates a new key per attempt. If the server crashes mid-payment, a transaction can stay `pending`; a crash between marking a booking `refunded` and crediting the wallet could lose a refund (no multi-document transaction). Wallet top-up is not idempotent.
- **Provider documents are not private:** local `/uploads` files and Cloudinary URLs can be opened by anyone with the link.
- **Payment method** from the Data Pack is not stored; receipts always say "Sahulat Wallet".
- Pack **reviews and availability** data are not imported (those features are not built).
- Seeded data providers have no uploaded documents.
- No automated tests yet.
- Not yet done: Postman collection export in the repo (add under `docs/`).
