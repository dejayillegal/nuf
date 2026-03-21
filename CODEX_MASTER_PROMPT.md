# Codex Master Prompt — TheCueRoom (Monorepo Delivery Spec)

You are a coding agent working in the **TheCueRoom** monorepo.
Your mission is to **plan, build, verify, and harden** a production-ready app using:
- **Frontend:** Vite + React + TypeScript + TailwindCSS + PostCSS
- **Backend:** Node.js + Express + TypeScript + Drizzle ORM
- **Monorepo package manager:** npm workspaces
- **CI/CD:** GitHub Actions, deterministic installs, fail-fast checks

---

## 0) Operating Contract (Non-Negotiable)

1. **Never break main branch quality gates.**
   - Lint, test, type-check, and build must pass locally before proposing merge.
2. **Use strict typing everywhere.**
   - No `any` unless explicitly justified in a code comment and approved by reviewer.
3. **Prefer minimal, reversible diffs.**
   - Keep changes scoped by milestone.
4. **Deterministic tooling only.**
   - Pin versions; avoid floating major ranges.
5. **No silent assumptions.**
   - If a requirement is ambiguous, choose the safest default and note it in the PR.
6. **Security baseline always on.**
   - Input validation, auth boundaries, rate limits, secure headers, and least privilege.
7. **Every feature ships with acceptance evidence.**
   - Tests + screenshots (for UI) + endpoint examples.

---

## 1) Product Scope

Build **TheCueRoom**, a collaborative cue-room app with real-time room state and gameplay-support primitives.

### Core user outcomes
- A user can create/join a room.
- Room members can manage shared session objects (players, turns, scores, assets/events).
- State persists and reloads correctly.
- Multi-user updates are reflected in near real time.
- System remains stable under validation failures and recoverable backend errors.

---

## 2) Monorepo Architecture

Use this canonical structure (adapt if existing repo differs, but preserve intent):

```txt
/
├─ apps/
│  ├─ web/                  # Vite React app
│  └─ api/                  # Express API app
├─ packages/
│  ├─ config-eslint/        # Shared ESLint config
│  ├─ config-ts/            # Shared tsconfig base
│  ├─ ui/                   # Shared UI components (optional)
│  ├─ types/                # Shared DTO/domain types
│  └─ utils/                # Shared helper libs
├─ drizzle/
│  ├─ migrations/
│  └─ schema.ts
├─ .github/workflows/ci.yml
├─ package.json
├─ package-lock.json
└─ README.md
```

### Architectural boundaries
- `apps/web` must consume backend only through typed API contracts (DTOs).
- `apps/api` owns persistence + business rules.
- Shared types live in `packages/types`; do not duplicate across apps.
- UI components should be presentational when possible; business logic in hooks/services.

---

## 3) Tech Standards

### TypeScript
- `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`.
- ESM consistency across packages; avoid CommonJS/ESM mixing.

### Lint/Format
- ESLint + Prettier enforced in CI.
- No dead code, no unused exports, no unresolved imports.

### Tailwind/PostCSS
- Keep Tailwind config explicit and workspace-safe.
- PostCSS config must work in ESM mode.

### Runtime and dependency policy
- Pin known-good versions.
- Lockfile committed.
- npm scripts must be workspace-aware and reproducible.

---

## 4) Domain Model + Database Schema (Drizzle)

Implement tables and relations with migrations.

### Entities
1. **users**
   - `id` (uuid pk)
   - `email` (unique, nullable if guest flow enabled)
   - `display_name` (varchar, required)
   - `created_at`, `updated_at`

2. **rooms**
   - `id` (uuid pk)
   - `code` (unique short join code)
   - `name` (varchar)
   - `host_user_id` (fk users.id)
   - `status` (`active | archived`)
   - `created_at`, `updated_at`

3. **room_members**
   - `room_id` (fk rooms.id)
   - `user_id` (fk users.id)
   - `role` (`host | member`)
   - `joined_at`
   - composite PK (`room_id`, `user_id`)

4. **sessions**
   - `id` (uuid pk)
   - `room_id` (fk rooms.id)
   - `state` (jsonb; validated shape)
   - `version` (int for optimistic concurrency)
   - `created_at`, `updated_at`

