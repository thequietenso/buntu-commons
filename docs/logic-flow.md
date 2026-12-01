# Logic flow — a learning walkthrough

## 1. Reserve a desk

```mermaid
sequenceDiagram
 participant M as Member browser
 participant A as Nest API
 participant D as PostgreSQL
 participant R as Rust
 participant B as Live-board browser
 M->>A: POST /api/v1/bookings + JWT + interval
 A->>A: Validate account, resource ID, offset dates and future interval
 A->>D: Begin transaction; lock location then resource
 A->>D: Recheck active flags and overlapping active reservations
 A->>D: Insert booking + increment resource version + outbox + audit
 D-->>A: Commit (exclusion rejects any independent conflicting writer)
 A-->>M: 201 booking, or 409 conflict
 A->>R: Worker retries authenticated /internal/events until acknowledged
 R-->>B: resource.changed invalidation
 B->>A: GET resources/availability
 A-->>B: Current authoritative snapshot
```

The friendly overlap query gives a useful message. It is not the final safety net: the migration's exclusion constraint also protects independent database writes. `[start,end)` means a 10–11 booking and an 11–12 booking can both exist. A failed transaction leaves no booking/outbox/audit side effect.

## 2. Arrival verification

Owner → request token during window → API locks booking/resource → revoke prior token → generate opaque QR/manual token → store SHA-256 hash → staff submits token → API checks staff role, token, state, expiry and window → atomically consume + CHECKED_IN + checkedInAt + outbox/audit.

Allowed window: 15 minutes before scheduled start through the earlier of 30 minutes after start and scheduled end, with the end excluded. Token expiry is at most five minutes, bounded by window end. An authorized repeat of a consumed token succeeds only while booking is still CHECKED_IN and within the window; it does not add another transition. Cancelled/completed/revoked/expired tokens cannot reopen a booking.

## 3. Leave early

Staff check-out → conditional CHECKED_IN to COMPLETED → record actualEndAt, retain original scheduled interval → revoke tokens → durable event → board refetches → future remainder can be booked. Repeating check-out returns the completed booking without another transition.

## 4. Lose the Rust service

Booking still commits → worker records failed attempt and schedules retry → UI says disconnected/stale → Rust restarts → worker delivers pending events → browser reconnects with fresh ticket and REST snapshot. The application does not turn a successful booking into an error merely because event fan-out is unavailable.

## 5. Date/time reasoning

A wall time is meaningless without a timezone. The form uses the location's IANA timezone, converts with Temporal using `disambiguation: reject`, and sends an explicit-offset ISO instant. The API validates calendar dates and interval ordering; PostgreSQL stores timestamptz. DST gaps/folds are rejected instead of silently booking a different hour. No operating-hours policy is invented in this first release.

## Read the implementation

- API: `bookings/bookings.service.ts`, `resources/resources.service.ts`, `check-in/check-in.service.ts`, `events/outbox.worker.ts` under `apps/api/src`.
- Browser: `apps/web/src/lib/{api,time,realtime}.ts` and feature folders.
- Rust: `apps/realtime/src/lib.rs`, with native WebSocket protocol and bounded queues.

Use the command log for execution evidence; diagrams describe logic, not proof that a hosted deployment exists.
