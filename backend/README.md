# EGC API prototype

This is a separate Express API backed by SQLite. It requires Node.js 22.13 or
newer because it uses Node's built-in `node:sqlite` API.

## Local setup

1. Copy `backend/.env.example` to `backend/.env`.
2. Set a unique admin email, a strong password of at least 14 characters, and
   a random `JWT_SECRET` of at least 32 characters.
3. From the `backend/` directory, run `npm run dev`.
4. Copy `frontend/.env.example` to `frontend/.env` and set
   `VITE_API_URL=http://localhost:8080`.
5. Open `/admin` in the application and sign in with the initial admin account.

Generate a random JWT secret without sharing it:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

The first start creates the SQLite database under `backend/data/` and hashes the
initial administrator password with bcrypt. Database files and `.env` are
excluded from version control. Changing `ADMIN_PASSWORD` after initial setup
does not overwrite an existing account.

## Deploying the API on Railway

1. In Railway, create a project from this GitHub repository and set the service
   root directory to `/backend`.
2. Add a persistent volume mounted at `/app/data` before deploying. The API
   stores its SQLite database and uploaded images in this directory.
3. Set these service variables in Railway (never commit their values):
   - `DATABASE_PATH=/app/data/egc.sqlite`
   - `JWT_SECRET` to a unique random value of at least 32 characters.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` to the initial admin credentials;
     use a unique password of at least 14 characters.
   - `TRUST_PROXY_HOPS=1` so login and API rate limits use the visitor IP
     supplied through Railway's single trusted proxy. Keep this at `0` for
     local development and only trust a proxy hop when the API is behind it.
   - `PUBLIC_ORIGINS=https://egliseglorieuseduchrist.up.railway.app,capacitor://localhost,https://localhost,http://localhost`
   - `YOUTUBE_CHANNEL_ID=UCQi00Q-CJ5mGtbeMnrlqc4Q`
   - `YOUTUBE_API_KEY` to a YouTube Data API v3 key. Keep it on the backend
     only; it is required to load every public upload in the website archive.
   - `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` from the LiveKit
     Cloud project. Keep the key and secret on the backend only; without all
     three values, private live streaming stays disabled.
4. Deploy the service. Railway uses `railway.json` to start the API and check
   `/api/health`. Generate a public domain in the service's Networking settings;
   that HTTPS domain is the API URL.
5. In `frontend/.env.production`, set `VITE_API_URL` to the generated HTTPS
   domain (without a trailing slash). Rebuild and reinstall the Android app
   with `npm run android:sync`.

The Railway volume is required: without it, the SQLite database and uploaded
images can be lost when the service is redeployed. Keep a single API instance
with this SQLite setup; it is not designed for multiple instances or sustained
high concurrency. Railway account access is needed to create the project and
generate its public domain.

## What is implemented

- Public membership and training sign-ups are available at `POST /api/inscription`
  and `POST /api/formations`. The Flutter app requires a JPG, PNG, or WebP
  profile photo (maximum 5 MB) for both forms; when a member account already
  exists for the phone number, its photo is also linked to later applications.
- Member account registration at `POST /api/members/register` requires a profile
  photo and stores a bcrypt password hash with a pending membership application.
  Passwords must contain at least eight characters, including a letter and a
  digit; phone numbers are unique for member accounts.
- Administrators with member access can create and validate an account at
  `POST /api/admin/members`. The API assigns a random `EGC-…` account name.
  The future member enters that name alone in Flutter, then chooses a password
  and uploads a photo through `POST /api/members/claim/start` and
  `POST /api/members/claim`. The account name has 96 bits of randomness and can
  only be claimed once. Admin-created accounts remain confirmed after setup.
- Member login at `POST /api/members/login` accepts a phone number, email, or
  assigned account name and returns a 30-day JWT for pending, confirmed, or
  rejected applications. Members keep app access while pending; a rejected
  member is limited in Flutter to the Bible, Visitors, and Profile.
  `GET /api/members/session` reports the latest status, and the app checks it
  while open so admin approval and refusal changes apply to existing sessions.
  Administrators can change a membership between pending, confirmed, and
  rejected at any time.
- Authenticated members can save and restore approved mobile reading/activity
  preferences through `GET` and `PUT /api/members/app-data`; the API applies
  per-key timestamps so the newest version wins and account data is never
  merged across different member IDs. `GET /api/members/activities` returns
  only that member’s linked formations, prayer requests, testimonies, donation
  intents, and visits. The Flutter app sends a presence heartbeat while active;
  `last_seen_at` in the member registration powers the admin online indicator.
- Administrators with member access can broadcast an in-app message through
  `POST /api/admin/messages`, targeting all app accounts, approved servants,
  one approved church function, or one membership status. Members read and
  acknowledge messages through `GET /api/members/messages` and
  `PATCH /api/members/messages/read`. No email is sent.
- Administrators with member access can permanently remove an app member via
  `DELETE /api/admin/members/:id`. This also deletes linked activities,
  progress, inbox deliveries, profile photos, and testimony audio. The action
  cannot be undone.
- A signed-in member can request a church function with
  `POST /api/members/profile/church-role`. The request stays pending until an
  administrator approves or rejects it with
  `PATCH /api/admin/registrations/:id`; only approved functions appear in the
  servants directory by default. Administrators with servants-directory access
  can include pending requests in that directory for review. Available
  functions include Communication.
