# AI Integration Plan — Smart Time-Table Management System

**Status:** Design document. Nothing here is built yet.
**Scope:** How AI is integrated into timetable generation, conflict resolution, and the three role views.

---

## 1. The Core Decision (read this first)

The goal is: *"I put in rooms, teachers, subject allocations, student counts, and college timings — and AI produces the whole semester's timetable."*

That is exactly the right product goal. But it needs one architectural correction to actually work:

> **The LLM must not be the thing that assigns lectures to slots.**

Timetabling is a **Constraint Satisfaction Problem (CSP)**. For a realistic college — say 20 divisions × 6 subjects × 4 sessions/week — that is ~500–1000 placements, each of which must simultaneously satisfy: no faculty double-booking, no room double-booking, no division double-booking, room-type matching, lab continuity, and per-faculty workload caps.

An LLM asked to emit that grid directly will produce output that *looks* like a timetable and contains silent double-bookings. This is not a prompt-quality problem or a model-size problem — it is that autoregressive text generation has no mechanism to guarantee a global invariant across 1000 interdependent cells. A small free-tier model will be dramatically worse, but even a frontier model is the wrong tool for this specific job.

### What "AI-native" means here instead

AI wraps the solver on **both sides**. It never replaces it.

```
                   ┌──────────────────────────────────────────┐
                   │  L0  INTAKE                              │
   Admin types ───▶│  Messy natural language / pasted sheet   │
   or pastes       │  ────▶ validated structured master data  │  ← LLM
                   └────────────────────┬─────────────────────┘
                                        │
                                        ▼
                   ┌──────────────────────────────────────────┐
                   │  L1  SOLVER  (SchedulingEngine.ts)       │
                   │  Deterministic CSP. No LLM. Ever.        │  ← code
                   │  Returns: { schedule[], conflicts[] }    │
                   └────────────────────┬─────────────────────┘
                                        │
                    ┌───────────────────┴───────────────────┐
                    │                                       │
              conflicts = 0                          conflicts > 0
                    │                                       │
                    ▼                                       ▼
        ┌───────────────────────┐        ┌──────────────────────────────────┐
        │  L4  EXPLAIN          │        │  L2  DIAGNOSE & REPAIR           │
        │  Per-role summaries,  │        │  LLM reads conflicts, explains   │  ← LLM
        │  "why is my Tuesday   │◀───────│  in plain English, proposes      │
        │   empty?"             │        │  RELAXATIONS as tool calls.      │
        └───────────────────────┘        │  Each proposal is re-run through │
                    ▲                    │  L1 and verified before it is    │
                    │                    │  ever shown or saved.            │
        ┌───────────┴───────────┐        └──────────────────────────────────┘
        │  L3  CONVERSATIONAL   │
        │  EDITS                │  ← LLM emits intent, solver validates
        │  "move ML to Thursday"│
        └───────────────────────┘
```

**The invariant that makes this safe:**

> Every LLM output is a *proposal*. It is applied to an in-memory copy of the dataset, re-run through the deterministic solver, and only persisted if the solver confirms it is conflict-free. The LLM never writes to `LectureSchedule` directly.

This gives you the UX you want (type in facts, get a timetable, talk to it in English) with correctness guaranteed by code rather than by hoping the model behaves.

### A consequence worth noticing

Because L1 has no LLM in it, **timetable generation itself never calls an API.** It works offline, instantly, with zero cost and zero rate limits. The LLM is only involved in intake, explanation, and repair — all of which are low-volume and human-paced. This makes the free-tier concern in §6 much less binding than it first appears.

---

## 2. Prerequisite: the solver has to be correct first

AI sitting on top of a buggy solver produces confident explanations of wrong timetables. These are real defects in the current [SchedulingEngine.ts](backend/src/services/SchedulingEngine.ts) that must be fixed before L2 is worth building.

