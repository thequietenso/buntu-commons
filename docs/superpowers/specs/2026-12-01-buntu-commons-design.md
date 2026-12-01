# Buntu Commons — design

Date: 2026-12-01
Status: APPROVED by Kennedy on 2026-12-01, with the explicit correction that Buntu Commons replaces LiveSpace as the product name. This is not an implementation plan or a claim of working software.

## 1. Intent and confirmed decisions

Build a learning-oriented full-stack capstone for a fictional coworking and learning hub, **Buntu Commons**. **Buntu Commons** is the approved product name; `buntu-commons` is the folder/repository slug and `@buntu-commons/*` the npm package scope. Kennedy approved the venue scenario and selected **npm**. Project location is `~/Documents/PLP-Academy/Capstone/buntu-commons/`, overriding the usual ~/Hermes default for this task. Preserve the original DOCX brief beside the project. Start documentation with semantic DOM and project structures; keep detailed documentation under docs/, with a root README entry point. Kennedy supplies DATABASE_URL in an ignored .env file; never request the secret in chat or copy credentials from another project.

The original supplied brief is `LiveSpace_Capstone_Project_Brief.docx` in the parent Capstone folder (resolve from this spec as `../../../../LiveSpace_Capstone_Project_Brief.docx`). Preserve that source filename unchanged; new product-facing names use Buntu Commons. It calls Rust a stretch feature but explicitly requires a Rust-driven live board in the success criteria. This design includes that service in the required final demo.

## 2. DOM and project structures first

Read [DOM structure](../../01-dom-structure.md) and [project structure](../../02-project-structure.md).

Those documents define the page hierarchy and proposed monorepo tree; they are design artifacts, not scaffolded apps. The UI starts with desks and whole meeting rooms. Training-seat support is a later milestone using the same resource abstraction.

## 3. Goals, scope and non-goals

Required: registration/login, MEMBER/STAFF/ADMIN authorization, locations and bookable resources, interval availability, race-safe bookings, member booking history/cancellation, staff management, admin CRUD, a Rust-driven live board, reproducible setup and verified acceptance evidence.

Next milestone: one-time QR/manual-token check-in and staff check-out, included in the intended polished demo but sequenced after the required booking/live-board slice. Training seats and optional container setup follow the same way. No payments, mobile apps, AI recommendations, multi-tenant organizations, recurring reservations, interactive floor-map editor or simultaneous whole-room/child-seat booking. No automatic no-show penalties in the first version. Do not silently show fake demo success when services are unavailable.

## 4. Approaches considered

1. **Chosen: npm workspaces + Cargo-managed Rust.** Familiar organization matching the inspected lmbs reference; explicit npm workspace membership and one Node lockfile, with Cargo retaining Rust dependency management. Root scripts orchestrate both toolchains.
2. pnpm + Turborepo + Cargo: useful orchestration/caching but adds tools without a current need; not selected.
3. Separate repositories: independent releases but fragmented contracts/docs and cross-service testing; conflicts with requested monorepo.

Architecture proposal: one modular NestJS API, not a microservice for every domain. React/Vite provides the UI; Prisma/PostgreSQL stores truth; Rust/Tokio/Axum handles event intake and WebSocket fan-out. Exact compatible versions and dependency selections are builder decisions to verify during planning.

## 5. Domain and booking rules (builder proposals)

Entities: User, Location (including IANA timezone), Resource (DESK, MEETING_ROOM, later TRAINING_SEAT), Booking, CheckInToken, OutboxEvent. Resources hold name, location, capacity, amenities, active/out-of-service status and version. Meeting room capacity is descriptive; reserving it books the whole room. A training seat is independently bookable, not a child of another bookable room.

One deployment with one shared role scope: members own their bookings, staff manage all venue bookings, admins manage locations/resources/accounts. No location-scoped staffing in v1. Registration always assigns MEMBER; users cannot self-select staff/admin. Admin bootstrapping is explicit and not an exposed signup option.

Proposed simplified rules: accept future start/end instants with an explicit offset; require end > start. Store UTC and display the venue timezone, labelled clearly. API is authoritative about current time. No operating-hours/calendar policy or duration cap in v1; document that limitation rather than invent business rules. Use half-open intervals [start,end), allowing adjacent reservations. A member can book different resources for overlapping times; capacity/group membership enforcement is not in scope.

