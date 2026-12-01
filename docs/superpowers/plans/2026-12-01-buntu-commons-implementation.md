# Buntu Commons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Buntu Commons, a documented coworking-resource booking application with race-safe reservations and a Rust-driven live board.

**Architecture:** An npm-workspaces monorepo contains React/Vite, a modular NestJS API and shared contracts. A separately Cargo-managed Rust service distributes authenticated invalidation events; PostgreSQL remains authoritative through NestJS/Prisma. Booking changes and durable outbox events commit together.

**Tech Stack:** TypeScript, NestJS, Prisma/PostgreSQL, React/Vite/React Router/Context, Vitest, Playwright; Rust/Tokio/Axum, serde, reqwest and tracing.

**Spec:** `../specs/2026-12-01-buntu-commons-design.md`; also read `../../01-dom-structure.md` and `../../02-project-structure.md`.

Status: Approved for Native execution by Kennedy on 2026-12-01. Planning-time command examples below are not execution evidence; see docs/verification.md and the learning command log for actual results. Commands below are planned unless explicitly recorded as executed in `docs/learning/command-log.md`.

## Global Constraints

- Root: `/home/hersa/Documents/PLP-Academy/Capstone/buntu-commons/`.
- Product/UI name: **Buntu Commons**. Slug: `buntu-commons`; npm scope: `@buntu-commons/*`. Preserve the original supplied DOCX filename beside the project.
- npm members: exactly `apps/api`, `apps/web`, `packages/contracts`; Rust uses `apps/realtime/Cargo.toml` and its own Cargo.lock.
- One modular NestJS API owns all domain decisions; Rust only distributes events. No Redis, payments, mobile app or multi-tenant organization layer.
- Roles: `MEMBER`, `STAFF`, `ADMIN`. Registration always creates MEMBER; only admins manage resources/accounts.
- Resource intervals: UTC instants with explicit input offsets; `[start,end)`; start in the future at creation; end greater than start. No recurring bookings, opening-hours restrictions or duration cap in v1.
- States: `CONFIRMED`, `CHECKED_IN`, `CANCELLED`, `COMPLETED`. Never imply reservation/check-in proves sensor-measured occupancy.
- Keep all narrative docs in `docs/` except the root README. Record actual commands, installations and failures throughout execution; do not backfill invented output.
- Root ignored `.env`; Kennedy supplies DATABASE_URL. No automatic changes, reset or seed of Kennedy's database. Integration uses a disposable local database and fails rather than falling back to production.
- No refresh-token feature in v1; browser access token stays in memory. Reload requires sign-in.
- Private repository proposed: `thequietenso/buntu-commons`; verify actual authenticated ownership, availability and visibility before writing.

## Review Focus

1. Offset-free/invalid dates and daylight-saving ambiguity: reject ambiguous input; tests in Tasks 2, 5 and 6.
2. Race between disabling a resource and creating its booking: serialize through the same resource row; Task 5.
3. HTTP success but lost event acknowledgement / Rust restart: booking remains committed, retries invalidate safely, clients refetch; Tasks 7–9.
4. Revoked accounts, leaked ticket or full WebSocket queue: deny new connections, expire current ones within a bounded lifetime, disconnect/refetch rather than silently drop authoritative state; Tasks 3 and 8–9.
5. Staff scans a consumed token concurrently or after cancellation: one transition only; replay never bypasses current state or authorization; Task 10.

## Runtime/dependency discovery (executed, not installed)

On 2026-12-01 the host returned Node `v26.7.0`, npm `12.2.2`, rustc `1.98.1`, Cargo `1.98.1`. Registry metadata confirmed these proposed exact initial pins: Nest common/core/platform-express `12.6.3`, Nest CLI `12.0.15`, Prisma CLI/client/adapter-pg `7.10.1`, React/react-dom `19.3.1`, Vite `8.4.0`, Vitest `5.1.2`. The Prisma `latest` CLI tag unexpectedly resolved to `8.0.0-rc.36`, while the client was `7.10.1`; do **not** mix those or install the release candidate implicitly. Metadata compatibility is not proof of runtime compatibility; Task 1 must exercise the exact selected packages.

