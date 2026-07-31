import { PrismaClient, SubjectType, RoomType, DayOfWeek } from '@prisma/client';

const prisma = new PrismaClient();

export class SchedulingEngine {
  private matrix: any[] = [];
  private conflicts: any[] = [];

  constructor(private academicYearId: string) {}

  public async generateTimetable() {
    console.log(`Starting Scheduling Engine for Academic Year: ${this.academicYearId}`);
    
    // 1. Fetch Master Data
    const [workingDays, timeSlots, rooms, divisions, facultyAllocations] = await Promise.all([
      prisma.workingDay.findMany({ where: { isActive: true } }),
      prisma.timeSlot.findMany({ orderBy: { startTime: 'asc' } }),
      prisma.room.findMany({ where: { isAvailable: true } }),
      prisma.division.findMany({
        include: {
          semester: {
            include: {
              subjects: {
                include: { faculty: { include: { faculty: true } } }
              }
            }
          }
        }
      }),
      prisma.facultySubject.findMany({ include: { faculty: true, subject: true } })
    ]);

    // 2. Prepare Lecture Queue
    let lectureQueue: any[] = [];
    
    divisions.forEach(division => {
      division.semester.subjects.forEach(subject => {
        // Find assigned faculty
        const assignment = facultyAllocations.find(fa => fa.subjectId === subject.id);
        if (!assignment) return; // Unassigned subject

        // Queue Theory Lectures
        for (let i = 0; i < subject.lecturesPerWeek; i++) {
          lectureQueue.push({
            type: 'THEORY',
            subject,
            faculty: assignment.faculty,
            division,
            duration: 1
          });
        }

        // Queue Practicals
        for (let i = 0; i < subject.practicalsPerWeek; i++) {
          lectureQueue.push({
            type: 'PRACTICAL',
            subject,
            faculty: assignment.faculty,
            division,
            duration: subject.labDuration || 2
          });
        }
      });
    });

    // 3. Shuffle queue to add randomness (Greedy heuristic)
    lectureQueue = lectureQueue.sort(() => Math.random() - 0.5);

    // Trackers for constraints
    const facultyWorkload = new Map<string, number>(); // facultyId -> count
    const dailyFacultyWorkload = new Map<string, Map<string, number>>(); // facultyId -> date -> count
    
    const assignedSlots = new Set<string>(); // "day-timeSlotId-roomId"
    const facultySlots = new Set<string>();  // "day-timeSlotId-facultyId"
    const divisionSlots = new Set<string>(); // "day-timeSlotId-divisionId"

    const baseDate = new Date(); // In reality, calculate from Semester start date

    // 4. Greedy Slot Filling
    for (const day of workingDays) {
      for (let slotIndex = 0; slotIndex < timeSlots.length; slotIndex++) {
        const slot = timeSlots[slotIndex];
        if (slot.isBreak) continue;

        const unassignedQueue: any[] = [];

        while (lectureQueue.length > 0) {
          const lecture = lectureQueue.shift();
          
          // Check Constraints
          const facSlotKey = `${day.day}-${slot.id}-${lecture.faculty.id}`;
          const divSlotKey = `${day.day}-${slot.id}-${lecture.division.id}`;

          // Hard Constraint 1 & 3: Double booking
          if (facultySlots.has(facSlotKey) || divisionSlots.has(divSlotKey)) {
            unassignedQueue.push(lecture);
            continue;
          }

          // Find suitable room
          const requiredRoomType = lecture.type === 'PRACTICAL' ? RoomType.LABORATORY : RoomType.CLASSROOM;
          const room = rooms.find(r => 
            r.type === requiredRoomType && 
            !assignedSlots.has(`${day.day}-${slot.id}-${r.id}`)
          );

          // Hard Constraint 2 & 4: Room double booking and correct room type
          if (!room) {
            unassignedQueue.push(lecture);
            continue;
          }

          // Hard Constraint 5: Continuity for Labs
          if (lecture.duration > 1) {
             // Check if next consecutive slots are available for room, faculty, division
             let canFit = true;
             for (let d = 1; d < lecture.duration; d++) {
               const nextSlot = timeSlots[slotIndex + d];
               if (!nextSlot || nextSlot.isBreak) { canFit = false; break; }
               if (facultySlots.has(`${day.day}-${nextSlot.id}-${lecture.faculty.id}`)) canFit = false;
               if (divisionSlots.has(`${day.day}-${nextSlot.id}-${lecture.division.id}`)) canFit = false;
               if (assignedSlots.has(`${day.day}-${nextSlot.id}-${room.id}`)) canFit = false;
             }
             if (!canFit) {
               unassignedQueue.push(lecture);
               continue;
             }
          }

          // Hard Constraint 7: Workload
          const currentDaily = dailyFacultyWorkload.get(lecture.faculty.id)?.get(day.day) || 0;
          if (currentDaily >= lecture.faculty.maxDailyLectures) {
            unassignedQueue.push(lecture);
            continue;
          }

          // Assign Lecture!
          for (let d = 0; d < lecture.duration; d++) {
             const targetSlot = timeSlots[slotIndex + d];
             
             assignedSlots.add(`${day.day}-${targetSlot.id}-${room.id}`);
             facultySlots.add(`${day.day}-${targetSlot.id}-${lecture.faculty.id}`);
             divisionSlots.add(`${day.day}-${targetSlot.id}-${lecture.division.id}`);
             
             // Track Workload
             if (!dailyFacultyWorkload.has(lecture.faculty.id)) dailyFacultyWorkload.set(lecture.faculty.id, new Map());
             dailyFacultyWorkload.get(lecture.faculty.id)!.set(day.day, currentDaily + 1);

             this.matrix.push({
               date: baseDate,
               day: day.day,
               timeSlotId: targetSlot.id,
               subjectId: lecture.subject.id,
               facultyId: lecture.faculty.id,
               roomId: room.id,
               divisionId: lecture.division.id,
               status: 'SCHEDULED'
             });
          }
        }
        
        // Put unassigned back for next slots
        lectureQueue = unassignedQueue;
      }
    }

    // Unassigned lectures become missing lecture conflicts
    if (lectureQueue.length > 0) {
      console.warn(`Could not schedule ${lectureQueue.length} lectures due to strict constraints.`);
      lectureQueue.forEach(l => {
        this.conflicts.push({
          type: 'MISSING_LECTURE',
          description: `Unable to schedule ${l.subject.name} for ${l.division.name}`,
          metadata: l
        });
      });
    }

    return { scheduled: this.matrix, conflicts: this.conflicts };
  }

  public async saveToDatabase() {
    // Wrap in transaction for safety
    await prisma.$transaction(async (tx) => {
       // Delete existing for this academic year to avoid duplication
       // Note: In production you would scope this by Semester/Division
       
       if (this.matrix.length > 0) {
         await tx.lectureSchedule.createMany({
           data: this.matrix
         });
       }
    });

    console.log(`Saved ${this.matrix.length} lectures to the database.`);
  }
}
