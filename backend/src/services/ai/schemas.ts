/**
 * Zod schemas for every AI input and output.
 *
 * These are the security boundary, not documentation. The L2 tool schemas
 * define exactly what the model is permitted to propose — arguments are
 * bounded here and re-checked server-side before anything is applied.
 *
 * See AI_INTEGRATION_PLAN.md §4 and §7.
 */
import { z } from 'zod';

// ── Shared ──────────────────────────────────────────────────────────────

export const DayOfWeek = z.enum([
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
]);

export const RoomType = z.enum(['CLASSROOM', 'LABORATORY', 'SEMINAR_HALL']);

const HHMM = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be 24-hour HH:MM, e.g. "09:00"');

// ── L2 input: the diagnostic bundle ─────────────────────────────────────
// Aggregates, never the full grid — keeps the prompt small enough that a
// cheap model handles it reliably. See AI_INTEGRATION_PLAN.md §4 (L2).

export const UnplacedSession = z.object({
  subject: z.string(),
  subjectId: z.string(),
  division: z.string(),
  divisionId: z.string(),
  faculty: z.string(),
  facultyId: z.string(),
  type: z.enum(['THEORY', 'PRACTICAL']),
  sessionsNeeded: z.number().int().positive(),
});

/**
 * Faculty who could take on more work. Without this the model has no valid
 * target for a reassignment and will propose reassigning a subject to the
 * same overloaded person — a real failure observed in testing.
 */
export const CandidateFaculty = z.object({
  facultyId: z.string(),
  name: z.string(),
  weeklyAssigned: z.number().int(),
  weeklyCap: z.number().int(),
  dailyCap: z.number().int(),
  labEligible: z.boolean(),
  /** Subject IDs this person is already qualified to teach. */
  qualifiedSubjectIds: z.array(z.string()),
});

export const DiagnosticBundle = z.object({
  unplaced: z.array(UnplacedSession),
  availableFaculty: z.array(CandidateFaculty).default([]),
  capacity: z.object({
    totalSlotsPerWeek: z.number().int(),
    theoryDemand: z.number().int(),
    practicalDemand: z.number().int(),
    classroomSlotsAvailable: z.number().int(),
    labSlotsAvailable: z.number().int(),
  }),
  pressure: z.object({
    facultyAtDailyCap: z.array(
      z.object({
        facultyId: z.string(),
        name: z.string(),
        cap: z.number().int(),
        daysAtCap: z.number().int(),
      }),
    ),
    facultyAtWeeklyCap: z.array(
      z.object({
        facultyId: z.string(),
        name: z.string(),
        cap: z.number().int(),
        assigned: z.number().int(),
      }),
    ),
    roomTypeSaturation: z.array(
      z.object({ type: RoomType, utilisationPct: z.number() }),
    ),
  }),
});
export type DiagnosticBundle = z.infer<typeof DiagnosticBundle>;

// ── L2 output: repair tools (the whitelist) ─────────────────────────────
// Every bound here is enforced. A model proposing maxDaily=99 is rejected
// by the schema, not by a downstream check.

export const RelaxFacultyDailyCap = z.object({
  facultyId: z.string().min(1),
  newCap: z.number().int().min(1).max(8),
  reason: z.string().min(1).max(500),
});

export const RelaxFacultyWeeklyCap = z.object({
  facultyId: z.string().min(1),
  newCap: z.number().int().min(1).max(40),
  reason: z.string().min(1).max(500),
});

export const ReassignSubjectFaculty = z.object({
  subjectId: z.string().min(1),
  divisionId: z.string().min(1),
  facultyId: z.string().min(1),
  reason: z.string().min(1).max(500),
});

export const AdjustSubjectLoad = z.object({
  subjectId: z.string().min(1),
  lecturesPerWeek: z.number().int().min(0).max(10).optional(),
  practicalsPerWeek: z.number().int().min(0).max(10).optional(),
  reason: z.string().min(1).max(500),
});

export const AddTimeSlot = z.object({
  startTime: HHMM,
  endTime: HHMM,
  reason: z.string().min(1).max(500),
});

export const AddWorkingDay = z.object({
  day: DayOfWeek,
  reason: z.string().min(1).max(500),
});

export const SuggestRoom = z.object({
  type: RoomType,
  capacity: z.number().int().min(1).max(500),
  reason: z.string().min(1).max(500),
});

export const ClearFacultyBlock = z.object({
  facultyId: z.string().min(1),
  day: DayOfWeek,
  timeSlotId: z.string().min(1),
  reason: z.string().min(1).max(500),
});

/** The complete L2 whitelist. A tool not in this map cannot be called. */
export const REPAIR_TOOLS = {
  relax_faculty_daily_cap: RelaxFacultyDailyCap,
  relax_faculty_weekly_cap: RelaxFacultyWeeklyCap,
  reassign_subject_faculty: ReassignSubjectFaculty,
  adjust_subject_load: AdjustSubjectLoad,
  add_time_slot: AddTimeSlot,
  add_working_day: AddWorkingDay,
  suggest_room: SuggestRoom,
  clear_faculty_block: ClearFacultyBlock,
} as const;

export type RepairToolName = keyof typeof REPAIR_TOOLS;

export const REPAIR_TOOL_DESCRIPTIONS: Record<RepairToolName, string> = {
  relax_faculty_daily_cap:
    "Raise a faculty member's maximum lectures per day. Use when a teacher is " +
    'blocked by their daily cap on multiple days.',
  relax_faculty_weekly_cap:
    "Raise a faculty member's maximum lectures per week.",
  reassign_subject_faculty:
    'Move a subject-division pairing to a different, less loaded faculty member. ' +
    'Usually the least disruptive fix when one teacher is the bottleneck.',
  adjust_subject_load:
    'Reduce the number of weekly lectures or practicals for a subject. Use only ' +
    'when capacity is genuinely insufficient, since it changes the curriculum.',
  add_time_slot:
    'Add a new period to the college day. Use when total slot capacity is the ' +
    'binding constraint rather than any individual teacher.',
  add_working_day:
    'Enable an additional working day, e.g. Saturday. A large change — prefer ' +
    'other fixes first.',
  suggest_room:
    'Recommend adding a room of a given type and capacity. This is advisory ' +
    'only; it cannot be auto-applied since it requires real infrastructure.',
  clear_faculty_block:
    'Override a soft faculty availability preference for one day and slot.',
};

/** Which proposals can be applied automatically vs. need real-world action. */
export const ADVISORY_ONLY: ReadonlySet<RepairToolName> = new Set(['suggest_room']);

// ── L4: explanations ────────────────────────────────────────────────────

export const ExplanationOutput = z.object({
  summary: z.string().min(1).max(1200),
  highlights: z.array(z.string().max(300)).max(6),
});
export type ExplanationOutput = z.infer<typeof ExplanationOutput>;