Other direct packages must be resolved from official registry metadata at installation, recorded as exact direct versions and committed in lockfiles. Use maintained `@nestjs/jwt` for JWT, Node crypto scrypt for password hashing, class-validator/class-transformer for DTO validation, pg, dotenv, zod for shared runtime event/input validation, @nestjs/throttler for rate limiting, React Router, qrcode.react, @testing-library/react and supertest. No handwritten JWT algorithm. Prefer an ESM-consistent API with the Prisma `prisma-client` TypeScript generator compiled by the same build; verify decorator metadata and emitted import paths with a startup smoke test rather than inheriting old project generator assumptions.

## File responsibilities and cross-task interfaces

- `packages/contracts/src/{auth,resources,bookings,events,index}.ts`: exported public types/runtime event schemas; `schemas/resource-event.v1.json` plus valid/invalid fixtures for both languages.
- `apps/api/src/{auth,users,locations,resources,bookings,check-in,events,prisma,common}/`: each feature owns controller/service/module/DTOs and tests; common owns environment/bootstrap/errors, not business rules.
- `apps/api/prisma/schema.prisma`, `prisma.config.ts`, `prisma/migrations/*/migration.sql`: schema and explicit migrations; generated client is ignored.
- `apps/web/src/app/{router,providers}.tsx`, `features/*`, `components/*`, `lib/{api,time,realtime}.ts`: route shell and feature-local UI.
- `apps/realtime/src/{main,lib,config,events,tickets,websocket}.rs`: thin entry point and independently testable service logic.
- `tests/{workspace.test.mjs,booking-race.spec.ts,live-board.spec.ts,check-in.spec.ts}`, `scripts/{dev.mjs,test-db.mjs,check-docs.mjs}`: workspace, database and browser acceptance.
- Task-level file lists below name the central files; companion Nest module/controller/DTO/test files remain within that feature folder.

Common DTOs (Task 2 owns exact exports):

```ts
type Role = 'MEMBER' | 'STAFF' | 'ADMIN';
type Actor = { id: string; role: Role };
type AuthResponse = { accessToken: string; user: { id: string; name: string; email: string; role: Role } };
type CreateBookingInput = { resourceId: string; startsAt: string; endsAt: string };
type BookingStatus = 'CONFIRMED' | 'CHECKED_IN' | 'CANCELLED' | 'COMPLETED';
type BookingDto = { id: string; resourceId: string; userId: string; startsAt: string; endsAt: string; status: BookingStatus; checkedInAt: string | null; actualEndAt: string | null };
type ResourceEvent = { eventId: string; schemaVersion: 1; resourceId: string; locationId: string; occurredAt: string; resourceVersion: number };
type Page<T> = { items: T[]; page: number; pageSize: number; total: number };
```

IDs are UUID strings. All API dates are ISO strings with explicit UTC/offset; outputs use UTC `Z`. Use one global `/api/v1` prefix, not a second prefix on controllers. JSON errors: `{ code, message, requestId }`; never expose raw SQL or secrets.

---

### Task 1: Runnable workspace, configuration and documentation foundation

**Files:** Create root `package.json`, `.gitignore`, `.env.example`, `README.md`; Node workspace manifests/configuration; `apps/api/src/{main.ts,app.module.ts,common/environment.ts,common/bootstrap.ts}`; minimal `apps/web/src/app/router.tsx`; Rust `Cargo.toml` and `src/{main,lib}.rs`; `tests/workspace.test.mjs`; `docs/{README,setup,verification}.md`, learning docs and orchestration scripts.

**Interfaces:** Produces npm packages `@buntu-commons/api`, `@buntu-commons/web`, `@buntu-commons/contracts`; Rust binary `buntu-commons-realtime`. `loadEnvironment(): Environment` explicitly finds the root `.env` regardless of cwd without overwriting explicitly supplied test environment. API `/api/v1/health/live` is process liveness only. Ports: web 5173, API 3001, Rust 3002; configurable. Rust initially exposes `/health/live`.