States: CONFIRMED → CHECKED_IN → COMPLETED; CONFIRMED → CANCELLED; STAFF/ADMIN may cancel CHECKED_IN as an audited exception. Members may cancel their own CONFIRMED booking only before start. Members cannot end another booking or self-check-in. Staff check-out sets actualEndAt and COMPLETED, releasing remaining time. Preserve original scheduled interval for history. After scheduled end, a booking no longer blocks availability even if staff forgot to check out; this is reservation/check-in status, not sensor-backed physical occupancy. Automatic completion can be housekeeping, not correctness-critical.

Conflict prevention is both application-friendly validation and database enforcement for blocking CONFIRMED/CHECKED_IN bookings using resource equality plus overlapping timestamptz ranges. Commit an explicit SQL migration for the exclusion constraint/required btree_gist extension and map conflicts to HTTP 409. Transactional serialization against resource changes must also prevent booking an out-of-service resource concurrently. If hosted database permissions prevent the constraint, stop and report the blocker; do not silently downgrade to a race-prone pre-check. Do not hard-delete resources with history. Marking out of service blocks new reservations and changes the board but retains existing bookings for explicit staff resolution, with a warning in UI.

## 6. API and security boundaries

Proposed /api/v1 REST prefix. Feature routes: /auth/register, /auth/login, /auth/me; /locations; /resources and interval availability; /bookings and explicit cancel/check-in/check-out actions; /users administration; /health. Detail endpoints enforce ownership or staff/admin permissions. Validation rejects unknown writable fields and role/status escalation. Consistent errors and pagination are required.

Use a maintained JWT implementation, strong password hashing, explicit environment validation, configurable CORS and login throttling. Proposed browser access tokens live in memory; reload requires login in v1 (refresh tokens deferred). Never place long-lived access tokens in WebSocket URLs. A short-lived, single-use opaque connection ticket issued by Nest is exchanged by Rust over a protected internal verification endpoint; role/account revocation is rechecked on ticket issue and connections expire after a bounded short lifetime. Define exact lifetimes in the implementation plan. Board events contain resource/location identifiers and invalidation metadata only, no personal booking data. All mutation permissions remain in Nest; Rust cannot book or check in users.

## 7. Logic and real-time flow

```text
React booking form
 → authenticated REST request
 → DTO validation → ownership/role checks → resource serialization
 → PostgreSQL transaction: conflict-safe booking + durable outbox event
 → REST success (booking remains successful even if Rust is offline)
 → Nest outbox worker sends authenticated internal event to Rust
 → Rust broadcasts resource invalidation to authenticated clients
 → React refetches authoritative REST availability
```

Events use a versioned envelope with eventId, schemaVersion, resourceId, locationId and occurredAt. No QR tokens, names or email addresses. HTTP intake requires a server-only shared secret, payload validation and request limits; do not expose it as an unauthenticated public write path. Nest retries unacknowledged outbox entries with bounded backoff; duplicate delivery is acceptable because events invalidate/refetch rather than apply arithmetic deltas. Preserve per-resource ordering or use version checks where relevant. A single Rust instance is sufficient; multi-replica routing/Redis is out of scope.

Subscribe before initial REST snapshot and refetch after connection/reconnection. Show disconnected/stale status honestly. Periodic lightweight REST reconciliation and local time-boundary refresh keep reservation start/end changes visible without a mutation event; this complements event-driven immediate updates, not replaces the required Rust path. WebSocket lag/failure never becomes authority for a booking decision. Exact backpressure, retry and reconciliation settings are builder decisions with tests.

## 8. Check-in milestone

Owner requests a short-lived QR token for a CONFIRMED booking; store only its hash. A newly issued token invalidates the previous one. Proposed allowed scan window: 15 minutes before start through min(start + 30 minutes, scheduled end), end exclusive. Reject check-in when booking has ended. Staff can scan camera QR or paste token. Validate actor, token hash/expiry and booking state transactionally; transition to CHECKED_IN, consume token, set checkedInAt, write outbox event together. Concurrent/repeated valid scans cannot create another check-in. Keep a consumed-token association long enough to return an idempotent already-checked-in result to authorized staff without reapplying changes; invalid/expired/revoked tokens get a safe error. QR credential possession does not grant staff permission. Camera access is optional; manual entry must demonstrate the complete flow.

