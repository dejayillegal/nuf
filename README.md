Romance-Opoly + Ableton Automation Studio — Production Readiness Baseline
=======================================================================

This repository currently contains two runnable stacks:

1. `server/` + `client/`: Romance-Opoly multiplayer game backend and static frontend.
2. `ableton-automation-studio/`: TypeScript monorepo for Ableton analysis, automation suggestioning, and web/API tooling.

Quick start
-----------

### Install

```bash
# from repo root
cd server && npm install
cd ../ableton-automation-studio && npm install
```

### Migrate (server/Postgres schema)

```bash
cd server
npm run migrate
```

### Seed (server sample session)

```bash
cd server
npm run seed
```

### Dev

```bash
# terminal 1: server
cd server
npm run dev

# terminal 2: ableton API
cd ableton-automation-studio/apps/api
npm start

# terminal 3: ableton bridge
cd ableton-automation-studio/apps/bridge
npm start
```

### Test

```bash
# server
cd server
npm test

# ableton monorepo
cd ableton-automation-studio
npm test
```

### Build/typecheck

```bash
# server runtime build check
cd server
npm run build

# ableton workspace build
cd ableton-automation-studio
npm run build
```

Production hardening already done
---------------------------------

- Added runtime validation for server-side purchase operations and safer WebSocket action checks (turn + actor authorization).
- Replaced placeholder tests with executable automated tests.
- Upgraded parser resilience for malformed ALS/XML fields with typed coercion and safe defaults.
- Upgraded Ableton API request validation from permissive input to strict schema checks.
- Improved web app flow to support real JSON analysis requests, loading/error states, and result-first UX.

Remaining production work
-------------------------

- Add authentication and persistent identity for multiplayer sessions.
- Replace in-memory `GAMES` room index with Redis-backed source of truth for horizontal scaling.
- Add integration tests with disposable Postgres/Redis containers.
- Add CI workflow for lint/test/build across both stacks.
