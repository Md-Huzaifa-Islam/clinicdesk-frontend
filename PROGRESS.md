# Progress

Web phases of spec §12 (9: patient portal, 10: staff workspace and admin, 11: privacy + Playwright). Backend phases are in `clinicdesk-backend/PROGRESS.md`.

## Phases 9–11 — Portal, staff workspace, admin, e2e (2026-10-22)

- Done: auth screens (login with TOTP verify/enrolment + QR, dev code helper for seeded accounts, sign-up, verify, forgot/reset, staff invite), idle-timeout guard; patient portal (home, booking wizard, visits with reschedule/cancel inside policy, intake with signature pad, documents, messages with read receipts, visit summaries, video visit, privacy: access history / export / deletion, profile with optional MFA); staff workspace (FullCalendar in clinic time, appointment panel with check-in/no-show/complete/cancel, walk-in, booking dialog, patient search, chart with role-based tabs and break-glass, SOAP editor with autosave/sign/amend/versions/summary/follow-up, messages, recalls, waitlist, provider video); admin (audit viewer with filters, cursor paging, CSV and chain verification; staff with invite/role/MFA reset/deactivate; services and working hours; drag-and-drop form builder; analytics; deletion requests; policies); Dockerfile, compose, CI.
- Verified: typecheck, lint, 3 unit tests; Playwright 5/5 against the seeded Docker stack (spec §10 journey: book video visit → intake with two signatures → doctor finds the answers in the chart → SOAP note signed and locked → summary shared → patient reads it → access history shows the doctor; every page per role renders without errors; chain verification + break-glass filter in the audit UI; patients redirected out of the staff workspace), twice back to back.
- Found & fixed: refresh shared the strict login rate limit, so normal navigation bounced users to the login page (backend fix + test); Next's rewrite proxy dropped the client IP (audit IPs were the web container, rate limit global) → route-handler proxy with anti-spoofing middleware; the chart's appointment cards showed patient-portal links to staff; the e2e TOTP helper reused codes across runs.
- Next: screenshots, README, final verification.

## Screenshots, docs, final verification (2026-10-22)

- Done: `scripts/screenshots.mjs` (33 views × light/dark incl. phone width), README, calendar toolbar themed, audit filter grid fixed at laptop widths (both found in the screenshot review).
- Verified: clean-room run from fresh clones of both repos — frontend image healthy in 2 min 14 s, lint, typecheck, unit 3/3, Playwright 5/5 against the clone's seeded stack. CI green (e2e job skipped while private).