| # | Issue | Location | Why it matters |
|---|-------|----------|----------------|
| 1 | **One faculty per subject globally.** `facultyAllocations.find(fa => fa.subjectId === subject.id)` returns the *first* match. If Prof. A teaches DBMS to Div-A and Prof. B teaches DBMS to Div-B, both divisions get Prof. A. | [SchedulingEngine.ts:39](backend/src/services/SchedulingEngine.ts#L39) | Guarantees unsolvable conflicts at scale. `FacultySubject` needs a `divisionId`. |
| 2 | **Lab workload undercounted.** The daily-workload counter is set to `currentDaily + 1` inside the duration loop, using a value captured *before* the loop. A 2-slot lab increments the teacher's daily count by 1, not 2. | [SchedulingEngine.ts:147](backend/src/services/SchedulingEngine.ts#L147) | `maxDailyLectures` is silently exceeded. |
| 3 | **`FacultyAvailability` is never read.** The model exists with `isAvailable` / `isPreferred`, but the engine never queries it. | Engine fetch block, [L15–31](backend/src/services/SchedulingEngine.ts#L15-L31) | "Not available Friday afternoon" — a headline feature — does nothing. |
| 4 | **`maxWeeklyLectures` never enforced.** Only the daily cap is checked. | [L131–135](backend/src/services/SchedulingEngine.ts#L131-L135) | Weekly overload passes validation. |
| 5 | **Every lecture gets today's date.** `baseDate = new Date()` is assigned to all rows; `Semester.startDate` / `endDate` are unused. | [SchedulingEngine.ts:77](backend/src/services/SchedulingEngine.ts#L77) | You are producing a *weekly template* stored as if it were dated rows. Decide which one you want (see §3). |
| 6 | **Conflicts can't be persisted.** `TimetableConflict.scheduleId` is a required FK to `LectureSchedule`, but a `MISSING_LECTURE` conflict has no schedule row by definition. `saveToDatabase()` never writes conflicts at all. | [schema.prisma:336](backend/prisma/schema.prisma#L336), [SchedulingEngine.ts:182](backend/src/services/SchedulingEngine.ts#L182) | L2 has nothing to read. This blocks the entire AI repair layer. |
| 7 | **Re-running duplicates everything.** The comment says existing rows are deleted; the code doesn't do it. | [SchedulingEngine.ts:184](backend/src/services/SchedulingEngine.ts#L184) | Second generation doubles the timetable. |
| 8 | **Room capacity ignored.** `rooms.find(...)` matches on type and availability only, never `capacity` vs. division size. | [SchedulingEngine.ts:102](backend/src/services/SchedulingEngine.ts#L102) | 120 students assigned to a 40-seat room. Student count is an input you specifically want to use. |
| 9 | **Biased shuffle.** `sort(() => Math.random() - 0.5)` is not a uniform shuffle. | [SchedulingEngine.ts:67](backend/src/services/SchedulingEngine.ts#L67) | Use Fisher–Yates. Matters because §3 restarts depend on genuinely different orderings. |
| 10 | **Single greedy pass, no backtracking.** A lecture rejected in every slot is dropped and reported as a conflict, even when a different ordering would have placed it. | Whole `generateTimetable()` | Produces avoidable conflicts, which then flood L2 with noise. |

---

## 3. L1 — Making the solver strong enough

Two decisions, then one algorithm upgrade.

### 3.1 Weekly template, not dated rows

Generate **one canonical week** per semester, then expand to dates only when rendering (skipping `Holiday` rows). Concretely:

- Add `model WeeklySchedule` (or add `isTemplate: Boolean` + nullable `date` to `LectureSchedule`).
- The solver produces `(day, timeSlot, subject, faculty, room, division, labBatch?)` tuples — no date.
- Student/faculty views project the template across `Semester.startDate → endDate`, minus holidays.

Rationale: a semester is ~90 teaching days × 1000 weekly placements ≈ 18,000 rows for something that repeats. It also makes "swap ML to Thursday" a one-row edit instead of a 15-row cascade.

### 3.2 Make conflicts standalone

```prisma
model TimetableConflict {
  id             String          @id @default(uuid())
  academicYearId String
  academicYear   AcademicYear    @relation(fields: [academicYearId], references: [id])

  scheduleId     String?                                    // now nullable
  schedule       LectureSchedule? @relation(fields: [scheduleId], references: [id], onDelete: Cascade)

  type           ConflictType
  description    String
  severity       ConflictSeverity @default(BLOCKING)
  metadata       Json                                       // subjectId, divisionId, facultyId, attempted slots
  resolved       Boolean          @default(false)
  createdAt      DateTime         @default(now())
}
```

`metadata: Json` is what L2 reads. Without it the LLM only sees a prose string and can't propose a targeted fix.

### 3.3 Algorithm: greedy → constrained + repair

Keep it deterministic; three upgrades, in order of value:

1. **Most-Constrained-First ordering.** Instead of shuffling, sort the lecture queue by how few valid `(day, slot, room)` placements each lecture has. Labs (needing consecutive slots + a lab room) and heavily-loaded faculty get placed first, when the grid is empty. This alone typically eliminates the majority of avoidable `MISSING_LECTURE` conflicts.

2. **Random-restart.** Wrap generation in a loop: run N times (N = 20–50; each run is milliseconds) with different tie-break seeds, keep the run with the fewest conflicts. Cheap, and it turns "unsolvable" into "solvable" surprisingly often.

3. **Min-conflicts local search.** For whatever remains unplaced, pick a conflicted lecture, move it to the slot that minimises total violations, and iterate a few thousand times. This is the classic local-search approach to timetabling and is ~150 lines of code.

Only what survives all three reaches L2. That keeps the LLM's job small and its input high-signal.

**Escalation path:** if the constraint set grows (electives across divisions, `LabBatch` splitting, multi-campus travel time), move to a real CP-SAT solver. In Node the practical options are calling Google OR-Tools via a small Python sidecar service, or a JS CSP library. Do not attempt this until 1–3 above are exhausted — they usually suffice at a single-college scale.

---

## 4. The AI layers in detail

All four share one provider adapter (§6.3) and one hard rule: **schema-validated output, or the call is retried and then failed — never trusted.**

### L0 — Intake: unstructured → master data

**Purpose:** deliver the "I just type in what we have" experience without 15 CRUD forms.

**Input:** free text, or a pasted spreadsheet/CSV blob.

> "We're CSE dept, 3rd sem. Two divisions A and B, 68 and 72 students. College runs 9:00 to 16:30, one hour lunch at 13:00, 55-min periods. We have 6 classrooms (capacity 80) and 2 labs (capacity 40). Subjects: DBMS 3L+2P, OS 4L, CN 3L+2P, SE 3L, Maths-III 4L. Prof. Sharma takes DBMS for A, Prof. Iyer takes DBMS for B and OS for both..."

**Output:** a JSON document mirroring the Prisma models, wrapped so nothing is applied blindly:

```ts
type IntakeResult = {
  parsed: {
    semester:   { name: string; startDate: string; endDate: string };
    divisions:  { name: string; studentCount: number }[];
    timeSlots:  { startTime: string; endTime: string; isBreak: boolean }[];
    workingDays: DayOfWeek[];
    rooms:      { name: string; type: RoomType; capacity: number }[];
    subjects:   { name: string; code: string; type: SubjectType;
                  lecturesPerWeek: number; practicalsPerWeek: number;
                  labRequired: boolean; labDuration: number }[];
    faculty:    { name: string; maxDailyLectures: number; maxWeeklyLectures: number }[];
    allocations:{ facultyName: string; subjectCode: string; divisionName: string }[];
  };
  assumptions: string[];   // "Assumed Sat/Sun off — not stated"
  missing:     string[];   // "No subject code given for Maths-III; generated MATH301"
  confidence:  "high" | "medium" | "low";
};
```

**Guardrails:**
- Validate with a Zod schema; on failure, one repair round-trip with the validation error, then hard-fail to the manual form.
- **Never auto-commit.** Render the parsed result into the existing `GenericCrudUI` tables as pre-filled, editable rows. The admin confirms. `assumptions` and `missing` render as a banner — that's how you keep trust.
- Codes, IDs, and capacities are the model's weakest area. Highlight every field that came from `missing`.

This is a genuinely good LLM task: messy → structured, with a human confirming. Even a small model does it acceptably, and errors are visible and cheap.

### L1 — Solver

No AI. See §3.

### L2 — Diagnose & Repair (the "AI Assistant Engine")

This is the highest-value AI in the system and it maps directly to the pending task already in [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md).

**Trigger:** L1 returns `conflicts.length > 0`.

**Input to the model:** *not* the timetable. A compact diagnostic bundle:

```ts
type DiagnosticBundle = {
  unplaced: { subject: string; division: string; faculty: string;
              type: "THEORY" | "PRACTICAL"; sessionsNeeded: number }[];
  capacity: {
    totalSlotsPerWeek:      number;   // workingDays × non-break timeSlots
    theoryDemand:           number;   // Σ lecturesPerWeek × divisions
    practicalDemand:        number;
    classroomSlotsAvailable: number;  // classrooms × slots
    labSlotsAvailable:      number;
  };
  pressure: {
    facultyAtDailyCap:  { name: string; cap: number; daysAtCap: number }[];
    facultyAtWeeklyCap: { name: string; cap: number; assigned: number }[];
    roomTypeSaturation: { type: RoomType; utilisationPct: number }[];
  };
};
```

Keeping this to aggregates rather than the full grid holds the prompt to a few thousand tokens, which is what makes small/free models viable here.

**Output:** a plain-English diagnosis plus structured proposals, expressed as constrained tool calls:

| Tool | Arguments | Meaning |
|------|-----------|---------|
| `relax_faculty_daily_cap` | `facultyId`, `newCap` | Raise a teacher's daily limit |
| `relax_faculty_weekly_cap` | `facultyId`, `newCap` | Raise weekly limit |
| `reassign_subject_faculty` | `subjectId`, `divisionId`, `facultyId` | Move a subject to a less-loaded teacher |
| `adjust_subject_load` | `subjectId`, `lecturesPerWeek?`, `practicalsPerWeek?` | Reduce weekly sessions |
| `add_time_slot` | `startTime`, `endTime` | Extend the college day |
| `add_working_day` | `day` | Enable Saturday |
| `suggest_room` | `type`, `capacity` | Recommend infrastructure (admin action, not auto-appliable) |
| `clear_faculty_block` | `facultyId`, `day`, `timeSlotId` | Override a soft availability preference |

**The verification loop — this is the important part:**

```
for attempt in 1..MAX_REPAIR_ROUNDS (5):
    proposals = llm.propose(diagnosticBundle)      # 1–3 proposals
    candidate = deepClone(dataset)
    apply(proposals, candidate)                    # in memory only
    result = solver.run(candidate)                 # deterministic re-check
    record(attempt, proposals, result.conflicts.length)
    if result.conflicts.length == 0: break
    diagnosticBundle = buildBundle(result)         # feed the new state back
```

Then present to the admin:

> **Why 4 practicals couldn't be scheduled**
> You need 46 lab sessions per week, but 2 labs × 42 slots = 84 lab-slots — enough in total. The bottleneck is Prof. Iyer: he's assigned 3 practical subjects across both divisions and hits his 4-lecture daily cap by Wednesday.
>
> **Verified fixes** *(each re-checked against the solver)*
> 1. Move CN practical for Div-B to Prof. Sharma → **0 conflicts** ✅
> 2. Raise Prof. Iyer's daily cap 4 → 5 → **2 conflicts remain**
> 3. Add a Saturday half-day → **0 conflicts** ✅
>
> `[ Apply fix 1 ]  [ Apply fix 3 ]  [ Edit manually ]`

Every number in that box came from the solver, not the model. The LLM wrote the prose and chose what to try. That division of labour is the whole design.

**Guardrails:**
- Whitelist of tools only — the model cannot express an arbitrary DB mutation.
- Bound every argument (`newCap ≤ 8`, `lecturesPerWeek ≥ 1`) in the schema and re-check server-side.
- Hard cap on repair rounds; degrade to "couldn't auto-resolve, here's the diagnosis" rather than looping.
- Nothing persists without explicit admin approval.

### L3 — Conversational edits

**Purpose:** "Prof. Iyer is on leave Thursday, move his lectures." / "Swap the Monday 10am ML lecture with Wednesday 2pm."

Same pattern, smaller tool surface:

| Tool | Arguments |
|------|-----------|
| `move_session` | `scheduleId`, `toDay`, `toTimeSlotId` |
| `swap_sessions` | `scheduleIdA`, `scheduleIdB` |
| `cancel_session` | `scheduleId`, `reason` |
| `substitute_faculty` | `scheduleId`, `facultyId` |
| `block_faculty_day` | `facultyId`, `day`, `reason` |

Each emitted intent is validated by the **same constraint checker the solver uses** — extract it from `SchedulingEngine` into a reusable `ConstraintChecker` so there is exactly one definition of "legal" in the codebase. If the move violates a constraint, the LLM is told why and can propose an alternative.

This also cleanly delivers the real-time student view already described in the project doc: an approved L3 edit writes to `LectureSchedule` and pushes a `Notification`.

### L4 — Role-specific explanation

Cheap, low-risk, high-perceived-value. Read-only — no tools, no writes.

- **Student:** "You have a 2-hour gap Tuesday afternoon because the DBMS lab runs in two batches and yours is in the morning slot."
- **Faculty:** "You're at 18/20 weekly lectures. Your heaviest day is Wednesday with 4 back-to-back."
- **Admin:** a weekly health summary — room utilisation, faculty load distribution, unresolved conflicts.

Feed it only that user's slice of the timetable. It stays small, and there's nothing to corrupt.

---

## 5. New API surface

```
POST   /api/ai/intake                 → L0. body: { text } → IntakeResult (not persisted)
POST   /api/generate/timetable        → L1. Existing route; add ?dryRun=true
POST   /api/ai/diagnose               → L2. body: { academicYearId } → diagnosis + verified proposals
POST   /api/ai/apply-proposal         → L2. body: { proposalId } → applies + regenerates + persists
POST   /api/ai/edit                   → L3. body: { instruction, academicYearId } → validated intent
GET    /api/ai/explain/:role/:userId  → L4. read-only narrative
```

Two changes to the existing generate route ([generate.ts](backend/src/routes/generate.ts)): it currently auto-saves (line 18, with a comment acknowledging this). Make `dryRun` the default so L2 can iterate without touching the DB, and persist only on explicit confirmation.

---

## 6. Model & provider selection

### 6.1 What the workload actually demands

| Layer | Volume | Needs | Failure cost |
|-------|--------|-------|--------------|
| L0 Intake | ~1 call per setup | Long-context reading, reliable JSON | Low — human reviews output |
| L2 Repair | ≤5 calls per generation | **Reliable tool/function calling**, numeric reasoning | Low — solver verifies every proposal |
| L3 Edits | A few per day | Reliable tool calling, intent extraction | Low — checker validates |
| L4 Explain | On page load (cacheable) | Fluent prose | Very low |

The binding requirement across all four is **structured output adherence** — the model must emit valid JSON matching a schema, or call a tool with well-formed arguments. It is *not* raw reasoning power. This is genuinely a small-model-friendly workload, and your instinct that this "won't take too much compute" is correct.

### 6.2 Provider decision: OpenRouter + DeepSeek v4-flash — **SELECTED**

Verified against OpenRouter's live model catalogue and a real tool-call probe.

**There is no free DeepSeek tier.** All 12 DeepSeek models on OpenRouter are paid; no `:free` variants exist. The account needs credits or calls return `402`. This removes the original free-tier premise — but see §6.4, the pricing makes it a non-issue.

**Chosen model: `deepseek/deepseek-v4-flash`**

| | |
|---|---|
| Context | 1,048,576 tokens |
| Tool calling | ✅ verified with a live call |
| Structured outputs | ✅ `structured_outputs` + `response_format` |
| Price | $0.14 / M input · $0.28 / M output |

It is simultaneously the cheapest DeepSeek model, the largest context, and fully tool-capable — no tradeoff to make. Escalation model `deepseek/deepseek-v4-pro` ($0.435 / $0.87 per M) is configured for L2 if flash proves weak at multi-step constraint reasoning.

**Verification probe.** A simulated L2 repair prompt against the real `relax_faculty_daily_cap` tool schema returned a correctly-formed, schema-valid tool call on the first attempt:

```json
{ "facultyId": "fac_iyer", "newCap": 6,
  "reason": "Current maxDailyLectures=4 is reached on Mon/Tue/Wed, blocking 4 practical
             sessions. Increasing to 6 provides 2 extra slots per day..." }
```

Cost of that call: **$0.000138**.

> ⚠️ **Do not use `deepseek/deepseek-r1-distill-llama-70b`.** It reports `tools=false` and `structured_outputs=false`, and has only 8K context. It would silently break L2 and L3.

**Still budget for a validation-retry path.** One clean probe is not a guarantee. Every AI output goes through Zod validation with one repair round-trip before failing over — see §7.

### 6.3 Recommendation: one adapter, provider as config

Put every LLM call behind a single module:

```
backend/src/services/ai/
  ├── provider.ts       # the ONLY place an HTTP call to an LLM happens
  ├── schemas.ts        # Zod schemas for every AI input/output
  ├── prompts/          # versioned prompt templates
  ├── IntakeService.ts       (L0)
  ├── DiagnosticService.ts   (L2)
  ├── EditService.ts         (L3)
  └── ExplainService.ts      (L4)
```

`provider.ts` exposes one function — roughly `complete({ system, messages, tools?, schema? })` — reads `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `AI_BASE_URL` from env, and owns retry + validation. OpenRouter is OpenAI-API-compatible, so an OpenAI-shaped client with a swapped `baseURL` covers OpenRouter, a local Ollama instance, and OpenAI itself. Adding another provider later is one file.

Then switching models is an env var, and the free-tier risk never touches your architecture.

### 6.4 Actual cost

A full semester generation, including a 5-round L2 repair loop, is roughly **100K input / 15K output tokens**.

On `deepseek/deepseek-v4-flash` ($0.14 / $0.28 per M):

```
0.100M × $0.14  +  0.015M × $0.28  ≈  $0.018
```

**Under two cents per full timetable generation.** A college runs one or two per semester. Add every admin conversational edit and student explanation on top and you are still in single-digit dollars per year.

For scale, the same workload on other tiers:

| Model | Per generation |
|---|---|
| `deepseek-v4-flash` (selected) | **$0.018** |
| `deepseek-v4-pro` (L2 escalation) | $0.057 |
| Claude Haiku 4.5 | ~$0.18 |
| Claude Sonnet 5 | ~$0.40 |

The reason every row is negligible: **the expensive part — generating the grid — never calls a model at all.** So do not contort the architecture to save fractions of a cent. Optimise for reliability of tool calling and structured output, which is what §6.3's adapter makes swappable.

> §6.3's adapter keeps the provider decision reversible; the Claude rows are cost comparison only.

---

## 7. Guardrails summary

| Risk | Mitigation |
|------|-----------|
| LLM invents a timetable with double-bookings | LLM never writes schedule rows; solver owns all placement |
| LLM proposes a fix that doesn't work | Every proposal re-run through the solver before display |
| LLM performs an unintended DB mutation | Whitelisted tools only, bounded args, server-side re-validation |
| Malformed JSON breaks the flow | Zod validation → one repair retry → graceful fallback to manual UI |
| Repair loop never terminates | Hard cap (5 rounds), then present diagnosis without a fix |
| Model/provider disappears | Single adapter module; provider + model are env config |
| Intake silently mis-parses data | Never auto-commit; render as editable pre-filled forms with `assumptions` / `missing` surfaced |
| Prompt injection via subject/faculty names | Treat all DB text as data, not instruction; never interpolate into the system prompt |

---

## 8. Build order

Each phase is independently shippable and demoable.

| Phase | Work | AI? | Unblocks |
|-------|------|-----|----------|
| **0** | Fix solver defects §2 (esp. #1, #2, #6) | No | Everything |
| **1** | Weekly-template schema, standalone conflicts, extract `ConstraintChecker` | No | L2, L3 |
| **2** | Most-constrained-first + random restart + min-conflicts (§3.3) | No | Reduces L2 noise |
| **3** | `provider.ts` adapter + Zod schemas + L4 explanations | Yes | Lowest-risk way to prove the AI plumbing works end to end |
| **4** | **L2 Diagnose & Repair** — the headline feature | Yes | The "AI Assistant Engine" |
| **5** | L0 Intake | Yes | The "just type it in" demo |
| **6** | L3 conversational edits + notifications | Yes | Real-time student view |
| **7** | Faculty & Student dashboards, PDF/Excel export | No | Already in the backlog |

Phase 3 first is deliberate: it exercises the adapter, the schema validation, and the retry path on a layer where a wrong answer is harmless. By the time you build L2, the plumbing is proven.

---

## 9. Open questions

1. **Lab batch splitting.** `LabBatch` exists in the schema but the engine ignores it. A practical for a 70-student division typically splits into two 35-student batches in a 40-seat lab, running in parallel or in different slots. This roughly doubles practical demand and materially changes feasibility — it needs deciding before §3.3 tuning is meaningful.
2. **Electives.** `ElectiveGroup` exists; the engine treats electives as ordinary subjects. Cross-division elective blocks (all divisions free at the same time) are a distinct constraint class.
3. **Semester scope.** The generate route takes `academicYearId`, but subjects hang off `Semester`. Should generation be per-semester rather than per-year?
4. **Soft constraints.** `FacultyAvailability.isPreferred` implies preference-weighted optimisation, not just hard filtering. Worth defining an objective function (minimise gaps, respect preferences, balance daily load) once hard constraints are reliably satisfied.