- The website video archive uses the YouTube uploads playlist with pagination
  when `YOUTUBE_API_KEY` is configured. Without it, the endpoint shows the
  recent public RSS feed; the response header `X-Video-Archive: recent-only`
  identifies that limited mode. The mobile endpoint continues to return up to
  four Sunday services.
- Admin login at `POST /api/admin/auth/login` with a 20-minute JWT.
- Admin-only registration list and status changes under `/api/admin`.
- The **Direct** dashboard section is reserved for administrators with the
  `live` permission. It can hide or show YouTube inside the mobile app without
  stopping the YouTube broadcast, and manage a separate LiveKit private stream
  with camera resolutions from 320p to 1080p. Authenticated membership
  accounts in pending or confirmed status can view that stream using
  `POST /api/members/live/token`; rejected accounts are denied.
  The admin status, visibility, start, publisher-token, and stop endpoints are
  under `/api/admin/live`.
- The **Membres** dashboard provides a paginated member directory with contact
  details, address, birth date, baptism response, church status, and function.
  Baptism totals include baptized, not baptized, and unspecified responses;
  admins can filter the directory by baptism response and export the current
  member set to Word, Excel, or print-to-PDF.
- Admin-only read access to donation intents.
- Prayer requests submitted from the mobile app are stored at
  `POST /api/prayers`; administrators can review them in the **Demandes de
  prière** dashboard section and update their follow-up status. Anonymous
  requests do not expose a name or phone number in the admin API.
- Admin-only announcement creation, editing, publication, and deletion at
  `/api/admin/annonces`; published announcements are available at
  `GET /api/annonces`. Announcements can be categorized as seminars and
  individually selected for the home-page carousel; a selected announcement
  must have an uploaded image. Published `Formation` announcements selected for
  the carousel appear first and open the corresponding signup form when tapped.
  Published `Culte` announcements can also provide a weekly direct countdown
  schedule (day and time in the Africa/Brazzaville timezone). An optional
  `expiresAt` ISO-8601 timestamp deletes the announcement automatically; public
  API responses include that deadline so web and Flutter clients can also purge
  expired entries from their offline caches.
- Admin-only image uploads at `/api/admin/uploads` (JPEG, PNG, and WebP,
  maximum 5 MB). Images are stored under `backend/data/uploads/`.
- Profile photos are kept separately under `backend/data/member-profile-photos/`.
  Authorized administrators can view registration photos through
  `GET /api/admin/registrations/:id/photo`; a signed-in member can view and
  replace only their own photo through `GET` and `POST /api/members/profile/photo`.
- Registration addresses (street/landmark, city, and neighborhood) are stored
  for membership and training forms and returned only by authenticated admin
  registration endpoints. Public registration responses do not include them.
- Admin lists use server-side pagination (25 records by default, up to 100 per
  page) and return total counts so the dashboard can browse every record
  without downloading the complete database.
- Schema validation, parameterized SQL, rate limits, Helmet headers, CORS
  allowlisting, bounded JSON requests, bcrypt password hashing, and required
  request idempotency for donation intents.
- The API applies bounded connection timeouts and public cache headers for
  read-only announcements to reduce resource exhaustion and repeated database
  reads.
- Registration phone numbers accept 8–12 digits, with optional spaces,
  parentheses, dashes, and a leading `+`; the same validation is applied by
  the frontend and API.
- One record per phone number and activity. Repeated pending or rejected
  registrations update the same record; a confirmed registration cannot be
  submitted again for the same training.

Admin list endpoints accept `page` and `limit` query parameters, with a default
page size of 25 and a maximum of 100. For example,
`GET /api/admin/registrations?page=2&limit=25&status=pending` returns only that
page plus `pagination` totals and status `summary`; `GET /api/admin/donations`
uses the same pagination parameters.

The admin dashboard is at `/admin` in the frontend. It supports filtered
Excel export and print-to-PDF export for registration lists; the browser's print
dialog can save the PDF. Keep exported files private because they contain
personal addresses and contact information.

## API tests

Run `npm test` from the `backend/` directory. The suite checks pagination
past 2,000 records and submits 2,000 simulated registrations through the API
in batches of 100 concurrent users. This local test is not a production
capacity guarantee; the SQLite deployment limitations below still apply.

## Donation requests and provider integration limits

`POST /api/pay` accepts MTN Mobile Money, Airtel Money, Visa / Mastercard, and
PayPal requests. It only stores an **unpaid intent** with status
`pending_provider`; it does not contact a provider, initiate a charge, store
card details, or mark a payment successful. No merchant credentials or hosted
checkout links are configured. The admin dashboard labels these records as
pending; do not treat them as received donations.

The idempotency key makes retries of the same request return the same intent.
Before accepting real payments, implement each provider's official sandbox
and production flow, verify signed provider callbacks server-side, and enforce
unique provider transaction references. Never mark a donation paid from a
client request or from an unverified manual status change.

## Prototype and deployment limits

Pagination and indexes keep admin reads bounded as registrations grow beyond
2,000 records. The API still uses Node's synchronous SQLite driver and is
intended for a single API instance with a private, persistent disk; it is not a
multi-instance or high-concurrency deployment design. For sustained concurrent
traffic or horizontal scaling, migrate to a managed database such as PostgreSQL
and use a shared rate-limit store before launch. Do not put the SQLite database
file in a public web folder. Use HTTPS, encrypted and access-controlled
backups, monitoring, and a production database/service with appropriate
concurrency and backup guarantees before public deployment. Set
`PUBLIC_ORIGINS` to the exact trusted web and Capacitor origins. Never commit
`.env`, credentials, or the database file.