- [ ] **Step 1 — RED:** Write `workspace.test.mjs`: assert exact workspace array, naming prefix, all workspace paths and doc links exist, `.env` is ignored, a public VITE_ allowlist excludes database/secrets. Run `node --test tests/workspace.test.mjs`; expect failure before manifests exist.
- [ ] **Step 2 — Bootstrap:** Create minimal files; install selected exact npm dependencies using workspace-scoped commands; initialize the Cargo crate without overwriting documentation. Pin remaining packages and document resolutions. Root scripts: `dev`, `build`, `typecheck`, `lint`, `test`, `test:workspace`, `test:db`, `test:e2e`, `db:generate`, `db:deploy`, `db:seed`, `check:docs`. Build orders contracts → API/web → Cargo. `dev.mjs` forwards termination and shuts down siblings on failure. Exclude Cargo target and generated clients from Git.
- [ ] **Step 3 — GREEN:** Run `npm run test:workspace`, `npm run build`, `npm run typecheck`; start services and request both liveness endpoints; verify web renders Buntu Commons. Test environment resolution from root and API cwd. Report nonzero test discovery, not only exit status.
- [ ] **Step 4 — Documentation:** Explain actual install commands and each direct dependency, publish no credentials; label features planned rather than implemented. Update verification with actual results. Registry lookups are discovery, not installation.
- [ ] **Step 5 — Commit:** After README/secret review, initialize a project-local Git repository and commit this working foundation plus approved design/plan. Use the worktree skill to establish an isolated implementation checkout before further tasks; keep the primary project path stable for Kennedy. Never nest inside an unrelated parent repository.

### Task 2: Contract types and real PostgreSQL schema

**Files:** Create contract files listed above and fixtures, `apps/api/prisma/schema.prisma`, `apps/api/prisma.config.ts`, migrations, `src/prisma/{prisma.service,prisma.module}.ts`, `src/bookings/interval.ts`, `test/schema.integration.spec.ts`, `scripts/test-db.mjs`, `docs/data-model.md`.

**Interfaces:** `parseBookingInterval(startsAt: string, endsAt: string, now: Date): { startsAt: Date; endsAt: Date }`; `PrismaService` lifecycle connects/disconnects. Tables: User, Location, Resource, Booking, CheckInToken, WsTicket, OutboxEvent, AuditEntry. Public ResourceDto contains id/locationId/name/type/capacity/amenities/status/version; LocationDto contains id/name/timezone/active. AvailabilityDto contains resource, status AVAILABLE/RESERVED/CHECKED_IN/OUT_OF_SERVICE, nextChangeAt nullable; never personal booking data. `AuditEntry` stores actor/action/entity/time, not raw tokens.

- [ ] **Step 1 — RED:** Unit assertions: `10:00Z–11:00Z` parses, equal/reversed ends and offset-free inputs throw, NaN dates throw. Integration assertions: direct overlapping active inserts on one resource fail, adjacent inserts succeed, a cancelled interval does not block, reversed bounds fail at DB level. `npm test --workspace @buntu-commons/api -- interval` and `npm run test:db -- schema` must fail before implementation.
- [ ] **Step 2 — Implement:** Use UUID IDs, enums, timestamptz fields, restrictive FKs, version counters and useful time/resource indexes. Add `CHECK (endsAt > startsAt)`, `CREATE EXTENSION IF NOT EXISTS btree_gist` and a partial GiST exclusion constraint on resourceId equality plus `tstzrange(startsAt,endsAt,'[)') &&` for CONFIRMED/CHECKED_IN. WsTicket/token columns store hashes only. Events store delivery scheduling and attempts. Prisma schema documents unsupported SQL constraints.
- [ ] **Step 3 — GREEN:** Generate client, migrate only a disposable named test database, run unit/schema integration tests. Test runner requires `TEST_DATABASE_URL`, a test database-name suffix and explicit opt-in `ALLOW_TEST_DB_RESET=true`; production DATABASE_URL must never be a fallback. If container/PostgreSQL setup is unavailable, try a local disposable server and report the blocker rather than simulating results.
- [ ] **Step 4 — Document and commit:** ER diagram and migration rationale in data-model.md; raw exclusion violations normalized later in Task 5. Commit schema, migrations, fixtures and tests, not generated client/credentials.

