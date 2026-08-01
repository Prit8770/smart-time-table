/**
 * Pure timetable solver: Dataset in, SolveResult out. No database access.
 *
 * Purity is the point. The AI verification loop applies a proposed fix to a
 * cloned dataset and re-runs this function; if it touched Prisma, a proposal
 * could not be evaluated without mutating real data.
 *
 * Determinism matters just as much. The old engine used
 * `sort(() => Math.random() - 0.5)` — both biased and unseeded — so the same
 * input produced different output run to run, and "this proposal fixed it"
 * would have been unreproducible. Ordering is now a seeded Fisher-Yates.
 */
import { ConstraintChecker, type RejectReason } from './ConstraintChecker';
import type {
  Dataset, DayName, Lecture, PlacedLecture, SolveResult, SolverConflict,
} from './types';

/** mulberry32 — small, fast, seedable. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function buildQueue(dataset: Dataset): { queue: Lecture[]; conflicts: SolverConflict[] } {
  const conflicts: SolverConflict[] = [];
  const queue: Lecture[] = [];

  const facultyById = new Map(dataset.faculty.map((f) => [f.id, f]));
  const allocationBy = new Map(
    dataset.allocations.map((a) => [`${a.subjectId}::${a.divisionId}`, a]),
  );

  for (const division of dataset.divisions) {
    const subjects = dataset.subjects.filter((s) => s.semesterId === division.semesterId);
    for (const subject of subjects) {
      const alloc = allocationBy.get(`${subject.id}::${division.id}`);
      const faculty = alloc ? facultyById.get(alloc.facultyId) : undefined;

      if (!alloc || !faculty) {
        conflicts.push({
          type: 'NO_FACULTY_ASSIGNED',
          description: `No faculty is allocated to ${subject.name} for division ${division.name}.`,
          metadata: {
            subjectId: subject.id, subjectName: subject.name,
            divisionId: division.id, divisionName: division.name,
          },
        });
        continue;
      }

      for (let i = 0; i < subject.lecturesPerWeek; i++) {
        queue.push({ type: 'THEORY', subject, faculty, division, duration: 1 });
      }
      for (let i = 0; i < subject.practicalsPerWeek; i++) {
        queue.push({
          type: 'PRACTICAL', subject, faculty, division,
          duration: Math.max(1, subject.labDuration || 2),
        });
      }
    }
  }

  return { queue, conflicts };
}

export function solve(dataset: Dataset, seed = 42): SolveResult {
  const { queue: initialQueue, conflicts } = buildQueue(dataset);
  const totalSessions = initialQueue.length;
  const rand = rng(seed);

  const checker = new ConstraintChecker(dataset);
  const placed: PlacedLecture[] = [];

  // Longest sessions first: a 2-slot lab needs a contiguous pair, which is far
  // harder to find once the grid is fragmented by single lectures.
  let queue = shuffle(initialQueue, rand).sort((a, b) => b.duration - a.duration);

  const activeDays = dataset.workingDays.filter((d) => d.isActive);
  const lastReason = new Map<Lecture, RejectReason>();

  for (const day of activeDays) {
    for (let slotIndex = 0; slotIndex < dataset.timeSlots.length; slotIndex++) {
      if (dataset.timeSlots[slotIndex].isBreak) continue;
      if (queue.length === 0) break;

      const deferred: Lecture[] = [];
      for (const lecture of queue) {
        const result = checker.check(lecture, day.day as DayName, slotIndex);
        if (!result.ok) {
          lastReason.set(lecture, result.reason);
          deferred.push(lecture);
          continue;
        }
        const slotIds = checker.commit(lecture, day.day as DayName, slotIndex, result.room);
        for (const timeSlotId of slotIds) {
          placed.push({
            day: day.day as DayName,
            timeSlotId,
            subjectId: lecture.subject.id,
            facultyId: lecture.faculty.id,
            roomId: result.room.id,
            divisionId: lecture.division.id,
          });
        }
      }
      queue = deferred;
    }
  }

  // Group leftovers by (subject, division, type) so the AI sees "2 CN
  // practicals unplaced" rather than two indistinguishable rows.
  const grouped = new Map<string, { lecture: Lecture; count: number }>();
  for (const l of queue) {
    const key = `${l.subject.id}::${l.division.id}::${l.type}`;
    const hit = grouped.get(key);
    if (hit) hit.count += 1;
    else grouped.set(key, { lecture: l, count: 1 });
  }

  for (const { lecture: l, count } of grouped.values()) {
    conflicts.push({
      type: 'MISSING_LECTURE',
      description:
        `Unable to schedule ${count} ${l.type.toLowerCase()} session(s) of ` +
        `${l.subject.name} for division ${l.division.name} (${l.faculty.name}).`,
      metadata: {
        subjectId: l.subject.id, subjectName: l.subject.name,
        divisionId: l.division.id, divisionName: l.division.name,
        facultyId: l.faculty.id, facultyName: l.faculty.name,
        type: l.type, sessionsNeeded: count, durationSlots: l.duration,
        lastRejectReason: lastReason.get(l) ?? null,
      },
    });
  }

  return { placed, conflicts, unplacedCount: queue.length, totalSessions };
}

/** Re-expose the checker state for diagnostics without re-running placement. */
export function solveWithChecker(
  dataset: Dataset,
  seed = 42,
): { result: SolveResult; checker: ConstraintChecker } {
  // The checker is internal to solve(); rebuild by replaying the placements.
  const result = solve(dataset, seed);
  const checker = new ConstraintChecker(dataset);
  const byKey = new Map<string, PlacedLecture[]>();
  for (const p of result.placed) {
    const k = `${p.day}::${p.subjectId}::${p.divisionId}::${p.roomId}`;
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k)!.push(p);
  }
  for (const group of byKey.values()) {
    const first = group[0];
    const subject = dataset.subjects.find((s) => s.id === first.subjectId)!;
    const faculty = dataset.faculty.find((f) => f.id === first.facultyId)!;
    const division = dataset.divisions.find((d) => d.id === first.divisionId)!;
    const room = dataset.rooms.find((r) => r.id === first.roomId)!;
    const slotIndex = dataset.timeSlots.findIndex((s) => s.id === group[0].timeSlotId);
    if (slotIndex < 0) continue;
    checker.commit(
      {
        type: room.type === 'LABORATORY' ? 'PRACTICAL' : 'THEORY',
        subject, faculty, division, duration: group.length,
      },
      first.day,
      slotIndex,
      room,
    );
  }
  return { result, checker };
}
