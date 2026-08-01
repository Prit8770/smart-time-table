/**
 * Plain data types for the solver.
 *
 * Deliberately decoupled from Prisma models: the solver must run against a
 * hypothetical, in-memory dataset (a proposed fix applied to a copy) without
 * touching the database. That is what makes AI repair proposals verifiable.
 */

export type DayName =
  | 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY'
  | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export type RoomKind = 'CLASSROOM' | 'LABORATORY' | 'SEMINAR_HALL';

export type SessionKind = 'THEORY' | 'PRACTICAL';

export interface DsWorkingDay {
  day: DayName;
  isActive: boolean;
}

export interface DsTimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  isBreak: boolean;
}

export interface DsRoom {
  id: string;
  name: string;
  capacity: number;
  type: RoomKind;
  isAvailable: boolean;
}

export interface DsFaculty {
  id: string;
  name: string;
  maxDailyLectures: number;
  maxWeeklyLectures: number;
  labEligible: boolean;
}

export interface DsSubject {
  id: string;
  name: string;
  code: string;
  lecturesPerWeek: number;
  practicalsPerWeek: number;
  labDuration: number;
  semesterId: string;
}

export interface DsDivision {
  id: string;
  name: string;
  semesterId: string;
  studentCount: number;
}

/** One faculty member teaching one subject to one division. */
export interface DsAllocation {
  subjectId: string;
  divisionId: string;
  facultyId: string;
}

export interface Dataset {
  academicYearId: string;
  workingDays: DsWorkingDay[];
  timeSlots: DsTimeSlot[];
  rooms: DsRoom[];
  faculty: DsFaculty[];
  subjects: DsSubject[];
  divisions: DsDivision[];
  allocations: DsAllocation[];
}

/** A single session that needs a home in the grid. */
export interface Lecture {
  type: SessionKind;
  subject: DsSubject;
  faculty: DsFaculty;
  division: DsDivision;
  /** Consecutive slots required (labs are usually 2). */
  duration: number;
}

export interface PlacedLecture {
  day: DayName;
  timeSlotId: string;
  subjectId: string;
  facultyId: string;
  roomId: string;
  divisionId: string;
}

export type ConflictKind =
  | 'MISSING_LECTURE'
  | 'NO_FACULTY_ASSIGNED'
  | 'NO_SUITABLE_ROOM';

export interface SolverConflict {
  type: ConflictKind;
  description: string;
  metadata: Record<string, unknown>;
}

export interface SolveResult {
  placed: PlacedLecture[];
  conflicts: SolverConflict[];
  /** Sessions that were queued but never placed. */
  unplacedCount: number;
  /** Total sessions the solver attempted. */
  totalSessions: number;
}

export function cloneDataset(d: Dataset): Dataset {
  return {
    academicYearId: d.academicYearId,
    workingDays: d.workingDays.map((x) => ({ ...x })),
    timeSlots: d.timeSlots.map((x) => ({ ...x })),
    rooms: d.rooms.map((x) => ({ ...x })),
    faculty: d.faculty.map((x) => ({ ...x })),
    subjects: d.subjects.map((x) => ({ ...x })),
    divisions: d.divisions.map((x) => ({ ...x })),
    allocations: d.allocations.map((x) => ({ ...x })),
  };
}