### Task 3: Authentication, roles, account administration and connection tickets

**Files:** Create `src/auth/{auth.service,auth.controller,auth.module,jwt.guard,roles.guard,password,ws-ticket.service}.ts`, DTOs/tests, `src/users/*`, `prisma/bootstrap-admin.ts`, `test/auth.integration.spec.ts`, `docs/api-reference.md`.

**Interfaces:** `AuthService.register(input): Promise<AuthResponse>`, `login(input): Promise<AuthResponse>`, `authenticate(token: string): Promise<Actor>` rechecks account active state and current role. `WsTicketService.issue(actor: Actor): Promise<{ticket:string;expiresAt:string}>`; `consume(ticket:string): Promise<{userId:string;connectionExpiresAt:string}>` for internal callers only. `UsersService.update(actor,id,{role?,active?})` requires ADMIN. Role changes affect next API request.

- [ ] **Step 1 — RED:** Test email normalization/uniqueness, invalid password, missing/expired JWT, disabled user, MEMBER cannot assign role or list users, ADMIN can update, duplicate ticket consume gives one success, ticket expiry rejects. Assert stored passwords/tickets are not plaintext and API never returns hashes. Commands: `npm test --workspace @buntu-commons/api -- auth`; `npm run test:db -- auth`.
- [ ] **Step 2 — Implement:** JWT lifetime 15 minutes; require strong environment secret with no default; scrypt with random per-password salt and timing-safe comparison. Registration uses name/email/password only; reject unknown fields. JWT guard queries current user on every request. Login throttle 5 attempts/minute/IP in single-instance mode; safe generic credential error. `POST /auth/ws-ticket` issues random 32-byte tickets, valid 30 seconds, consumed atomically by `POST /internal/ws-tickets/consume` with internal secret. Connections expire no later than 60 seconds after ticket consumption and reconnect through fresh ticket issuance. Ticket endpoint rate limits prevent abuse. Do not log ticket bodies.
- [ ] **Step 3 — GREEN:** Run unit/integration commands, API route smoke and account revocation tests. Verify 401 unauthenticated vs 403 unauthorized. Explicit CLI admin bootstrap reads local environment, hashes a supplied secret and requires a development-target confirmation; no default production password.
- [ ] **Step 4 — Document and commit:** Auth routes, token lifetimes, reload sign-in behavior, role matrix, bootstrap commands and bounded revocation delay. Commit tested feature.

### Task 4: Location/resource administration and interval availability

**Files:** Create `src/locations/*`, `src/resources/*`, `test/resources.integration.spec.ts`, contract resource tests; update API docs.

**Interfaces:** `ResourcesService.list(query): Promise<Page<ResourceDto>>`; `availability(query: { locationId?:string; type?:string; startsAt:string; endsAt:string; page:number; pageSize:number }): Promise<Page<AvailabilityDto>>`; `setStatus(actor,id,status): Promise<ResourceDto>`. CRUD routes `/locations` and `/resources`; list/details signed-in, writes ADMIN. Staff manage bookings, not resource configuration.

- [ ] **Step 1 — RED:** Test location/type/amenity filtering, positive integer capacity, valid IANA timezone, page >=1, pageSize 1–100, predictable ordering, unavailable intervals, boundary adjacency, no PII. Deactivate location test: its resources cannot receive new bookings but history remains visible. Run `npm run test:db -- resources`.
- [ ] **Step 2 — Implement:** Current board uses query instants including now; future browsing uses explicit selected interval. Availability checks `startsAt < requestedEnd && endsAt > requestedStart` on blocking states. Return distinct status and next change time. Lock the resource row for status updates, increment version and append outbox/audit entries in the same transaction. Location activation changes and booking creation serialize through location then resource in a fixed order. Archive rather than hard-delete records with history; `DELETE` semantics are documented archival. Disabling warns about existing reservations, never silently cancels them.
- [ ] **Step 3 — GREEN:** Run resource integration and unit tests; assert MEMBER/STAFF writes fail and admin CRUD round-trips. Confirm nonexistent ID errors differ from empty lists. Check OpenAPI/reference examples against real responses.
- [ ] **Step 4 — Document and commit:** Availability vs physical occupancy, archive semantics and filtering examples. Commit feature/tests.

