# Buntu Commons

A planned coworking and learning-hub booking platform: reserve desks and meeting rooms, verify arrivals, and see availability update through a Rust real-time service.

## Current status

**Design approved; implementation plan written; implementation has not started.** This repository currently contains documentation only. There is no runnable application, installed project dependency set, connected database or deployment yet. Do not run planned npm commands until the workspace has been implemented.

## Architecture

- React + Vite: member, staff and administrator interface.
- NestJS + Prisma + PostgreSQL: authentication, authorization, resources and transactional bookings.
- Rust + Tokio + Axum: authenticated WebSocket event distribution; never the booking authority.
- npm workspaces for API, web and contracts; Cargo for the Rust service.

## Documentation — start here

1. [DOM and page structure](docs/01-dom-structure.md)
2. [Monorepo/project structure](docs/02-project-structure.md)
3. [Approved design](docs/superpowers/specs/2026-12-01-buntu-commons-design.md)
4. [Implementation plan](docs/superpowers/plans/2026-12-01-buntu-commons-implementation.md)
5. [Documentation index](docs/README.md)
6. [Command/discovery log](docs/learning/command-log.md)
7. [Dependency decisions](docs/learning/dependencies.md)

## Configuration and safety

Kennedy will add DATABASE_URL locally to the ignored root `.env` once configuration is scaffolded. Do not commit credentials or copy them from other projects. Database migrations and seeds must be explicit; use a disposable separate database for tests.

## Next milestone

Review the implementation plan and select execution style, then scaffold a runnable npm/Cargo foundation and deliver tested vertical slices. Setup commands, screenshots, test evidence and feature status will be added as they actually become available.

## Ownership and license

Prepared for Kennedy (`thequietenso`). Intended GitHub visibility is private; no remote has been created in this planning phase. No open-source license grant is made; license selection is deferred.
