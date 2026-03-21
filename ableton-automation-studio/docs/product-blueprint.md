# Ableton Automation Intelligence + Manual Reference Studio

## 1) Final Product Decision
**Decision: Hybrid web + local bridge service.** Browser-only is weak for direct `.als` parsing at scale, local file-system privacy, and future Max for Live hooks. The local bridge handles secure local parsing and optional offline analysis; web app focuses on UX and collaboration.

## 2) System Architecture
- `apps/web`: React UI for timeline, lanes, suggestion workflows.
- `apps/bridge`: Local Node service with file access + parser orchestration.
- `apps/api`: Optional cloud orchestration for AI enhancement and shared projects.
- `packages/parser`: Ableton `.als` parser (gzip+xml resilient pathing).
- `packages/music-analysis`: sections, energy, transition + density scoring.
- `packages/rule-engine`: techno rules + deterministic checks.
- `packages/automation-engine`: confidence-scored suggestion generation.
- `packages/manual-instruction-engine`: exact Ableton recreation steps.
- `packages/shared-types`: strict domain model.

Data flow: `.als` -> bridge -> parser -> analysis -> suggestions -> manual steps -> web render.

Privacy boundary: local mode keeps project XML, waveform metadata, and arrangement internals on device. Cloud mode sends only normalized feature summaries and optional anonymized snippets.

Deployment: static web (Vercel/Netlify), API in container (Fly/Render/K8s), bridge as signed local binary.

## 3) Tech Stack
- Frontend: React + Vite + TypeScript + Zustand + TanStack Query.
- API: Node 20 + Express + zod + pino.
- Parser: TypeScript + `fast-xml-parser` + `zlib`.
- AI: optional LLM tool call constrained by JSON schema.
- Rule engine: deterministic TS rules.
- Storage: SQLite local (bridge), Postgres cloud.
- Auth: optional Clerk/Auth.js for cloud features only.
- Observability: OpenTelemetry + pino + Grafana Loki.
- Testing: Vitest + Playwright + supertest.

## 4) Repository Structure
See repository tree in this folder (`apps/*`, `packages/*`, `docs/*`).

## 5) Domain Model
Implemented in `packages/shared-types/src/domain.ts`.

## 6) ALS Parser Implementation
`.als` files are commonly gzip-compressed XML. Parser flow:
1. detect gzip magic bytes
2. decompress safely
3. parse XML tolerant to version differences
4. normalize tracks/devices/automation into stable domain model

Resilience strategy: multi-path extraction helpers (`MainTrack`, `AudioTrack`, `MidiTrack`, fallback array scanning) and unknown device placeholders.

## 7) Music Analysis Engine
Implemented scoring for section segmentation, energy envelope, automation density, transition markers, and weak zones.

## 8) Automation Suggestion Engine
Rules implemented for filter sweep, reverb send ramp, kick mute pre-drop, utility gain/width evolution, return movement, and saturation energy support.

## 9) Manual Instruction Engine
Generates operator-ready Ableton instructions with bars, values, curve guidance, and producer notes.

## 10) Frontend UI
Componentized layout:
- file import
- project summary
- arrangement timeline
- lane viewer
- suggestion list/detail drawer
- manual steps panel

## 11) API Contracts
- `POST /v1/projects/analyze` accepts parsed project or ALS bytes via bridge.
- `GET /v1/analysis/:id` returns analysis and suggestions.

## 12) Local Bridge
Bridge exposes localhost endpoints:
- `/bridge/import-als`
- `/bridge/analyze-local`
No file leaves machine in local mode.

## 13) AI Integration
AI only enriches reasoning text and novelty ranking; rules remain gatekeeper. Device/parameter outputs validated against parsed project graph.

## 14) Test Strategy
- parser fixtures + snapshots
- analysis unit tests
- suggestion rules tests
- API integration tests
- privacy tests for local-only mode (no external calls)

## 15) Implementation Roadmap
- **Phase 1 (4-6 weeks):** parser, analysis, deterministic suggestions, manual steps, basic UI.
- **Phase 2 (6-8 weeks):** bridge packaging, richer timeline lanes, acceptance workflow.
- **Phase 3 (6-10 weeks):** AI assist, collaboration, telemetry, release hardening.

## 16) Production Risks + Mitigation
- `.als` schema drift -> versioned parser adapters + fixture corpus.
- False section detection -> override UI + human-in-the-loop edits.
- Hallucinated AI -> strict schema validator + rule post-check.
- Privacy concerns -> local-first default + explicit cloud opt-in.

## 17) Actual Starter Code
Added in `apps/*` and `packages/*` with compile-ready TS modules.

## 18) First Working Iteration
This repo now contains the executable skeleton for parser -> analysis -> suggestion -> manual instruction pipeline with API and bridge entrypoints.

## Implementation status update (2026-03-21)
- API `POST /v1/projects/analyze` now validates full `AbletonProject` structure (arrangement, tracks, clips, devices, automation) with strict numeric and enum constraints.
- Bridge upload endpoints now reject missing/non-`.als` uploads and return structured 4xx errors.
- Parser now handles malformed/missing XML values with typed fallback coercion and infers `totalBars` from parsed clip extents.
- Web client includes a complete JSON analysis path with loading/error feedback and suggestion detail rendering.
- Automated tests cover parser fallback behavior and backend purchase input validation.
