# Decisions

One line per decision, with the reason. Spec: `requirements/PROJECT_REQUIREMENTS.md`. Backend decisions live in `clinicdesk-backend/DECISIONS.md`.

## Layout
- Separate repository from the API (owner's layout); the permission matrix, zod schemas and form-schema types are copied from the backend into `src/lib/shared/` (header comment says so). The UI uses the matrix only to choose what to show; the API enforces every rule again.
- Next.js 15 App Router, Tailwind 4, Radix primitives in shadcn style (same component set as TenantKit), React Query, React Hook Form + Zod, FullCalendar 6 (Luxon plugin for the clinic time zone), Recharts, dnd-kit (form builder), qrcode (MFA enrolment).
- Port 3070 (no clash with projects 1–6); joins the backend's `clinicdesk-net` Docker network.

## API proxy and client IP
- The browser only talks to the web origin. `/api/v1/*` goes through a route handler (`src/app/api/v1/[...path]/route.ts`), not a Next rewrite: Next's rewrite proxy drops the client address, so the API's audit log recorded the web container's IP for everyone and the per-IP login limit was effectively global (found in browser testing). Next's server fills `x-forwarded-for` from the real socket for route handlers; `src/middleware.ts` first deletes any client-supplied value so it can't be spoofed (`TRUST_UPSTREAM_PROXY=true` only behind a load balancer that sets it).
- `API_INTERNAL_URL` is read at runtime; `FILES_ORIGIN` (MinIO's public origin for pre-signed URLs) is a build argument because it is baked into the CSP.

## Sessions
- Access token in memory only; the httpOnly `SameSite=Strict` refresh cookie is exchanged on load. The readable `cd_csrf` cookie is both the double-submit token (sent as `x-csrf-token` on `/auth/*`) and the "a session may exist" hint.
- Idle timeout: the API is the authority (15 min staff, 30 min patients). The client warns 60 s before, and only the "Stay signed in" button extends the session once the warning shows. While the user is genuinely active (input in the last 30 s) but the API hasn't seen a request for a minute, the client sends `/auth/keepalive`, so reading a long page doesn't end the session server-side. Polling requests send `x-background: 1` so they never keep an idle session alive.
- On `SESSION_IDLE` the user lands on `/login?reason=idle` with an explanation.

## Screens
- Patient portal is mobile-first: bottom tab bar on phones, top navigation from `sm`. Staff/admin share one shell with a sidebar (sheet on mobile).
- Visit times are always shown in the clinic time zone (`America/New_York`), never the browser's.
- The booking wizard is four steps (service → provider or "first available" → slot → confirm); a `SLOT_TAKEN` answer sends the patient back to the slot step with fresh availability.
- Intake forms render from the clinic's JSON schema with the same validator the API uses; the drawn signature is a canvas PNG. Updating answers keeps the signature on file unless a new one is drawn.
- Chart tabs follow the access matrix (front desk: no intake answers, notes or summaries). A `NO_CARE_RELATIONSHIP` answer turns the chart into the break-glass form (typed reason ≥ 15 characters); an active grant shows a warning banner with its expiry.
- SOAP editor autosaves drafts 1.2 s after typing stops; signing asks for confirmation; signed notes are read-only with an "Amend" action and a version list.
- Telehealth: with Daily.co the room is embedded (meeting token); the mock shows a camera preview, a waiting room and presence from heartbeats, so the flow works with no video account.
- Documents open through a fresh 5-minute pre-signed URL per click (each one an audited read); nothing is cached in the browser.
- The form builder supports dragging a field type onto the form, drag (and keyboard) reordering, and a live preview using the patient-facing renderer; saving always creates a new version.

## Testing
- Unit (Vitest): idle-timeout rules. Playwright against the seeded Docker stack: the spec §10 journey and per-role page smoke tests. Staff MFA uses the documented dev TOTP secret; the helper picks an unused step per account and retries when the API reports a code as already used (replay protection between back-to-back runs).
