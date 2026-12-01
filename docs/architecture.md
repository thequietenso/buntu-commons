# Architecture

Buntu Commons is a single-deployment coworking booking application, not a multi-tenant SaaS. npm manages API, web and TypeScript contracts; Cargo manages the Rust binary independently.

```mermaid
flowchart LR
 Browser[React / Vite] -->|REST + JWT| API[NestJS modules]
 API -->|Prisma / pg| DB[(PostgreSQL)]
 DB --> Outbox[Committed outbox rows]
 Outbox -->|Nest worker: authenticated HTTP| Rust[Rust / Axum]
 Rust -->|Authenticated native WebSocket invalidation| Browser
 Browser -->|Refetch authoritative snapshot| API
```

## Responsibilities

- API: identity, role/account checks, locations/resources, booking decisions, check-in tokens and durable events.
- PostgreSQL: storage, restrictive relationships, positive interval/capacity checks and partial GiST overlap exclusion.
- Rust: validates internal event envelopes, consumes connection tickets with the API, fans out non-personal invalidations. It cannot create a booking or check in a member.
- Browser: accessible workflows, venue-local time entry, explicit connection state and REST resynchronization. Browser state never overrides booking rules.

## Security and trust

Access tokens stay in browser memory and expire after 15 minutes; reload signs out. The API checks current account/role on each protected request. Registration cannot assign a role. WebSocket tickets are random, hashed in storage, single-use and valid 30 seconds. They are sent as the first WebSocket frame, never URL query credentials. Rust exchanges them over internal authenticated HTTP and limits each connection to at most 60 seconds; disable/revocation therefore has a bounded existing-connection delay. No refresh-token/session recovery is claimed.

Both native backend services bind loopback. Configure WEB_ORIGIN exactly. Internal requests require a separate strong shared secret, not CORS. Events contain identifiers/version/time only, never member names, email, QR or JWT credentials. Roles are venue-wide in this deployment, not per-location staff assignments.

JSON bodies are limited to 16 KiB; resource/booking pages accept 1–100 items. Login allows five attempts per minute per IP in the single-instance process. Admin users/locations/resources use paginated searchable lists; individual requests cap at 100 records, not the total reachable data. There is no distributed rate-limit store.

## Reliability boundaries

Booking + outbox + audit commit in one transaction. Location then resource row locks serialize bookings with resource/location activation changes; PostgreSQL exclusion independently prevents overlap. A single API worker delivers batches up to 50 once per second, with 3-second delivery timeout and exponential retry capped at 60 seconds plus small jitter. Delivery is at least once, not exactly once; clients invalidate and refetch rather than subtracting counters.

Rust has bounded 128-event broadcast queues and disconnects lagging clients. Reconnection exchanges a fresh ticket and fetches a full REST snapshot. The frontend coalesces invalidations for 100 ms, reconciles every 60 seconds and refreshes at the next reservation boundary. It visibly labels disconnected snapshots. A future reservation appears as an upcoming reservation, not a claim that the seat is physically occupied. Early verified arrival is labelled on that upcoming reservation; scheduled intervals still define reservation availability.

No durable WebSocket replay log or multi-replica Rust routing is claimed. Events accepted with no clients are safe because new clients fetch a snapshot. Database history/outbox retention cleanup, distributed deployment and production TLS/reverse-proxy policy remain future work.

## UI direction

Source-owned CSS and SVG, with warm paper panels, inset fields, raised controls and a single restrained lighting system. No third-party skeuomorphic runtime library or external image/font service is required. The implemented product is shown in the real-browser images, not mockups.
