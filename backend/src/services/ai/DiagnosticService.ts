/**
 * L2 — Diagnose & Repair.
 *
 * The model explains the bottleneck and proposes fixes as whitelisted tool
 * calls. Each proposal is then applied to an in-memory clone of the dataset
 * and re-run through the deterministic solver. Only the solver's conflict
 * count decides whether a proposal is reported as a fix.
 *
 * The model chooses what to try and writes the prose; every number shown to
 * the admin comes from the solver. That division of labour is the whole
 * design — see AI_INTEGRATION_PLAN.md §4 and DECISIONS.md D-006.
 */
import {
  complete,
  completeWithTools,
  toToolDefinition,
  mergeUsage,
  aiConfig,
  type ToolDefinition,
  type Usage,
} from './provider';
import {
  REPAIR_TOOLS,
  REPAIR_TOOL_DESCRIPTIONS,
  ADVISORY_ONLY,
  type DiagnosticBundle,
  type RepairToolName,
} from './schemas';
import { applyProposal } from './applyProposal';
import { solve } from '../scheduling/solver';
import type { Dataset } from '../scheduling/types';

export type VerificationStatus =
  | 'VERIFIED_CLEAN'    // solver re-ran: zero conflicts
  | 'VERIFIED_PARTIAL'  // solver re-ran: fewer conflicts, not zero
  | 'VERIFIED_NO_EFFECT'// solver re-ran: conflict count unchanged or worse
  | 'INAPPLICABLE'      // proposal could not be applied (bad IDs, no-op)
  | 'ADVISORY'          // requires real-world action, cannot be auto-applied
  | 'NOT_VERIFIED';     // no dataset available (e.g. sample-data mode)

export interface RepairProposal {
  id: string;
  tool: RepairToolName;
  args: Record<string, unknown>;
  reason: string;
  verification: VerificationStatus;
  /** Solver conflict count after applying this proposal. */
  conflictsAfter: number | null;
  /** Why a proposal was INAPPLICABLE. */
  note?: string;
}

export interface DiagnosisResult {
  diagnosis: string;
  proposals: RepairProposal[];
  rejected: { name: string; reason: string }[];
  usage: Usage;
  model: string;
  conflictsBefore: number | null;
  warning?: string;
}

const DIAGNOSE_PROMPT = `You are a university timetabling analyst.

You are given a diagnostic summary of a FAILED timetable generation: which
sessions could not be placed, total slot capacity versus demand, and which
faculty or room types are saturated.

Explain the ROOT CAUSE in plain English an academic administrator would
understand. Critically, distinguish:
  - a genuine CAPACITY SHORTFALL (not enough total slots or rooms), from
  - a DISTRIBUTION problem (enough capacity overall, but one teacher or room
    type is the bottleneck).

Cite the specific numbers you were given. Be concise — 3-6 sentences. Do not
propose fixes; a separate step handles that.`;

const PROPOSE_PROMPT = `You are a university timetabling analyst.

Given a diagnosis and the underlying data, propose 1-3 concrete fixes by
calling the provided tools. You MUST call at least one tool — prose is not
an acceptable answer here, since these proposals are executed programmatically.

Prefer the least disruptive fix that could plausibly work:
  reassigning a subject to a less loaded teacher
    < raising a workload cap
    < adding a time slot
    < cutting curriculum hours or adding a working day.

Rules:
- Use ONLY the provided tools, and the exact IDs present in the data.
- Every tool call needs a specific reason citing the data.
- Do not claim a fix will work — a separate solver verifies that.
- Do not invent faculty, subjects, divisions, or IDs not in the input.

When reassigning, pick a target from availableFaculty who is genuinely viable:
they must already be qualified for that subject (qualifiedSubjectIds), have
weekly headroom (weeklyAssigned < weeklyCap), and — for a PRACTICAL — be
labEligible. Never reassign a subject to the faculty member who is already
the bottleneck.`;

function buildTools(): ToolDefinition[] {
  return (Object.keys(REPAIR_TOOLS) as RepairToolName[]).map((name) =>
    toToolDefinition(name, REPAIR_TOOL_DESCRIPTIONS[name], REPAIR_TOOLS[name]),
  );
}