### Task 5: Race-safe booking and lifecycle API

**Files:** Create `src/bookings/{bookings.service,bookings.controller,bookings.module,booking-transitions,booking-errors}.ts`, DTOs and tests; `test/bookings.integration.spec.ts`, `tests/booking-race.spec.ts`, `docs/logic-flow.md`.

**Interfaces:** `BookingsService.create(actor: Actor,input: CreateBookingInput): Promise<BookingDto>`; `list(actor,query): Promise<Page<BookingDto>>`; `get(actor,id): Promise<BookingDto>`; `cancel(actor,id): Promise<BookingDto>`; `checkout(actor,id): Promise<BookingDto>`. Creation acts for authenticated user only; no writable userId. Routes: POST/GET `/bookings`, GET `/bookings/:id`, POST `/:id/cancel`, POST `/:id/check-out`.

- [ ] **Step 1 — RED:** Real DB test uses concurrent independent requests/connections and asserts sorted statuses `[201,409]`, exactly one booking and one creation event. Test adjacent intervals both succeed, different resources overlap successfully, disabled resource/location rejects, disable/create race yields a serialized legal outcome, original interval remains after early check-out, foreign member cannot read/cancel, member cancellation after start fails. Run `npm run test:db -- bookings`.
- [ ] **Step 2 — Implement:** Acquire location then resource row locks inside transaction, recheck active flags and interval against server clock, insert booking and outbox/audit atomically. Map SQLSTATE 23P01 through actual Prisma/adapter error metadata to `409 BOOKING_CONFLICT`; do not parse human error strings as the only strategy. State changes use conditional updates/row locks. Staff check-out only CHECKED_IN → COMPLETED with actualEndAt; repeated completed check-out returns the same booking, not another event. Staff/admin cancellation of CHECKED_IN is audited. Ended intervals do not block current availability even without a housekeeping transition.
- [ ] **Step 3 — GREEN:** Run full API unit and database suites, including constraint-error mapping through real HTTP. Rollback injection proves failed writes create neither booking nor outbox. Assert no event carries member details.
- [ ] **Step 4 — Document and commit:** Mermaid request/transaction diagram, transition table, error/status examples and commands/results. Commit feature.

### Task 6: Connected member, staff and admin React application

**Files:** Create `apps/web/src/{app,components,features/auth,features/spaces,features/bookings,features/staff,features/admin,lib/api.ts,lib/time.ts}`; Testing Library tests and `tests/member-journey.spec.ts`; update DOM documentation.

**Interfaces:** `ApiClient.request<T>(path,options): Promise<T>` attaches in-memory access token and maps ErrorDto; `AuthProvider` exposes user/token/login/register/logout; `toBookingInstant(localDateTime,timezone): string` rejects nonexistent/ambiguous wall times unless an explicit offset is selected. Read Task 2 DTOs rather than inventing new shapes. Routes match the DOM document.

