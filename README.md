# Blossoms API

NestJS API for the Blossoms Beauty frontend. Existing profile, user, and testimonial endpoints are retained. The booking catalog and customer booking APIs are added alongside them.

## Setup

1. Set `DATABASE_URL` to a PostgreSQL database.
2. Optionally set `FRONTEND_ORIGIN` to a comma-separated list of allowed browser origins. Browser access is disabled when this setting is empty.
3. Install packages with `npm install`.
4. Apply migrations with `npx prisma migrate deploy`.
5. Import the current frontend service and treatment fixtures with `npm run db:seed`.
6. Start the API with `npm run start:dev` (port 3001 by default).

The migration adds address, session, service category, service, treatment, business-hours, appointment, and appointment-item tables. It also extends the existing user and testimonial tables without deleting their data. The seed command is repeatable and updates catalog content by slug/name. Treatments without both a price and duration are marked unavailable for online booking.

## Frontend contracts

- `GET /catalog` returns active categories with their active services and treatments.
- `GET /catalog/services/:slug` returns one service with its category and active treatments.
- `GET /testimonials` returns active testimonials with `name`, `words`, and `path` aliases matching the current frontend fixture shape.
- `GET /availability?from=YYYY-MM-DD&to=YYYY-MM-DD&durationMin=30` returns `{ availability: [{ date, timezone, slots: [{ id, start, end, status }] }] }`. Dates use salon-local Europe/London business hours. Ranges are limited to 62 days.
- `POST /auth/register` accepts `firstName`, `lastName`, `email`, `phone`, `password`, optional `marketingOptIn`, and optional address fields (`line1`, `line2`, `town`, `county`, `postcode`, `country`). It returns `{ accessToken, tokenType, expiresAt, user }`.
- `POST /auth/login` accepts `email` and `password` and returns the same session shape.
- `GET /auth/me` accepts `Authorization: Bearer <accessToken>` and returns the signed-in customer.
- `DELETE /auth/session` accepts the bearer token and ends that session.
- `POST /appointments` accepts the bearer token and `{ startsAt, treatmentIds, notes? }`. Prices and durations are read from the database; overlapping or stale slots are rejected.
- `GET /appointments` accepts the bearer token and lists that customer's appointments.
- `DELETE /appointments/:id` accepts the bearer token and cancels only that customer's active appointment.
- Existing `GET/POST/PUT/DELETE /users`, `/profiles`, and `/testimonials` routes remain available.

`POST /appointments` expects an ISO 8601 instant returned by the availability API. The frontend currently reads local fixture files and its account form is not yet wired to these endpoints; use the contracts above when connecting those screens.

## Checks

```bash
npx prisma validate
npm run build
npm test -- --runInBand
```
