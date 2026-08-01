/**
 * The single definition of "is this placement legal".
 *
 * Extracted from SchedulingEngine so the solver, the AI verification loop, and
 * (later) L3 conversational edits all validate against identical rules. Two
 * copies of this logic would drift, and a conversational edit that the solver
 * would have rejected is exactly the bug class this prevents.
 */
import type {
  Dataset, DayName, DsRoom, Lecture, RoomKind,
} from './types';

export type RejectReason =
  | 'FACULTY_BUSY'
  | 'DIVISION_BUSY'
  | 'NO_ROOM_FREE'
  | 'LAB_CONTINUITY'
  | 'DAILY_CAP'
  | 'WEEKLY_CAP'
  | 'ROOM_TOO_SMALL'
  | 'NOT_LAB_ELIGIBLE';

export type PlacementCheck =
  | { ok: true; room: DsRoom }
  | { ok: false; reason: RejectReason };

export class ConstraintChecker {
  private roomBusy = new Set<string>();      // day|slot|room
  private facultyBusy = new Set<string>();   // day|slot|faculty
  private divisionBusy = new Set<string>();  // day|slot|division
  private dailyLoad = new Map<string, number>();  // faculty|day -> slots
  private weeklyLoad = new Map<string, number>(); // faculty -> slots

  constructor(private readonly dataset: Dataset) {}

  private static key(...parts: string[]) {
    return parts.join('|');
  }

  /**
   * Can `lecture` start at `slotIndex` on `day`?
   * Returns the chosen room on success, or why it was refused.
   */
  check(lecture: Lecture, day: DayName, slotIndex: number): PlacementCheck {
    const { timeSlots, rooms } = this.dataset;
    const slot = timeSlots[slotIndex];
    if (!slot || slot.isBreak) return { ok: false, reason: 'LAB_CONTINUITY' };

    // A practical needs a lab-eligible teacher.
    if (lecture.type === 'PRACTICAL' && !lecture.faculty.labEligible) {
      return { ok: false, reason: 'NOT_LAB_ELIGIBLE' };
    }

    // Every slot the session will occupy.
    const span: string[] = [];
    for (let d = 0; d < lecture.duration; d++) {
      const s = timeSlots[slotIndex + d];
      // Labs must run in consecutive, non-break slots.
      if (!s || s.isBreak) return { ok: false, reason: 'LAB_CONTINUITY' };
      span.push(s.id);
    }

    for (const slotId of span) {
      if (this.facultyBusy.has(ConstraintChecker.key(day, slotId, lecture.faculty.id))) {
        return { ok: false, reason: 'FACULTY_BUSY' };
      }
      if (this.divisionBusy.has(ConstraintChecker.key(day, slotId, lecture.division.id))) {
        return { ok: false, reason: 'DIVISION_BUSY' };
      }
    }

    // Workload counts SLOTS, not sessions — a 2-slot lab costs 2.
    const daily = this.dailyLoad.get(ConstraintChecker.key(lecture.faculty.id, day)) ?? 0;
    if (daily + lecture.duration > lecture.faculty.maxDailyLectures) {
      return { ok: false, reason: 'DAILY_CAP' };
    }
    const weekly = this.weeklyLoad.get(lecture.faculty.id) ?? 0;
    if (weekly + lecture.duration > lecture.faculty.maxWeeklyLectures) {
      return { ok: false, reason: 'WEEKLY_CAP' };
    }

    const needed: RoomKind = lecture.type === 'PRACTICAL' ? 'LABORATORY' : 'CLASSROOM';
    let sawTypeMatch = false;
    let sawBigEnough = false;

    for (const room of rooms) {
      if (!room.isAvailable || room.type !== needed) continue;
      sawTypeMatch = true;
      // Room must fit the division. Previously ignored, so 120 students could
      // be assigned a 40-seat room.
      if (room.capacity < lecture.division.studentCount) continue;
      sawBigEnough = true;

      const free = span.every(
        (slotId) => !this.roomBusy.has(ConstraintChecker.key(day, slotId, room.id)),
      );
      if (free) return { ok: true, room };
    }

    if (!sawTypeMatch || !sawBigEnough) {
      return { ok: false, reason: sawTypeMatch ? 'ROOM_TOO_SMALL' : 'NO_ROOM_FREE' };
    }
    return { ok: false, reason: 'NO_ROOM_FREE' };
  }

  /** Record a placement. Call only after `check` returned ok. */
  commit(lecture: Lecture, day: DayName, slotIndex: number, room: DsRoom): string[] {
    const occupied: string[] = [];
    for (let d = 0; d < lecture.duration; d++) {
      const slotId = this.dataset.timeSlots[slotIndex + d].id;
      this.roomBusy.add(ConstraintChecker.key(day, slotId, room.id));
      this.facultyBusy.add(ConstraintChecker.key(day, slotId, lecture.faculty.id));
      this.divisionBusy.add(ConstraintChecker.key(day, slotId, lecture.division.id));
      occupied.push(slotId);
    }
    // Increment once by full duration — not once per slot from a stale value.
    const dKey = ConstraintChecker.key(lecture.faculty.id, day);
    this.dailyLoad.set(dKey, (this.dailyLoad.get(dKey) ?? 0) + lecture.duration);
    this.weeklyLoad.set(
      lecture.faculty.id,
      (this.weeklyLoad.get(lecture.faculty.id) ?? 0) + lecture.duration,
    );
    return occupied;
  }

  /** Faculty who are at or above their daily cap, and on how many days. */
  facultyAtDailyCap(): { facultyId: string; cap: number; daysAtCap: number }[] {
    const byFaculty = new Map<string, number>();
    for (const [key, load] of this.dailyLoad) {
      const [facultyId] = key.split('|');
      const f = this.dataset.faculty.find((x) => x.id === facultyId);
      if (f && load >= f.maxDailyLectures) {
        byFaculty.set(facultyId, (byFaculty.get(facultyId) ?? 0) + 1);
      }
    }
    return [...byFaculty].map(([facultyId, daysAtCap]) => ({
      facultyId,
      cap: this.dataset.faculty.find((x) => x.id === facultyId)!.maxDailyLectures,
      daysAtCap,
    }));
  }

  weeklyAssigned(facultyId: string): number {
    return this.weeklyLoad.get(facultyId) ?? 0;
  }

  /** Fraction of (room x usable slot) capacity consumed, per room type. */
  roomUtilisation(): { type: RoomKind; utilisationPct: number }[] {
    const usableSlots = this.dataset.timeSlots.filter((s) => !s.isBreak).length;
    const days = this.dataset.workingDays.filter((d) => d.isActive).length;
    const out: { type: RoomKind; utilisationPct: number }[] = [];

    for (const type of ['CLASSROOM', 'LABORATORY', 'SEMINAR_HALL'] as RoomKind[]) {
      const roomIds = this.dataset.rooms
        .filter((r) => r.isAvailable && r.type === type)
        .map((r) => r.id);
      if (roomIds.length === 0) continue;
      const total = roomIds.length * usableSlots * days;
      let used = 0;
      for (const k of this.roomBusy) {
        const roomId = k.split('|')[2];
        if (roomIds.includes(roomId)) used++;
      }
      out.push({
        type,
        utilisationPct: total === 0 ? 0 : Math.round((used / total) * 1000) / 10,
      });
    }
    return out;
  }
}
