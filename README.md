# ClinicDesk — frontend

Next.js 15 web app for **Riverside Family Health** (fictional): a mobile-first patient portal, a staff workspace for the front desk and providers, and clinic administration. It talks only to [`clinicdesk-backend`](https://github.com/Md-Huzaifa-Islam/clinicdesk-backend), which enforces every access rule, encrypts patient data and audits every access.

> **Disclaimer.** A portfolio demo built with HIPAA-aligned engineering practices, **not** a certified HIPAA-compliant product. All data is synthetic.

| Patient portal (phone) | Provider chart | Audit log |
|---|---|---|
| ![Portal](docs/screenshots/mobile-portal-home.png) | ![Chart](docs/screenshots/chart-overview.png) | ![Audit](docs/screenshots/admin-audit.png) |

| Booking | Intake with signature | Signed SOAP note |
|---|---|---|
| ![Book](docs/screenshots/portal-book-slots.png) | ![Intake](docs/screenshots/portal-intake.png) | ![Note](docs/screenshots/encounter-signed.png) |

| Who accessed my record | Break-glass | Calendar (dark) |
|---|---|---|
| ![Access history](docs/screenshots/portal-access-history.png) | ![Break-glass](docs/screenshots/chart-break-glass.png) | ![Calendar](docs/screenshots/staff-calendar-dark.png) |

## What's in it

**Patient portal** — book (service → provider or "first available" → slot, in clinic time), reschedule/cancel inside the clinic's window, intake forms rendered from the clinic's JSON schema with a drawn signature, documents (5-minute download links), secure messages with read receipts, visit summaries, a telehealth room that opens 10 minutes before the visit, profile with optional two-step verification, and **Privacy**: who accessed my record, download my record (ZIP), close my account.

**Staff workspace** — FullCalendar day/week/month across providers with check-in, no-show, complete, cancel and walk-ins; patient search (name, DOB, phone or email — encrypted fields match through blind indexes); the chart with tabs that follow the access matrix (front desk never sees clinical content); **break-glass** when a provider has no care relationship; the SOAP editor (autosave, sign and lock, amend as a new version, share a summary, order a follow-up); messages; recalls; waitlist.

**Admin** — audit log viewer (filters, paging, CSV, **chain verification** with the head hash), staff (invite, role, MFA status/reset, deactivate), services and working hours, a **drag-and-drop intake form builder** with versioning and live preview, analytics (visits per day, no-show rate, utilization, telehealth share, intake completion, message response time), deletion requests, clinic policies.

**Security in the browser** — access token in memory only; httpOnly `SameSite=Strict` refresh cookie with a double-submit CSRF token; a 60-second idle warning before the API's 15-minute (staff) / 30-minute (patient) timeout; polling never counts as activity; a strict CSP with no third-party scripts; the same-origin API proxy forwards the real client IP (and drops spoofed `X-Forwarded-For`) so the audit log and rate limits see the actual user.

## Run it

Start the backend first (it creates the `clinicdesk-net` network and seeds the demo):

```bash
# in clinicdesk-backend
docker compose up -d --build --wait && pnpm seed
# here
docker compose up -d --build --wait     # http://localhost:3070
```

Demo logins (password `Demo1234!`): `patient@clinicdesk.dev`, `doctor@clinicdesk.dev`, `frontdesk@clinicdesk.dev`, `admin@clinicdesk.dev`. Staff need a TOTP code: the login page shows the current one for seeded accounts (dev tools on), or add the dev-only secret from the backend README to an authenticator app. Mock emails land in http://localhost:3070/dev/outbox.

Local development: `pnpm install && API_INTERNAL_URL=http://localhost:4070 pnpm dev`.

## Tests

```bash
pnpm lint && pnpm typecheck && pnpm test     # unit (idle-timeout rules)
pnpm exec playwright install chromium
pnpm test:e2e                                # against the seeded Docker stack
```

Playwright covers the spec's journey end to end — patient books a video visit → completes intake with two drawn signatures → the doctor finds the answers in the chart → writes and signs the SOAP note → shares a summary → the patient reads it → the patient's access history shows the doctor — plus every page per role, audit-chain verification in the UI, and patients being kept out of the staff workspace. It signs in many times a minute, so run the backend with `AUTH_RATE_LIMIT_PER_MINUTE=1000` in its `.env` (CI does).

Screenshots: `node scripts/screenshots.mjs` (and `THEME=dark`) on a freshly seeded stack.

## Configuration

See [`.env.example`](.env.example): `API_INTERNAL_URL` (runtime), `FILES_ORIGIN` (MinIO's public origin, baked into the CSP at build time), `TRUST_UPSTREAM_PROXY`, `WEB_PORT`.

`DECISIONS.md` explains the design choices, `PROGRESS.md` the build log, `docs/CHECKLIST.md` the page checklist.
