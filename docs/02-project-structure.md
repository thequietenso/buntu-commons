# Project structure — implemented

Buntu Commons is an npm-workspaces monorepo with one separate Cargo crate. Root files are a README entry point, package.json/package-lock.json, .env.example, formatting/ignore configuration and Playwright config. All narrative documentation except the root README lives in docs/.

```text
buntu-commons/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── main.ts                 # startup, body cap, CORS, safe errors
│   │   │   ├── app.module.ts           # composition and health endpoints
│   │   │   ├── auth/                   # JWT, password hashing, tickets, guard
│   │   │   ├── users/                  # administrator account controls
│   │   │   ├── locations/              # locations and active flags
│   │   │   ├── resources/              # CRUD, availability, lock helper
│   │   │   ├── bookings/               # interval rules and lifecycle
│   │   │   ├── check-in/               # token rotation, scan, replay safety
│   │   │   ├── events/                 # event factory and durable worker
│   │   │   ├── prisma/                 # shared Prisma lifecycle service
│   │   │   ├── common/                 # environment, validation, security, errors
│   │   │   ├── test/                   # compiled Node unit tests
│   │   │   ├── seed.ts                 # explicit synthetic development seed
│   │   │   └── bootstrap-admin.ts      # explicit non-public admin creation
│   │   ├── prisma/                     # schema and committed migrations
│   │   └── prisma.config.ts            # explicitly loads root environment
│   ├── web/
│   │   └── src/
│   │       ├── main.tsx                # React root and BrowserRouter
│   │       ├── App.tsx                 # semantic shell, routes, UI role gates
│   │       ├── app/auth.tsx            # memory-only auth context
│   │       ├── components/             # reusable resource card
│   │       ├── features/
│   │       │   ├── auth/AuthPage.tsx    # sign-in and member registration
│   │       │   ├── board/Board.tsx      # current live board and future browsing
│   │       │   ├── spaces/SpaceDetails.tsx # resource details and reservation form
│   │       │   ├── bookings/Bookings.tsx   # member bookings, cancellation, QR display
│   │       │   ├── staff/CheckIn.tsx    # manual token arrival and checkout
│   │       │   └── admin/Admin.tsx     # location/resource/account administration
│   │       ├── lib/
│   │       │   ├── api.ts              # REST client, data hooks, paged location loading
│   │       │   ├── realtime.ts         # single-use ticket auth and WS reconnect
│   │       │   └── time.ts             # venue-local conversion and refresh boundaries
│   │       └── styles.css              # source-owned tactile material system
│   └── realtime/
│       ├── Cargo.toml / Cargo.lock     # Cargo, not an npm workspace
│       ├── src/main.rs                 # environment and server lifecycle
│       ├── src/lib.rs                  # authenticated intake, tickets and fan-out
│       └── tests/security.rs           # real HTTP/WS boundary tests
├── packages/contracts/
│   ├── src/                            # TypeScript DTO and event types
│   ├── schemas/                        # versioned JSON event schema
│   └── fixtures/                       # shared positive/negative language fixtures
├── scripts/                            # dev lifecycle, guarded DB tests, doc checks
├── tests/                              # workspace/process/DB/service/browser acceptance
├── docs/
│   ├── 01-dom-structure.md / 02-project-structure.md
│   ├── README.md / architecture.md / data-model.md / api-reference.md
│   ├── logic-flow.md / setup.md / demo.md / verification.md
│   ├── learning/                       # commands and installed dependency reasoning
│   ├── images/                         # real connected desktop/tablet/phone captures
│   └── superpowers/specs/ and plans/    # design and implementation decisions
└── .github/workflows/ci.yml             # manual-dispatch checks; not a deployment
```

Feature modules group related rules; they are not independent services. The Rust service currently keeps protocol functions in one library file with a thin main, rather than speculative per-function modules. Split further when the file's responsibilities actually grow.

Generated Prisma client (src/generated), Node dist, Cargo target, node_modules, .env files, local DB data and traces are ignored. Tests do not fall back to DATABASE_URL; they require a separate explicitly approved local *_test database. `.worktrees/implementation` is the isolated execution checkout, not part of the publishable source tree.

Only apps/api, apps/web and packages/contracts are npm workspace members. Root commands orchestrate Cargo explicitly. The root .env of the runnable checkout is the sole native configuration file; credentials never enter the browser. Type contracts travel as TypeScript; the Rust boundary is versioned JSON tested through shared fixtures and real service messages.
