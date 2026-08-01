# Architectural Decisions Log

*Record of major technical decisions, options considered, and rationale.*
Append-only, newest at the bottom. One entry per decision that would otherwise be re-litigated.

---

## Session: Context & Handoff Optimization (2026-07-31)

### 1. Dedicated `PROJECT_CONTEXT.md` for LLMs
- **Decision:** Use a custom Python script to generate the repository directory tree into `PROJECT_CONTEXT.md` rather than relying on native tree commands or letting LLMs wander.
- **Rationale:** The `backend/.agents`, `.claude`, and `.windsurf` directories contained hundreds of Markdown reference files that polluted context windows and native `tree` command outputs. Excluding these (along with `node_modules` and compiled TS outputs) ensures a high signal-to-noise ratio for agent handoffs.
- **Rejected:** Using `.gitignore` for context filtering (doesn't omit IDE config plugins), or running shell scripts on demand (slower context loading).
- **Superseded in part by D-005** — the *tree itself* turned out to be low value (regenerable with one glob, and it drifts). The exclusion insight remains correct and now applies to what agents are told to read.

### 2. CLAUDE.md Constraints
- **Decision:** Restrict `CLAUDE.md` to under 200 lines, strictly formatted with bullets and `file:line` syntax.
- **Rationale:** Prose and quoted code blocks in root instructional files cause token bloat and drift over time. `file:line` references force agents to read the live source of truth.

### 3. Frontend Admin `localStorage` Mocking
- **Decision:** Admin modules rely heavily on a `localStorage` mocked `GenericCrudUI` temporarily.
- **Rationale:** Allows complete unblocking of frontend development and UX iteration while the backend scheduling engine algorithm and JWT authentication layers are finalized.

### 4. Greedy Timetable Conflict Tracking
- **Decision:** The algorithm (in `SchedulingEngine.ts`) surfaces unresolvable timetable blocks as `MISSING_LECTURE` conflicts rather than utilizing backtracking or strict Constraint Satisfaction Programming (CSP).
- **Rationale:** Avoids infinite loops or catastrophic failure during schedule generation. It empowers admin users to manually resolve conflicts using the UI instead of blocking entirely on edge cases.
- **⚠️ Correction (2026-08-01):** an earlier version of this entry said conflicts are *recorded into the DB*. They are not. `saveToDatabase()` writes only `lectureSchedule`; conflicts are returned in the HTTP response and then discarded. They also *cannot* be persisted as designed — `TimetableConflict.scheduleId` is a required FK (`schema.prisma:336`) and a `MISSING_LECTURE` conflict has no schedule row. This blocks the AI repair layer and is tracked as a blocking bug in `CLAUDE.md`.
- **Revisited by D-002 / D-006:** the no-backtracking choice is correct as a *starting point* but produces avoidable conflicts. Solver upgrades are planned rather than a jump to full CSP.

---

## D-005 — Handover docs over directory trees
*2026-08-01*

**Decided:** `CLAUDE.md` (auto-loaded by Claude Code, portable to any LLM) plus this log are the
handover surface. Stop maintaining `PROJECT_CONTEXT.md`'s directory tree.

**Why:** Token cost in an LLM session is dominated by (a) re-reading source and (b) re-deriving
conclusions. Only (b) is fixable by a document — to write correct code an agent must read the
current file, not a description of it. Content learnable by reading one file, or regenerable with
one glob, is *negative* value: it costs tokens and goes stale silently.

**Rule applied:** include decisions + rationale, analysis-derived bugs, constraints invisible in
code, and status. Exclude directory trees, code snippets, per-file descriptions.

**Lesson:** the first `CLAUDE.md` draft contained two claims false against the code — that conflicts
are persisted to the DB, and that `npm start` / `npx nodemon` work (no scripts exist). Both were
corrected. **A context file that drifts is worse than none** — it propagates errors into every
future session. Verify claims against code before writing them here.

---

## D-006 — The LLM does not generate the timetable
*2026-08-01*

**Decided:** A deterministic solver owns all lecture placement. The LLM is confined to intake,
diagnosis, repair proposals, conversational edits, and explanation. It never writes to
`LectureSchedule`.

**Why:** Timetabling is a constraint satisfaction problem — ~500–1000 placements that must
*simultaneously* satisfy no-double-booking across faculty, rooms, and divisions, plus room-type
matching, lab continuity, and workload caps. Autoregressive generation has no mechanism to enforce
a global invariant across that many interdependent cells. The failure mode is not an error — it's a
timetable that looks correct and contains silent double-bookings.

**Rejected — "have the LLM output the grid directly":** the intuitive reading of "AI-native", and it
does not work. Not a prompt-quality or model-size problem; a frontier model fails at it too, a small
model fails badly.

**Rejected — "LLM generates, code validates, LLM retries":** superficially safer, but the model has
no systematic way to repair a global conflict, so it thrashes. No convergence guarantee, unbounded
cost.

**Instead:** the LLM proposes *relaxations* (raise a cap, reassign a subject, add a slot) as
whitelisted, bounded tool calls. Each is applied to an in-memory copy, re-run through the solver,
and surfaced only if verified. Every number the admin sees comes from the solver; the LLM wrote the
prose and chose what to try.

**Consequence worth keeping:** generation makes no API calls at all — instant, offline, free, immune
to rate limits. Only intake/repair/explanation touch a model, and those are human-paced.

Full design: `AI_INTEGRATION_PLAN.md`.

---

## D-007 — Provider: OpenRouter + DeepSeek v4-flash
*2026-08-01*

**Decided:** `deepseek/deepseek-v4-flash` via OpenRouter, behind a single swappable adapter.

**Why:** Verified against OpenRouter's live catalogue — simultaneously the cheapest DeepSeek model,
the largest context (1M), and fully tool-capable. No tradeoff to weigh. A live probe against a
realistic L2 repair tool schema returned a valid, schema-conformant tool call on the first attempt
for $0.000138.

**Corrected assumption — there is no free DeepSeek tier.** All 12 DeepSeek models on OpenRouter are
paid; no `:free` variants exist. The account needs credits or calls return 402. The original plan
assumed a free tier.

**Why that didn't matter:** at $0.14/$0.28 per M tokens, a full semester generation including a
5-round repair loop costs **under 2 cents**. A college runs one or two per semester. Optimising the
architecture around free-tier limits would have traded reliability for fractions of a cent.

**Avoided:** `deepseek/deepseek-r1-distill-llama-70b` reports `tools=false`,
`structured_outputs=false`, 8K context. Selecting it by name recognition would have silently broken
L2 and L3 — and the failure would have looked like bad prompting rather than a missing capability.

**Escalation:** `deepseek/deepseek-v4-pro` (~3× cost, still cents) configured for L2 if flash proves
weak at multi-step constraint reasoning.

**Kept reversible:** all LLM calls go through `backend/src/services/ai/provider.ts`; provider, model,
base URL, and key are env config. OpenRouter is OpenAI-compatible, so the same adapter covers
OpenAI, a local Ollama, or a direct vendor API. Switching is an env var, not a refactor.

---

## D-008 — Weekly template, not dated rows
*2026-08-01* — decided, not yet implemented

**Decided:** The solver produces one canonical week per semester. Dates are projected at render
time, minus `Holiday` rows.

**Why:** A semester is ~90 teaching days. Storing ~1000 weekly placements per day is ~18,000 rows
for something that repeats. It also makes "move ML to Thursday" a one-row edit instead of a 15-row
cascade.

**Rejected — dated rows per session:** what the code does today (`SchedulingEngine.ts:77` stamps
`new Date()` on every lecture). Storage blows up and every conversational edit becomes a bulk update.

---

## D-009 — Supabase connection strings
*2026-07-31, revisited 2026-08-01*

**Decided:** PostgreSQL on Supabase. Prisma configured with two URLs — `DATABASE_URL` for app
queries, `DIRECT_URL` for migrations (`backend/prisma.config.ts:12-13`).

**Why two:** pgbouncer connection pooling breaks Prisma migrations, so migrations need a direct
connection while runtime queries benefit from pooling.

**Open:** both currently point at the **direct** connection (port 5432). Production should switch
`DATABASE_URL` to the pooled endpoint (6543, `?pgbouncer=true`); `DIRECT_URL` must stay on 5432.
Not done — needs the project's pooler region from the Supabase dashboard. Fine for solo dev.

**Note:** `schema.prisma` deliberately has no `url` in its datasource block — Prisma 7 supplies it
from `prisma.config.ts`. Don't "fix" this by adding `env("DATABASE_URL")`.

---

## D-010 — Phase 0: solver correctness
*2026-08-01*

**Decided:** Fix the blocking solver defects before building any more AI, and encode the key
invariant in the database rather than in engine logic.

**Schema changes** (applied to Supabase via `prisma db push`, with explicit user consent; all
tables were empty — 0 rows — so nothing was lost):

- `FacultySubject.divisionId` added, with `@@unique([subjectId, divisionId])` replacing
  `@@unique([facultyId, subjectId])`.
- `TimetableConflict.scheduleId` made nullable; added `metadata Json?` and `academicYearId`.
- `ConflictType` gained `MISSING_LECTURE`, `NO_FACULTY_ASSIGNED`, `NO_SUITABLE_ROOM`.

**Why the unique constraint matters more than the engine fix.** The bug was that
`.find(fa => fa.subjectId === subject.id)` returned the first faculty teaching a subject
*anywhere*, so two divisions collapsed onto one professor. Indexing by `subjectId::divisionId`
fixes the lookup, but `@@unique([subjectId, divisionId])` makes "one teacher per subject per
division" a database invariant — the engine can no longer be made wrong by bad data.

**Also fixed:** duration-aware workload (a 2-slot lab now advances the daily tally by 2, not 1);
`maxWeeklyLectures` enforced for the first time; conflicts persisted with structured `metadata`;
`saveToDatabase()` clears the year's rows before writing.

**Discovered mid-fix:** `ConflictType` had no `MISSING_LECTURE` member, though the engine emitted
exactly that string. Even with a nullable FK the insert would have failed on the enum. Not in the
original bug list — found only by reading the enum while making the FK change.

**Verified** on `npm run seed` (two divisions, DBMS taught by a different professor in each):
22 lectures scheduled, 2 distinct faculty across divisions, 0 daily/weekly cap violations,
0 faculty/room/division double-bookings, 1 `NO_FACULTY_ASSIGNED` conflict persisted with usable
metadata, and 3 consecutive generations leaving 22 rows rather than 66.

**Deliberately not fixed** (Phase 1/2, per `AI_INTEGRATION_PLAN.md` §8): `FacultyAvailability`
still unread, `baseDate` still `new Date()`, room capacity still ignored, biased shuffle, no
backtracking. Scope was held to what blocks the AI layer.

**Note:** `prisma generate` does not refresh a running dev server's in-memory client — the first
generation attempt failed with `Unknown argument 'academicYearId'` until the process was restarted.

---

## D-011 — The verification loop (L2 becomes real)
*2026-08-01*

**Decided:** Split the solver into `load -> pure solve -> persist`, and verify every AI proposal
by re-running the solver against an in-memory clone with the proposal applied.

**Why the split was mandatory.** `SchedulingEngine` read Prisma directly inside its scheduling
logic, so there was no way to ask "what would happen if we raised Dr. Iyer's cap?" without
mutating real data. Purity is not stylistic here — it is the enabling condition for verification.
`solve(dataset, seed)` now takes plain data and returns a result; `loadDataset()` is the only
Prisma boundary.

**Determinism became a requirement, not a nicety.** The old ordering was
`sort(() => Math.random() - 0.5)` — biased *and* unseeded — so the same input produced different
output run to run. "This proposal fixes it" would have been unreproducible. Replaced with a
seeded Fisher-Yates (mulberry32). Longest sessions are now placed first, since a 2-slot lab needs
a contiguous pair that is hard to find once the grid is fragmented.

**`ConstraintChecker` extracted** so the solver, the verification loop, and (later) L3
conversational edits validate against one definition of "legal". Two copies would drift, and an
edit the solver would have rejected is exactly the bug class this prevents.

**Verification statuses** replace the old binary: `VERIFIED_CLEAN` (0 conflicts),
`VERIFIED_PARTIAL` (fewer than baseline), `VERIFIED_NO_EFFECT` (unchanged or worse),
`INAPPLICABLE` (bad IDs or a no-op), `ADVISORY` (needs real infrastructure), `NOT_VERIFIED` (no
dataset — sample mode). Proposals are sorted best-first.

**`applyProposal` rejects no-ops deliberately.** The model has produced "reassign this subject to
the faculty member who already teaches it". Applying that yields an unchanged dataset which then
"verifies" identically to the baseline — a false positive. It now returns `INAPPLICABLE` instead.
Likewise `clear_faculty_block` reports honestly that `FacultyAvailability` is not yet read by the
solver, so it cannot change any outcome.

**End-to-end proof.** With `npm run seed:tight` (Dr. Iyer capped at 10 weekly / 3 daily, given
12 slots of work): generation left 2 `MISSING_LECTURE` conflicts. The model diagnosed a
distribution problem and proposed two reassignments to Prof. Sharma, both `VERIFIED_CLEAN` with
`conflictsAfter: 0`. Applying one **for real** to the database and regenerating produced exactly
0 conflicts and 24 scheduled lectures — the in-memory prediction matched reality.

**Short-circuit:** when the solver reports 0 conflicts the endpoint returns immediately without
calling the model at all. No point paying for a diagnosis of nothing.

**Still not built:** writing an approved proposal back to the database. Verification says a fix
works; applying it is still manual.

---

## Open questions

Unresolved; each changes downstream design.

1. **Lab batch splitting.** `LabBatch` exists in the schema but the engine ignores it. A practical
   for a 70-student division typically splits into two 35-student batches for a 40-seat lab. This
   roughly doubles practical demand and materially changes whether a timetable is feasible at all.
   Decide before solver tuning is meaningful.
2. **Electives.** `ElectiveGroup` exists; the engine treats electives as ordinary subjects.
   Cross-division elective blocks (all divisions free simultaneously) are a distinct constraint class.
3. **Generation scope.** The generate route takes `academicYearId`, but subjects hang off `Semester`.
   Should generation be per-semester instead?
4. **Soft constraints.** `FacultyAvailability.isPreferred` implies preference-weighted optimisation,
   not just hard filtering. Needs an objective function (minimise gaps, respect preferences, balance
   daily load) once hard constraints are reliably satisfied.
