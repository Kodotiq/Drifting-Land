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
- Optional account registration and password sign-in; staff accounts require passwords. Customers can access all phone-linked history with a staff-issued, single-use code, even without ever signing up.
- Login-free public booking: choose a package, drivers and time, then submit a phone number (name optional). Website requests are PENDING until staff approval.
- Public session cards distinguish free spots, tentative/unconfirmed spots and waiting drivers. A waiting request is allowed when pending places cover the free capacity, but not when all physical capacity is already confirmed. Counts refresh every 20 seconds.
- Staff approval/decline queue across upcoming dates, with transactional capacity rechecks. Staff desk bookings are immediately CONFIRMED and can record cash collected at creation.
- Daily, current-week (Monday–Sunday), and current-calendar-month net cash income in Tripoli time; recorded receipts minus refunds on the date the refund is returned.
- Server-calculated prices, future-session validation, fleet-aware capacity, and booking/notification creation in one database transaction.
- Phone-linked customer dashboard, request status, booking history and cancellation. QR tickets are available only for confirmed/completed bookings, never for pending/declined/cancelled requests.
- Staff race desk with date selection, customer phone lookup, walk-in guest records, printable QR tickets, session capacity settings, completion/cancellation and booking totals. Customers do not need to register on the website.
- Admin-only package creation/editing/hiding, including bilingual copy, duration, price and minimum drivers.
- Admin-only weekly opening/closing hours and session lengths, with single-date overrides and closures. All booking entry points enforce the current schedule and package availability.
- Kart availability and maintenance notes; unavailable karts reduce new booking capacity.
- Bilingual event publication and transactional in-app notification broadcast to existing customer accounts.
- Role checks in server actions, protected dashboards, and ownership checks on tickets and customer mutations.

Routes: `/`, `/booking`, `/events`, `/login`, `/register`, `/dashboard`, `/dashboard/notifications`, `/admin/dashboard`, `/admin/events`, `/admin/karts`, `/admin/packages`, `/admin/schedule`, `/admin/bookings/[id]`.

## Configuration and operating assumptions

All package prices, opening hours, fleet count, helmet/briefing inclusions and arrival guidance are **illustrative local-demo settings**, not verified business policies. Confirm these before real use. Administrators manage packages at `/admin/packages` and weekly hours/session lengths plus date-specific overrides at `/admin/schedule`. These are persistent database settings, initialized to sessions of 20 minutes from 16:00 to 22:00. Closing must follow opening on the same day. Package durations must fit the offered session length. Changes that would move or remove a confirmed future booking are rejected atomically. A race occupies a complete scheduling window even if its package duration is shorter. Tickets snapshot the purchased package name/duration/total; later edits do not rewrite them. Hidden packages stop accepting new bookings. Booking dates cover today through 30 days ahead, using Africa/Tripoli time. Sessions have an absolute capacity limit of 10, further limited by operational karts and per-session settings. Taking karts offline preserves existing bookings and reduces remaining availability.

Payment is cash at the desk. The app does not process online payments. Staff explicitly record cash received; an administrator may record a full cash refund after returning the money. These entries power the income dashboard. Approval/completion alone does not count as income. Cancellation does not automatically refund cash. Historical bookings from before this update are not assumed paid. Record payments only when money has actually been received. QR codes encode booking details; staff must verify the current booking in Race Control because downloaded tickets can outlive cancellation. Events advertise entry fees; event participation is arranged at the arena and is separate from regular session bookings. No SMS/email delivery is performed. Guests have no password but can sign in through **Phone history** with a code from staff. Staff must verify phone ownership before sharing a code. Codes expire in 10 minutes, work once, are stored as keyed hashes, and lock after five incorrect attempts. Reissuing replaces the old code. Staff accounts cannot use this route. SMS delivery is not configured, as requested; staff provide the code. Password recovery is not implemented.

## Deployment

For **Dokploy**, use the included `Dockerfile` and `docker-compose.yml`. See [DOKPLOY.md](./DOKPLOY.md) for the exact repository, environment, domain and volume settings. The container runs on port 3000, applies Prisma migrations on startup, and persists SQLite in a named volume mounted at `/data`. Production credentials are configured at runtime; your local database and `.env` are excluded from the image.

This app has not been published. For a persistent Node server without Docker, run `npm run build` then `npm start` with the environment variables configured, HTTPS, persistent SQLite storage, and database backups. Do not host this SQLite file on an ephemeral/serverless filesystem. For Vercel or multiple instances, convert the Prisma datasource to PostgreSQL, supply a PostgreSQL connection URL, generate a migration for that provider, and migrate data separately. Do not reuse SQLite migrations against PostgreSQL.

Before public operation: configure business details and real pricing, create private staff credentials, use a new AUTH_SECRET, configure any additional SMS/account recovery if required, replace the process-local staff-password throttle with shared rate limiting, and protect registration/availability endpoints for expected traffic, and load-test the chosen production database. No default staff credentials should be used on a public deployment. Auth.js v5 is a beta dependency. Patched `effect` and `deepmerge-ts` versions are overridden for the Prisma CLI's transitive dependencies; the setup, tests and production build were checked with these versions.

## Verification

`npm test` covers server price calculations, invalid inputs, date boundaries, expired sessions, database migrations/restarts, walk-in guest creation, duplicate phone reuse, capacity limits, hidden packages, immutable ticket details, schedule conflict rollback, closures, session-duration compatibility, anonymous pending requests/waitlists, competing approval capacity, phone-code authorization/expiry/reuse/lockout, and income/refund boundaries. `npm run build` includes TypeScript checking. Browser checks exercise local sign-in, booking/ticket creation, capacity changes, cancellation and Arabic/mobile layout. Database state lives in `prisma/dev.db`; restarting the app preserves it.

## Booking approval, phone history, and cash workflow

1. Customers submit a phone-only request at `/booking`; no code, password or signup is required to request a race. Names are optional. A request reference is not an admission ticket.
2. Pending driver counts use tentative places on public availability. Once tentative places are full, more requests can join a waiting list as long as the requested party could still fit within capacity not already confirmed. There is no guaranteed waiting-list order; staff decide which requests to approve.
3. Staff review **Awaiting approval** on `/admin/dashboard`. Approval is atomic and checks schedule, package duration, operational fleet and already confirmed/completed drivers. Pending requests cannot cause an over-confirmation. Changing hours declines pending requests that no longer fit; confirmed bookings remain protected.
4. **Book for a customer** creates a confirmed booking directly and can include a cash receipt when the cash-collected checkbox is selected. Other pending requests do not prevent staff from confirming desk bookings.
5. Use **Record payment** after collecting cash. Only confirmed/completed bookings can be paid. **Record refund** is restricted to administrators and records a full refund once. A refunded receipt cannot be recollected on the same booking; create a new booking for a new sale. Payments are whole LYD and retain the original booking total.
6. In **Customer history access**, staff verify the customer’s control of the phone, enter that number and issue a code. The customer uses `/login` → **Phone history** to see all requests, bookings and notifications attached to the profile, including guest/desk bookings made before signup. Merely knowing a phone number never grants history access. Existing password accounts still work through **Password / staff**.

Local and `+218` Libyan phone formats, spaces, hyphens and Arabic digits normalize to the same customer identity. If legacy data contains two separate profiles for the local/international variants, access is blocked until staff resolve the duplicate rather than silently merging private accounts. Public booking and phone-login submissions have database-backed request throttles. Keep AUTH_SECRET private and stable; it protects sessions, code hashes and throttle keys.
