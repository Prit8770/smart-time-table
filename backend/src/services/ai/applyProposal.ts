/**
 * Applies an AI repair proposal to a Dataset copy.
 *
 * Every applier is a pure transform on cloned data. Nothing here touches the
 * database — that is precisely what lets the verification loop re-run the
 * solver against a hypothetical fix and report a real conflict count instead
 * of the model's guess.
 */
import { cloneDataset, type Dataset, type DayName } from '../scheduling/types';
import type { RepairToolName } from './schemas';

export type ApplyResult =
  | { ok: true; dataset: Dataset }
  | { ok: false; reason: string };

export function applyProposal(
  dataset: Dataset,
  tool: RepairToolName,
  args: Record<string, any>,
): ApplyResult {
  const d = cloneDataset(dataset);

  switch (tool) {
    case 'relax_faculty_daily_cap': {
      const f = d.faculty.find((x) => x.id === args.facultyId);
      if (!f) return { ok: false, reason: `Unknown facultyId ${args.facultyId}` };
      if (args.newCap <= f.maxDailyLectures) {
        return {
          ok: false,
          reason: `newCap ${args.newCap} is not above the current cap ${f.maxDailyLectures}`,
        };
      }
      f.maxDailyLectures = args.newCap;
      return { ok: true, dataset: d };
    }

    case 'relax_faculty_weekly_cap': {
      const f = d.faculty.find((x) => x.id === args.facultyId);
      if (!f) return { ok: false, reason: `Unknown facultyId ${args.facultyId}` };
      if (args.newCap <= f.maxWeeklyLectures) {
        return {
          ok: false,
          reason: `newCap ${args.newCap} is not above the current cap ${f.maxWeeklyLectures}`,
        };
      }
      f.maxWeeklyLectures = args.newCap;
      return { ok: true, dataset: d };
    }

    case 'reassign_subject_faculty': {
      const target = d.faculty.find((x) => x.id === args.facultyId);
      if (!target) return { ok: false, reason: `Unknown facultyId ${args.facultyId}` };
      if (!d.subjects.some((s) => s.id === args.subjectId)) {
        return { ok: false, reason: `Unknown subjectId ${args.subjectId}` };
      }
      if (!d.divisions.some((x) => x.id === args.divisionId)) {
        return { ok: false, reason: `Unknown divisionId ${args.divisionId}` };
      }
      const alloc = d.allocations.find(
        (a) => a.subjectId === args.subjectId && a.divisionId === args.divisionId,
      );
      // Reassigning to the incumbent is a no-op the model has actually
      // produced; reject it rather than "verifying" an unchanged dataset.
      if (alloc && alloc.facultyId === args.facultyId) {
        return { ok: false, reason: 'Target faculty already teaches this subject-division' };
      }
      if (alloc) alloc.facultyId = args.facultyId;
      else d.allocations.push({
        subjectId: args.subjectId, divisionId: args.divisionId, facultyId: args.facultyId,
      });
      return { ok: true, dataset: d };
    }

    case 'adjust_subject_load': {
      const s = d.subjects.find((x) => x.id === args.subjectId);
      if (!s) return { ok: false, reason: `Unknown subjectId ${args.subjectId}` };
      if (args.lecturesPerWeek === undefined && args.practicalsPerWeek === undefined) {
        return { ok: false, reason: 'No load change specified' };
      }
      if (args.lecturesPerWeek !== undefined) s.lecturesPerWeek = args.lecturesPerWeek;
      if (args.practicalsPerWeek !== undefined) s.practicalsPerWeek = args.practicalsPerWeek;
      return { ok: true, dataset: d };
    }

    case 'add_time_slot': {
      if (d.timeSlots.some((t) => t.startTime === args.startTime)) {
        return { ok: false, reason: `A slot already starts at ${args.startTime}` };
      }
      d.timeSlots.push({
        id: `proposed_${args.startTime}_${args.endTime}`,
        startTime: args.startTime, endTime: args.endTime, isBreak: false,
      });
      d.timeSlots.sort((a, b) => a.startTime.localeCompare(b.startTime));
      return { ok: true, dataset: d };
    }

    case 'add_working_day': {
      const existing = d.workingDays.find((x) => x.day === (args.day as DayName));
      if (existing?.isActive) {
        return { ok: false, reason: `${args.day} is already an active working day` };
      }
      if (existing) existing.isActive = true;
      else d.workingDays.push({ day: args.day as DayName, isActive: true });
      return { ok: true, dataset: d };
    }

    case 'clear_faculty_block':
      // FacultyAvailability is not yet read by the solver, so clearing a block
      // cannot change the outcome. Reported honestly rather than "verified".
      return {
        ok: false,
        reason: 'Faculty availability is not yet enforced by the solver, so this has no effect',
      };

    case 'suggest_room':
      return { ok: false, reason: 'Advisory only — requires real infrastructure' };

    default: {
      const never: never = tool;
      return { ok: false, reason: `Unhandled tool ${never}` };
    }
  }
}