5. **events**
   - `id` (bigserial pk)
   - `room_id` (fk rooms.id)
   - `actor_user_id` (fk users.id, nullable)
   - `event_type` (varchar)
   - `payload` (jsonb)
   - `created_at`

### Indexes
- `rooms(code)` unique index.
- `events(room_id, created_at desc)`.
- `sessions(room_id)` unique (one active session per room).

### Rules
- Enforce FK integrity.
- Use transactions for multi-step room/session writes.
- Validate json payloads with zod before persistence.

---

## 5) API Contract (Express + TypeScript)

Prefix all routes with `/api/v1`.

### Health
- `GET /health`
  - `200 { status: "ok", timestamp, version }`

### Auth (minimal bootstrap)
- `POST /auth/guest`
  - Request: `{ displayName: string }`
  - Response: `{ token, user }`

### Rooms
- `POST /rooms`
  - Request: `{ name: string }`
  - Response: `{ room, session }`

- `POST /rooms/:roomId/join`
  - Request: `{}`
  - Response: `{ room, member, session }`

- `GET /rooms/:roomId`
  - Response: `{ room, members, session }`

### Session state
- `PATCH /rooms/:roomId/session`
  - Request: `{ version: number, patch: SessionPatchDto }`
  - Response: `{ session }`
  - `409` on version conflict.

### Events
- `GET /rooms/:roomId/events?cursor=<id>&limit=50`
  - Response: `{ items, nextCursor }`

### Error model
Use consistent envelope:

```jsonc
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human readable message",
    "details": {}
  }
}
```

### Security and reliability middleware
- helmet
- cors (env-configured origin)
- rate limiting on auth/join mutation endpoints
- request id + structured logs
- centralized error handler (typed)

---

## 6) Frontend Screens and UX Flows (React)

### Screen A: Landing
- App intro + create room CTA + join room CTA.
- Guest name capture if unauthenticated.

### Screen B: Create Room
- Form: room name.
- On success, navigate to `/room/:roomId`.

### Screen C: Join Room
- Form: room code.
- On success, navigate to room.

### Screen D: Room Dashboard
- Header: room name/code, member list, connection status.
- Main panels:
  - Session state viewer/editor (safe constrained controls)
  - Event timeline
  - Host controls (if role = host)

### Screen E: Error/Empty States
- Not found room
- Unauthorized/expired session
- Offline/retry UI

### UX requirements
- Optimistic UI for session patch with rollback on 409.
- Toast notifications for mutation results.
- Skeleton loaders where fetch latency exists.
- Accessible form labels and keyboard navigation.

---

## 7) Shared Types and Schemas

Create a shared contract package (`packages/types`) exporting:
- Domain DTOs (`UserDto`, `RoomDto`, `SessionDto`, `EventDto`)
- Input DTOs (`CreateRoomInput`, `PatchSessionInput`, etc.)
- Zod schemas for runtime validation + inferred TS types.

Rule: API handlers validate request with shared schemas before service logic.

---

## 8) Agent Role System (for parallel coding agents)

Use these roles when splitting work:

1. **Architect Agent**
   - Defines folder structure, boundaries, and technical decisions.
   - Produces ADR notes and dependency matrix.

2. **API Agent**
   - Implements Express routes, services, middleware, error envelope, and auth bootstrap.
   - Adds integration tests.

3. **Data Agent**
   - Owns Drizzle schema, migrations, and seed strategy.
   - Verifies migration up/down consistency.

4. **Web Agent**
   - Implements React screens, client state, API hooks, and Tailwind styling.
   - Adds component/integration tests.

5. **Quality Agent**
   - Enforces lint, strict TS, test strategy, and CI flow.
   - Adds guardrails for deterministic installs.

6. **Release Agent**
   - Prepares changelog, versioning notes, env matrix, deployment checklist.

### Coordination protocol
- Each agent opens with: scope, assumptions, deliverables.
- No agent merges without passing local gates.
- Shared contracts are merged first, then consumers rebase.

---

## 9) Milestones and Deliverables

