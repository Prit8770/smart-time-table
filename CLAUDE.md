# Smart Time-Table Management System

AI-assisted timetable generation for colleges. Admin enters rooms/faculty/subjects/timings;
system generates a semester timetable. Three role views: Admin, Faculty, Student.

## Stack & Environment

- **Frontend**: React 19.2, Vite 8.2, TailwindCSS 4.3, react-router 7, axios, oxlint
- **Backend**: Node 24, Express 5.2, Prisma 7.9, TypeScript 7, tsx, zod 4
- **DB**: PostgreSQL via Supabase
- **AI**: OpenRouter (OpenAI-compatible) + DeepSeek — see AI section
- **Dev OS**: Windows. PowerShell 5.1 (no `&&` chaining) and Git Bash both available.

### Environment gotchas

- **`ts-node` does not work here — use `tsx`.** ts-node 10.9.2 crashes against TypeScript 7
  (`TypeError: Cannot read properties of undefined (reading 'fileExists')`) because TS7 changed
  the compiler API. `tsx` strips types via esbuild and is version-independent. `ts-node` is still
  in devDependencies but nothing should use it.
- **Prisma 7 requires a driver adapter.** `new PrismaClient()` with no options throws
  `PrismaClientInitializationError`. Import the shared singleton from `src/lib/prisma.ts` — never
  instantiate `PrismaClient` anywhere else, so there is one pool and one adapter config.

- `backend/.env` is gitignored and has never been committed. Holds `DATABASE_URL`, `DIRECT_URL`,
  `JWT_SECRET`, `AI_*`. Never move secrets into tracked files.
- Supabase needs **two** URLs: `DATABASE_URL` (app queries) and `DIRECT_URL` (migrations), wired
  in `backend/prisma.config.ts:12-13`. Both currently point at the **direct** connection (5432).
  Production should switch `DATABASE_URL` to the pooled endpoint (6543, `?pgbouncer=true`);
  `DIRECT_URL` must stay on 5432.
- `schema.prisma` has **no `url` in the datasource block** — it comes from `prisma.config.ts`.
  That's the Prisma 7 style. Don't "fix" it by adding `env("DATABASE_URL")`.

## Architecture: the one load-bearing decision

**The LLM must never assign lectures to slots.** Timetabling is a constraint satisfaction problem
(~500–1000 interdependent placements). Autoregressive generation cannot hold a global
no-double-booking invariant across that many cells — it emits plausible-looking timetables with
silent conflicts. Not fixable with better prompting or a bigger model.

AI wraps a deterministic solver on both sides:

| Layer | Job | LLM? |
|---|---|---|
| L0 Intake | Messy text → structured master data | Yes |
| L1 Solver | All lecture placement | **No — ever** |
| L2 Diagnose & Repair | Explain conflicts, propose fixes as tool calls | Yes |
| L3 Conversational edits | "move ML to Thursday" → validated intent | Yes |
| L4 Explanations | Per-role narrative summaries | Yes |

**Invariant:** every LLM output is a *proposal*. It is applied to an in-memory copy, re-run through
the solver, and persisted only if the solver confirms zero conflicts. The LLM never writes to
`LectureSchedule` directly.

Consequence: generation itself makes no API calls — instant, offline, free, rate-limit-proof.

Full design: `AI_INTEGRATION_PLAN.md`. Decision history: `DECISIONS.md`.

## AI configuration

- OpenRouter, OpenAI-compatible. Config in `backend/.env` under `AI_*`.
- Model: `deepseek/deepseek-v4-flash` — 1M ctx, tools + structured outputs, $0.14/$0.28 per M.
- L2 escalation: `deepseek/deepseek-v4-pro`.
- **No free DeepSeek tier exists on OpenRouter.** All variants paid; account needs credits or
  calls return 402.
- **Never use `deepseek/deepseek-r1-distill-llama-70b`** — `tools=false`,
  `structured_outputs=false`, 8K ctx. Would silently break L2/L3.
- All LLM calls go through one adapter: `backend/src/services/ai/provider.ts`. Nothing else
  should call an LLM endpoint directly.

### Reasoning-model gotchas (learned the hard way)

- **Reasoning tokens count toward `max_tokens`.** DeepSeek v4-flash spends 1000–1500 completion
  tokens reasoning *before* emitting any content or tool calls. A budget of 2000 truncated
  mid-reasoning and returned an empty result. Default is now 6000; L2 uses 8000.
- **Always check `finish_reason`.** `finish_reason: 'length'` with empty output looks identical
  to "the model had nothing to say". `provider.ts` now throws `AiError('TRUNCATED')` instead.