- [ ] **Step 1 — RED:** Render tests assert Buntu Commons heading, labelled forms, 401 returns to sign-in, member lacks admin actions, visible 409 booking conflict, empty/loading/error states, timezone-labelled confirmation. Browser flow registers → selects resource/interval → books → sees My Bookings → cancels; another browser cannot read its detail. Run `npm test --workspace @buntu-commons/web` and `npm run test:e2e -- member-journey`.
- [ ] **Step 2 — Implement:** Build semantic shell, responsive filters/list/details and confirmation; use context for auth and feature-local state. Admin resource/location/user screens; staff booking lookup/cancellation. No mock success fallback when API is offline. Use venue timezone conversion with a maintained timezone library selected/pinned during this task; tests cover DST gaps/folds and a non-hour offset zone. Reuse shared DTOs and exact error codes; server validation remains authority.
- [ ] **Step 3 — GREEN:** Run component tests, build/type-check and real browser journey against disposable DB/API. Verify keyboard navigation, visible focus and 390px viewport. Store sanitized screenshots in docs/images; do not embed real user data.
- [ ] **Step 4 — Document and commit:** Update DOM to match implemented routes, setup and member/staff guides. Commit UI slice.

### Task 7: Durable API-to-Rust outbox delivery

**Files:** Create `src/events/{outbox.service,outbox.worker,event-factory}.ts`, tests and `test/outbox.integration.spec.ts`; extend logic-flow/architecture docs.

**Interfaces:** `appendResourceEvent(tx,resourceId): Promise<ResourceEvent>` writes versioned invalidation in the caller's transaction; `OutboxWorker.deliverBatch(now:Date): Promise<{delivered:number;failed:number}>` POSTs `/internal/events` with `Authorization: Bearer <INTERNAL_SERVICE_SECRET>`. Max batch 50, one API worker, 1-second tick, 3-second HTTP timeout; retry delay min(60 seconds, 2^attempt seconds) with bounded jitter, retry until acknowledged. No overlapping worker tick; restart retries persisted pending events.

- [ ] **Step 1 — RED:** Test offline receiver leaves booking committed and event pending, success marks delivered, lost acknowledgement retries same eventId, malformed payload never sends, transaction rollback produces no event. Run `npm run test:db -- outbox` with a controlled HTTP receiver.
- [ ] **Step 2 — Implement:** Shutdown cancels timers/in-flight work safely, emits sanitized operational logs, persisted nextAttemptAt survives restart. Invalidation/refetch is duplicate/order safe; increment resource version for every availability mutation and location activation change fans out resource events. Document single-worker limitation rather than claiming multi-instance leasing.
- [ ] **Step 3 — GREEN:** Exercise receiver 500 → 200 and timeout → restart, read DB delivery fields, assert bounded retries do not starve successful later events. Run API unit/database tests.
- [ ] **Step 4 — Document and commit:** Outbox rationale, delivery semantics, failure recovery commands and verified evidence. Commit worker.

### Task 8: Authenticated Rust fan-out service

**Files:** Implement `apps/realtime/src/{lib,config,events,tickets,websocket}.rs`, `tests/{events,websocket}.rs`; use shared JSON fixtures.

**Interfaces:** `build_app(config: Config) -> axum::Router`; Config includes API internal base URL, shared secret, allowed frontend origin, bind address. Endpoints GET `/health/live`, POST `/internal/events`, GET `/ws`. Client's first WS text frame is `{ "type":"authenticate", "ticket":"..." }`; no ticket/JWT in URL. Nest consumes ticket over the internal HTTP endpoint. On success send `{ "type":"ready" }`, then `{ "type":"resource.changed", "event": ResourceEvent }`; close after ticket-authorized connection expiry.

- [ ] **Step 1 — RED:** Rust tests assert no event before auth, auth frame deadline 5 seconds, reused/expired ticket rejection, missing/wrong internal secret 401, schema mismatch 400, exact valid shared fixtures accepted, unknown payload fields/PII rejected, disallowed browser origin rejected, Nest verification timeout denies connection. Run `cargo test --manifest-path apps/realtime/Cargo.toml`.
- [ ] **Step 2 — Implement:** Axum native WebSocket (not Socket.IO), reqwest timeout 3 seconds, strict serde envelope validation; bounded channel 128 events, max message/body 16 KiB. Disconnect lagging clients so they reconnect/refetch rather than claiming complete delivery. Send ping every 20 seconds; bounded auth lifetime enforces reauthorization. Never log tokens, secrets or frames. Bind internal service on loopback for native dev; CORS is not authentication. Constant-time internal secret comparison using a maintained crate.
- [ ] **Step 3 — GREEN:** `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` using manifest path; real API ticket exchange test and two authenticated WebSocket clients receive the same committed event. Assert expiry closes connection and banned account cannot obtain another ticket.
- [ ] **Step 4 — Document and commit:** Protocol, native WebSocket distinction, queue/expiry limits and Rust command explanations. Commit service.

