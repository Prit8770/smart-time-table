/**
 * Builds the L2 DiagnosticBundle from a real dataset + solve result.
 *
 * Aggregates only — never the full grid. Keeping this small is what lets a
 * cheap model reason about it reliably (see AI_INTEGRATION_PLAN.md §4).
 */
import { solveWithChecker } from '../scheduling/solver';
import type { Dataset } from '../scheduling/types';
import type { DiagnosticBundle } from './schemas';

export function buildBundle(dataset: Dataset, seed = 42): {
  bundle: DiagnosticBundle;
  conflictCount: number;
} {
  const { result, checker } = solveWithChecker(dataset, seed);

  const facultyById = new Map(dataset.faculty.map((f) => [f.id, f]));
  const usableSlots = dataset.timeSlots.filter((s) => !s.isBreak).length;
  const activeDays = dataset.workingDays.filter((d) => d.isActive).length;
  const totalSlotsPerWeek = usableSlots * activeDays;

  let theoryDemand = 0;
  let practicalDemand = 0;
  for (const division of dataset.divisions) {
    for (const s of dataset.subjects.filter((x) => x.semesterId === division.semesterId)) {
      theoryDemand += s.lecturesPerWeek;
      practicalDemand += s.practicalsPerWeek * Math.max(1, s.labDuration || 2);
    }
  }

  const countRooms = (t: string) =>
    dataset.rooms.filter((r) => r.isAvailable && r.type === t).length;

  const unplaced = result.conflicts
    .filter((c) => c.type === 'MISSING_LECTURE')
    .map((c) => {
      const m = c.metadata as Record<string, any>;
      return {
        subject: String(m.subjectName ?? ''),
        subjectId: String(m.subjectId ?? ''),
        division: String(m.divisionName ?? ''),
        divisionId: String(m.divisionId ?? ''),
        faculty: String(m.facultyName ?? ''),
        facultyId: String(m.facultyId ?? ''),
        type: (m.type === 'PRACTICAL' ? 'PRACTICAL' : 'THEORY') as 'THEORY' | 'PRACTICAL',
        sessionsNeeded: Number(m.sessionsNeeded ?? 1),
      };
    });

  // Faculty who could absorb work. Without this the model has no valid
  // reassignment target and proposes moving a subject to the same
  // already-overloaded person.
  const bottlenecked = new Set(unplaced.map((u) => u.facultyId));
  const availableFaculty = dataset.faculty
    .filter((f) => !bottlenecked.has(f.id))
    .map((f) => ({
      facultyId: f.id,
      name: f.name,
      weeklyAssigned: checker.weeklyAssigned(f.id),
      weeklyCap: f.maxWeeklyLectures,
      dailyCap: f.maxDailyLectures,
      labEligible: f.labEligible,
      qualifiedSubjectIds: [
        ...new Set(
          dataset.allocations.filter((a) => a.facultyId === f.id).map((a) => a.subjectId),
        ),
      ],
    }))
    .filter((f) => f.weeklyAssigned < f.weeklyCap);

  const bundle: DiagnosticBundle = {
    unplaced,
    availableFaculty,
    capacity: {
      totalSlotsPerWeek,
      theoryDemand,
      practicalDemand,
      classroomSlotsAvailable: countRooms('CLASSROOM') * totalSlotsPerWeek,
      labSlotsAvailable: countRooms('LABORATORY') * totalSlotsPerWeek,
    },
    pressure: {
      facultyAtDailyCap: checker.facultyAtDailyCap().map((x) => ({
        facultyId: x.facultyId,
        name: facultyById.get(x.facultyId)?.name ?? x.facultyId,
        cap: x.cap,
        daysAtCap: x.daysAtCap,
      })),
      facultyAtWeeklyCap: dataset.faculty
        .filter((f) => checker.weeklyAssigned(f.id) >= f.maxWeeklyLectures)
        .map((f) => ({
          facultyId: f.id,
          name: f.name,
          cap: f.maxWeeklyLectures,
          assigned: checker.weeklyAssigned(f.id),
        })),
      roomTypeSaturation: checker.roomUtilisation(),
    },
  };

  return { bundle, conflictCount: result.conflicts.length };
}