- **`tool_choice: 'required'` needs the `tools` array too.** Passing validation schemas alone
  means the request goes out with no tools, and the model answers in prose — silently yielding
  zero proposals. `completeWithTools` now throws if `opts.tools` is empty.
- **Ask for prose and tool calls in separate turns.** In one turn the model writes an explanation
  and considers the job done, emitting no tool calls. L2 is two-phase: explain, then propose with
  `tool_choice: 'required'`.
- OpenRouter returns an exact `usage.cost` — prefer it over the local price table
  (`usage.costIsExact` says which was used).

## Known bugs

### Fixed in Phase 0 (2026-08-01) — do not "re-fix"

Verified against a seeded DB; see `npm run seed` + the checks in DECISIONS.md D-010.

- ~~First-faculty-wins allocation~~ — `FacultySubject` now has `divisionId` with
  `@@unique([subjectId, divisionId])`, and the engine indexes by `subjectId::divisionId`.
- ~~Lab workload undercount~~ — workload increments once by full `duration`, outside the slot loop.
- ~~`maxWeeklyLectures` unenforced~~ — now checked alongside the daily cap.
- ~~Conflicts unpersistable~~ — `scheduleId` nullable, `metadata Json` + `academicYearId` added,
  `ConflictType` gained `MISSING_LECTURE` / `NO_FACULTY_ASSIGNED` / `NO_SUITABLE_ROOM`.
- ~~Re-run duplicated the timetable~~ — `saveToDatabase()` clears the year's rows first
  (3 consecutive runs → 22 rows, not 66).

### Still open — correctness

- `SchedulingEngine.ts` fetch block — `FacultyAvailability` is never queried. "Not available Friday
  afternoon" does nothing despite the model existing with `isAvailable`/`isPreferred`.
- `SchedulingEngine.ts` — `baseDate = new Date()` assigns today to every lecture;
  `Semester.startDate`/`endDate` unused. See weekly-template plan, `AI_INTEGRATION_PLAN.md` §3.1.
- `SchedulingEngine.ts` room selection ignores `capacity` vs division size. 120 students can land
  in a 40-seat room.
- `SchedulingEngine.ts:67` — `sort(() => Math.random() - 0.5)` is a biased shuffle. Use
  Fisher–Yates; random-restart depends on genuinely different orderings.
- `SchedulingEngine.ts` overall — single greedy pass, no backtracking. Lectures rejected in every
  slot are dropped as conflicts even when another ordering would place them.

### Frontend

- `GenericCrudUI.tsx:34` — IDs use `Date.now().toString()`. Collides, and mismatches backend UUIDs
  once APIs are wired.
- `GenericCrudUI.tsx:12` — localStorage key is `crud_${title}`; renaming a module orphans its data.

### Not yet modelled

- `LabBatch` exists but the engine ignores it. Splitting a 70-student division into two lab batches
  roughly doubles practical demand and changes feasibility. Decide before tuning the solver.
- `ElectiveGroup` exists; electives are treated as ordinary subjects. Cross-division elective
  blocks are a distinct constraint class.

## Conventions & invariants

- **All AI output is Zod-validated before use.** On failure: one repair round-trip, then fail to a
  manual path. Never trust unvalidated model output.
- **AI tool surfaces are whitelists with bounded args**, re-checked server-side. The model cannot
  express an arbitrary DB mutation.
- **One constraint checker.** Extract validation from `SchedulingEngine` into a reusable
  `ConstraintChecker` so "legal" has one definition shared by the solver and L3 edits.
- **Never interpolate DB text (faculty/subject names) into a system prompt** — prompt injection.
  Treat it as data.
- Admin list/data-entry views wrap `GenericCrudUI` for uniform search/filter/API integration.
- Keep `localStorage` keys specific — a past bug leaked state between modules (Faculty → Divisions).
- Schema changes go through Prisma (`npx prisma generate`, `npx prisma db push`).

## Current status

**Works**
- Backend runs: `npm run dev` (tsx watch). Health at `GET /api/health`.
- Supabase connected; all 22 tables present (schema already pushed).
- Frontend admin UI, dynamic routing, `GenericCrudUI` with localStorage persistence (backend not
  required for UI testing).
- Prisma schema: 18 models — academic structure, infra, scheduling, conflicts.
- `SchedulingEngine` runs end-to-end but has the defects above.
- **L2 Diagnose is live and verified end to end.** `POST /api/ai/diagnose` returns a correct
  root-cause analysis plus schema-validated repair proposals. On the sample scenario it correctly
  identifies a distribution problem (not a capacity shortfall) and reassigns to the one faculty
  member who is qualified, lab-eligible, and has headroom. ~$0.0006 per call.