export async function diagnose(
  bundle: DiagnosticBundle,
  opts: {
    useReasoningModel?: boolean;
    /**
     * When supplied, every proposal is applied to a clone of this dataset and
     * re-run through the solver. Without it proposals stay NOT_VERIFIED.
     */
    dataset?: Dataset;
    conflictsBefore?: number;
  } = {},
): Promise<DiagnosisResult> {
  const model = opts.useReasoningModel ? aiConfig.reasoningModel : aiConfig.model;
  const bundleJson = JSON.stringify(bundle, null, 2);

  // Two phases rather than one. Asking for prose and tool calls in a single
  // turn reliably produced prose-only answers with zero tool calls — the model
  // considers the job done once it has written an explanation. Splitting them,
  // and forcing tool_choice on the second, makes structured output dependable.

  // Phase 1 — explanation, no tools.
  const explain = await complete({
    system: DIAGNOSE_PROMPT,
    model,
    maxTokens: 6000,
    messages: [
      {
        role: 'user',
        content: `Timetable generation failed. Diagnostic data:\n\n${bundleJson}`,
      },
    ],
  });

  const diagnosis = explain.text.trim();

  // Phase 2 — proposals, tools required.
  const result = await completeWithTools(REPAIR_TOOLS, {
    system: PROPOSE_PROMPT,
    model,
    maxTokens: 8000,
    tools: buildTools(),
    toolChoice: 'required',
    messages: [
      {
        role: 'user',
        content:
          `Diagnostic data:\n\n${bundleJson}\n\n` +
          `Analyst diagnosis:\n${diagnosis}\n\n` +
          `Now call the tools to propose 1-3 fixes.`,
      },
    ],
  });

  const usage = mergeUsage(explain.usage, result.usage);

  // ── Verification ──────────────────────────────────────────────────────
  // Apply each proposal to a clone and re-run the solver. The model's opinion
  // of whether a fix works is never used; only the solver's count is.
  const baseline = opts.conflictsBefore ?? null;

  const proposals: RepairProposal[] = result.calls.map((call, i) => {
    const { reason, ...args } = call.args as { reason: string } & Record<string, unknown>;
    const base: RepairProposal = {
      id: `proposal_${i + 1}`,
      tool: call.name,
      args,
      reason,
      verification: 'NOT_VERIFIED',
      conflictsAfter: null,
    };

    if (ADVISORY_ONLY.has(call.name)) {
      return { ...base, verification: 'ADVISORY' };
    }
    if (!opts.dataset) return base;

    const applied = applyProposal(opts.dataset, call.name, args);
    if (!applied.ok) {
      return { ...base, verification: 'INAPPLICABLE', note: applied.reason };
    }

    const after = solve(applied.dataset).conflicts.length;
    let verification: VerificationStatus;
    if (after === 0) verification = 'VERIFIED_CLEAN';
    else if (baseline !== null && after < baseline) verification = 'VERIFIED_PARTIAL';
    else verification = 'VERIFIED_NO_EFFECT';

    return { ...base, verification, conflictsAfter: after };
  });

  // Best fixes first — a clean solve is worth more than a partial one.
  const rank: Record<VerificationStatus, number> = {
    VERIFIED_CLEAN: 0, VERIFIED_PARTIAL: 1, ADVISORY: 2,
    VERIFIED_NO_EFFECT: 3, NOT_VERIFIED: 4, INAPPLICABLE: 5,
  };
  proposals.sort((a, b) => rank[a.verification] - rank[b.verification]);

  return {
    diagnosis: diagnosis || '(model returned no explanation)',
    proposals,
    rejected: result.rejected,
    usage,
    model,
    conflictsBefore: baseline,
    warning: opts.dataset
      ? undefined
      : 'Running on sample data — proposals were NOT solver-verified. Pass an ' +
        'academicYearId to verify against the real timetable.',
  };
}

/**
 * Hardcoded scenario for testing the L2 loop end-to-end without a working
 * solver or seeded database. Modelled on a realistic CSE 3rd-semester setup.
 *
 * Deliberately a DISTRIBUTION problem, not a capacity shortfall: lab capacity
 * is sufficient in total (84 lab-slots for 46 needed) but one faculty member
 * is the bottleneck. A correct diagnosis should say so and prefer reassignment
 * over adding rooms — a useful signal for whether the model is actually
 * reasoning about the numbers or pattern-matching "add more resources".
 */
export const SAMPLE_BUNDLE: DiagnosticBundle = {
  unplaced: [
    {
      subject: 'Computer Networks',
      subjectId: 'sub_cn_301',
      division: 'CSE-B',
      divisionId: 'div_cse_b',
      faculty: 'Dr. Iyer',
      facultyId: 'fac_iyer',
      type: 'PRACTICAL',
      sessionsNeeded: 2,
    },
    {
      subject: 'Database Management Systems',
      subjectId: 'sub_dbms_302',
      division: 'CSE-B',
      divisionId: 'div_cse_b',
      faculty: 'Dr. Iyer',
      facultyId: 'fac_iyer',
      type: 'PRACTICAL',
      sessionsNeeded: 2,
    },
  ],
  availableFaculty: [
    {
      facultyId: 'fac_sharma',
      name: 'Prof. Sharma',
      weeklyAssigned: 11,
      weeklyCap: 20,
      dailyCap: 4,
      labEligible: true,
      qualifiedSubjectIds: ['sub_cn_301', 'sub_dbms_302'],
    },
    {
      facultyId: 'fac_menon',
      name: 'Dr. Menon',
      weeklyAssigned: 16,
      weeklyCap: 20,
      dailyCap: 5,
      labEligible: false,
      qualifiedSubjectIds: ['sub_dbms_302'],
    },
  ],
  capacity: {
    totalSlotsPerWeek: 42,
    theoryDemand: 34,
    practicalDemand: 46,
    classroomSlotsAvailable: 252,
    labSlotsAvailable: 84,
  },
  pressure: {
    facultyAtDailyCap: [
      { facultyId: 'fac_iyer', name: 'Dr. Iyer', cap: 4, daysAtCap: 3 },
    ],
    facultyAtWeeklyCap: [
      { facultyId: 'fac_iyer', name: 'Dr. Iyer', cap: 20, assigned: 20 },
    ],
    roomTypeSaturation: [
      { type: 'CLASSROOM', utilisationPct: 41.2 },
      { type: 'LABORATORY', utilisationPct: 88.1 },
    ],
  },
};
