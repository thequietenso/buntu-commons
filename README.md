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

```text
apps/api/            NestJS, Prisma, PostgreSQL; migrations and module-local logic
apps/web/            React, Vite, React Router, Context; source-owned CSS/SVG
apps/realtime/       Rust, Tokio, Axum; native WebSocket, not Socket.IO
packages/contracts/ TypeScript API types and versioned event schema
scripts/             Development, documentation and protected test orchestration
tests/               Real database/service/browser acceptance
docs/                Architecture, DOM, project map, API and learning documentation
```

npm manages exactly the API, web and contracts workspaces. Cargo owns the Rust crate and Cargo.lock. No microservice per domain or Redis dependency.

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
