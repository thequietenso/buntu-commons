# Project structure — proposed

Status: design approved on 2026-12-01. Kennedy selected npm workspaces and Buntu Commons as the product name. No dependencies have been installed.

```text
buntu-commons/
├── README.md
├── package.json                 # private npm workspace root (planned)
├── package-lock.json            # one committed npm lockfile (planned)
├── .env.example                 # documented placeholders, never real credentials
├── .gitignore
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── auth/            # JWT, registration, login, role guards
│   │   │   ├── users/
│   │   │   ├── locations/
│   │   │   ├── resources/
│   │   │   ├── bookings/        # transitions and overlap prevention
│   │   │   ├── check-in/        # one-time token validation
│   │   │   ├── events/          # transactional outbox and delivery worker
│   │   │   ├── prisma/
│   │   │   └── common/          # configuration, validation, errors
│   │   ├── prisma/             # schema, migrations, explicit demo seed
│   │   └── test/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/            # router and providers
│   │   │   ├── components/     # semantic shared UI
│   │   │   ├── features/       # auth, spaces, bookings, board, staff, admin
│   │   │   └── lib/            # HTTP, WebSocket and date helpers
│   │   └── tests/
│   └── realtime/
│       ├── Cargo.toml          # Rust managed by Cargo, not npm
│       ├── Cargo.lock
│       ├── src/                # authenticated event intake + WebSocket fan-out
│       └── tests/
├── packages/
│   └── contracts/              # TS DTO types, versioned JSON event schema/fixtures
├── scripts/                    # documented orchestration and verification helpers
├── tests/                      # cross-service and browser acceptance tests
└── docs/
    ├── 01-dom-structure.md
    ├── 02-project-structure.md
    ├── README.md               # documentation index
    ├── architecture.md
    ├── data-model.md
    ├── api-reference.md
    ├── logic-flow.md
    ├── setup.md
    ├── demo.md
    ├── verification.md
    ├── learning/
    │   ├── command-log.md
    │   └── dependencies.md
    └── superpowers/
        ├── specs/
        └── plans/
```

Only apps/api, apps/web and packages/contracts are npm workspace members; do not use apps/* indiscriminately to treat the Rust crate as a Node package. Root npm scripts may invoke Cargo explicitly. Keep the Nest API one deployable app with feature modules; folder layers are not separate network services.

One root ignored .env is the proposed native-development configuration, loaded explicitly by API/Prisma and Rust; only VITE_-prefixed public configuration reaches the browser. Verify loading from both root scripts and workspace commands. DATABASE_URL and authentication secrets are server-only. Version pins and runtime prerequisites must be discovered and verified during planning rather than copied blindly from older projects.

All narrative documentation belongs in docs/, except the root README entry point. Generated API documentation must not contain credentials. Build output, node_modules, Cargo target, generated Prisma clients, .env files and test artifacts containing secrets must stay out of Git.