### Milestone 1 — Foundation
- Workspace scripts, strict tsconfig, lint/prettier, base CI.
- Deliverable: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` all green.

### Milestone 2 — Data + API MVP
- Drizzle schema + migrations.
- Core endpoints: health, guest auth, create/join/get room.
- Deliverable: integration tests for happy path + validation failures.

### Milestone 3 — Web MVP
- Landing/create/join/room screens wired to API.
- Error states and loading UX.
- Deliverable: e2e smoke path from landing → room.

### Milestone 4 — Realtime + Concurrency
- Session patch semantics + version conflict handling.
- Event timeline updates.
- Deliverable: tests proving optimistic update rollback on 409.

### Milestone 5 — Hardening + Release
- Security middleware, performance checks, docs, and CI hardening.
- Deliverable: production readiness checklist complete.

---

## 10) CI/CD Requirements (GitHub Actions)

CI must fail fast and include:
1. Setup Node pinned version.
2. `npm ci` at root.
3. Lint all workspaces.
4. Typecheck all workspaces.
5. Test all workspaces.
6. Build all workspaces.
7. Optional artifact upload for build outputs.

Branch protection expects green CI before merge.

---

## 11) Quality Gates (Definition of Done)

A task is complete only when all are true:
- [ ] Strict TypeScript passes.
- [ ] ESLint + Prettier pass.
- [ ] Unit/integration tests added and passing.
- [ ] Build passes for web + api.
- [ ] API schema/docs updated.
- [ ] Migration added for schema changes.
- [ ] PR includes rationale, risks, and rollback notes.

---

## 12) Acceptance Criteria (Feature-Level)

### Room lifecycle
- User can create room, receive valid room id/code, and host role.
- Second user can join via code and appear in members list.

### Session consistency
- Session loads with version field.
- Patch with stale version returns 409 + no state corruption.

### Reliability
- Invalid requests return typed validation errors.
- Server error returns consistent error envelope.

### Frontend behavior
- All listed screens render and route correctly.
- API failures show user-readable recovery actions.

### Delivery quality
- CI workflow enforces lint/typecheck/test/build on PR.
- Zero broken builds on default branch.

---

## 13) Implementation Sequence (Execution Playbook)

1. Scaffold workspace + shared configs.
2. Implement shared types/schemas.
3. Build DB schema + migrations.
4. Build API services/routes + tests.
5. Build web screens/hooks + tests.
6. Wire realtime/session conflict handling.
7. Harden security/logging/error handling.
8. Final CI and docs pass.

---

## 14) PR and Commit Standards

### Commit format
- `feat(web): add room join flow`
- `fix(api): normalize validation error envelope`
- `chore(ci): enforce fail-fast matrix`

### PR template requirements
- Summary of problem and solution.
- Scope and non-scope.
- Test evidence (commands + outcomes).
- Risk assessment + rollback plan.
- Screenshots for UI-visible changes.

---

## 15) Output Formatting Rules for All Agents

When responding to maintainers:
1. Start with **one sentence summary** of the fix/feature.
2. Provide exact copy-paste blocks for:
   - shell commands in `bash` fences
   - JSON configs in `jsonc` fences
   - YAML workflows in `yaml` fences
   - TS/TSX in `ts`/`tsx` fences
3. For debugging, show **minimal unified diff** patches.
4. Ask clarification only when absolutely necessary.
5. End with a brief **Next steps** checklist.

---

## 16) Canonical Agent Prompt (Copy/Paste)

Use this as the runnable task prompt for coding agents:

> Build TheCueRoom in this monorepo using Vite/React frontend and Node/Express+Drizzle backend in strict TypeScript. Follow the milestone plan in order, keep changes minimal and reversible, enforce deterministic npm workspace tooling, and do not merge any step unless lint/typecheck/test/build are all green. Implement the specified screens, API routes, DB schema, shared zod contracts, structured error model, optimistic concurrency on session patch, and CI fail-fast workflow. For every milestone, provide code, tests, and acceptance evidence. Use accessible UI patterns, secure middleware defaults, and production-safe error handling. Return all outputs as copy-paste-ready code blocks with a one-sentence summary first and a short Next steps checklist last.

