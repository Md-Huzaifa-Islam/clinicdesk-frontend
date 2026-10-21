# ClinicDesk Frontend — Checklist

Spec: `requirements/PROJECT_REQUIREMENTS.md` (§7 pages, §12 phases 9–11). Companion repo: `clinicdesk-backend`.
Legend: `[ ]` pending · `[~]` in progress · `[x]` done & verified.

### Foundation
- [x] Next.js 15 scaffold, theme (calm blue/green, light + dark), shells, Docker, CI
- [x] API proxy route with real client IP, CSRF-aware refresh, in-memory tokens, idle-timeout warning

### Patient portal (§7)
- [x] `/`, `/signup`, `/login` (+ MFA), `/portal`, `/portal/book`, `/portal/appointments`, `/portal/intake/[id]`, `/portal/documents`, `/portal/messages`, `/portal/visit/[id]`, `/portal/privacy`
- [x] Extra: `/portal/summaries`, `/portal/profile`, `/verify`, `/forgot`, `/reset`, `/invite`, `/dev/outbox`

### Staff (§7)
- [x] `/staff/calendar`, `/staff/patients`, `/staff/patients/[id]` (chart tabs), `/staff/encounters/[id]`, `/staff/messages`, `/staff/recalls`
- [x] Extra: `/staff/waitlist`, `/staff/visit/[id]`

### Admin (§7)
- [x] `/admin/staff`, `/admin/services`, `/admin/forms` (builder), `/admin/audit`, `/admin/analytics`, `/admin/settings`
- [x] Extra: `/admin/requests` (deletion requests)

### Tests & docs
- [x] Unit: idle-timeout rules
- [x] Playwright: spec §10 journey, per-role page smoke, audit chain UI, role redirect
- [x] Screenshots (light/dark, mobile), README (portfolio notes in the backend repo `docs/portfolio.md`)
- [x] Clean-room run from fresh clones; CI green
