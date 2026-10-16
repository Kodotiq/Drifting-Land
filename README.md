# Drifting Land — دريفتنج لاند

A full-stack Next.js App Router application for a kart racing arena in Tripoli. Uses the two supplied brand photographs, English/Arabic layouts, Auth.js credentials sessions, Prisma, and a persistent local SQLite database.

## Run locally

Requires Node.js 22.13+ and npm.

```sh
npm install
cp .env.example .env
# Set a random AUTH_SECRET and choose your initial administrator credentials.
npm run db:setup
npm run dev
```

Open http://localhost:3000. The workspace is already configured and seeded. Its **local demonstration** administrator is `0910000000` / `DriftingLand!2026`. These credentials are for this local database only. The actual `.env` and database are ignored by Git. The seed script creates an administrator only when one with that phone does not already exist; changing the seed password does not reset an existing account.

```sh
npm test
npm run typecheck
npm run build
npm start
```

## What works

- Public arena website and responsive navigation using the supplied imagery.
- Persistent English/Arabic preference and right-to-left layout.
- Account registration, bcrypt password hashing, sign-in and sign-out.
- Three-step booking: package, driver count, date, available time and confirmation.
- Server-calculated prices, future-session validation, fleet-aware capacity, and booking/notification creation in one database transaction.
- Customer dashboard, authenticated QR ticket display/download, cancellation and booking history.
- Staff race desk with date selection, customer phone lookup, walk-in guest records, printable QR tickets, session capacity settings, completion/cancellation and booking totals. Customers do not need to register on the website.
- Admin-only package creation/editing/hiding, including bilingual copy, duration, price and minimum drivers.
- Admin-only weekly opening/closing hours and session lengths, with single-date overrides and closures. All booking entry points enforce the current schedule and package availability.
- Kart availability and maintenance notes; unavailable karts reduce new booking capacity.
- Bilingual event publication and transactional in-app notification broadcast to existing customer accounts.
- Role checks in server actions, protected dashboards, and ownership checks on tickets and customer mutations.

Routes: `/`, `/booking`, `/events`, `/login`, `/register`, `/dashboard`, `/dashboard/notifications`, `/admin/dashboard`, `/admin/events`, `/admin/karts`, `/admin/packages`, `/admin/schedule`, `/admin/bookings/[id]`.

## Configuration and operating assumptions

All package prices, opening hours, fleet count, helmet/briefing inclusions and arrival guidance are **illustrative local-demo settings**, not verified business policies. Confirm these before real use. Administrators manage packages at `/admin/packages` and weekly hours/session lengths plus date-specific overrides at `/admin/schedule`. These are persistent database settings, initialized to sessions of 20 minutes from 16:00 to 22:00. Closing must follow opening on the same day. Package durations must fit the offered session length. Changes that would move or remove a confirmed future booking are rejected atomically. A race occupies a complete scheduling window even if its package duration is shorter. Tickets snapshot the purchased package name/duration/total; later edits do not rewrite them. Hidden packages stop accepting new bookings. Booking dates cover today through 30 days ahead, using Africa/Tripoli time. Sessions have an absolute capacity limit of 10, further limited by operational karts and per-session settings. Taking karts offline preserves existing bookings and reduces remaining availability.

Payment is cash at the desk. This app does not process online payments or record payment settlement; the office total is booked value, not a verified cash ledger. QR codes encode booking details; staff must verify the current booking in Race Control because downloaded tickets can outlive cancellation. Events advertise entry fees; event participation is arranged at the arena and is separate from regular session bookings. No SMS/email delivery is performed. Walk-in guests have no password and cannot sign in; account claiming/phone verification and password recovery are not implemented.

## Deployment

For **Dokploy**, use the included `Dockerfile` and `docker-compose.yml`. See [DOKPLOY.md](./DOKPLOY.md) for the exact repository, environment, domain and volume settings. The container runs on port 3000, applies Prisma migrations on startup, and persists SQLite in a named volume mounted at `/data`. Production credentials are configured at runtime; your local database and `.env` are excluded from the image.

This app has not been published. For a persistent Node server without Docker, run `npm run build` then `npm start` with the environment variables configured, HTTPS, persistent SQLite storage, and database backups. Do not host this SQLite file on an ephemeral/serverless filesystem. For Vercel or multiple instances, convert the Prisma datasource to PostgreSQL, supply a PostgreSQL connection URL, generate a migration for that provider, and migrate data separately. Do not reuse SQLite migrations against PostgreSQL.

Before public operation: configure business details and real pricing, create private staff credentials, use a new AUTH_SECRET, implement verified phone/account recovery if required, replace the process-local sign-in throttle with shared rate limiting (and protect registration/availability endpoints), and load-test the chosen production database. No default staff credentials should be used on a public deployment. Auth.js v5 is a beta dependency. Patched `effect` and `deepmerge-ts` versions are overridden for the Prisma CLI's transitive dependencies; the setup, tests and production build were checked with these versions.

## Verification

`npm test` covers server price calculations, invalid inputs, date boundaries, expired sessions, database migrations/restarts, walk-in guest creation, duplicate phone reuse, capacity limits, hidden packages, immutable ticket details, schedule conflict rollback, closures, and session-duration compatibility. `npm run build` includes TypeScript checking. Browser checks exercise local sign-in, booking/ticket creation, capacity changes, cancellation and Arabic/mobile layout. Database state lives in `prisma/dev.db`; restarting the app preserves it.