### Task 9: Live board, resynchronization and cross-service acceptance

**Files:** Create `apps/web/src/lib/realtime.ts`, `features/board/{BoardPage,useLiveBoard}.tsx`, tests, `tests/live-board.spec.ts`, `docs/architecture.md`.

**Interfaces:** `connectBoard(options:{ getTicket:()=>Promise<{ticket:string;expiresAt:string}>; onInvalidation:(event:ResourceEvent)=>void; onState:(state:'connecting'|'live'|'disconnected')=>void }): {close():void}`. Subscribe/authenticate → ready → initial REST fetch. Reconnect obtains a fresh ticket, backoff 1–15 seconds with jitter. Reconciliation every 60 seconds plus nextChangeAt timer; dedupe/coalesce invalidations for 100ms and ignore stale REST responses.

- [ ] **Step 1 — RED:** Unit tests fake clock/WS and assert ready-before-snapshot, reconnect forces refetch, duplicate/out-of-order invalidation never applies a decrement delta, unmount closes/reconnect timers, token expiry shows sign-in, interval boundary refresh works without mutation. Playwright test disables reconciliation via injected test config, books in browser A and observes browser B update through Rust; record WS event evidence. Run web tests and `npm run test:e2e -- live-board`.
- [ ] **Step 2 — Implement:** Show availability badges, separate upcoming reservation text, connection state and last synchronized time. On disconnect preserve snapshot visibly marked stale; do not hide reconnection behind a green live label. Refetch authoritative REST data; no mutation through WS.
- [ ] **Step 3 — GREEN:** Real three-service outage test stops Rust, creates booking successfully, starts Rust, verifies pending outbox delivery and board recovery. Test ticket renewal, account disable, resource out-of-service and venue filter. Browser screenshots and command logs must reflect real connected state.
- [ ] **Step 4 — Document and commit:** Architecture sequence, reconnection/polling complement, explicit proof Rust drove demo update. Commit integrated board.

### Task 10: QR/manual check-in and early check-out milestone

**Files:** Create `apps/api/src/check-in/*`, integration tests, web `features/bookings/BookingQr.tsx`, `features/staff/CheckInPage.tsx`, `tests/check-in.spec.ts`; update contracts/API/flow docs.

**Interfaces:** `CheckInService.issue(actor,bookingId): Promise<{token:string;expiresAt:string}>` on POST `/bookings/:id/check-in-token`, owner only. `scan(actor,token): Promise<{booking:BookingDto;alreadyCheckedIn:boolean}>` on POST `/check-in`, STAFF/ADMIN only. Tokens random 32 bytes, stored hashed, expire min(now+5min, allowedWindowEnd). Issue only when scan window is open. Window `[start-15min,min(start+30min,end))`. Retain consumed association until scheduled end for safe authorized replay; new token revokes prior token.

- [ ] **Step 1 — RED:** Assert exactly window-start allowed/window-end rejected, expired/revoked token rejected, simultaneous scans return one transition and one alreadyCheckedIn result, only one event/audit transition, consumed token for subsequently cancelled/completed booking rejects, MEMBER scanner forbidden. Run `npm run test:db -- check-in`.
- [ ] **Step 2 — Implement:** Lock booking/token and validate all status/time conditions in one transaction; status/token consumption/checkedInAt/event commit atomically. Replay checks current booking is CHECKED_IN before safe success. QR encodes an opaque token, not personal data or authorization. Manual token entry is required; camera scanner is optional and may be added only with a maintained, pinned library and camera-denial fallback.
- [ ] **Step 3 — GREEN:** Browser owner QR → staff manual scan → board status → duplicate scan → staff check-out → another member books freed remainder. Verify scanned secrets absent from logs/screenshots. Execute unit/database/browser suites.
- [ ] **Step 4 — Document and commit:** Token lifecycle, scan-state diagram, camera/manual instructions, expected errors and check-out demonstration. Commit milestone.

