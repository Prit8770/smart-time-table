/**
 * Thin orchestration wrapper: load -> solve -> persist.
 *
 * The scheduling logic itself now lives in ./scheduling as a pure function so
 * the AI verification loop can re-run it against a hypothetical dataset
 * without touching the database. See ./scheduling/solver.ts.
 */
import { prisma } from '../lib/prisma';
import { loadDataset } from './scheduling/dataset';
import { solve } from './scheduling/solver';
import type { Dataset, SolveResult } from './scheduling/types';

export class SchedulingEngine {
  private dataset?: Dataset;
  private result?: SolveResult;

  constructor(private academicYearId: string) {}

  public async generateTimetable() {
    console.log(`Scheduling for academic year: ${this.academicYearId}`);
    this.dataset = await loadDataset(this.academicYearId);
    this.result = solve(this.dataset);

    if (this.result.conflicts.length > 0) {
      console.warn(`${this.result.conflicts.length} conflict(s) after solving.`);
    }
    return { scheduled: this.result.placed, conflicts: this.result.conflicts };
  }

  /** The dataset this run was solved against — used by the AI repair layer. */
  public getDataset(): Dataset | undefined {
    return this.dataset;
  }

  public async saveToDatabase() {
    if (!this.result) throw new Error('generateTimetable() must run before saveToDatabase()');
    const { placed, conflicts } = this.result;
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      // Clear the previous run first. The original code carried a comment
      // claiming it did this but never did, so every regeneration doubled
      // the timetable.
      const divisionIds = (
        await tx.division.findMany({
          where: { semester: { academicYearId: this.academicYearId } },
          select: { id: true },
        })
      ).map((d) => d.id);

      if (divisionIds.length > 0) {
        await tx.lectureSchedule.deleteMany({ where: { divisionId: { in: divisionIds } } });
      }
      await tx.timetableConflict.deleteMany({
        where: { academicYearId: this.academicYearId },
      });

      if (placed.length > 0) {
        await tx.lectureSchedule.createMany({
          data: placed.map((p) => ({
            // Still a single date per row — the weekly-template migration
            // (DECISIONS.md D-008) is deferred to a later phase.
            date: now,
            day: p.day as any,
            timeSlotId: p.timeSlotId,
            subjectId: p.subjectId,
            facultyId: p.facultyId,
            roomId: p.roomId,
            divisionId: p.divisionId,
            status: 'SCHEDULED' as const,
          })),
        });
      }

      if (conflicts.length > 0) {
        await tx.timetableConflict.createMany({
          data: conflicts.map((c) => ({
            academicYearId: this.academicYearId,
            scheduleId: null,
            type: c.type as any,
            description: c.description,
            metadata: c.metadata as any,
          })),
        });
      }
    });

    console.log(`Saved ${placed.length} lectures and ${conflicts.length} conflicts.`);
  }
}
