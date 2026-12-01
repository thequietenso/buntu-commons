# Buntu Commons

A coworking and learning-hub booking application: reserve desks and meeting rooms, verify arrivals, and watch availability update across browsers.

## Status

- **Source implementation:** connected NestJS/React/PostgreSQL/Rust application implemented on `feat/buntu-commons`.
- **Local checks:** builds, API/database tests, Rust checks and a real multi-browser journey have passed; see [verification evidence](docs/verification.md) for exact scope and revision.
- **Runtime acceptance:** local disposable PostgreSQL only. Kennedy's DATABASE_URL has not been used. **Not deployed.**
- **Independent review:** complete on the pre-fix snapshot; all six important findings were fixed with RED→GREEN regressions and a green full suite. One minor admin form-preservation issue is explicitly deferred in [review dispositions](docs/review.md). Hosted CI is manual-dispatch only and has not run.

## Preview

Real browser, connected to a disposable PostgreSQL database with synthetic Buntu Commons venue data. No member data or deployment credentials are pictured.

![Buntu Commons connected live board, desktop 1440×1000 CSS viewport, DPR 1](docs/images/desktop-board.png)

[Tablet capture — 1024×768 CSS viewport, DPR 1](docs/images/tablet-board.png) · [iPhone 13 capture — 390×844 CSS viewport, DPR 3](docs/images/iphone13-board.png)

## Features

- MEMBER/STAFF/ADMIN authentication and server-enforced ownership/roles; no staff role self-selection.
- Locations, desks, entire meeting rooms and individual training seats; amenity/type/location filtering.
- Database-enforced overlap prevention, adjacent reservations, cancellation and early staff check-out.
- Owner QR display, staff manual-token check-in, token expiry/rotation and duplicate-scan protection.
- Authenticated Rust WebSocket board with upcoming reservation indicators, reconnection snapshots and durable outbox recovery.
- Admin resource/account controls, semantic responsive UI and documented test/learning workflows.

The board represents reservations and verified arrivals, not sensor-measured physical occupancy. Future reservations remain distinct from current status. Camera decoding, payments, recurring bookings, a floor-map editor and multi-tenant/per-location staff policies are not implemented.

## Stack and structure

Buntu Commons uses an **npm-workspaces monorepo** for the frontend, API and shared TypeScript contracts. Cargo manages the Rust realtime service separately. NestJS is a modular backend, not a microservice per feature.

```text
buntu-commons/
├── apps/
│   ├── web/                 # React/Vite frontend
│   ├── api/                 # NestJS API and Prisma database layer
│   └── realtime/            # Rust/Axum WebSocket service
├── packages/contracts/      # Shared API types, event schema and fixtures
├── scripts/                 # Dev lifecycle, guarded DB tests and doc checks
├── tests/                   # Workspace, database, service and browser checks
└── docs/                    # Architecture, DOM, API, setup and learning guides
```

### Frontend — `apps/web`

React, TypeScript, Vite and React Router handle the interface. Authentication state uses React Context; HTTP, venue-local time conversion and realtime connections have dedicated helpers.

```text
apps/web/src/
├── main.tsx                 # React entry point and BrowserRouter
├── App.tsx                  # Application shell, navigation and protected routes
├── app/
│   └── auth.tsx             # Memory-only session state and authentication actions
├── components/
│   └── ResourceCard.tsx     # Shared space/availability card
├── features/
│   ├── auth/AuthPage.tsx    # Sign-in and member registration
│   ├── board/Board.tsx      # Current live board and future-interval browsing
│   ├── spaces/SpaceDetails.tsx # Space details and booking submission
│   ├── bookings/Bookings.tsx   # Member bookings, cancellation and owner QR display
│   ├── staff/CheckIn.tsx    # Manual arrival-token verification and checkout
│   └── admin/Admin.tsx     # Locations, resources, accounts and role controls
├── lib/
│   ├── api.ts              # REST requests, data hooks and location pagination
│   ├── realtime.ts         # Ticket-authenticated WebSocket and reconnect handling
│   └── time.ts             # Venue timezone conversion and safe refresh timing
└── styles.css              # Responsive application styling
```

Frontend tests live beside the components/helpers they exercise. UI route gates control navigation, but **the API independently enforces authorization**. Access tokens stay in memory; reloading requires signing in again.

### Backend — `apps/api`

NestJS, TypeScript, Prisma and PostgreSQL own authentication, booking decisions and persistence. Controllers expose HTTP routes; services implement business rules; Prisma and database constraints enforce stored-data integrity.