- **Phase 0 complete.** Generation is correct and idempotent on seeded data: 0 double-bookings,
  0 cap violations, conflicts persisted with usable metadata.
- **L2 verification loop is real.** `POST /api/ai/diagnose {"academicYearId": "..."}` loads the
  live dataset, has the model propose fixes, applies each to an in-memory clone, re-runs the
  solver, and returns `VERIFIED_CLEAN` / `VERIFIED_PARTIAL` / `VERIFIED_NO_EFFECT` /
  `INAPPLICABLE` with a real `conflictsAfter` count. End-to-end check: a `VERIFIED_CLEAN`
  proposal predicting 0 conflicts was applied for real and produced exactly 0.
- Solver is now a **pure, deterministic function** (`services/scheduling/solver.ts`) — that is
  what makes verification possible. Seeded Fisher-Yates replaced the biased unseeded shuffle.
- `npm run seed` (solves cleanly) / `npm run seed:tight` (over-constrained, for testing repair).

**Not built**
- L0 Intake, L3 edits, L4 explanations.
- **Applying a proposal.** Verification says a fix works; nothing writes it back. There is no
  `POST /api/ai/apply-proposal` yet — the admin must make the change manually.
- Frontend is **not** wired to any backend API — still localStorage, no axios usage anywhere.
- Faculty/Student dashboards (auth pages exist; dashboards are stubs).
- Frontend is **not** wired to backend APIs — still localStorage.

**Next** — phase order from `AI_INTEGRATION_PLAN.md` §8:
0. Fix blocking solver bugs
1. Weekly-template schema, standalone conflicts, extract `ConstraintChecker`
2. Solver upgrades: most-constrained-first, random restart, min-conflicts
3. `provider.ts` + Zod schemas + L4 explanations (proves AI plumbing on a harmless layer)
4. L2 Diagnose & Repair — headline feature
5. L0 Intake
6. L3 edits + notifications
7. Faculty/Student dashboards, PDF/Excel export

## Commands

**Frontend** (verified)
```
cd frontend && npm run dev      # vite dev server
cd frontend && npm run build    # tsc -b && vite build
cd frontend && npm run lint     # oxlint
```

**Backend**
```
cd backend && npm run dev      # tsx watch src/index.ts  (do NOT use ts-node)
cd backend && npm run build    # tsc
cd backend && npm start        # node dist/index.js
npx tsc --noEmit               # typecheck without emitting
```

**Try the AI layer**
```
npm run seed:tight                                     # over-constrained data
curl -X POST http://localhost:5000/api/v1/generate/timetable \
  -H "Content-Type: application/json" -d '{"academicYearId":"<id from seed>"}'
curl -X POST http://localhost:5000/api/ai/diagnose \
  -H "Content-Type: application/json" -d '{"academicYearId":"<id>"}'
```
`{"academicYearId": ...}` is the **verified** path. `{}` runs `SAMPLE_BUNDLE`
unverified (and says so in `warning`). Add `"useReasoningModel": true` for the
escalation model.

### Code map (scheduling + AI)
```
services/scheduling/types.ts             Dataset, Lecture, SolveResult, cloneDataset
services/scheduling/ConstraintChecker.ts single definition of "legal placement"
services/scheduling/solver.ts            pure solve(dataset, seed) — NO db access
services/scheduling/dataset.ts           loadDataset() — the only Prisma boundary
services/SchedulingEngine.ts             thin load -> solve -> persist wrapper
services/ai/provider.ts                  only place an LLM is called
services/ai/schemas.ts                   Zod schemas = the tool whitelist
services/ai/bundle.ts                    dataset + solve result -> DiagnosticBundle
services/ai/applyProposal.ts             pure dataset transforms per repair tool
services/ai/DiagnosticService.ts         L2: propose -> apply -> re-solve -> verify
```

**Database**
```
cd backend && npx prisma generate
cd backend && npx prisma db push
cd backend && npx prisma studio
```

## Notes for AI assistants

- Prefer `file:line` references over pasting code — pasted code drifts.
- This file plus `DECISIONS.md` should answer "why is it like this". If you catch yourself
  re-deriving a decision, it belongs here — add it.
- Don't re-explore what this file covers. Ask before reading more than ~3 files.
- `PROJECT_CONTEXT.md` is mostly a directory tree, regenerable with one glob — don't spend tokens
  maintaining or reading it.