### Task 11: Explicit seed, demonstration, hardening and final documentation

**Files:** Create `prisma/seed.ts`, `docs/{demo,verification,setup}.md`, `scripts/check-docs.mjs`, CI workflow; update README, dependencies and command log. Optional Dockerfile/compose only after native flow works and tested independently.

**Interfaces:** `npm run db:seed` requires explicit `SEED_DEMO_DATA=true` and development-target confirmation. Idempotent seed creates synthetic Buntu Commons location, desks, meeting rooms and optional training seats, demo roles with operator-provided password; never destructive reset. `npm run check:docs` validates relative doc/media links and that product identifiers use Buntu Commons except clearly historical/source references.

- [ ] **Step 1 — RED:** Seed tests assert rerun creates no duplicates, no plaintext/default-password commit, refusal without explicit opt-in; docs check rejects broken links and private config references. Run `npm run test:db -- seed` and `npm run check:docs`.
- [ ] **Step 2 — Implement:** Choose UTC for deterministic test fixtures; fictional demo venue uses Africa/Nairobi with timezone labelled. Seed upcoming demo bookings relative to controlled/test clock; no stale fixed dates. Add opt-in TRAINING_SEAT resources only, no whole-room/seat conflict feature. Add response/security headers, password length limits and bounded pagination/body sizes; verify no privilege-changing mass assignment.
- [ ] **Step 3 — GREEN:** Exercise setup from lockfiles in a clean environment: `npm ci`, `npm run db:generate`, local-test migration, build/typecheck/lint/test, Cargo checks, DB tests and browser tests. Record exact discovered/passed/skipped counts, limitations and sanitized screenshots. Run frontend build scan for secret fixtures. Never claim hosted deployment from local tests.
- [ ] **Step 4 — Documentation and demo:** Root README includes honest feature status, real preview, prerequisites, exact quick start, architecture/map, quality checks, docs index and limits; license remains UNLICENSED unless Kennedy selects another. docs/demo.md provides a 2–3 minute two-browser script. docs/learning explains what each command installed or executed and why, with errors/fixes. Check README quality-gate skill before commit.
- [ ] **Step 5 — Review and publish:** Invoke requesting-code-review and verification-before-completion skills. Fix review findings with tests; repeat affected checks. Use GitHub workflow/repo skills to create private repository only after verifying authenticated owner/name, push reviewed branch/progress and read back repository visibility and branch SHA. Journal the completed work only in the allowed `Hermes/Journal` vault folder, without secrets. Report working features, actual verification and remaining blockers; do not claim complete if any required Rust/booking/role acceptance remains unverified.

## Self-review and scope mapping

- DOM and project structures: Tasks 1/6; naming correction: every task and docs check.
- Auth/roles/admin/account activation: Tasks 3/4/6; DB concurrency and booking rules: Tasks 2/4/5.
- Real-time truth boundaries/outbox/auth/reconnection: Tasks 7/8/9; QR and early release: Task 10.
- Learning docs, README, seed, optional training seats, secret hygiene, private publishing: Tasks 1/11 and each task's documentation/commit step.
- All five Review Focus cases have named tests in their owning tasks. Tests for real SQL constraint mapping and location/resource lock ordering are explicit.
- Interfaces share BookingDto/ResourceEvent/Actor; Rust consumes schema fixtures rather than TypeScript code. No product implementation or installation occurred during plan preparation.

## Execution handoff

Review this plan before implementation. **Native execution is recommended** for this learning-focused capstone: the API/contracts/UI tasks are sequentially coupled, and one implementer can maintain a consistent teaching log with a fresh whole-branch reviewer at the end. Subagent-driven execution is also available for fresh task-level implementation/review gates at higher context cost.