## 9. Delivery sequence (not yet an implementation plan)

A. Approve design and create a test-first implementation plan.
B. Scaffold npm workspaces, Cargo crate, configuration, documentation and checks.
C. Auth, domain, migrations and concurrent booking tests.
D. Member/staff/admin UI and connected booking slice.
E. Outbox → Rust → board, including reconnection and outage tests.
F. QR/manual check-in, check-out, optional training seats.
G. Hardening, documentation, explicit seed/demo, review and evidence.

Each working slice should have tests and updated learning docs rather than one final documentation dump.

## 10. Documentation and learning contract

Root README: purpose, honest feature status, architecture overview, project map, prerequisites, quick start, environment setup, test commands, docs index, limitations, ownership/license decision. Detailed docs: DOM, structure, architecture, data model, API, logic-flow diagrams, setup, demo, verification. Separate `docs/learning/command-log.md` records actual executed commands with working directory, purpose, sanitized outcome and fixes; mark unexecuted examples explicitly. `dependencies.md` explains direct dependencies, installed versions, purpose, alternatives and installation commands. Never log .env contents or database URLs. Include the difference between unit tests and real database/browser acceptance.

Historical design-phase evidence (before implementation): brief read and PLP projects inspected statically; lmbs and Savannah auth/Prisma/realtime patterns reviewed. Existing projects are references, not templates to copy wholesale. No packages installed, source scaffolded, application tested, database connected or deployment performed in this design phase.

## 11. Environment, repository and external writes

One root ignored .env proposed; Kennedy inserts DATABASE_URL locally. Public VITE_ config must not contain database/internal/JWT secrets. Provide sanitized .env.example during implementation. User's database must not be reset or seeded implicitly; migrations and explicit demo seed require confirming the target environment is development. Use a separate disposable local PostgreSQL test database for integration tests when feasible; do not use user credentials as test fixtures.

User's standing preference: private GitHub repository and progress pushes, with README quality checks. Proposed repository `thequietenso/buntu-commons`; check ownership/name availability before creating, never alter an unrelated existing repository. Design files are intentionally not committed or published before design approval; Git bootstrap and private publishing follow the approved plan. User's learning journal remains restricted to the allowed Hermes/Journal vault folder and must contain no secrets.

## 12. Acceptance and verification

- Build/type-check Node applications and contracts; cargo check/test the Rust crate.
- Unit tests cover rules, role/ownership checks, state transitions and token validation.
- Real PostgreSQL tests demonstrate simultaneous overlapping requests produce exactly one accepted booking, adjacent intervals succeed, cancellation/check-out release time, and out-of-service races are protected.
- API tests demonstrate MEMBER/STAFF/ADMIN boundaries and prohibit self-assigned roles.
- Two browser sessions prove a member booking causes a Rust-driven board refresh without manual reload; do not count polling alone as proof.
- Stop Rust, commit a booking, restart it, verify outbox recovery and board reconciliation.
- Verify reconnect snapshots, interval-boundary updates and explicit disconnected status.
- Check-in milestone: valid scan, manual entry, expired token, simultaneous duplicate scan, unauthorized actor and check-out.
- Responsive keyboard-accessible member/staff journey, loading/empty/error states, no secrets/PII in board events.
- README/setup commands exercised on the implemented artifact; log real command output and clearly mark unverified hosted deployment.

## 13. Official references for implementation lookup

Official npm workspaces docs: https://docs.npmjs.com/cli/using-npm/workspaces/
Official Nest modules docs: https://docs.nestjs.com/modules
Official PostgreSQL range/exclusion documentation: https://www.postgresql.org/docs/current/rangetypes.html
Official Cargo workspaces docs: https://doc.rust-lang.org/cargo/reference/workspaces.html
These support tool boundaries and overlap constraints, not a claim that package versions or hosted DB permissions have been verified.
