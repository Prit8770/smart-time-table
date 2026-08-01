/**
 * Development seed. Idempotent — wipes and rebuilds the dataset.
 *
 * Run: npm run seed
 *
 * Deliberately shaped to exercise the Phase 0 fixes:
 *   - DBMS is taught by DIFFERENT faculty in CSE-A and CSE-B. Before the
 *     FacultySubject.divisionId fix, both divisions collapsed onto one
 *     professor and the timetable was unsolvable.
 *   - DBMS has a 2-slot lab, which exercises the duration-aware workload
 *     counter.
 *   - Computer Networks is intentionally left unallocated for CSE-B, so the
 *     run produces a NO_FACULTY_ASSIGNED conflict and we can verify conflicts
 *     actually persist.
 */
import { prisma } from './lib/prisma';

/** `npm run seed:tight` — over-constrained, produces MISSING_LECTURE conflicts. */
const TIGHT = process.argv.includes('--tight');

async function main() {
  console.log(TIGHT ? 'Mode: TIGHT (conflicts expected)' : 'Mode: NORMAL (should solve cleanly)');
  console.log('Clearing existing data...');
  // Order matters — children before parents.
  await prisma.timetableConflict.deleteMany();
  await prisma.lectureSchedule.deleteMany();
  await prisma.facultyAvailability.deleteMany();
  await prisma.facultySubject.deleteMany();
  await prisma.student.deleteMany();
  await prisma.labBatch.deleteMany();
  await prisma.batch.deleteMany();
  await prisma.division.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.electiveGroup.deleteMany();
  await prisma.semester.deleteMany();
  await prisma.holiday.deleteMany();
  await prisma.faculty.deleteMany();
  await prisma.admin.deleteMany();
  await prisma.user.deleteMany();
  await prisma.room.deleteMany();
  await prisma.building.deleteMany();
  await prisma.department.deleteMany();
  await prisma.academicYear.deleteMany();
  await prisma.timeSlot.deleteMany();
  await prisma.workingDay.deleteMany();

  console.log('Seeding...');

  const year = await prisma.academicYear.create({
    data: {
      name: '2026-2027',
      startDate: new Date('2026-07-01'),
      endDate: new Date('2027-04-30'),
      isActive: true,
    },
  });

  const dept = await prisma.department.create({
    data: { name: 'Computer Science & Engineering', code: 'CSE' },
  });

  const semester = await prisma.semester.create({
    data: {
      name: 'Semester 3',
      startDate: new Date('2026-07-01'),
      endDate: new Date('2026-11-30'),
      academicYearId: year.id,
      departmentId: dept.id,
    },
  });

  const divA = await prisma.division.create({
    data: { name: 'CSE-A', semesterId: semester.id },
  });
  const divB = await prisma.division.create({
    data: { name: 'CSE-B', semesterId: semester.id },
  });

  // Mon-Fri
  for (const day of ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as const) {
    await prisma.workingDay.create({ data: { day, isActive: true } });
  }

  // 5 teachable periods + a lunch break.
  const slotSpecs = [
    { startTime: '09:00', endTime: '10:00', isBreak: false },
    { startTime: '10:00', endTime: '11:00', isBreak: false },
    { startTime: '11:00', endTime: '12:00', isBreak: false },
    { startTime: '12:00', endTime: '13:00', isBreak: true },
    { startTime: '13:00', endTime: '14:00', isBreak: false },
    { startTime: '14:00', endTime: '15:00', isBreak: false },
  ];
  for (const s of slotSpecs) await prisma.timeSlot.create({ data: s });

  const building = await prisma.building.create({ data: { name: 'Main Block' } });
  await prisma.room.createMany({
    data: [
      { name: 'Room 201', capacity: 80, type: 'CLASSROOM', buildingId: building.id, departmentId: dept.id },
      { name: 'Room 202', capacity: 80, type: 'CLASSROOM', buildingId: building.id, departmentId: dept.id },
      { name: 'Lab 1', capacity: 40, type: 'LABORATORY', buildingId: building.id, departmentId: dept.id },
    ],
  });

  async function makeFaculty(
    name: string, code: string, email: string,
    caps: { daily: number; weekly: number } = { daily: 4, weekly: 20 },
  ) {
    const user = await prisma.user.create({
      data: { email, password: 'seeded-not-a-real-hash', role: 'FACULTY' },
    });
    return prisma.faculty.create({
      data: {
        userId: user.id,
        name,
        facultyId: code,
        mobile: '0000000000',
        departmentId: dept.id,
        maxDailyLectures: caps.daily,
        maxWeeklyLectures: caps.weekly,
        labEligible: true,
      },
    });
  }

  // TIGHT mode deliberately over-constrains Dr. Iyer so the solver leaves
  // sessions unplaced, giving the AI repair layer something real to fix.
  // Prof. Sharma keeps headroom, so reassignment is a viable resolution.
  const iyer = await makeFaculty(
    'Dr. Iyer', 'FAC001', 'iyer@example.edu',
    TIGHT ? { daily: 3, weekly: 10 } : { daily: 4, weekly: 20 },
  );
  const sharma = await makeFaculty('Prof. Sharma', 'FAC002', 'sharma@example.edu');

  const dbms = await prisma.subject.create({
    data: {
      name: 'Database Management Systems', code: 'CS301', type: 'BOTH',
      semesterId: semester.id, credits: 4,
      lecturesPerWeek: 3, practicalsPerWeek: 2,
      labRequired: true, labDuration: 2,
    },
  });
  const os = await prisma.subject.create({
    data: {
      name: 'Operating Systems', code: 'CS302', type: 'THEORY',
      semesterId: semester.id, credits: 3,
      lecturesPerWeek: 3, practicalsPerWeek: 0,
    },
  });
  const cn = await prisma.subject.create({
    data: {
      name: 'Computer Networks', code: 'CS303', type: 'THEORY',
      semesterId: semester.id, credits: 3,
      lecturesPerWeek: 2, practicalsPerWeek: 0,
    },
  });

  // THE KEY ROWS: same subject, different faculty per division.
  const allocations = [
    { subjectId: dbms.id, divisionId: divA.id, facultyId: iyer.id },
    { subjectId: dbms.id, divisionId: divB.id, facultyId: sharma.id },
    { subjectId: os.id, divisionId: divA.id, facultyId: iyer.id },
    { subjectId: os.id, divisionId: divB.id, facultyId: sharma.id },
  ];

  if (TIGHT) {
    // Pile CN on Iyer too, pushing him past his lowered weekly cap.
    allocations.push(
      { subjectId: cn.id, divisionId: divA.id, facultyId: iyer.id },
      { subjectId: cn.id, divisionId: divB.id, facultyId: sharma.id },
    );
  } else {
    // CN for CSE-B deliberately unallocated -> NO_FACULTY_ASSIGNED conflict
    allocations.push({ subjectId: cn.id, divisionId: divA.id, facultyId: sharma.id });
  }

  await prisma.facultySubject.createMany({ data: allocations });

  console.log(`
Seeded:
  academicYearId : ${year.id}
  divisions      : CSE-A (${divA.id}), CSE-B (${divB.id})
  faculty        : Dr. Iyer (${iyer.id}), Prof. Sharma (${sharma.id})
  DBMS           : CSE-A -> Iyer, CSE-B -> Sharma   <-- bug #1 test
  CN for CSE-B   : intentionally unallocated        <-- conflict test
`);
}

main()
  .catch((e) => {
    console.error('SEED FAILED:', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
