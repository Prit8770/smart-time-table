/**
 * Database <-> Dataset boundary. The only place the solver's input touches Prisma.
 */
import { prisma } from '../../lib/prisma';
import type { Dataset, DayName, RoomKind } from './types';

export async function loadDataset(academicYearId: string): Promise<Dataset> {
  const [workingDays, timeSlots, rooms, faculty, semesters] = await Promise.all([
    prisma.workingDay.findMany(),
    prisma.timeSlot.findMany({ orderBy: { startTime: 'asc' } }),
    prisma.room.findMany(),
    prisma.faculty.findMany(),
    prisma.semester.findMany({
      where: { academicYearId },
      include: {
        subjects: true,
        divisions: { include: { _count: { select: { students: true } } } },
      },
    }),
  ]);

  const subjects = semesters.flatMap((s) => s.subjects);
  const divisions = semesters.flatMap((s) => s.divisions);
  const divisionIds = divisions.map((d) => d.id);

  const allocations = await prisma.facultySubject.findMany({
    where: { divisionId: { in: divisionIds } },
  });

  return {
    academicYearId,
    workingDays: workingDays.map((d) => ({
      day: d.day as DayName,
      isActive: d.isActive,
    })),
    timeSlots: timeSlots.map((t) => ({
      id: t.id, startTime: t.startTime, endTime: t.endTime, isBreak: t.isBreak,
    })),
    rooms: rooms.map((r) => ({
      id: r.id, name: r.name, capacity: r.capacity,
      type: r.type as RoomKind, isAvailable: r.isAvailable,
    })),
    faculty: faculty.map((f) => ({
      id: f.id, name: f.name,
      maxDailyLectures: f.maxDailyLectures,
      maxWeeklyLectures: f.maxWeeklyLectures,
      labEligible: f.labEligible,
    })),
    subjects: subjects.map((s) => ({
      id: s.id, name: s.name, code: s.code,
      lecturesPerWeek: s.lecturesPerWeek,
      practicalsPerWeek: s.practicalsPerWeek,
      labDuration: s.labDuration,
      semesterId: s.semesterId,
    })),
    divisions: divisions.map((d) => ({
      id: d.id, name: d.name, semesterId: d.semesterId,
      studentCount: d._count.students,
    })),
    allocations: allocations.map((a) => ({
      subjectId: a.subjectId, divisionId: a.divisionId, facultyId: a.facultyId,
    })),
  };
}