```text
apps/api/
├── prisma/
│   ├── schema.prisma       # Persisted models and relations
│   └── migrations/         # Versioned schema, checks and overlap exclusion
├── prisma.config.ts        # Prisma CLI configuration and root .env loading
└── src/
    ├── main.ts             # API startup, global /api/v1 prefix, CORS and body limit
    ├── app.module.ts       # Composition, throttling and health endpoints
    ├── auth/               # Registration/login, password hashing, JWT guard, WS tickets
    ├── users/              # Administrator account status and role management
    ├── locations/          # Venue creation, timezone and active status
    ├── resources/          # Space management, availability and resource locks
    ├── bookings/           # Interval validation, transactional reservation lifecycle
    ├── check-in/           # Arrival tokens, replay protection and checkout
    ├── events/             # Non-personal invalidations and durable outbox delivery
    ├── prisma/             # Database client lifecycle and UTC session invariant
    ├── common/             # Environment, strict validation, security and safe errors
    ├── test/               # API unit tests compiled for Node's test runner
    ├── bootstrap-admin.ts  # Explicit, development-confirmed administrator creation
    └── seed.ts             # Opt-in synthetic development data
```

PostgreSQL is the authority for booking availability. Half-open booking intervals allow adjacent reservations, while a database exclusion constraint prevents overlapping active bookings. State changes and outbox records commit together. Prisma-generated client files and compiled `dist/` output are local build artifacts, not committed source.

### Realtime and shared contracts

- **`apps/realtime/src/main.rs`** loads configuration and starts the Rust service.
- **`apps/realtime/src/lib.rs`** handles authenticated event intake, connection tickets and WebSocket fan-out. This is native WebSocket, not Socket.IO; Rust does not decide whether a booking is valid.
- **`packages/contracts/src/`** contains shared TypeScript API/event types; `schemas/` and `fixtures/` describe and exercise the cross-language event boundary.
- There is no Redis dependency and no independently deployed Nest service for each domain.

### How the layers communicate

1. The frontend sends an authenticated REST request to the NestJS API.
2. The API validates input/permissions and performs the database transaction.
3. A resource-changing transaction also writes a durable outbox event.
4. The outbox worker delivers that invalidation to the Rust service.
5. Rust notifies authenticated browser connections; the frontend refetches the authoritative REST snapshot.

For the full repository map, see [project structure](docs/02-project-structure.md). For page/DOM hierarchy and detailed request/state transitions, see [DOM structure](docs/01-dom-structure.md) and [logic flow](docs/logic-flow.md).

## Get started

Use the runnable checkout containing this README, package.json and apps/. During isolated feature development it is `.worktrees/implementation` beneath the project directory. [Full setup and environment instructions](docs/setup.md) explain toolchain versions and administrator/demo bootstrap.

```sh
npm ci
cp .env.example .env
# Edit root .env locally: your development DATABASE_URL and independent strong secrets.
npm run db:generate
# Confirm the database target before applying schema changes:
npm run db:deploy
npm run build
npm run dev
```

Frontend: `http://localhost:5173`. API prefix: `/api/v1` (loopback port 3001). Rust: loopback port 3002. These are local development addresses, not hosted deployment links. Keep .env private; no migrations, resets or demo seed run at startup.

```sh
npm run lint
npm test
npm run check:docs
# Explicit separate disposable test database configuration is mandatory:
npm run test:db
npm run test:e2e
```

See [setup](docs/setup.md) before integration tests: they deliberately manipulate synthetic fixture records/outbox rows and refuse non-local or non-`_test` targets. Unit tests, real PostgreSQL tests, browser tests and hosted deployment are distinct checks.

## Documentation

Start with [DOM structure](docs/01-dom-structure.md) and [project structure](docs/02-project-structure.md), then the [documentation index](docs/README.md).

- [Architecture](docs/architecture.md) · [Data model](docs/data-model.md) · [HTTP API](docs/api-reference.md)
- [Logic flow and reasoning](docs/logic-flow.md) · [Setup](docs/setup.md) · [Demo story](docs/demo.md)
- [Commands actually run](docs/learning/command-log.md) · [Installed dependencies and why](docs/learning/dependencies.md)
- [Verification and limitations](docs/verification.md) · [Approved design](docs/superpowers/specs/2026-12-01-buntu-commons-design.md) · [Implementation plan](docs/superpowers/plans/2026-12-01-buntu-commons-implementation.md)

## Operational limits

Single API/outbox worker and Rust instance; no distributed queue/rate limiter. Access token is memory-only (reload signs out); WebSocket authorization is renewed at most every 60 seconds. Administration lists are paginated/searchable; location selectors load every page. Historical token/event cleanup, production TLS/reverse proxy and hosted-provider migration permissions need separate deployment work. The local test cluster uses loopback-only trust authentication; do not copy that to production.

## Owner and license

Kennedy — **@thequietenso** (authenticated owner verified). Private educational capstone. No open-source license grant is made; third-party dependencies retain their licenses. All interface illustration/CSS in this project is source-owned; browser screenshots show the real application, not design mockups.
